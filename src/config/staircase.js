import { stairwell } from './footprint.js';

// Each flight has 15 timber treads. The sixteenth rise is onto the slab.
const { front, rear }=stairwell;
const ground=.1, upper=3, count=15;
const depth=(front-rear)/count;
export const STAIRCASE = {
  x: -2.75, width: 1.2, depth, startZ: front-depth/2,
  ground, upper, count, rise: (upper-ground)/(count+1), thickness: .05,
};

export function flightSteps(base,top,sign) {
  const start=sign>0?rear:front;
  return Array.from({length:count},(_,i)=>({
    z:start+sign*(i+.5)*depth,
    y:base+(top-base)*(i+1)/(count+1),
  }));
}

export const STAIR_TREADS=flightSteps(ground,upper,-1);
export const STAIR_CONTACTS=[
  {z:front+depth/2,y:ground}, ...STAIR_TREADS, {z:rear-depth/2,y:upper},
];
export const stairRoute=STAIR_CONTACTS.map(({y,z})=>[STAIRCASE.x,y,z]);
