import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { board, labLevels } from './labPlan';
import { drawSensor, epochs, newExperiment, partNames, testCount } from './labVision';

const idle=newExperiment();
const mint='#88e6cc', ice='#bce3f1', light='#edf3ed',muted='#8ca9b4',amber='#edb47b';
const dark='#11232e',line='#294353',ink='#153e45',teal='#117970',rust='#c46137';
function tools(ctx) {
  function rect(x,y,w,h,c) {ctx.fillStyle=c;ctx.fillRect(x,y,w,h);}
  function text(str,x,y,size,color=light,bold=false) {
    ctx.font=(bold?'600 ':'500 ')+size+'px '+(bold?'Helvetica, sans-serif':'Menlo, monospace');
    ctx.fillStyle=color;
    ctx.fillText(str,x,y);
  }
  function path(pts,color,width=2) {
    ctx.beginPath();
    for(const [x,y] of pts) ctx.lineTo(x,y);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  return {rect,text,path};
}
function drawCrops(ctx,job) {
  const {text,rect}=tools(ctx);
  rect(0,0,768,480,dark);
  rect(0,0,768,69,'#193644');
  text('01   /   VISION LAB',32,44,25,mint);
  text('INPUT   16 × 16',505,44,21,ice);
  const index=job.labels.length;
  const active=job.phase==='test'?Math.floor(job.progress):Math.min(3,index);
  const examples=job.phase==='test'?job.trials:job.examples;
  drawSensor(ctx,examples[active].image,38,113,288);
  for(const s of [-1,1]) for(const a of [-1,1]) {
    rect(180+s*148,257+a*147,-s*22,4,mint);
    rect(180+s*148,257+a*147,4,-a*22,mint);
  }
  text(job.phase==='test'?'SORTING CELL':'OPTICAL SENSOR',39,448,21,muted);
  text(job.phase==='test'?'Predictions':'Training set',372,122,34,light,true);
  examples.forEach(({image,bin},i)=>{
    const y=158+i*72;
    const current=i===active && (job.phase==='test' || index<4);
    rect(372,y,361,62,current?'#245052':'#1a3441');
    drawSensor(ctx,image,380,y+7,48);
    text('0'+(i+1),455,y+39,22,current?mint:muted);
    text(partNames[bin??job.labels[i]]??(current?'Label now':'Pending'),527,y+40,25,current?mint:light,true);
  });
}
function drawLearning(ctx,job) {
  const {text,rect,path}=tools(ctx);
  rect(0,0,768,480,dark);
  rect(0,0,768,69,'#193644');
  text('02   /   TRAINING',32,44,25,ice);
  const phase={label:'WAITING',train:'LEARNING',ready:'READY',test:'TESTING',done:'COMPLETE'}[job.phase];
  text('•  '+phase,541,44,23,mint);
  text('Cross-entropy loss',36,123,32,light,true);
  text(job.epoch?job.curve.at(-1).toFixed(4):'—',577,121,29,amber);
  for(let j=0;j<=4;j++) rect(38,148+j*40,684,1,line);
  for(let j=0;j<=8;j++) rect(38+j*85.5,148,1,161,line);
  if(job.epoch) path(job.curve.map((loss,i)=>[38+684*i/(epochs-1),308-loss*222]),mint,5);
  else text('Label four samples to begin',151,238,25,muted);
  text('Epoch  '+job.epoch+' / '+epochs,38,345,22,muted);
  text('24 held-out images',456,345,22,muted);
  rect(36,369,690,2,line);
  text('Accuracy',36,405,21,muted);
  text(job.epoch?Math.round(100*job.hits/testCount)+'%':'—',36,450,37,light,true);
  text('Labeled',271,405,21,muted);
  text(job.labels.length+' / 4',271,450,37,light,true);
  text('Sorted correctly',465,405,21,muted);
  text(job.sorted?job.correct+' / '+job.sorted:'—',465,450,37,light,true);
}

function drawBoard(ctx,job,page) {
  const {text,rect,path}=tools(ctx);
  rect(0,0,1440,630,'#f5f4e9');
  for(let x=18;x<1440;x+=30) for(let y=18;y<630;y+=30) rect(x,y,2,2,'#c3cdc6');
  text('TIDELINE   /   MACHINE VISION',48,56,23,teal);
  text('0'+(page+1)+'   /   03',1234,56,23,teal);
  text(['Can a robot tell two shapes apart?','What did the model learn?','How did the robot do?'][page],48,145,58,ink,true);
  rect(48,175,1344,3,'#bbcec7');
  if(!page) {
    ['Label','Train','Test'].forEach((label,i)=>{
      const x=48+i*470;
      rect(x,218,399,290,['#dbe8de','#dee8ec','#f6e0cb'][i]);
      text('0'+(i+1),x+31,266,24,teal);
      text(label,x+29,336,55,ink,true);
      text(['Name each shape','Fit a classifier','Run the arm'][i],x+29,405,29,ink,true);
      text(['4 examples','48 epochs','4 parts'][i],x+31,464,24,ink);
      if(i<2) path([[x+419,348],[x+446,362],[x+419,377]],teal,5);
    });
    text('Try swapping two labels. What happens to the predictions?',49,584,32,ink,true);
  } else if(page===1) {
    job.examples.forEach(({image},i)=>{
      const x=52+207*i;
      drawSensor(ctx,image,x,237,160);
      text(partNames[job.labels[i]]??'?',x+14,447,31,ink,true);
    });
    const a=job.model?.weights;
    rect(960,211,320,320,'#e3e7de');
    if(a) {
      const peak=Math.max(...Array.from(a,Math.abs),.0001);
      for(let i=0;i<a.length;i++){
        ctx.globalAlpha=Math.abs(a[i])/peak;
        rect(960+(i%16)*20,211+Math.floor(i/16)*20,20,20,a[i]>0?rust:teal);
      }
      ctx.globalAlpha=1;
    } else text('Waiting for data',985,375,27,ink);
    text('Pixel weights',970,574,28,ink,true);
    text('Green favours discs. Orange favours blocks.',52,562,29,ink,true);
  } else {
    text('Validation',50,254,30,teal);
    text(job.epoch?job.hits+' / '+testCount:'—',50,377,99,ink,true);
    text('New images classified correctly',50,446,27,ink,true);
    text('Bench test',766,254,30,teal);
    text(job.sorted?job.correct+' / '+job.sorted:'—',766,377,99,ink,true);
    text('Parts sorted correctly',766,446,27,ink,true);
    text(job.epoch?'A confident prediction can still be wrong. Check the labels.':'Train a model at the downstairs workstation to see your results.',50,576,31,ink,true);
  }
}

function Display({run,paint,position,rotation,size,meeting=false}){
  const last=useRef();
  const map=useMemo(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=meeting?1440:768;
    canvas.height=meeting?630:480;
    const texture=new CanvasTexture(canvas);
    texture.colorSpace=SRGBColorSpace;
    texture.anisotropy=4;
    return texture;
  },[meeting]);
  useEffect(()=>()=>map.dispose(),[map]);
  useFrame(()=>{
    const job=run?.lab?.job??idle,page=run?.lab?.page??0;
    const version=[page,job.round,job.labels.length,job.phase,job.epoch,job.sorted,Math.floor(job.progress)].join('|');
    if(last.current?.version===version && last.current.map===map) return;
    last.current={version,map};
    paint(map.image.getContext('2d'),job,page);
    map.needsUpdate=true;
  },-.57);
  return <mesh position={position} rotation={rotation}>
    <planeGeometry args={size}/><meshBasicMaterial map={map} toneMapped={false}/>
  </mesh>;
}

export function Monitors({run}) {
  return [drawCrops,drawLearning].map((paint,i)=><Display key={i} run={run} paint={paint}
    position={[i?-.334:.334,1.092,1.065]} rotation={[.033,Math.PI,0,'YXZ']} size={[.605,.385]}/>);
}
export function MeetingBoard({run}) {
  return <Display run={run} paint={drawBoard} meeting
    position={[board.x,labLevels[1]+1.536,board.z-.136]} rotation={[0,Math.PI,0]} size={[3.412,1.493]}/>;
}
