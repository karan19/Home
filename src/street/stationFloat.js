import { MathUtils } from 'three';
import { moveStationFloat } from './stationWalk.js';

const {clamp,damp}=MathUtils;
export const glideSpeed=1.85, verticalSpeed=1.1;

export function initStationFloat(w,panorama=false) {
  // Enter the panorama exactly at the old viewing height. From an airlock
  // or lift start clear of the floor with room to descend as well as rise.
  w.height ??= panorama ? .03 : .48;
  w.float={vx:0,vy:0,vz:0,bank:0,speed:0,height:w.height,time:0,moving:false};
}

export function stopStationFloat(w) {
  if (!w?.float) return;
  Object.assign(w.float,{vx:0,vy:0,vz:0,bank:0,speed:0,moving:false});
  w.speed=0;
}

// Integrate the exponential response analytically. A push accelerates
// quickly. Letting go gives a short assisted coast, with no gravity term.
function push(body,key,target,dt,eva) {
  if (Math.abs(target)<1e-9) target=0;
  const vertical=key==='vy';
  const rate=eva ? (target ? 6 : 2.5) : target ? (vertical ? 9 : 16) : (vertical ? 3.7 : 2.8);
  const initial=body[key];
  const end=damp(initial,target,rate,dt);
  body[key]=!target && Math.abs(end)<.004 ? 0 : end;
  return target*dt+(initial-end)/rate;
}

export function advanceStationFloat(f,dt,move=moveStationFloat) {
  const w=f.walk, body=w.float, action=w.action;
  const eva=w.area==='eva';
  const pressed=key=>Number(f.keys.has(key));
  const forward=pressed('w')-pressed('s'), left=pressed('a')-pressed('d');
  const up=pressed('space')-pressed('shift');
  // Yaw controls the horizontal plane even when looking up at the ceiling.
  // Ease into precision control when coming alongside the airlock or ship.
  const cruise=eva ? MathUtils.smoothstep(Math.hypot(w.x,w.height,w.z-4),8,19) : 0;
  const scale=(eva ? 2.6+3.4*cruise : glideSpeed)/Math.max(1,Math.hypot(left,forward));
  const sine=Math.sin(w.yaw),cosine=Math.cos(w.yaw);
  const dx=push(body,'vx',scale*(sine*forward+cosine*left),dt,eva);
  const dz=push(body,'vz',scale*(cosine*forward-sine*left),dt,eva);
  const dy=push(body,'vy',up*(eva ? 2+2.5*cruise : verticalSpeed),dt,eva);
  const {x,z,height}=w;
  const moved=move(w,dx,dy,dz);
  // Shed only the blocked component so the traveller slides along a
  // bulkhead and can immediately push away in the opposite direction.
  if (!w.atLimit) {
    if (Math.abs(w.x-x-dx)>1e-6) body.vx=0;
    if (Math.abs(w.z-z-dz)>1e-6) body.vz=0;
    if (Math.abs(w.height-height-dy)>1e-6) body.vy=0;
  }
  if (w.action!==action) f.notify?.();

  const horizontal=Math.hypot(w.x-x,w.z-z);
  let turn=0;
  if (horizontal>1e-6) {
    const difference=Math.atan2(w.x-x,w.z-z)-w.heading;
    turn=Math.atan2(Math.sin(difference),Math.cos(difference));
    w.heading+=clamp(turn,-6*dt,6*dt);
  }
  w.distance+=moved;
  w.time+=dt;
  w.speed=damp(w.speed,horizontal/dt,8,dt);
  if (w.speed<.003) w.speed=0;
  body.speed=Math.min(w.speed,w.poseSpeedLimit ?? glideSpeed);
  body.height=w.height;
  body.time=w.time;
  body.bank=damp(body.bank,clamp(turn,-1,1),6,dt);
  body.moving=!!(body.vx || body.vy || body.vz || w.speed || Math.abs(body.bank)>.004);
  if (body.moving || forward || left || up) f.invalidate?.();
}
