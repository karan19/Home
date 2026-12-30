import { addresses, nearestAddress } from './addresses.js';
import { places, road } from './plan.js';
import { blend } from './commute.js';

export const entryLabels={cafe:'Order coffee',gym:'Work out',office:'Go to work'};

// Only the building side of a crossing can hand the controls to a
// resident. Do not trigger a visit on the opposite boardwalk or at sea.
export function nearEntrance(run) {
  if(!run?.manual || run.boat.aboard || run.swim) return null;
  const {distance:x,z}=run;
  const north=z>=places.cafe.door[1]-1 && z<=road.near-.57;
  const south=z>=road.far+.57 && z<=places.office.door[1]+1;
  if(!north && !south) return null;
  for(const id in entryLabels) {
    if((id==='cafe')!==north) continue;
    if(Math.abs(x-nearestAddress(id,x))<=1.08) return id;
  }
  return null;
}

export function joinWalk(trip,walk) {
  const id=trip.id;
  const x=addresses[id]+walk.distance-nearestAddress(id,walk.distance);
  const z=walk.z, door=places[id].door[1];
  // Past the threshold the gym and office paths have started turning.
  // Ease into that turn from the resident's actual position in the aisle.
  const inside=(z-door)*(id==='cafe'?-1:1);
  if (inside>-.55) {
    const time=trip.enter+Math.min(.52,inside/.96), pose=trip.sample(time);
    return {walk,time,dx:x-pose.x,dz:z-pose.z,end:time+1.35};
  }
  // Locate the last approach to this doorway on the authored walk.
  // The path crosses each threshold exactly once in the final seconds.
  let a=trip.enter-2.68,b=trip.enter-.42;
  for(let i=0;i<16;i++) {
    const t=(a+b)/2;
    if(Math.abs(trip.sample(t).z-door)>Math.abs(z-door)) a=t;
    else b=t;
  }
  const time=(a+b)/2, pose=trip.sample(time);
  return {walk,time,dx:x-pose.x,dz:z-pose.z};
}

export function entryPose(trip,time,entry) {
  if(!entry) return trip.sample(time);
  const m=trip.sample(Math.max(entry.time,time));
  const end=entry.end ?? trip.enter-.12;
  if(m.t>=end) return m;
  const mix=1-blend(entry.time,end,m.t);
  m.x+=mix*entry.dx;
  m.z+=mix*entry.dz;
  // Turn into the aisle while joining the guided activity.
  const direction=Math.atan2(-entry.dx,trip.id==='cafe'?-1:1);
  m.heading+=mix*Math.atan2(Math.sin(direction-m.heading),Math.cos(direction-m.heading));
  m.stage='Entering '+places[trip.id].label;
  return m;
}
