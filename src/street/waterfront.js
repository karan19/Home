import { MathUtils } from 'three';
import { road } from './plan.js';
import { coastalFloor } from './coastalWalk.js';
import { pathStart, pathHeight, mainland, marina, nearestX, shore, ports, labPier, labSite } from './piers.js';
import { labFloor, labLabel } from './labPlan.js';
import { leaveSkyView, walkingRadius, walkView } from './streetScale.js';
import { beachFloor, islandFloors } from './beachPlan.js';
import { island, islandRadius, launchIsland, launchRadius, onLaunchLand, stretch } from './islandLayout.js';
import { launchFloor } from './launchShore.js';
import { launchAccess, nearShuttle, pad } from './shuttleFlight.js';
import { blocked, solid } from './walkBounds.js';

const {clamp} = MathUtils;
export { island, launchIsland, pathStart, pathHeight, mainland, marina, nearestX, shore, ports };
const out=port=>Math.sign(port.berthZ);
const headingOut=port=>out(port)<0 ? Math.PI : 0;
const berthZ=port=>port.z+port.berthZ;
const berth=(port,x)=>({x:nearestX(port.x+port.berthX,x),z:berthZ(port),heading:headingOut(port)});
const distanceTo=(run,port)=>Math.hypot(run.distance-nearestX(port.x+port.berthX,run.distance),run.z-berthZ(port));
const onPort=(port,x,z)=>{
  const reach=port===island ? islandRadius*stretch : port===launchIsland ? launchRadius+1 : port===marina && x<nearestX(port.x,x)?9.3:4;
  return z>=port.z+(out(port)<0 ? -18 : -4) && Math.abs(x-nearestX(port.x,x))<=reach;
};

export function createBoat(port=marina) {
  return {...berth(port,port.x), speed:0, moored:port, aboard:false, slip:null, route:null,edge:false};
}

// The covered slip has a U-shaped pontoon. The walk behind the transom
// joins both side decks, leaving the locker, posts and front wall solid.
const boathouse=[
  solid(-8.49,2.9,.493,2.12,.77),solid(-8.85,2.9,.21,7.8,3),
  solid(-5.55,-.9,6.8,.27,3),
  ...[-1,1].flatMap(s=>[
    solid(-5.55+s*2.63,6.7,1.47,.19,3),
    ...[1.42,3.6,5.8].map(z=>solid(-5.55+s*1.8,z,.29,.25,.34)),
  ]),
];
function onPontoon(x,z) {
  if (x< -8.65 || x>=-1.22 || z<-.48 || z>6.55) return false;
  if (z>.2 && Math.abs(x+5.55)<2.1) return false;
  return !blocked(boathouse,x,0,z,x< -5.55?.22:.36);
}

function waterfrontFloor(x,z,previous) {
  if (z<=pathStart) return z>=road.near-2.5?0:null;
  if (Math.hypot(x-nearestX(pad.x,x),z-pad.z)<=pad.radius) return launchAccess(x,z) ? pad.y : null;
  const lx=x-nearestX(launchIsland.x,x),lz=z-launchIsland.z;
  if (Math.abs(lx)<14 && Math.abs(lz)<18 && onLaunchLand(lx,lz)) return launchFloor(lx,lz);
  for (const port of mainland) {
    const dx=x-nearestX(port.x,x), dz=z-port.z;
    if (Math.abs(dx)<=1.22 && dz<=7.65) return pathHeight(z);
    if (port===marina && onPontoon(dx,dz)) return .38;
  }
  return beachFloor(x-nearestX(island.x,x),z-island.z,previous);
}

// A path is only one kind of walkable surface. Include the terrain,
// garden, buildings and actual room heights in the movement query.
export const onFootpath=(x,z)=>{
  const y=labFloor(x,z);
  return y===undefined ? waterfrontFloor(x,z)!=null : y!=null;
};
export function walkingHeight(x,z,previous,layout) {
  if (z>=pathStart && Math.abs(x-nearestX(labSite.x,x))<=labSite.halfWidth) {
    const y=labFloor(x,z,previous);
    if(y!==undefined) return y;
  }
  return (z>pathStart ? waterfrontFloor(x,z,previous) : null) ?? coastalFloor(x,z,previous,layout);
}

