import { Matrix4, Vector3 } from 'three';
import { airlockX, bridgeBounds, deckEye, deckRotation, dock, ladderCameraHit, portHeight, station } from './spaceMap.js';

// The axial concourse fits inside the stationary pressure hull. Coordinates
// increase toward the observation lift, opposite the exterior's local Z.
export const concourseOrigin=station.clone().add(new Vector3(0,-1.35,-2.5));
export const hall={width:9.4,length:20,height:4.15};
export const exhibits=[[-2.87,-2.25],[2.87,2.25]];
export const seats=[[3.98,-2.25],[-3.98,2.25]];
export const gardens=[[-3.9,-6.65],[3.9,-6.65],[-3.9,6.65],[3.9,6.65]];

const berth=new Matrix4().setPosition(dock);
const concourse=new Matrix4().setPosition(concourseOrigin);
const lounge=new Matrix4().makeRotationFromQuaternion(deckRotation).setPosition(deckEye);
const areas={berth,concourse,lounge};
const tau=2*Math.PI;

// Slice the lifting body along its swept leading edge. The cut-out
// next to the forward hatch leaves the stair and gangway unobstructed.
export const ship=[
  [-1.58,.93,-4.8,1.58,3.17,2.2],[-1.69,.95,2.2,1.69,3,2.66],
  [-1.53,.95,2.66,1.53,2.81,3.14],
  [-1.36,.97,3.14,1.36,2.56,3.9],[-1.09,1.04,3.9,1.09,2.25,4.48],
  [-.96,1.08,4.48,.96,2.17,5.55],[-2.88,.94,-5.47,2.88,2.68,.77],
  [-2.68,.97,.77,2.68,2.49,1.57],[-1.97,1.16,1.57,1.97,2.44,2.2],
  [-3.27,1.1,-5.15,3.27,2.35,.41],[-3.81,1.13,-4.97,3.81,2.12,-.4],
  [-4.59,1.19,-4.87,4.59,2.09,-1.23],
  ...[-1,1].map(s=>[s*3.1-.64,1.88,-4.88,s*3.1+.64,3.06,-1.54]),
];
export const shipHit=(x,y,z,r,lift=0)=>ship.some(([x0,y0,z0,x1,y1,z1])=>
  (y==null || y+lift>=y0-r && y<=y1+r) && x>=x0-r && x<=x1+r && z>=z0-r && z<=z1+r);

// Steps below the Kestrel's starboard hatch and the sill at the outer door.
export const stepsHit=(x,z,r)=>x> -2.44-r && x< -1.01+r && z>2.37-r && z<3.97+r;

// The four open aisles between the banquettes lead all the way to the
// window sill. Place the lamps on their actual table radii, clear of the aisles.
const lamps=[],plants=[];
for (let i=0;i<8;i++) {
  const a=i*tau/8;
  const table=a+(i%2 ? tau/8-.48 : .48);
  lamps.push([-1.99*Math.sin(table),1.99*Math.cos(table)]);
  plants.push([-3.99*Math.sin(a+tau/16),3.99*Math.cos(a+tau/16)]);
}

function canStand(area,x,z) {
  if (area==='berth') {
    const {left,right,near,far}=bridgeBounds;
    return x>=left+.6 && x<=right-.6 && z>=near+.44 && z<=far-.55 &&
      !shipHit(x,null,z,.36) && !stepsHit(x,z,.36);
  }
  if (area==='concourse') {
    // Leave clearance for the life-support pack at projecting sills and handles.
    if (Math.abs(x)>hall.width/2-.85 || Math.abs(z)>hall.length/2-.9) return false;
    if (exhibits.some(([cx,cz])=>Math.hypot(x-cx,z-cz)<1.26)) return false;
    if (seats.some(([cx,cz])=>Math.abs(x-cx)<.91 && Math.abs(z-cz)<1.97)) return false;
    return !gardens.some(([cx,cz])=>Math.abs(x-cx)<.93 && Math.abs(z-cz)<1.67);
  }
  const r=Math.hypot(x,z);
  if (r>3.91 || (r>2.09 && Math.min(Math.abs(x),Math.abs(z))>Math.max(.17,r*.18-.31))) return false;
  return !lamps.some(([cx,cz])=>Math.hypot(x-cx,z-cz)<.63) &&
    !plants.some(([cx,cz])=>Math.hypot(x-cx,z-cz)<.6);
}

