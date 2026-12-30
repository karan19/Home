import { MathUtils } from 'three';
import { addresses } from './addresses.js';
import { coastAt, lapLength, midZ } from './planet.js';
import { road } from './plan.js';
import { leaveSkyView, walkingRadius, walkView } from './streetScale.js';
import { beachFloor, islandFloors } from './beachPlan.js';
import { island, islandRadius, stretch } from './islandLayout.js';
import { launchAccess, nearShuttle, pad } from './shuttleFlight.js';

const {clamp} = MathUtils;
export const pathStart=road.far+2.5;
export const nearestX=(x,viewer)=>x+lapLength*Math.round((viewer-x)/lapLength);
const shore=x=>midZ+coastAt(x,1);
// Each mooring is measured from its own pier. Leave a straight run long
// enough for the outboard to clear the roof before the helm turns.
export const marina={id:'marina',name:'Marina',x:addresses.home,z:shore(addresses.home),
  berthX:-5.55,berthZ:3.6,launch:8};
const cafe={id:'cafe',name:'Café pier',x:addresses.cafe,z:shore(addresses.cafe),
  berthX:2.8,berthZ:5.6,launch:6};
export { island };
export const mainland=[marina,cafe];
export const ports=[marina,island,cafe];
const out=port=>port===island ? -1 : 1;
const berthZ=port=>port.z+port.berthZ;
const berth=(port,x)=>({x:nearestX(port.x+port.berthX,x),z:berthZ(port),heading:port===island ? Math.PI : 0});
const distanceTo=(run,port)=>Math.hypot(run.distance-nearestX(port.x+port.berthX,run.distance),run.z-berthZ(port));

export function createBoat(port=marina) {
  return {...berth(port,port.x), speed:0, moored:port, aboard:false, slip:null, route:null,edge:false};
}

// The walkway rises gently from the sidewalk to the pier's timber deck.
export const pathHeight=z=>.38*MathUtils.smoothstep(z,pathStart,pathStart+9);
export function walkingHeight(x,z,previous) {
  if (z<=pathStart-.32) return 0;
  if (Math.hypot(x-nearestX(pad.x,x),z-pad.z)<=pad.radius) return launchAccess(x,z) ? pad.y : null;
  for (const port of mainland) {
    const dx=x-nearestX(port.x,x), dz=z-port.z;
    if (Math.abs(dx)<=1.22 && dz<=7.65) return pathHeight(z);
    if (port===marina && dx>=-3.25 && dx<0 && dz>=1.4 && dz<=5.8) return .38;
  }
  return beachFloor(x-nearestX(island.x,x),z-island.z,previous);
}

export const onFootpath=(x,z)=>walkingHeight(x,z)!=null;

export function deckHeight(x,z,elevation) {
  // Both the beach and the pad are on the same rigid island tangent.
  const port=z>island.z-19 ? island : mainland.find(p=>Math.abs(x-nearestX(p.x,x))<islandRadius);
  if (!port || (port!==island && z<port.z-4)) return pathHeight(z);
  return elevation+((z-port.z)**2+(x-nearestX(port.x,x))**2)/(2*walkingRadius);
}

export function landAt(run,port=marina,visiting=false) {
  leaveSkyView(run);
  const boat=run.boat;
  const x=nearestX(port.x,run.distance);
  Object.assign(boat,createBoat(port),{x:x+port.berthX});
  const yaw=visiting ? -2.8 : -out(port)*Math.PI/2;
  const landing=port===marina ? (visiting ? -2.9 : -1.05) : .45;
  Object.assign(run,walkView,{distance:x+landing,z:berthZ(port),elevation:.38,
    yaw, pitch:visiting ? .22 : port===island ? .13 : .3, boom:visiting ? 11.8 : 5.3});
  run.keys.clear();
  run.showKeys?.(new Set());
  if (run.motion) run.motion={...run.motion,heading:Math.PI/2-yaw,speed:0};
  run.invalidate?.();
  return run;
}

export function nearbyPort(run) {
  const {boat}=run;
  if (boat.aboard) return ports.find(port=>distanceTo(run,port)<8.4);
  const port=boat.moored;
  if (!port) return;
  const dx=run.distance-nearestX(port.x,run.distance);
  if (port===marina) {
    if (dx>=-3.26 && dx<=1.22 && run.z>=port.z+1 && run.z<=port.z+7.65) return port;
  } else if (Math.abs(run.z-berthZ(port))<=3 && Math.abs(dx)<=1.25) return port;
}

