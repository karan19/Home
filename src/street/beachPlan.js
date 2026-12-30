import { gardenObstacles } from './islandGarden.js';
import { houseSite, onSand } from './islandLayout.js';

// Keep the model and its furnishings in house-local metres. Scaling about
// the sand leaves the veranda steps grounded and the resident full size.
const sandY=.38;
const bodyRadius=.29;
export const houseScale=houseSite.scale;
export const housePosition=[houseSite.x,sandY*(1-houseScale),houseSite.z];
const islandY=y=>housePosition[1]+houseScale*y;

// The two flights share the landing at the rear.
// The roof terrace is reached by coming back towards the ocean.
export const floors=[.83,3.93,7.03];
export const islandFloors=floors.map(islandY);
export const flights=[
  {x:4.35,z:1,dir:1,y:floors[0]},
  {x:2.65,z:5.8,dir:-1,y:floors[1]},
];
export const tread=.3, risers=16, rise=3.1/risers;
export const front=-1.25, back=7.7, halfWidth=5.35;
export const verandaSteps=[.53,.68,.83];
const furniture=[
  [[-3.03,5.88,1.21,.5],[-3.02,4.36,.62,.35],[-4.24,3.16,.58,.58],
    [-4.48,5.08,.29,.29],[-1.52,5.91,.24,.24],[2.2,6.87,1,.37],
    [2.2,4.28,.96,.43],[1.7,3.41,.225,.225],[2.69,3.41,.225,.225]],
  [[-3.06,6.05,1.03,1.18],[-4.52,6.65,.33,.32],[-1.58,6.65,.33,.32],
    [-3.06,4.37,.71,.24],[-4.19,1.11,.55,.55],[-3.22,.98,.25,.25],[-4.52,3.58,.27,.27]],
  [[-2.65,5.95,1.55,.48],[-2.65,4.45,.68,.44],[-4.37,4.96,.43,1.31],
    [-3.43,.36,.64,.64],[-.42,3.05,.09,.09],[-4.92,3.05,.09,.09]],
];

function blocked(items,x,z,margin) {
  return items.some(([cx,cz,w,d])=>Math.abs(x-cx)<w+margin && Math.abs(z-cz)<d+margin);
}

export function beachFloor(ix,iz,previous=sandY) {
  const x=(ix-houseSite.x)/houseScale, z=(iz-houseSite.z)/houseScale;
  const height=(previous-housePosition[1])/houseScale;
  const margin=bodyRadius/houseScale;
  const entrance=Math.abs(x)<=2.05-margin;
  const step=y=>Math.abs(y-height)*houseScale<=.22 ? islandY(y) : null;
  if (entrance && z>=front-.96 && z<front && height<1.1) {
    return step(verandaSteps[Math.min(2,Math.floor((z-front+.96)/.32))]);
  }
  if (z<front-margin || z>back+margin || Math.abs(x)>halfWidth+margin) {
    if (blocked(gardenObstacles,ix,iz,bodyRadius)) return null;
    const pier=Math.abs(ix)<=1.22 && iz>=-17.65 && iz<=-10;
    return pier || onSand(ix,iz) ? step(sandY) : null;
  }
  if (Math.abs(x)>5.14-margin || z>7.47-margin || z<front) return null;
  const level=Math.round((height-floors[0])/3.1);
  if (z<front+.35 && (level>0 || !entrance)) return null;
  if (z>=1 && z<=5.8) {
    for (const f of flights) {
      if (height<f.y-.25 || height>f.y+3.35 || Math.abs(x-f.x)>.85) continue;
      if (Math.abs(x-f.x)>.775-margin) return null;
      const count=Math.min(risers,1+Math.floor((z-f.z)*f.dir/tread));
      return step(f.y+count*rise);
    }
    // Do not walk through the handrail from the side.
    if (level===1 && x>1.52 && x<=1.8) return null;
  }
  if (level<0 || level>2 || blocked(furniture[level],x,z,margin)) return null;
  return step(floors[level]);
}
