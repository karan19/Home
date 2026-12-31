import { MathUtils } from 'three';
import { onSand } from './islandLayout.js';
import { bayFloor, rockDistance } from './bay.js';
import { labFootprint } from './labPlan.js';
import { coastDistance, midZ } from './planet.js';
import { leaveSkyView } from './streetScale.js';
import { island, launchIsland, marina, ports, nearestX, deckHeight, hullClearance, seaLimit } from './waterfront.js';

const {clamp,lerp,smoothstep,damp}=MathUtils;
const {sin,cos,hypot,abs}=Math;
const tau=Math.PI*2;

// The breath timer is a game mechanic. Keep enough in reserve to finish
// the ascent, even if Dive is still held when the swimmer reaches air.
export const breathSeconds=24;
export const swimView={boom:3.65,pitch:.245};
const maxDive=6;
const floatHeight=1.424;
const maxDepth=bottom=>Math.min(maxDive,Math.max(0,-bottom-1.5));

function newSwim() {
  return {vx:0,vz:0,depth:0,vertical:0,air:breathSeconds,rising:false,
    stroke:0,effort:0,submerged:0,metres:0,crossing:null};
}

// The quick start is the same free walker and boat used on the pier.
export function startSwim(run,underwater=false) {
  const w=newSwim();
  if (underwater) {
    w.depth=2.9;
    w.submerged=1;
  }
  Object.assign(run,swimView,{distance:island.x-6.2,z:island.z-23.5,
    yaw:Math.PI/2,swim:w,elevation:-floatHeight-w.depth});
  return run;
}

// A positive normal points out over the water. Use the same centre-line
// margins as walkingHeight. The covered boathouse and its piles stay solid.
function pierAt(x,z) {
  for (const port of ports) {
    const dx=x-nearestX(port.x,x), dz=z-port.z;
    if (port===marina && dx< -1.55 && dx> -9.6 && dz> -1.64 && dz<7.64) return {blocked:true};
    if (abs(dx)>2.04) continue;
    const out=port.berthZ<0 ? -1 : 1;
    const end=out<0?17.65:7.65;
    const along=out*dz;
    if (along<(out<0 ? 10.44 : -.68) || along>end+.81) continue;
    const tip=along>end && abs(dx)<=1.7;
    if (tip) return {x:x-dx+clamp(dx,-1,1),z:port.z+out*(end-.04),nx:0,nz:out};
    if (along>end) return {blocked:true};
    // The marina's west flank and café sign face away from open water.
    if (dx<0 && out>0 && (port===marina || (dz>2.68 && dz<5.89))) return {blocked:true};
    return {x:x-dx+Math.sign(dx)*1.18,z,nx:Math.sign(dx),nz:0};
  }
}

const openSea=z=>Math.abs(z-midZ)-(seaLimit-midZ);
function clearWater(run,x,z) {
  return !labFootprint(x,z,.24) && openSea(z)<=0 && coastDistance(x,z)>=0 && rockDistance(x,z)>0 &&
    hullClearance(run.boat,x,z)>.51;
}

function beginCrossing(run,x,z,enter,fromBoat=false) {
  leaveSkyView(run);
  const w=run.swim ?? newSwim();
  const from=fromBoat?.45:enter?deckHeight(run.distance,run.z,run.elevation ?? .38):run.elevation;
  const to=enter?Math.max(-floatHeight,bayFloor(x,z)):deckHeight(x,z,.38);
  w.crossing={x0:run.distance,z0:run.z,x,z,from,to,enter,fromBoat,elapsed:0,
    boom:run.boom,pitch:run.pitch,
    duration:enter?(fromBoat?.78:.62):.84};
  w.vx=w.vz=0;
  run.swim=w;
  run.invalidate?.();
}

export function canLeaveBoat(run) {
  const b=run.boat;
  return b.aboard && !b.route && !b.slip;
}

