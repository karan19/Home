import { MathUtils, Quaternion, Vector3 } from 'three';
import { solveLimb } from '../components/character/residentIK.js';
import { homeStairs } from './homeWalk.js';
import { flights, housePosition, houseScale, islandFloors, rise, risers, tread } from './beachPlan.js';
import { island } from './islandLayout.js';
import { longitude,midX } from './planet.js';
import { pavementY } from './plan.js';
import { labFlights, stairHalf, going, steps, riser } from './labPlan.js';
import { labSite } from './piers.js';

const {lerp,smoothstep}=MathUtils;
const villa=flights[0];
const stairs=[
  ...labFlights.map(f=>({
    x:labSite.x+f.x,z:labSite.z+f.sign*(going/2-stairHalf),sign:f.sign,depth:going,
    heights:Array.from({length:steps+2},(_,i)=>f.base+Math.min(i,steps)*riser),
  })),
  ...homeStairs.map(f=>({
    x:f.x,z:f.steps[0].z,sign:f.sign,depth:f.depth,
    heights:[f.base,...f.steps.map(s=>s.y),f.top].map(y=>y-pavementY),
  })),
  {x:island.x+housePosition[0]+villa.x*houseScale,
    z:island.z+housePosition[2]+(villa.z+tread/2)*houseScale,sign:1,depth:tread*houseScale,
    heights:Array.from({length:risers+2},(_,i)=>islandFloors[0]+Math.min(i,risers)*rise*houseScale)},
];
const height=(flight,i)=>flight.heights[MathUtils.clamp(i,0,flight.heights.length-1)];

// Keep discrete treads for collisions. Use a continuous support plane
// for the pelvis and camera, with a separate contact for each ankle.
export function stairContact(x,z,elevation) {
  for(const flight of stairs) {
    if (Math.abs(z-flight.z)>flight.depth*flight.heights.length) continue;
    const side=Math.abs(longitude(x-flight.x+midX));
    if (side>.52) continue;
    const p=1+flight.sign*(z-flight.z)/flight.depth;
    const top=flight.heights.length-1;
    if (p<0 || p>top) continue;
    const i=Math.floor(p), level=lerp(height(flight,i),height(flight,i+1),p-i);
    if (Math.abs(level-elevation)>.19) continue;
    const weight=smoothstep(p,0,.38)*smoothstep(top-p,0,.38)*(1-smoothstep(side,.38,.52));
    return {flight,p,level,weight,index:Math.round(p),lift:(level-elevation)*weight};
  }
}

export function walkPace(run) {
  const fast=run.keys.has('shift');
  const stairs=run.motion?.stairs;
  return lerp(fast?2.55:1.65,fast?1.24:.82,stairs?.weight ?? 0);
}

export function stairPose(rig,actor,feet) {
  // The walk clip can be at any phase on entry. Read the level ankle
  // orientations in a neutral stance once, before the first stride.
  rig.pose({distance:0,speed:0,t:0,glance:0});
  const inverse=actor.getWorldQuaternion(new Quaternion()).invert();
  const rests=feet.map(foot=>({
    q:foot.getWorldQuaternion(new Quaternion()).premultiply(inverse),
    y:actor.worldToLocal(foot.getWorldPosition(new Vector3())).y,
  }));
  const pole=new Vector3(),target=new Vector3(),rotation=new Quaternion(),q=new Quaternion();
  const spine=rig.scene.getObjectByName('Spine');

  return function apply({stairs,speed,heading}) {
    const {flight,p,index,level,weight}=stairs;
    if (!weight) return;
    const moving=smoothstep(speed,.02,.56);
    const forward=flight.sign*Math.cos(heading);
    const phase=p-index+.5;
    const crouch=.143-.034*Math.sin(Math.PI*phase);
    rig.scene.position.y-=weight*crouch;
    spine.rotateX(weight*(.052+.094*forward)*moving);
    rig.scene.updateMatrixWorld(true);
    actor.getWorldQuaternion(rotation);
    for(let side=0;side<2;side++) {
      const foot=feet[side],shin=foot.parent;
      // One foot stays on a tread for a full step. The other clears
      // the next riser before its toes travel across the nosing.
      const swinging=side!==index%2;
      const planted=height(flight,index);
      let y=planted,travel=index;
      if (swinging) {
        const start=height(flight,index-1),end=height(flight,index+1);
        const crest=end+.079;
        const arc=phase<.59?lerp(start,crest,smoothstep(phase,0,.59)):lerp(crest,end,smoothstep(phase,.59,1));
        y=lerp(planted,arc,moving);
        travel=lerp(index,index-1+2*smoothstep(phase,.24,.88),moving);
      }
      const along=(travel-p)*flight.depth*flight.sign;
      const lateral=side?-.111:.111;
      target.set(lateral-along*Math.sin(heading),rests[side].y+y-level,along*Math.cos(heading)-.032);
      actor.localToWorld(target);
      actor.localToWorld(pole.set(lateral,.44,.68));
      solveLimb(shin.parent,shin,foot,target,pole,weight);
      const orientation=shin.getWorldQuaternion(q).invert().multiply(rotation).multiply(rests[side].q);
      foot.quaternion.slerp(orientation,weight);
    }
  };
}
