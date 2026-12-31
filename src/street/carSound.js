// Synthesize one second of four-stroke exhaust pulses at 1200 rpm. The
// crankshaft follows wheel speed and drops back through each upshift.
const rate=24000;
const {sin,cos,PI}=Math;
const tau=2*PI;
function exhaust(phase,cylinders,noise) {
  const bank=phase*10+.028*sin(3*phase)+.009*sin(8*phase)+.004*sin(23*phase);
  const firing=cylinders*bank+.12*sin(bank*3)+.079*sin(bank*7);
  // Small pressure differences from bank to bank and resonances in the
  // exhaust make the V8 more uneven than the flat six.
  const pulse=.29*sin(firing)+.14*sin(2*firing-.41)+.093*sin(3*firing-1.2)+
    .071*sin(5*firing)+.038*sin(7*firing+.36);
  const uneven=cylinders===8?.26*cos(bank)+.16*sin(bank*3):.14*cos(bank)+.125*sin(bank*2);
  const rumble=.215*sin(cylinders*bank*.5)+.09*sin(2*bank+.32)+.063*sin((cylinders+1)*bank);
  return Math.tanh(pulse*(.85+uneven)+rumble+noise*(.51+.36*cos(firing)));
}

export function carSound(context) {
  const layer=(fill,seconds=1)=>{
    const source=context.createBufferSource(),gain=context.createGain();
    const buffer=context.createBuffer(1,rate*seconds,rate),data=buffer.getChannelData(0);
    let lo=0,hi=0;
    for(let i=0;i<data.length;i++) {
      const n=2*Math.random()-1;
      lo+=.06*(n-lo);
      hi+=.44*(n-hi);
      const edge=Math.min(1,i/72,(data.length-1-i)/72);
      data[i]=fill(tau*i/rate,lo*edge,hi*edge);
    }
    gain.gain.value=0;
    source.buffer=buffer;
    source.loop=true;
    source.connect(gain).connect(context.destination);
    source.start();
    return (volume,speed=1,fade=.05)=>{
      const now=context.currentTime;
      gain.gain.setTargetAtTime(volume,now,fade);
      source.playbackRate.setTargetAtTime(speed,now,.047);
    };
  };
  const eight=layer((p,lo)=>exhaust(p,8,lo)),six=layer((p,lo)=>exhaust(p,6,lo));
  const tyres=layer((p,lo,hi)=>(.46*hi+.54*lo)*(.91+.085*cos(p*3)),2);
  const skid=layer((p,lo,hi)=>.48*hi+.12*sin(842*p+5*sin(21*p)+14*lo)+
    .065*sin(1360*p+9*sin(p*6)+8*lo));
  const horn=layer(p=>.26*sin(403*p)+.22*sin(488*p)+.11*sin(806*p)+.075*sin(976*p)+
    .055*sin(1209*p)+.043*sin(1464*p));
  const knock=layer((p,lo,hi)=>.27*sin(67*p)+.18*sin(102*p)+.6*lo+.21*hi);
  let last,stage,impact=0;
  return (drive,keys,volume)=>{
    if(!drive && !last) return;
    const active=drive && drive.stage!=='leaving';
    const cabin=drive?.cockpit;
    const power=active?volume*Math.min(1,drive.seat*1.2):0;
    const speed=active?Math.abs(drive.speed):0;
    const gas=active?drive.gas:0;
    const revs=active?drive.rpm/1200:1;
    const engine=power*(.26+.32*gas+.11*Math.min(1,speed/20))*(cabin?.81:1)*(drive?.shift?.65:1);
    const v8=drive?.car.model==='mclaren';
    eight(v8?engine:0,revs);
    six(v8?0:engine,revs);
    tyres(power*Math.min(1,speed/24)*(cabin?.29:.46),.75+.024*speed);
    skid(keys?.has(' ')?power*.63*Math.min(1,speed/6):0,.81+.012*speed);
    horn((keys?.has('h') || drive?.horn>0) ? power*(cabin?.44:.68) : 0,1,.013);
    const closing=drive===last && stage==='entering' && drive.stage==='driving';
    const hit=(drive?.impact??0)>impact+.14;
    if(closing || hit) knock(volume*(hit?drive.impact:.48),hit?.72:1.1,.005);
    else knock(0,1,.032);
    stage=drive?.stage;
    impact=drive?.impact??0;
    last=drive;
  };
}
