import { clearance, solid } from './walkBounds.js';
import { MathUtils } from 'three';
import { ship as shuttle } from './stationWalk.js';
import { eaves, upperSlabs, partitions, flights, floors, back, front, halfWidth, housePosition, houseScale, rise, tread, risers } from './beachPlan.js';
import { island, marina, nearestX } from './waterfront.js';
import { focusHeight } from './streetScale.js';
import { pad } from './shuttleFlight.js';
import { coastView } from './coastalWalk.js';
import { labSite } from './piers.js';
import { labCameraBounds,labX } from './labPlan.js';
import { cabana, palms, palmLean, palmRadius } from './islandGarden.js';

// Local solid faces only. Keep the follow camera between the resident
// and the first occluder without raycasting all the furnished meshes.
const boathouse=[
  [-3.7,0,6.59,-2.14,3.27,6.81],[-8.96,0,6.59,-7.39,3.27,6.81],
  [-9.33,3.12,-1.5,-1.74,5.48,7.25], // roof and gables
  [-8.96,0,-1.02,-2.15,3.2,-.72],
  [-8.96,0,-.82,-8.72,3.2,6.86],
];
const launchHull=[
  [-1.08,-.5,-2.48,1.08,.95,1.72],
  [-.76,-.32,1.72,.76,.91,2.79],
  [-.84,.74,-.39,.84,1.97,1.31],
  [-.42,-.74,-3.04,.42,1.03,-2.39],
];
const house=[
  [-halfWidth,.4,7.48,halfWidth,eaves,back],
  [-halfWidth,.4,front,-5.14,eaves,back],[5.14,.4,front,halfWidth,eaves,back],
  [-5.65,eaves-.19,1.6,5.65,eaves+.4,8.02],
  [2.13,eaves-.234,-1.16,5.43,eaves+.064,1.6],
  ...upperSlabs.map(([left,right,near,far])=>[left,floors[1]-.28,near,right,floors[1],far]),
];
for(const [i,items] of partitions.entries()) {
  for(const [x,z,w,d] of items) house.push([x-w/2,floors[i],z-d/2,x+w/2,floors[i]+2.9,z+d/2]);
}
for (const f of flights) {
  for (let j=0;j<risers;j++) {
    const z=f.z+j*tread*f.dir, top=f.y+(j+1)*rise;
    house.push([f.x-.82,top-.17,Math.min(z,z+tread*f.dir),f.x+.82,top,Math.max(z,z+tread*f.dir)]);
  }
}
// Transform each static bound once, so the camera boom and resident stay
// in real metres even inside the smaller house.
const islandHouse=house.map(bounds=>bounds.map((v,i)=>housePosition[i%3]+v*houseScale));
const [cx,cz]=cabana;
const garden=[
  solid(cx,cz,4.4,4.4,1.5,3.1),solid(cx,cz+1.71,3.6,.06,1.96,1),
  solid(cx-1.83,cz+.56,.06,2.3,1.96,1),
  ...[-1,1].flatMap(i=>[-1,1].map(j=>solid(cx+i*1.82,cz+j*1.72,.17,.17,2.68,.55))),
  ...[-1,1].map(s=>solid(cx+s*1.6,cz-1.56,.544,.192,2.414,.626)),
  ...palms.flatMap(([x,z,h,dx,dz])=>Array.from({length:10},(_,i)=>{
    const a=i/10,b=(i+1)/10,start=palmLean(a),end=palmLean(b);
    const shift=(start+end)*.5,span=2*Math.max(palmRadius(a),palmRadius(b));
    return solid(x+dx*shift,z+dz*shift,span+Math.abs(dx)*(end-start),span+Math.abs(dz)*(end-start),
      (h-.31)/10,.31+a*(h-.31));
  })),
];

export function waterfrontView(run) {
  const {distance,z,boom,yaw,boat}=run;
  let pitch=run.pitch;
  const dockX=distance-nearestX(marina.x,distance), dockZ=z-marina.z;
  const beachX=distance-nearestX(island.x,distance), beachZ=z-island.z;
  const nearMarina=Math.abs(dockX+5)<6+boom && Math.abs(dockZ-3)<5+boom;
  const nearHouse=Math.abs(beachX-housePosition[0])<halfWidth*houseScale+boom &&
    Math.abs(beachZ-housePosition[2]-3*houseScale)<5*houseScale+boom;
  const nearGarden=Math.abs(beachX)<18+boom && Math.abs(beachZ)<11+boom;
  const sx=distance-nearestX(pad.x,distance), sz=z-pad.z;
  const nearPad=Math.hypot(sx,sz)<boom+7;
  const bx=distance-nearestX(boat.x,distance), bz=z-boat.z;
  const nearBoat=run.swim && !run.swim.crossing?.fromBoat && Math.hypot(bx,bz)<boom+3.5;
  const woodland=z> -12-boom && z<42+boom;
  const nearLab=Math.abs(labX(distance))<labSite.halfWidth+boom && Math.abs(z-labSite.z)<labSite.halfDepth+boom;
  if (!nearMarina && !nearHouse && !nearPad && !nearBoat && !woodland && !nearGarden && !nearLab) return;
  if (boat.aboard && nearMarina) {
    const range=Math.max(Math.abs(dockX+5.55)-3.8,Math.abs(dockZ-3)-4.3);
    const free=MathUtils.smoothstep(range,2,boom+.5);
    pitch=MathUtils.lerp(Math.min(pitch,.145),pitch,free);
  }
  const dx=boat.aboard ? -.45*Math.sin(boat.heading) : 0;
  const dz=boat.aboard ? -.45*Math.cos(boat.heading) : 0;
  const foot=boat.aboard ? .45 : (run.elevation ?? .38)+(run.motion?.stairs?.lift ?? 0);
  let back=boom*Math.cos(pitch);
  if (woodland) back=coastView(run,pitch,back,focusHeight);
  if (nearLab) back=clearance(labCameraBounds,labX(distance)+dx,foot+focusHeight,z-labSite.z+dz,yaw,pitch,back);
  if (nearBoat) {
    // Resolve the camera against the anchored boat in its own heading.
    const c=Math.cos(boat.heading), s=Math.sin(boat.heading);
    const aim=foot+MathUtils.lerp(focusHeight,1.56-.32*run.swim.submerged,run.motion?.water?.weight ?? 1);
    back=clearance(launchHull,bx*c-bz*s,aim,bx*s+bz*c,yaw+boat.heading,pitch,back);
  }
  if (nearMarina) back=clearance(boathouse,dockX+dx,foot+focusHeight,dockZ+dz,yaw,pitch,back);
  if (nearHouse) back=clearance(islandHouse,beachX+dx,foot+focusHeight,beachZ+dz,yaw,pitch,back);
  if (nearGarden) back=clearance(garden,beachX+dx,foot+focusHeight,beachZ+dz,yaw,pitch,back);
  if (nearPad) back=clearance(shuttle,sx+dx,foot+focusHeight-pad.y,sz+dz,yaw,pitch,back);
  return {pitch,back};
}