export function deckHeight(x,z,elevation) {
  // Each pier and its island lie on their own rigid tangent plane.
  if(z>=labPier.z && Math.abs(x-nearestX(labPier.x,x))<=1.4)
    return elevation+((z-labSite.z)**2+(x-nearestX(labSite.x,x))**2)/(2*walkingRadius);
  const port=ports.find(p=>onPort(p,x,z));
  if (!port) return elevation ?? pathHeight(z);
  return elevation+((z-port.z)**2+(x-nearestX(port.x,x))**2)/(2*walkingRadius);
}

export function landAt(run,port=marina,visiting=false) {
  leaveSkyView(run);
  const boat=run.boat;
  const x=nearestX(port.x,run.distance);
  Object.assign(boat,createBoat(port),{x:x+port.berthX});
  const yaw=visiting ? -2.8 : -out(port)*Math.PI/2;
  const landing=port===marina ? (visiting ? -2.9 : -1.05) : .45;
  Object.assign(run,walkView,{distance:x+landing,z:berthZ(port),elevation:.38,swim:null,
    yaw, pitch:visiting ? .22 : out(port)<0 ? .13 : .3, boom:visiting ? 11.8 : 5.3});
  run.keys.clear();
  run.showKeys?.(new Set());
  if (run.motion) run.motion={...run.motion,heading:Math.PI/2-yaw,speed:0};
  run.invalidate?.();
  return run;
}

export function nearbyPort(run) {
  const {boat}=run;
  if (run.swim) return;
  if (boat.aboard) return ports.find(port=>distanceTo(run,port)<8.4);
  const port=boat.moored;
  if (!port) return;
  const dx=run.distance-nearestX(port.x,run.distance);
  if (port===marina) {
    if ((dx>=-3.41 && dx<=1.22 && run.z>=port.z+1 && run.z<=port.z+7.65) ||
        (dx< -3.41 && onPontoon(dx,run.z-port.z))) return port;
  } else if (Math.abs(run.z-berthZ(port))<=3 && Math.abs(dx)<=1.25) return port;
}

// Signed clearance in the hull frame, including at the longitude seam.
export function hullClearance(boat,x,z) {
  const dx=x-nearestX(boat.x,x), dz=z-boat.z;
  const c=Math.cos(boat.heading), s=Math.sin(boat.heading);
  const along=dx*s+dz*c;
  const width=1.02-.48*MathUtils.smoothstep(along,1.08,2.72);
  return Math.hypot(Math.max(0,Math.abs(c*dx-s*dz)-width),Math.max(0,Math.abs(along)-2.72));
}

export const canReboard=run=>!!run.swim && !run.swim.crossing && run.swim.depth<.22 &&
  hullClearance(run.boat,run.distance,run.z)<1.48;

export function interactBoat(run) {
  const port=nearbyPort(run);
  if (!port && !canReboard(run)) return;
  leaveSkyView(run);
  const {boat}=run;
  if (boat.aboard) {
    if (boat.slip===port && distanceTo(run,port)<.6) landAt(run,port);
    else sailTo(run,port);
    return;
  }
  const slip=boat.moored;
  Object.assign(boat,{x:nearestX(boat.x,run.distance),aboard:true,slip,moored:null});
  Object.assign(run,{distance:boat.x,z:boat.z,yaw:Math.PI/2-boat.heading,pitch:.39,boom:8,swim:null});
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
  const lab=labLabel(run);
  if(lab) return lab;
  if (onPort(launchIsland,run.distance,run.z)) return launchIsland.name;
  if (onPort(island,run.distance,run.z)) {
    if (run.elevation>=islandFloors[1]) return 'Beach house · Upstairs';
    if (run.elevation>=islandFloors[0]) return 'Beach house';
    return island.name;
  }
  if (nearbyPort(run)===marina) return marina.name;
  for (const port of mainland) {
    if (Math.abs(run.distance-nearestX(port.x,run.distance))<1.3 && run.z>pathStart-.5) {
      const remaining=Math.round(berthZ(port)-run.z);
      if (remaining>3) return port.name+' · '+remaining+' m';
      return port===boat.moored ? port.name : boat.moored ? 'Boat at '+boat.moored.name : 'Boat at anchor';
    }
  }
}

