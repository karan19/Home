import { MathUtils } from 'three';
import { flightTime } from './labWork.js';
import { benchFrame, trialCount } from './labVision.js';

const {PI,sin,cos,atan2,hypot,acos}=Math;
const {smoothstep,lerp,clamp}=MathUtils;
export const shoulder=.347,baseZ=.397,upperArm=.674,forearm=.61,tool=.254;
export const benchHeight=.898;
const pickup={x:0,z:-.486,y:.118};
const parked=.486;

// Keep the model's predicted bin independent of the part geometry. The four
// slots leave room for a run that classifies everything into one bin.
function destination(trials,index) {
  const bin=trials[index].bin;
  const slot=trials.slice(0,index).filter(t=>t.bin===bin).length;
  return {x:(bin?-.793:.793)+(slot%2?-.131:.131),z:-.139+(slot<2?.132:-.132),y:.092};
}

export function armState(job) {
  const running=job?.phase==='test',done=job?.phase==='done';
  const progress=running?job.progress:0;
  const index=Math.min(trialCount-1,Math.floor(progress));
  const t=progress-index;
  const place=running?destination(job.trials,index):pickup;
  const shift=smoothstep(t,.322,.558)-smoothstep(t,.815,1);
  const pick=smoothstep(t,.036,.18)-smoothstep(t,.221,.33);
  const drop=smoothstep(t,.536,.664)-smoothstep(t,.702,.815);
  const y=parked+(pickup.y-parked)*pick+(place.y-parked)*drop;
  const x=lerp(pickup.x,place.x,shift),z=lerp(pickup.z,place.z,shift);
  const parts=[];
  if(running||done) {
    for(let i=0;i<(done?trialCount:index+1);i++) {
      const release=done || i<index || t>=.7;
      const p=release?destination(job.trials,i):t<.201?pickup:{x,y,z};
      parts.push({...p,...job.trials[i],fall:!release && t<.04?(.04-t)*2.22:0});
    }
  } else if(job) {
    const {kind,angle}=benchFrame(job);
    parts.push({...pickup,kind,angle,fall:0});
  }
  const d=hypot(x,baseZ-z),dy=y+tool-shoulder;
  const reach=hypot(d,dy);
  const yaw=PI-atan2(x,baseZ-z);
  const a=atan2(dy,d)+acos(clamp((upperArm**2+reach**2-forearm**2)/(2*upperArm*reach),-1,1));
  const b=atan2(dy-upperArm*sin(a),d-upperArm*cos(a));
  return {x,y,z,yaw,a,b,reach,parts,grip:running && t>=.201 && t<.7};
}

// Rise vertically above the roof rails before banking out over the bay.
// The closed path ends at the exact same pose so another launch is safe.
export function surveyPose(seconds) {
  if(seconds==null) return {x:0,y:0,z:0,yaw:0,pitch:0,roll:0,spin:0};
  const lift=smoothstep(seconds,.79,3.54)-smoothstep(seconds,flightTime-3.54,flightTime-.79);
  const travel=smoothstep(seconds,3.11,flightTime-3.11);
  const active=4*travel*(1-travel),a=travel*2*PI;
  return {
    x:-6.5*sin(a),y:lift*(3.23+1.38*(1-cos(a))+.064*sin(3.27*seconds)),
    z:7.56*(1-cos(a)),yaw:a,pitch:.142*active*cos(a),roll:-.135*active,
    spin:seconds*46*(smoothstep(seconds,0,1.14)-smoothstep(seconds,flightTime-1.14,flightTime)),
  };
}
