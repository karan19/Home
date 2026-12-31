import { MathUtils, Vector3 } from 'three';
import { nearestAddress, spacing, wrappedX } from './addresses.js';
import { buildingLots, nearbyLot } from './buildingLots.js';
import { homeLayout, homeFloor } from './homeWalk.js';
import { blocked, clearance, solid } from './walkBounds.js';
import { shops, shopFloor } from './shopWalk.js';
import { coastDistance, landscapeHeight, lapLength, midZ } from './planet.js';
import { pavementY, places, road } from './plan.js';
import { planting } from './planting.js';
import { mainland, marina, nearestX, pathHeight, pathStart } from './piers.js';

const {abs}=Math;
const {smoothstep,euclideanModulo}=MathUtils;
const rows=40,width=lapLength/rows;
const trunks=planting(true).roots;
const sectors=Array.from({length:rows},(_,i)=>{
  const middle=(i+.5)*width;
  return trunks.filter(([x])=>abs(middle-nearestX(x,middle))<width/2+18)
    .map(([x,,z,w])=>({x,z,r:.034*w+.28}));
});
const nearTrees=x=>sectors[euclideanModulo(Math.floor(x/width),rows)];
const hedges={
  home:[solid(-5,7.74,4.7,.48,.75),solid(3.55,7.74,4.25,.48,.75)],
  cafe:[solid(0,-5,15,.48,.75)],gym:[solid(0,30.6,12,.48,.75)],office:[solid(-.2,32.55,14,.48,.75)],
};
const addresses=['home','cafe','office','gym'];
const lots=buildingLots(true);
const northEdge=road.near-2.5;
const closest=x=>addresses[euclideanModulo(Math.round(x/spacing),4)];

// Only one building can be within reach. Project both the walker and
// the camera into that same building's coordinate system on every lap.
function lotAt(x,z,reach=0) {
  const id=closest(x), lot=lots[id];
  if (abs(lot.middle-z)>lot.length/2+reach || abs(x-nearestX(lot.streetCenter,x))>lot.width/2+reach) return;
  return id;
}

export function walkLayout(offsets,showRoof=true,cutaway=null) {
  const rooms={...shops};
  for (const [id,room] of Object.entries(rooms)) {
    if (cutaway==='all' || cutaway===id) rooms[id]={...room,boxes:room.interior};
  }
  return {home:homeLayout(offsets,showRoof,false,cutaway!=='home' && cutaway!=='all'),rooms};
}
const normal=walkLayout();

// If a façade is switched back on around the resident, move just clear
// of the pane. Never relocate a walker already on unobstructed floor.
export function syncWalkLayout(run,layout) {
  if (run.layout===layout) return;
  const {distance:x,z,elevation=0,layout:old}=run;
  run.layout=layout;
  if (!old || run.drive || run.swim || run.boat.aboard || !lotAt(x,z,1) ||
      coastalFloor(x,z,elevation,layout)!=null || coastalFloor(x,z,elevation,old)==null) return;
  for(let i=1;i<=30;i++) for(let j=0;j<16;j++) {
    const a=j*Math.PI/8;
    const u=x+.05*i*Math.cos(a),v=z+.05*i*Math.sin(a);
    const y=coastalFloor(u,v,elevation,layout);
    if (y!=null) {
      Object.assign(run,{distance:u,z:v,elevation:y});
      return;
    }
  }
}

export function coastalFloor(x,z,previous=0,{home,rooms}=normal) {
  if (abs(z-midZ)>29 && coastDistance(x,z)>0) return null;
  if (z>northEdge+.6 && z<pathStart-.68) return 0;
  const id=lotAt(x,z,2.15);
  if (id) {
    const u=x-nearestAddress(id,x),shop=rooms[id];
    if (blocked(hedges[id],u,0,z,.235)) return null;
    if (!shop) {
      if (lotAt(x,z,.08)) return homeFloor(u,z,previous,home);
    } else {
      const floor=shopFloor(shop,u*shop.sign,(z-shop.z)*shop.sign);
      if (floor!==undefined) return floor;
    }
  }
  for (const tree of nearTrees(x)) {
    if (abs(z-tree.z)>tree.r) continue;
    if ((x-nearestX(tree.x,x))**2+(z-tree.z)**2<tree.r*tree.r) return null;
  }
  if (z>=pathStart-.1) for (const port of mainland) {
    const dx=x-nearestX(port.x,x);
    if (port===marina && dx< -1.22 && dx> -9.6 && z>port.z-1.65) return null;
    if (abs(dx-2.28)<.42 && abs(z-pathStart-1.8)<.43) return null;
    if (abs(dx)<1.93) {
      // Step between the lamps, over the low timber lip.
      const lamp=(z-pathStart-.35)/3.9;
      if (abs(dx)>1.16 && abs(lamp-Math.round(lamp))*3.9<.36 && pathStart+.35+Math.round(lamp)*3.9<port.z-4.8) return null;
      return pathHeight(z)*(1-smoothstep(abs(dx),1.37,1.93));
    }
  }
  return landscapeHeight(x,z,.48);
}

const point=new Vector3();
export function lotFrame(x,z,height) {
  const id=lotAt(x,z);
  if (!id) return;
  const at=wrappedX(x), lot=nearbyLot(id,at);
  point.set(at,pavementY+height,z).applyMatrix4(lot.pathMatrix);
  const up=lot.up;
  return {x:point.x,y:point.y-pavementY,z:point.z,angle:Math.atan2(-up.x,up.y),latitude:Math.asin(up.z)};
}

export function locationLabel(run) {
  const {distance:x,z,elevation=0}=run;
  if (run.boat.aboard) return;
  const id=lotAt(x,z);
  if (id) {
    if (id!=='home') return places[id].label;
    if (elevation>5.9) return 'Home · Loft';
    if (elevation>3.54) return 'Home · Loft stairs';
    if (elevation>3.05) return z>3.8?'Home · Balcony':'Home · Second floor';
    if (elevation>.54) return 'Home · Stairs';
    return elevation>.25?'Home · Ground floor':'Home · Garden';
  }
  if (z<northEdge) return z<0?'North shore':'North meadow';
  if (z>pathStart && coastDistance(x,z)<=0) return z>35?'South shore':'South meadow';
}

// A follow camera should slip in front of a tree instead of passing
// through its trunk. Check the actual floor slabs and room walls too.
export function coastView(run,pitch,reach,aim) {
  const {distance:x,z,yaw,layout=normal,elevation=0}=run;
  const dx=Math.cos(yaw),dz=Math.sin(yaw);
  let back=reach;
  for (const tree of nearTrees(x)) {
    const u=x-nearestX(tree.x,x),v=z-tree.z;
    const along=u*dx+v*dz,lateral=abs(u*dz-v*dx);
    if (along<=0 || along>=back+1 || lateral>tree.r+.17) continue;
    const limit=Math.max(.065,along-tree.r-.1);
    back=MathUtils.lerp(Math.min(back,limit),back,smoothstep(lateral,tree.r-.08,tree.r+.17));
  }
  const id=lotAt(x,z,back+1);
  if (!id) return back;
  const u=x-nearestAddress(id,x),shop=layout.rooms[id];
  const height=elevation+(run.motion?.stairs?.lift ?? 0);
  if (!shop) return clearance(layout.home.camera,u,pavementY+height+aim,z,yaw,pitch,back);
  const {boxes,sign,lift}=shop;
  return clearance(boxes,sign*u,elevation-lift+aim,sign*(z-shop.z),yaw+(sign<0?Math.PI:0),pitch,back);
}