// Disembark on the open side of the hull. The boat stays at anchor,
// including its heading, until the same swimmer gets back aboard.
export function swimFromBoat(run) {
  if (!canLeaveBoat(run)) return false;
  const b=run.boat;
  for (const side of [1,-1]) {
    const along=b.z>seaLimit-.46 && cos(b.heading)<0 ? .45 : -.45;
    const x=b.x+side*2.15*cos(b.heading)+along*sin(b.heading);
    const z=b.z-side*2.15*sin(b.heading)+along*cos(b.heading);
    if (!clearWater(run,x,z) || pierAt(x,z)) continue;
    b.speed=0;
    b.aboard=false;
    b.edge=false;
    run.keys.clear();
    run.showKeys?.(new Set());
    run.distance=b.x-.45*sin(b.heading);
    run.z=b.z-.45*cos(b.heading);
    beginCrossing(run,x,z,true,true);
    // Take the camera just outside the gunwale, looking past the bow.
    run.yaw=Math.PI/2-b.heading+side*.23;
    return true;
  }
  return false;
}

// Called only at the waterfront. A blocked doorway or garden obstacle
// must never turn into a way to dive through land.
export function bayStep(run,x,z,height) {
  if (run.swim?.crossing) return false;
  if (labFootprint(x,z,.24)) return false;
  const dx=x-run.distance, dz=z-run.z;
  const edge=pierAt(x,z);
  if (edge) {
    if (edge.blocked) return false;
    const outward=edge.nx*dx+edge.nz*dz;
    if (!run.swim && outward>1e-7) {
      const tx=edge.x+1.44*edge.nx, tz=edge.z+1.44*edge.nz;
      if (clearWater(run,tx,tz)) beginCrossing(run,tx,tz,true);
    } else if (run.swim && outward< -1e-7 && run.swim.depth<.24) {
      beginCrossing(run,edge.x,edge.z,false);
    }
    return false;
  }
  if (height!=null) {
    run.swim=null;
    run.distance=x;run.z=z;run.elevation=height;
    return true;
  }
  if (!clearWater(run,x,z)) return false;
  if (onSand(x-nearestX(island.x,x),z-island.z)) return false;
  if (!run.swim) {
    run.swim=newSwim();
    run.boom=clamp(run.boom,2.9,4.5);
    run.pitch=clamp(run.pitch,.12,.45);
  }
  run.distance=x;
  run.z=z;
  return true;
}

export function swimVector(w,dx,dz,fast,dt) {
  const pace=fast?2.58:1.56;
  const k=dx || dz?5.4:4.15;
  w.vx=damp(w.vx,pace*dx,k,dt);
  w.vz=damp(w.vz,pace*dz,k,dt);
  if (abs(w.vx)<.006 && !dx) w.vx=0;
  if (abs(w.vz)<.006 && !dz) w.vz=0;
  return [w.vx*dt,w.vz*dt];
}

function transfer(run,dt) {
  const w=run.swim, c=w.crossing;
  c.elapsed+=dt;
  const p=Math.min(1,c.elapsed/c.duration), dropping=c.enter;
  if (dropping) {
    const u=smoothstep(p,0,1);
    run.boom=lerp(c.boom,swimView.boom,u);
    run.pitch=lerp(c.pitch,c.fromBoat?.32:swimView.pitch,u);
  }
  const u=dropping ? smoothstep(p,0,.91) : smoothstep(p,.23,1);
  run.distance=lerp(c.x0,c.x,u);
  run.z=lerp(c.z0,c.z,u);
  const lift=dropping?smoothstep(p,.2,.95):smoothstep(p,.04,.85);
  run.elevation=lerp(c.from,c.to,lift)+(dropping?(c.fromBoat?.44:.21)*sin(Math.PI*p):.08*sin(Math.PI*p));
  const weight=dropping?smoothstep(p,.38,1):1-smoothstep(p,0,.65);
  const heading=Math.atan2(c.x-c.x0,c.z-c.z0);
  if (p>=1) {
    w.crossing=null;
    if (!dropping) {
      run.swim=null;
      run.elevation=.38;
    }
  }
  return {heading,weight,transfer:dropping?p:1-p,drop:run.elevation,
    ledge:!dropping ? {y:c.to-run.elevation,z:hypot(c.x-run.distance,c.z-run.z)-.31} : null};
}