export function interactBoat(run) {
  const port=nearbyPort(run);
  if (!port) return;
  leaveSkyView(run);
  const {boat}=run;
  if (boat.aboard) {
    if (boat.slip===port && distanceTo(run,port)<.6) landAt(run,port);
    else sailTo(run,port);
    return;
  }
  Object.assign(boat,berth(port,run.distance),{aboard:true,slip:port,moored:null});
  Object.assign(run,{distance:boat.x,z:boat.z,yaw:Math.PI/2-boat.heading,pitch:.39,boom:8});
  run.keys.clear();
  run.showKeys?.(new Set());
  run.invalidate?.();
}

export function waterLabel(run) {
  const {boat}=run;
  if (boat.aboard) {
    const port=boat.route?.port ?? ports.reduce((a,b)=>distanceTo(run,a)<distanceTo(run,b) ? a : b);
    const d=Math.round(distanceTo(run,port));
    if (boat.edge) return 'Open sea limit · Turn back';
    return port.name+(d>1 ? ' · '+d+' m' : '');
  }
  if (nearShuttle(run)) return 'Kestrel 19 · Launch pad';
  if (run.z>island.z-19) {
    if (run.elevation>=islandFloors[2]) return 'Beach house · Roof terrace';
    if (run.elevation>=islandFloors[1]) return 'Beach house · Upstairs';
    if (run.elevation>=islandFloors[0]) return 'Beach house';
    return island.name;
  }
  if (nearbyPort(run)===marina) return marina.name;
  for (const port of mainland) {
    if (Math.abs(run.distance-nearestX(port.x,run.distance))<1.3 && run.z>pathStart-.5) {
      const remaining=Math.round(berthZ(port)-run.z);
      if (remaining>3) return port.name+' · '+remaining+' m';
      return port===boat.moored ? port.name : 'Boat at '+boat.moored.name;
    }
  }
}

// Reserve a turning circle for the entire hull. The final metres into
// each narrow berth are a straight, guided approach beside the pier.
const seaLimit=124;
const reefX=islandRadius*stretch+3.5, reefZ=islandRadius+3.5;
const structures=[
  [marina,-12.35,0,-4,10.15],
  ...mainland.map(p=>[p,-4.45,4.45,-4,10.85]),
  [island,-4.45,4.45,-20.85,0],
];
export function openWater(x,z) {
  if (z>seaLimit || z<shore(x)+3.25) return false;
  return clearStructures(x,z,0,0);
}

// Clip the entire segment to each pier's width, then check the depth
// over that interval. Sampling just the endpoints can miss corners.
function clearStructures(x,z,dx,dz) {
  const middle=x+dx/2;
  // Test the complete leg in a unit circle scaled to the new shoreline.
  const ix=(nearestX(island.x,middle)-x)/reefX, iz=(island.z-z)/reefZ;
  const vx=dx/reefX, vz=dz/reefZ;
  const t=clamp((ix*vx+iz*vz)/(vx*vx+vz*vz || 1),0,1);
  if ((ix-vx*t)**2+(iz-vz*t)**2<1) return false;
  for (const [port,left,right,near,far] of structures) {
    const offset=x-nearestX(port.x,middle);
    if (Math.min(offset,offset+dx)>right || Math.max(offset,offset+dx)<left) continue;
    const a=dx ? clamp(((dx>0?left:right)-offset)/dx,0,1) : 0;
    const b=dx ? clamp(((dx>0?right:left)-offset)/dx,0,1) : 1;
    const za=z-port.z+a*dz, zb=z-port.z+b*dz;
    if (Math.min(za,zb)<=far && Math.max(za,zb)>=near) return false;
  }
  return true;
}

function clearLine(a,b) {
  const dx=b.x-a.x, dz=b.z-a.z;
  if (!clearStructures(a.x,a.z,dx,dz)) return false;
  if (Math.min(a.z,b.z)>61) return true;
  const n=Math.ceil(Math.hypot(dx,dz)/.4);
  for(let i=1;i<n;i++) {
    if (a.z+dz*i/n<shore(a.x+dx*i/n)+3.26) return false;
  }
  return true;
}

function approach(port,x) {
  const p=berth(port,x);
  return {x:p.x,z:p.z+port.launch*out(port)};
}

// Find a short line of sight route around the island or a projecting pier.
// Work in unrolled metres so a crossing of the lap boundary has no jump.
function course(start,end) {
  if (clearLine(start,end)) return [end];
  const nodes=[start,end,{x:start.x,z:64},{x:end.x,z:64}];
  const cx=nearestX(island.x,(start.x+end.x)/2);
  for (let i=0;i<16;i++) {
    const a=i*Math.PI/8;
    const x=cx+(reefX+1.5)*Math.cos(a), z=island.z+(reefZ+1.5)*Math.sin(a);
    if (openWater(x,z)) nodes.push({x,z});
  }
  for (const dx of [-5,5]) nodes.push({x:cx+dx,z:approach(island,cx).z});
  const costs=nodes.map(()=>Infinity), from=[], seen=new Set();
  costs[0]=0;
  while (true) {
    let i=-1;
    for (let j=0;j<nodes.length;j++) {
      if (!seen.has(j) && costs[j]<(i===-1?Infinity:costs[i])) i=j;
    }
    if (i===-1) return null;
    if (i===1) break;
    seen.add(i);
    const a=nodes[i];
    nodes.forEach((b,j)=>{
      if (seen.has(j)) return;
      const cost=costs[i]+Math.hypot(b.x-a.x,b.z-a.z);
      if (cost<costs[j] && clearLine(a,b)) {
        costs[j]=cost;
        from[j]=i;
      }
    });
  }
  const points=[];
  for (let i=1;i!==0;i=from[i]) points.unshift(nodes[i]);
  return points;
}

