import { cabana, gardenObstacles } from './islandGarden.js';
import { houseSite, onSand } from './islandLayout.js';

// Keep the model and its furnishings in house-local metres. Scaling about
// the sand leaves the veranda steps grounded and the resident full size.
const sandY=.38;
const bodyRadius=.29;
export const houseScale=houseSite.scale;
export const housePosition=[houseSite.x,sandY*(1-houseScale),houseSite.z];
const islandY=y=>housePosition[1]+houseScale*y;

// One straight stair on the garden side. The sea-facing terrace is part
// of the upper suite. Only these two elevations can ever support a walker.
export const floors=[.83,3.93];
export const islandFloors=floors.map(islandY);
export const flights=[{x:-4.21,z:1,dir:1,y:floors[0]}];
export const tread=.3, risers=16, rise=(floors[1]-floors[0])/risers;
export const front=-1.25, back=7.7, halfWidth=5.35;
export const verandaSteps=[.53,.68,.83];
export const stairEnd=flights[0].z+tread*risers;
export const eaves=7.05;
export const upperSlabs=[
  [-halfWidth,halfWidth,front,1],
  [-halfWidth,-5.06,1,stairEnd],[-3.36,halfWidth,1,stairEnd],
  [-halfWidth,halfWidth,stairEnd,back],
];
// x, z, width, depth. Keep the opening from the suite onto the terrace
// and the main entrance exactly as wide in geometry and navigation.
export const partitions=[
  [[4.12,.81,2.28,.062],[-2.07,.81,2.36,.062]],
  [[-1.88,2.43,2.96,.13],[-.47,4.03,.14,3.18],[3.88,2.43,2.77,.064]],
];
export const telescope=[-2.12,0,.085];
export const furnishings=[
  // Galley, breakfast counter, living area, dining nook.
  [[-1.83,6.98,1.04,.48],[-.303,6.98,.47,.48],[.5,6.98,.32,.49],
   [-1.83,4.28,.97,.432],[-2.33,3.41,.226,.226],[-1.34,3.41,.226,.226],
   [2.64,4.28,1.21,.5],[2.64,2.67,.654,.365],[4.35,1.87,.48,.48],
   [4.53,4.18,.33,.34],[1.08,4.31,.2,.2],[2.9,6.26,.9,.48],
   [1.59,6.26,.344,.355],[4.21,6.26,.344,.355]],
  // Suite, terrace, dressing room, vanity and the rear stair rail.
  [[2.47,6.05,1.03,1.18],[1.01,6.65,.33,.32],[3.95,6.65,.33,.32],
   [2.47,4.37,.71,.24],[3.91,.66,.54,.52],[2.84,.54,.25,.25],[4.58,3.78,.32,.32],
   [telescope[0],telescope[2],.58,.58],[-2.969,4.4,.359,1.39],[-1.25,2.84,.69,.34],
   [-.946,4.64,.38,.72],[-4.21,1,.861,.049]],
];

const hits=(items,x,z,margin,scale=1)=>items.some(([cx,cz,w,d])=>
  Math.abs(x-cx)<w*scale+margin && Math.abs(z-cz)<d*scale+margin);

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
    if (hits(gardenObstacles,ix,iz,bodyRadius)) return null;
    if (Math.abs(ix-cabana[0])<=cabana[2] && Math.abs(iz-cabana[1])<=cabana[3]) return Math.abs(previous-.595)<=.22 ? .595 : null;
    const pier=Math.abs(ix)<=1.22 && iz>=-17.65 && iz<=-10;
    return pier || onSand(ix,iz) ? step(sandY) : null;
  }
  if (Math.abs(x)>5.14-margin || z>7.47-margin || z<front) return null;
  const level=Math.round((height-floors[0])/(floors[1]-floors[0]));
  if (z<front+.38 && (level>0 || !entrance)) return null;
  const stair=flights[0];
  if (z>=stair.z && z<stairEnd && x< -3.36+margin) {
    if (Math.abs(x-stair.x)>.775-margin) return null;
    return step(stair.y+Math.min(risers,1+Math.floor((z-stair.z)/tread))*rise);
  }
  if (level<0 || level>=floors.length || hits(furnishings[level],x,z,margin) ||
    hits(partitions[level],x,z,margin,.5)) return null;
  return step(floors[level]);
}
