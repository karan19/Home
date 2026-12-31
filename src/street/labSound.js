import { MathUtils } from 'three';
import { labSite } from './piers.js';
import { labLevels, labX, robot, wallX, wallZ } from './labPlan.js';
import { armState } from './labKinematics.js';
import { flightTime } from './labWork.js';

const {abs,hypot,sin,PI}=Math;
const {smoothstep}=MathUtils;
const hz=24000;

// The existing sound control and volume sliders govern every layer. The
// glass doors attenuate the outdoor mix only once the listener is inside.
export function labInterior(run) {
  if(!run?.manual || run.boat.aboard || run.drive || run.swim ||
    run.elevation<labSite.deck-.01 || run.elevation>=labLevels[2]) return 0;
  const inset=Math.min(wallX-abs(labX(run.distance)),wallZ-abs(run.z-labSite.z));
  return smoothstep(inset,-.1,.92);
}

export function labSound(context) {
  function noise(seconds,shape){
    const clip=context.createBuffer(1,Math.round(hz*seconds),hz),wave=clip.getChannelData(0);
    let mid=0,low=0;
    for(let i=0;i<wave.length;i++){
      const n=2*Math.random()-1;
      mid+=.22*(n-mid);
      low+=.047*(mid-low);
      const fade=Math.min(1,i/13,(wave.length-i-1)/48);
      wave[i]=shape(i/hz,n,mid,low)*fade;
    }
    return clip;
  }
  function loop(buffer){
    const source=context.createBufferSource(),gain=context.createGain();
    source.buffer=buffer;source.loop=true;gain.gain.value=0;
    source.connect(gain).connect(context.destination);
    source.start();
    return (amount,pitch=1)=>{
      const now=context.currentTime;
      gain.gain.setTargetAtTime(amount,now,.04);
      source.playbackRate.setTargetAtTime(pitch,now,.038);
    };
  }
  const fan=loop(noise(1.5,(t,n,m,l)=>.39*l+.058*m+.013*sin(t*PI*2*122)+.006*sin(t*PI*2*244)));
  const servo=loop(noise(1,(t,n,m)=>.16*m+.091*sin(t*PI*2*376+.67*sin(2*PI*83*t))+.016*sin(2*PI*1128*t)));
  const rotor=loop(noise(1,(t,n,m,l)=>(.21*m+.3*l)*(.71+.29*sin(t*PI*2*57))+
    .067*sin(2*PI*174*t)+.044*sin(2*PI*179*t)+.017*sin(2*PI*358*t)));
  const snap=noise(.086,(t,n,m)=>.43*(n-m)*Math.exp(-347*t)+
    (.56*m+.17*sin(2*PI*397*t))*Math.exp(-114*t)+.21*m*Math.exp(-189*abs(t-.039)));
  function tap(amount,pitch) {
    const click=context.createBufferSource(),amp=context.createGain();
    click.buffer=snap;click.playbackRate.value=pitch;
    amp.gain.value=amount;
    click.connect(amp).connect(context.destination);
    click.start();
  }
  let lastKey,previous;
  return (run,volume,inside=0)=>{
    const lab=run?.lab,time=run?.motion?.deskTime;
    const floor=run?.elevation??0;
    const below=1-smoothstep(floor,labSite.deck,labLevels[1]);
    const x=run?labX(run.distance):0,z=run?run.z-labSite.z:0;
    const rackGain=1/(1+.57*hypot(x+3.84,z-2.62));
    fan(volume*inside*(.133+below*(.082+.56*rackGain)));
    const press=time>3.02 && (time<6.35 || time>7.76) && !lab?.seat?.leaving ?
      Math.floor((16.4*time+.45*sin(5*time)+PI*.5)/PI):null;
    if(press!=null && press!==lastKey) tap(.22*volume,.94+.036*(press%5));
    lastKey=press;
    const arm=lab?.job.phase==='test'?armState(lab.job):null;
    const near=inside*below*volume/(1+.33*hypot(x-robot.x,z-robot.z));
    const speed=arm && previous ? Math.min(1,hypot(arm.x-previous.x,arm.y-previous.y,arm.z-previous.z)*6):0;
    servo(near*.41*speed,.75+.72*speed);
    if(previous?.grip && !arm?.grip && near) tap(.5*near,.49);
    previous=arm;
    const t=lab?.flight,spin=t==null?0:smoothstep(t,0,1.4)-smoothstep(t,flightTime-1.4,flightTime);
    rotor(volume*spin*.23*smoothstep(floor,labLevels[1],labLevels[2])*(1-.72*sin(PI*(t??0)/flightTime)),.47+.53*spin);
  };
}