export function sailTo(run,port) {
  const {boat}=run;
  if (!boat.aboard) return;
  leaveSkyView(run);
  const exit=boat.slip && approach(boat.slip,boat.x);
  const entry=approach(port,boat.x);
  const points=course(exit ?? boat,entry);
  if (!points) return;
  if (exit && boat.slip!==port) points.unshift(exit);
  if (boat.slip===port) points.length=0;
  points.push({...berth(port,entry.x),dock:true});
  run.keys.clear();
  run.showKeys?.(new Set());
  boat.route={port,points};
  boat.edge=false;
  run.invalidate?.();
}

function autopilot(run,dt) {
  const {boat}=run;
  const {points,port}=boat.route;
  const point=points[0];
  const dx=point.x-boat.x, dz=point.z-boat.z;
  const d=Math.hypot(dx,dz);
  // Back in, so the bow stays pointed out on arrival. Keep the camera
  // looking along the line of travel while the launch turns in open water.
  const courseAngle=Math.atan2(dx,dz);
  const heading=point.dock ? point.heading : courseAngle;
  const diff=heading-boat.heading;
  const turn=Math.atan2(Math.sin(diff),Math.cos(diff));
  const rotation=clamp(turn,-dt*1.85,dt*1.85);
  boat.heading+=rotation;
  const look=Math.PI/2-courseAngle-run.yaw;
  run.yaw+=clamp(Math.atan2(Math.sin(look),Math.cos(look)),-dt*1.85,dt*1.85);
  const aligned=Math.abs(turn)<.05;
  if (point.dock && aligned) boat.slip=port;
  const limit=point.dock ? 3.4 : 9;
  const target=aligned ? Math.min(limit,Math.sqrt(10*d))*(point.dock ? -1 : 1) : 0;
  boat.speed+=clamp(target-boat.speed,-dt*6,dt*6);
  const step=aligned ? clamp(dt*boat.speed*(point.dock ? -1 : 1),0,d) : 0;
  if (d<=step+.005) {
    boat.x=point.x;
    boat.z=point.z;
    points.shift();
    boat.speed=0;
    boat.slip=null;
    if (point.dock) landAt(run,port);
  } else {
    boat.x+=step*dx/d;
    boat.z+=step*dz/d;
  }
}

export function takeWheel(run) {
  run.boat.route=null;
  run.yaw=Math.PI/2-run.boat.heading;
  run.invalidate?.();
}

export function advanceBoat(run,dt) {
  const {boat,keys}=run;
  const throttle=Number(keys.has('w'))-Number(keys.has('s'));
  const steer=Number(keys.has('a'))-Number(keys.has('d'));
  if (boat.route && (throttle || steer)) takeWheel(run);
  if (boat.route) autopilot(run,dt);
  else {
    const {slip}=boat;
    if (slip) boat.heading=slip===island ? Math.PI : 0;
    const turn=slip ? 0 : steer*dt*1.37;
    boat.heading+=turn;
    run.yaw-=turn;
    const drive=slip && steer && !throttle ? 1 : throttle;
    const speed=drive>0 ? 9 : drive<0 ? -3.4 : 0;
    const change=dt*(speed*boat.speed<0 ? 9 : drive ? 5.5 : 4.5);
    boat.speed+=clamp(speed-boat.speed,-change,change);
    const x=boat.x+Math.sin(boat.heading)*dt*boat.speed;
    const z=boat.z+Math.cos(boat.heading)*dt*boat.speed;
    boat.edge=z>seaLimit-1;
    if (slip) {
      const travel=(z-berthZ(slip))*out(slip);
      if (travel<0) boat.speed=0;
      boat.z=berthZ(slip)+out(slip)*Math.max(0,travel);
      if (travel>=slip.launch) boat.slip=null;
    } else if (openWater(x,z)) {
      boat.x=x;
      boat.z=z;
    } else boat.speed=0;
  }
  if (boat.aboard) {
    run.distance=boat.x;
    run.z=boat.z;
  }
}