// Re-engage the boots only over walkable deck, never on a wing or railing.
export function berthAction(x,z) {
  if (!canStand('berth',x,z)) return null;
  if (Math.abs(x-airlockX)<1.55 && z>8.45) return 'concourse';
  return x>=airlockX-.77 && z<4.78 ? 'board' : 'berth';
}

function update(w) {
  const {x,z,area}=w;
  const sill=area==='berth' && Math.abs(x-airlockX)<.87 ? Math.max(0,Math.min(.2,(z-9.91)*1.38)) : 0;
  const height=area==='lounge' ? -1.639 : .006+sill;
  w.frame.makeTranslation(x,height,z).premultiply(areas[area]);
  w.action=null;
  if (area==='berth') {
    const action=berthAction(x,z);
    if (action!=='berth') w.action=action;
  } else if (area==='concourse') {
    if (Math.abs(x)<2.25 && Math.abs(z)>7.96) w.action=z>0 ? 'lounge' : 'berth';
  } else if (Math.hypot(x,z)<=1.3) w.action='concourse';
}

export function initStationWalk(w,area,from) {
  w.frame ??= new Matrix4();
  const returning=area==='berth' ? from==='concourse' : area==='concourse' && from==='lounge';
  const yaw=returning ? Math.PI : 0;
  const x=area==='berth' ? airlockX : 0;
  const z=area==='berth' ? (returning ? 7.6 : 3.2) : area==='concourse' ? (returning ? 7 : -7) : 0;
  Object.assign(w,{area,x,z,yaw,heading:yaw});
  update(w);
  return w;
}

export function moveStationWalk(w,dx,dz) {
  // Split longer steps to keep collisions intact on low frame rates. Testing
  // each axis separately lets a diagonal walk slide along a rail or bench.
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.07));
  let moved=0;
  for (let i=0;i<n;i++) {
    const {x,z,area}=w;
    if (dx && canStand(area,x+dx/n,z)) w.x+=dx/n;
    if (dz && canStand(area,w.x,z+dz/n)) w.z+=dz/n;
    moved+=Math.hypot(w.x-x,w.z-z);
  }
  update(w);
  return moved;
}

// Vertical clearance of a disc in the room, from the highest solid below
// it to the underside of the nearest rib. The camera uses a smaller disc.
function ceiling(area,x,z,r) {
  if (area==='concourse') {
    const d=Math.abs(x)+r;
    if (d>4.25 || Math.abs(z)+r>9.49) return -Infinity;
    // The ceiling ribs turn into the side wall just above the picture rail.
    return Math.min(3.9,4.14-.12*d,4.36-.2*d,5.68-.585*d,6.6-.82*d);
  }
  const d=Math.hypot(x,z)+r;
  return d>4.22 ? -Infinity : Math.min(4.28,4.71-.44*d);
}

function obstacleTop(area,x,z,r) {
  if (area==='concourse') {
    for (const [cx,cz] of exhibits) if (Math.hypot(x-cx,z-cz)<.92+r) return 2.74;
    for (const [cx,cz] of gardens) if (Math.abs(x-cx)<.54+r && Math.abs(z-cz)<1.42+r) return 1.81;
    for (const [cx,cz] of seats) {
      const along=Math.abs(z-cz);
      if (Math.abs(x-cx)<.51+r && along<1.73+r) {
        if (Math.abs(x)+r>4.31) return 1.19;
        return along+r>1.61 ? .95 : .54;
      }
    }
    return 0;
  }
  for (const [cx,cz] of plants) if (Math.hypot(x-cx,z-cz)<.52+r) return 1.46;
  // The banquette armrests stop .183 radians short of each cardinal
  // aisle. Measure to the nearest part of the curved sector, including
  // the round clearance around its ends, so a straight glide fits.
  const a=Math.max(Math.abs(x),Math.abs(z)), b=Math.min(Math.abs(x),Math.abs(z));
  const side=a*Math.sin(.183)-b*Math.cos(.183);
  const along=a*Math.cos(.183)+b*Math.sin(.183);
  const edge=side<=0 ? Math.hypot(x,z) : along;
  const distance=Math.hypot(Math.max(0,side),Math.max(0,2.43-edge,edge-3.59));
  if (distance<r) return .8;
  let top=0;
  for (const [cx,cz] of lamps) {
    const d=Math.hypot(x-cx,z-cz)-r;
    if (d<.115) return .8;
    if (d<.325) top=.49;
  }
  return top;
}