// Depth is measured down from surface trim, independent of bob and roll.
// Approach shallows by following the bottom up. Air recovers only at the surface.
export function advanceSwim(run,dt,moved,t) {
  const w=run.swim;
  const changing=w.crossing ? transfer(run,dt) : null;
  const bottom=bayFloor(run.distance,run.z);
  const weight=changing?.weight ?? smoothstep(-bottom,.74,1.39);
  const limit=changing ? 0 : maxDepth(bottom);
  const up=run.keys.has(' '), down=run.keys.has('c');
  const rising=up || w.rising;
  const effort=dt ? clamp(moved/dt/1.56,0,1.65) : w.effort;
  w.effort=damp(w.effort,effort,6.2,dt);
  w.vertical=damp(w.vertical,rising ? -2.15 : down ? 1.7 : 0,6.5,dt);
  w.depth=clamp(w.depth+dt*w.vertical,0,limit);
  if (w.depth===0 && w.vertical<=0 || w.depth===limit && w.vertical>0) w.vertical=0;
  if (!down && w.depth<.3) {
    w.depth=Math.max(0,w.depth-dt*1.31);
    if (!w.depth) w.vertical=0;
  }
  if (w.depth>.24) {
    w.air=Math.max(0,w.air-dt*(1+.28*Math.max(0,w.effort-1)));
    if (w.air<1.7+w.depth*.74) w.rising=true;
  } else if (!w.depth) {
    w.air=Math.min(breathSeconds,w.air+dt*5);
    if (w.air>8 && !down) w.rising=false;
  }
  w.submerged=smoothstep(w.depth,.08,.77);
  w.stroke+=dt*(.49+.26*w.effort+.065*abs(w.vertical));
  w.metres+=moved;
  const phase=tau*w.stroke;
  const bob=.026*sin(2.45*t)+.012*sin(3.91*t)+.022*sin(phase*2+.4);
  const drop=changing?.drop ?? Math.max(bottom,-floatHeight)-w.depth+weight*bob*(1-w.submerged);
  if (run.swim && !changing) run.elevation=drop;
  // Snapshot motion for the pose, wake, camera and sound to share a stroke.
  return {drop,weight,depth:w.depth,submerged:w.submerged,stroke:w.stroke,vertical:w.vertical,
    effort:w.effort,metres:w.metres,air:w.air,rising:w.rising,
    heading:changing?.heading,transfer:changing?.transfer,ledge:changing?.ledge,limit};
}

const directions=['↑','↗','→','↘','↓','↙','←','↖'];
export function swimLabel(run) {
  const {swim:w,boat,distance:x,z}=run;
  if (openSea(z)>=-.45) return 'Open sea limit · Turn back';
  if (w.rising && w.depth>.1) return 'Returning to the surface';
  if (w.crossing) return w.crossing.enter?'Entering the water':'Climbing out';
  if (run.keys.has('c') && run.motion?.water?.limit<.3) return 'Shallow water · Swim farther out';
  if (w.depth>.24) return w.depth.toFixed(1)+' m deep · '+Math.ceil(w.air)+' s of air';
  let label='Boat',dx=nearestX(boat.x,x)-x,dz=boat.z-z;
  if (z<midZ) {
    label='North shore';dx=0;dz=coastDistance(x,z);
  } else if (boat.moored) {
    for (const port of ports) {
      const u=nearestX(port.x,x)-x,v=port.z+port.berthZ-z;
      if (hypot(dx,dz)<=Math.max(4,hypot(u,v))) continue;
      label=port===island?'Beach pier':port===launchIsland?'Launch pier':port.name;
      dx=u;dz=v;
    }
  }
  const direction=MathUtils.euclideanModulo(Math.round(8*(Math.atan2(dz,dx)-run.yaw)/tau),8);
  return directions[direction]+' '+label+' · '+Math.round(hypot(dx,dz))+' m';
}
