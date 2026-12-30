import { MathUtils } from 'three';
import { flights, floors, back, front, halfWidth, housePosition, houseScale, rise, tread, risers } from './beachPlan.js';
import { island, marina, nearestX } from './waterfront.js';
import { focusHeight } from './streetScale.js';
import { pad } from './shuttleFlight.js';

// Bounds relative to the landing gear, including fins and the nose.
const shuttle=[
  [-4.57,1.35,-4.11,4.57,1.86,1.1],[-2.7,.9,-5.45,2.7,2.54,1.5],
  [-1.25,.91,-4.5,1.25,3.15,4.08],[-1.1,1.2,4.08,1.1,2.1,5.5],
  [-3.12,1.94,-4.77,-2,3.86,-1.51],[2,1.94,-4.77,3.12,3.86,-1.51],
];

// Local solid faces only. Keep the follow camera between the resident
// and the first occluder without raycasting all the furnished meshes.
const boathouse=[
  [-3.7,0,6.59,-2.14,3.27,6.81],[-8.96,0,6.59,-7.39,3.27,6.81],
  [-9.33,3.12,-1.5,-1.74,5.48,7.25], // roof and gables
  [-8.96,0,-1.02,-2.15,3.2,-.72],
  [-8.96,0,-.82,-8.72,3.2,6.86],
];
const house=[
  [-halfWidth,.4,7.48,halfWidth,7.94,back],
  [-halfWidth,.4,front,-5.14,7.94,back],[5.14,.4,front,halfWidth,7.94,back],
  [-5.27,9.47,2.64,-.06,10.06,7.56],
];
// Keep the two front pergola posts and lights out of the sightline
// when looking back at the marina from the terrace.
for (const x of [-4.92,-.42]) {
  house.push([x-.17,floors[2],2.92,x+.17,9.71,3.18]);
  const lamp=x+(x< -2 ? .56 : -.56);
  house.push([lamp-.2,9.37,2.87,lamp+.2,9.52,3.29]);
}
for (const f of flights) {
  const y=f.y+3.1;
  house.push([-halfWidth,y-.27,front,halfWidth,y,1],
    [-halfWidth,y-.27,5.8,halfWidth,y,back],
    [-halfWidth,y-.27,1,f.x-.85,y,5.8]);
  if (f===flights[1]) house.push([f.x+.85,y-.27,1,halfWidth,y,5.8]);
  for (let j=0;j<risers;j++) {
    const z=f.z+j*tread*f.dir, top=f.y+(j+1)*rise;
    house.push([f.x-.82,top-.17,Math.min(z,z+tread*f.dir),f.x+.82,top,Math.max(z,z+tread*f.dir)]);
  }
}
// Transform each static bound once, so the camera boom and resident stay
// in real metres even inside the smaller house.
const islandHouse=house.map(bounds=>bounds.map((v,i)=>housePosition[i%3]+v*houseScale));

// Clip a segment against each axis-aligned box. Distances are measured
// horizontally so they can be used with the user's chosen viewing pitch.
function clearance(boxes,x,y,z,yaw,pitch,reach) {
  const start=[x,y,z], direction=[-Math.cos(yaw),Math.tan(pitch),-Math.sin(yaw)];
  for (const bounds of boxes) {
    let near=0,far=reach;
    for (let i=0;i<3;i++) {
      const d=direction[i];
      if (Math.abs(d)<1e-6) {
        if (start[i]<bounds[i] || start[i]>bounds[i+3]) {far=-1;break;}
      } else {
        const a=(bounds[i]-start[i])/d,b=(bounds[i+3]-start[i])/d;
        near=Math.max(near,Math.min(a,b));
        far=Math.min(far,Math.max(a,b));
      }
    }
    if (far>=near) reach=Math.max(.06,near-.23);
  }
  return reach;
}

export function waterfrontView(run) {
  const {distance,z,boom,yaw,boat}=run;
  let pitch=run.pitch;
  const dockX=distance-nearestX(marina.x,distance), dockZ=z-marina.z;
  const beachX=distance-nearestX(island.x,distance), beachZ=z-island.z;
  const nearMarina=Math.abs(dockX+5)<6+boom && Math.abs(dockZ-3)<5+boom;
  const nearHouse=Math.abs(beachX-housePosition[0])<halfWidth*houseScale+boom &&
    Math.abs(beachZ-housePosition[2]-3*houseScale)<5*houseScale+boom;
  const sx=distance-nearestX(pad.x,distance), sz=z-pad.z;
  const nearPad=Math.hypot(sx,sz)<boom+7;
  if (!nearMarina && !nearHouse && !nearPad) return;
  if (boat.aboard && nearMarina) {
    const range=Math.max(Math.abs(dockX+5.55)-3.8,Math.abs(dockZ-3)-4.3);
    const free=MathUtils.smoothstep(range,2,boom+.5);
    pitch=MathUtils.lerp(Math.min(pitch,.145),pitch,free);
  }
  const dx=boat.aboard ? -.45*Math.sin(boat.heading) : 0;
  const dz=boat.aboard ? -.45*Math.cos(boat.heading) : 0;
  const foot=boat.aboard ? .45 : run.elevation ?? .38;
  let back=boom*Math.cos(pitch);
  if (nearMarina) back=clearance(boathouse,dockX+dx,foot+focusHeight,dockZ+dz,yaw,pitch,back);
  if (nearHouse) back=clearance(islandHouse,beachX+dx,foot+focusHeight,beachZ+dz,yaw,pitch,back);
  if (nearPad) back=clearance(shuttle,sx+dx,foot+focusHeight-pad.y,sz+dz,yaw,pitch,back);
  return {pitch,back};
}