const bodyRadius=.39, bodyHeight=1.8, leanTime=.17;
export function moveStationFloat(w,dx,dy,dz) {
  const {area}=w;
  const yaw=w.heading ?? w.yaw;
  const sx=Math.sin(yaw), sz=Math.cos(yaw);
  // Sample the torso plus the head and feet of a leaning swimmer. Turning
  // alongside a wall shortens the lean instead of shoving the player away.
  let reach=Math.min(.33,Math.max(0,w.speed ?? 0)*leanTime);
  function footHeight(x,y,z) {
    let floor=obstacleTop(area,x,z,bodyRadius);
    let cap=Math.min(1.8,ceiling(area,x,z,bodyRadius)-bodyHeight);
    if (reach>0) {
      for (let k=-1;k<=1;k+=2) {
        const u=x+k*sx*reach, v=z+k*sz*reach;
        cap=Math.min(cap,ceiling(area,u,v,bodyRadius)-bodyHeight);
        floor=Math.max(floor,obstacleTop(area,u,v,bodyRadius));
      }
    }
    return floor>cap ? null : Math.max(floor,Math.min(cap,y));
  }
  w.height ??= 0;
  while (reach>0 && footHeight(w.x,w.height,w.z)!==w.height) reach=Math.max(0,reach-.04);
  w.poseSpeedLimit=reach/leanTime;
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)/.05));
  let moved=0;
  for (let i=0;i<n;i++) {
    const {x,height:y,z}=w;
    w.height=footHeight(x,y+dy/n,z) ?? y;
    const u=x+dx/n, v=z+dz/n;
    if (footHeight(u,w.height,v)===w.height) {
      w.x=u;
      w.z=v;
    } else if (dx && dz) {
      if (footHeight(u,w.height,z)===w.height) w.x=u;
      else if (footHeight(x,w.height,v)===w.height) w.z=v;
    }
    moved+=Math.hypot(w.x-x,w.height-y,w.z-z);
  }
  update(w);
  return moved;
}

function cameraHit(area,x,y,z,lift) {
  if (y<.15) return true;
  // Cover the full vertical sweep while jumping beside the tail fins.
  if (area==='hull') return shipHit(x,y,z,.12,lift) || ladderCameraHit(x,y,z,.12,lift);
  if (area==='berth') return z>10.27 || shipHit(x,y,z,.12) ||
    (z>5.35 && Math.hypot(x,y-portHeight)<1.77) || (stepsHit(x,z,.12) && y<1.19);
  return y+lift>ceiling(area,x,z,.12)-.12 || y<obstacleTop(area,x,z,.12)+.12;
}

function cameraLimit(w,back,pitch,area,focusHeight=1.3,lift=0) {
  const yaw=w.yaw+(w.siteYaw ?? 0);
  const dx=-Math.sin(yaw), dz=-Math.cos(yaw), dy=Math.tan(pitch);
  const count=Math.ceil(back/.075);
  for (let i=1;i<=count;i++) {
    const t=back*i/count;
    if (cameraHit(area,w.x+dx*t,focusHeight+dy*t,w.z+dz*t,lift)) return Math.max(0,t-.13);
  }
  return back;
}

export const stationCameraLimit=(w,back,pitch)=>cameraLimit(w,back,pitch,w.area);
// Retraction can raise the camera from the torso to the eyes. Sweep
// both extremes so the adjusted viewpoint still clears the ceiling.
export const stationFloatCameraLimit=(w,back,pitch,focusHeight,eyeHeight=focusHeight)=>
  cameraLimit(w,back,pitch,w.area,focusHeight,Math.max(0,eyeHeight-focusHeight));
export const hullCameraLimit=(w,back,pitch)=>cameraLimit(w,back,pitch,'hull',1.3,w.height);
