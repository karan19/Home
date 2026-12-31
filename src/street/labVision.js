// An in-browser machine vision exercise. The camera looks straight down
// at a jig. Each observation is a noisy, antialiased 16 × 16 silhouette.
// Part type is only used to render the sensor and check held-out examples.
// Neither the optimiser nor predict() receives the answer.
export const pixels=16, epochs=48, testCount=24;
export const partNames=['Disc','Block'];

export function drawSensor(ctx,image,x,y,size) {
  const step=size/pixels;
  for(let i=0;i<image.length;i++) {
    const v=image[i];
    ctx.fillStyle='rgb('+Math.round(13+186*v)+','+Math.round(37+219*v)+','+Math.round(44+189*v)+')';
    ctx.fillRect(x+(i%pixels)*step,y+Math.floor(i/pixels)*step,step,step);
  }
}
const sequence=[0,1,1,0];
export function exposure(kind,seed) {
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const angle=(random()-.5)*.51, c=Math.cos(angle),s=Math.sin(angle);
  const ox=7.5+random()*.78-.39,oz=7.5+random()*.78-.39;
  const radius=5.58+random()*.44, light=.88+.12*random();
  const image=new Float32Array(pixels*pixels);
  for(let i=0;i<image.length;i++) {
    const x=(i%pixels)-ox,z=Math.floor(i/pixels)-oz;
    const a=x*c+z*s,b=z*c-x*s;
    const d=kind?Math.max(Math.abs(a),Math.abs(b)):Math.hypot(a,b);
    image[i]=Math.max(0,Math.min(1,light*(radius-d+.5)))*.95+.05*random();
  }
  return {angle,image};
}

export function newExperiment(round=0) {
  const offset=10000*round;
  const examples=sequence.map((_,i)=>{
    const kind=sequence[(i+round)%4];
    return {kind,...exposure(kind,offset+17221*i+479)};
  });
  const tests=Array.from({length:testCount},(_,i)=>{
    const kind=(i+Math.floor(i/6)+round)%2;
    return {kind,...exposure(kind,offset+13191*i+8869)};
  });
  return {round,examples,tests,labels:[],phase:'label',epoch:0,curve:[],progress:0,sorted:0,correct:0};
}

function dataset(job) {
  const training=[];
  job.examples.forEach(({image},i)=>{
    // Augment only the labelled pixels. Reflect and rotate the crop,
    // vary the sensor gain and preserve the operator's label.
    for(let variant=0;variant<12;variant++){
      const sample=new Float32Array(image.length);
      for(let j=0;j<sample.length;j++){
        let x=j%pixels,z=Math.floor(j/pixels);
        if(variant&1)x=pixels-1-x;
        if(variant&2)z=pixels-1-z;
        if(variant&4)[x,z]=[z,x];
        sample[j]=image[z*pixels+x]*(variant<8?1:.9);
      }
      training.push({sample,label:job.labels[i]});
    }
  });
  const n=pixels*pixels;
  const center=new Float32Array(n);
  for(const {sample} of training) for(let i=0;i<n;i++) center[i]+=sample[i]/training.length;
  for(const {sample} of training) for(let i=0;i<n;i++) sample[i]-=center[i];
  return {training,center,weights:new Float32Array(n),bias:0,gradient:new Float32Array(n)};
}

function probability(model,image,centered=false) {
  const {weights,center,bias}=model;
  let y=bias;
  for(let i=0;i<weights.length;i++) y+=weights[i]*(centered?image[i]:image[i]-center[i]);
  return 1/(1+Math.exp(-y));
}
export function predict(model,image) {
  const p=probability(model,image);
  return {bin:p>=.5?1:0,confidence:Math.max(p,1-p)};
}
export function trainEpoch(job) {
  const model=job.model??=dataset(job);
  const {training,weights,gradient}=model;
  gradient.fill(0);
  let bias=0,loss=0;
  for(const {sample,label} of training) {
    const p=probability(model,sample,true),error=p-label;
    for(let i=0;i<weights.length;i++) gradient[i]+=error*sample[i];
    bias+=error;
    loss-=Math.log(Math.max(1e-8,label?p:1-p));
  }
  const rate=.64/training.length;
  for(let i=0;i<weights.length;i++) weights[i]=weights[i]*.999-rate*gradient[i];
  model.bias-=rate*bias;
  job.epoch++;
  job.curve.push(loss/training.length);
  job.hits=job.tests.reduce((n,t)=>n+Number(predict(model,t.image).bin===t.kind),0);
}

export const cycleTime=2.95, trialCount=4;

// Every moving part on the bench, including the sample under the scanner,
// is determined by this value. The renderer and shadow cache can skip idle frames.
export function benchFrame(job) {
  if(!job) return null;
  if(job.phase==='test') return job.progress;
  if(job.phase==='done') return job;
  return job.examples[Math.min(job.labels.length,job.examples.length-1)];
}
export function startTraining(job) {
  if(job.phase!=='label'||job.labels.length!==job.examples.length) return;
  job.phase='train';
  job.progress=0;
}
export function testRobot(job) {
  if(job.phase!=='ready' && job.phase!=='done') return;
  job.phase='test';
  job.progress=job.sorted=job.correct=0;
  job.trials=job.tests.slice(0,trialCount).map(t=>({...t,...predict(job.model,t.image)}));
}
export function advanceExperiment(job,dt) {
  if(job.phase==='train'){
    job.progress=Math.min(1,job.progress+dt/4.2);
    while(job.epoch<Math.floor(job.progress*epochs)) trainEpoch(job);
    if(job.epoch===epochs) job.phase='ready';
  }else if(job.phase==='test'){
    job.progress=Math.min(trialCount,job.progress+dt/cycleTime);
    // Record a result only after the vacuum cup has released its part.
    job.sorted=Math.floor(job.progress+.3);
    job.correct=job.trials.slice(0,job.sorted).filter(t=>t.bin===t.kind).length;
    if(job.progress>=trialCount)job.phase='done';
  }
}