// Reserve a turning circle for the entire hull. The final metres into
// each narrow berth are a straight, guided approach beside the pier.
export const seaLimit=124;
const reefs=[
  {port:island,rx:islandRadius*stretch+3.5,rz:islandRadius+3.5},
  {port:launchIsland,rx:launchRadius+3.5,rz:launchRadius+3.5},
];
const structures=[
  [marina,-12.35,0,-4,10.15],
  [labSite,-labSite.halfWidth-3.35,labSite.halfWidth+3.35,-labSite.halfDepth-3.35,labSite.halfDepth+3.35],
  [labSite,-5.1,5.1,-18,-labSite.halfDepth],
  [labPier,-4.45,4.45,0,10.85],
  ...mainland.map(p=>[p,-4.45,4.45,-4,10.85]),
  ...reefs.map(({port})=>[port,-4.45,4.45,-20.85,0]),
];
export function openWater(x,z) {
  if (z>seaLimit || z<shore(x)+3.25) return false;
  return clearStructures(x,z,0,0);
}

// Clip the entire segment to each pier's width, then check the depth
// over that interval. Sampling just the endpoints can miss corners.
function clearStructures(x,z,dx,dz) {
  const middle=x+dx/2;
  // Test the whole leg against each island in its own scaled unit circle.
  for (const {port,rx,rz} of reefs) {
    const ix=(nearestX(port.x,middle)-x)/rx, iz=(port.z-z)/rz;
    const vx=dx/rx, vz=dz/rz;
    const t=clamp((ix*vx+iz*vz)/(vx*vx+vz*vz || 1),0,1);
    if ((ix-vx*t)**2+(iz-vz*t)**2<1) return false;
  }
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

// Find a short line of sight route around the islands and their piers.
// Work in unrolled metres so a crossing of the lap boundary has no jump.
function course(start,end) {
  if (clearLine(start,end)) return [end];
  const nodes=[start,end];
  function waypoint(x,z) {
    if (openWater(x,z)) nodes.push({x,z});
  }
  waypoint(start.x,64);
  waypoint(end.x,64);
  // Put a tangent point off each seaward corner of the lab and its pier.
  const lab=nearestX(labSite.x,(start.x+end.x)/2);
  for(const side of [-1,1]) {
    waypoint(lab+side*(labSite.halfWidth+3.85),labPier.z+3.85);
    waypoint(lab+side*4.95,labPier.z+11.35);
  }
  for (const {port,rx,rz} of reefs) {
    const cx=nearestX(port.x,(start.x+end.x)/2);
    for (let i=0;i<16;i++) {
      const a=i*Math.PI/8;
      waypoint(cx+(rx+1.5)*Math.cos(a),port.z+(rz+1.5)*Math.sin(a));
    }
    for (const dx of [-5,5]) waypoint(cx+dx,approach(port,cx).z);
  }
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
    if (slip) boat.heading=headingOut(slip);
    const turn=slip ? 0 : steer*dt*1.37;
    boat.heading+=turn;
    run.yaw-=turn;
    const drive=slip && steer && !throttle ? 1 : throttle;
    let speed=drive>0 ? 9 : drive<0 ? -3.4 : 0;
    // The launch pier faces a narrow channel. Slow to a turning speed
    // before clearing the slip so the bow can swing clear of the coast.
    if (speed>0 && Math.abs(boat.x-nearestX(launchIsland.x,boat.x))<8) {
      const remaining=boat.z-(berthZ(launchIsland)-launchIsland.launch);
      speed=Math.min(speed,Math.sqrt(1.25**2+2*5*Math.max(0,remaining-.2)));
    }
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
