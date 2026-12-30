import { MathUtils, Matrix4, Vector3 } from 'three';
import { advanceMoonJump, beginMoonJump, initMoonWalk, moveMoonWalk } from './lunarWalk.js';
import { advanceLunarStride, coastTime, createLunarStride, fadeStrideForJump, lunarPace, lunarRun } from './lunarStride.js';
import { initStationWalk, moveStationWalk, stationCameraLimit, stationFloatCameraLimit, hullCameraLimit } from './stationWalk.js';
import { initStationFloat, advanceStationFloat, glideSpeed } from './stationFloat.js';
import { initEVA, moveOutside, faceAirlock } from './evaWalk.js';
import { evaCameraLimit } from './evaCollision.js';
import { homeCenter, moon, moonRadius, moonPitch, moonYaw } from './spaceMap.js';
import { helmetHeight, helmetElevation } from './missionScale.js';
import { stepAt } from './walker.js';

const {clamp,lerp,smoothstep}=MathUtils;
const defaults={
  moon:{boom:4.8,pitch:.19},
  berth:{boom:3.65,pitch:.27},
  eva:{boom:4.35,pitch:.075},
  concourse:{boom:3.15,pitch:.22},
  lounge:{boom:2.65,pitch:.17},
};

export const walkLocations={moon:'Lunar surface',berth:'Berth 19',concourse:'Arrivals hall',lounge:'Observation deck',eva:'Spacewalk'};
export const walkActions={board:'Board shuttle',concourse:'Enter station',lounge:'Observation deck',berth:'To berth'};

function refresh(f) {
  f.notify?.();
  f.invalidate?.();
}

function changeWalk(f,walk) {
  f.keys.clear();
  f.walk=walk;
  f.onSceneChange?.();
  refresh(f);
}

function enterArea(f,area,preview) {
  const previous=f.walk;
  const panorama=f.observing && area==='lounge' && preview!=='lounge';
  const walk={
    area,frame:new Matrix4(),yaw:0,heading:0,gait:0,distance:0,time:0,speed:0,
    firstPerson:previous?.firstPerson ?? panorama,action:null,...defaults[area],
  };
  if (area==='moon') {
    initMoonWalk(walk);
    walk.stride=createLunarStride();
    // Look along the gap between the nose and the landing lights, with
    // the camera clear of the wing when the traveller first steps out.
    walk.yaw=walk.heading=.43;
    walk.action=walk.canBoard?'board':null;
    walk.earthVisible=earthAboveHorizon(walk);
  } else if (area==='eva') {
    initEVA(walk,previous,preview==='eva');
  } else {
    initStationWalk(walk,area,previous?.area);
    if (area==='berth' && previous?.area==='eva') {
      const {x,z,yaw,heading}=previous;
      Object.assign(walk,{x,z,yaw,heading});
      moveStationWalk(walk,0,0);
    }
    if (area==='concourse' || area==='lounge') initStationFloat(walk,panorama);
    if (f.observing) {
      walk.yaw=walk.heading=-f.lookYaw;
      walk.pitch=f.lookPitch;
    }
  }
  walk.startYaw=walk.yaw;
  if (f.observing) Object.assign(f,{observing:false,lookYaw:0,lookPitch:0,lens:1});
  changeWalk(f,walk);
}

// Walking owns a separate pose. Never move the parked airframe or lose
// the island walk and the moored boat that the pilot left behind.
export function stepOutside(f,preview) {
  if (f.walk) return;
  if (f.mode==='surface') {
    enterArea(f,'moon');
    if (preview==='earth') faceDestination(f,'home');
  }
  else if (f.mode==='docked') {
    if (preview==='eva') return enterArea(f,'eva',preview);
    const lounge=f.observing || preview==='lounge';
    enterArea(f,lounge?'lounge':preview==='inside'?'concourse':'berth',preview);
  }
}

export function startSpacewalk(f) {
  if (f.mode!=='docked' || f.walk?.area==='eva') return;
  // Keep a walking direction held through lift-off. Entering an airlock
  // from the inside still clears all held inputs and previous momentum.
  const held=f.walk?.area==='berth' ? [...f.keys].filter(k=>['w','a','s','d'].includes(k)) : [];
  enterArea(f,'eva');
  for (const key of held) f.keys.add(key);
}

export function returnToShuttle(f) {
  if (f.walk) changeWalk(f,null);
}

export function interactOnFoot(f) {
  const action=f.walk?.action;
  if (!action || f.walk.jump) return;
  if (action==='board') returnToShuttle(f);
  else enterArea(f,action);
}

export function resetWalkView(walk) {
  leaveEarthView(walk);
  Object.assign(walk,defaults[walk.area],{yaw:walk.startYaw,zoom:1});
  if (walk.area==='eva') faceAirlock(walk);
}

export function toggleWalkCamera(f) {
  const w=f.walk;
  if (w.earthView) {
    leaveEarthView(w);
    w.firstPerson=true;
  }
  w.firstPerson=!w.firstPerson;
  w.zoom=1;
  if (w.area!=='eva' && !w.firstPerson && w.pitch<.04) w.pitch=defaults[w.area].pitch;
  refresh(f);
}

// Use the traveller's transported frame, including after a walk around
// the Moon. Home is almost overhead on the apron and hidden on the far side.
const lunarInverse=new Matrix4(), earthDirection=new Vector3();
function aimAtEarth(w) {
  earthDirection.copy(homeCenter).applyMatrix4(lunarInverse.copy(w.frame).invert());
  earthDirection.y-=helmetElevation(w);
  const flat=Math.hypot(earthDirection.x,earthDirection.z);
  if (flat>1e-6) w.yaw=Math.atan2(earthDirection.x,earthDirection.z);
  w.pitch=-Math.atan2(earthDirection.y,Math.max(1e-6,flat));
}

const toMoon=new Vector3(), sightline=new Vector3();
export function earthAboveHorizon(w) {
  // Test the line from the helmet to the centre of Earth against the
  // lunar sphere. Standing eye height puts the horizon below horizontal.
  sightline.set(0,helmetElevation(w),0).applyMatrix4(w.frame);
  toMoon.copy(moon).sub(sightline);
  sightline.subVectors(homeCenter,sightline).normalize();
  const along=toMoon.dot(sightline);
  return along<=0 || toMoon.lengthSq()-along*along>moonRadius**2;
}

export function leaveEarthView(w) {
  if (!w.earthView) return;
  Object.assign(w,w.earthView);
  w.earthView=null;
}

export function faceDestination(f,target) {
  const w=f.walk;
  if (w.area==='eva') faceAirlock(w);
  else if (w.area==='lounge') {
    w.yaw=target==='moon' ? -moonYaw : 0;
    w.pitch=target==='moon' ? moonPitch : 0;
    w.firstPerson=true;
  } else if (w.area==='moon') {
    if (target==='home' && !w.earthView) {
      if (!earthAboveHorizon(w)) return;
      const {yaw,pitch,firstPerson,zoom}=w;
      w.earthView={yaw,pitch,firstPerson,zoom};
      aimAtEarth(w);
      w.firstPerson=true;
      w.zoom=f.trueScale?11:3.3;
    } else {
      leaveEarthView(w);
      if (target==='ship') {
        w.yaw=w.bearing;
        w.pitch=defaults.moon.pitch;
        w.zoom=1;
      }
    }
  }
  refresh(f);
}

export function walkInput(f,key,held) {
  if (!f.walk) return;
  if (held && f.walk.earthView && ['w','a','s','d'].includes(key)) leaveEarthView(f.walk);
  if (key==='space' && held && f.walk.area==='berth') startSpacewalk(f);
  if (key==='space' && !f.walk.float) {
    if (!held) f.keys.delete(key);
    else if (f.walk.area==='moon' && !f.keys.has(key)) {
      f.keys.add(key);
      jumpOnMoon(f);
    }
    return;
  }
  if (held) f.keys.add(key);
  else if (!f.keys.delete(key)) return;
  refresh(f);
}

function walkVelocity(f) {
  const w=f.walk, moon=w.area==='moon';
  const pressed=key=>Number(f.keys.has(key));
  const forward=pressed('w')-pressed('s'), left=pressed('a')-pressed('d');
  const stride=moon ? (pressed('shift')?lunarRun:lunarPace) : (pressed('shift')?2.55:1.65);
  const speed=stride/Math.max(1,Math.hypot(left,forward));
  return {
    vx:speed*(forward*Math.sin(w.yaw)+left*Math.cos(w.yaw)),
    vz:speed*(forward*Math.cos(w.yaw)-left*Math.sin(w.yaw)),
  };
}

export function jumpOnMoon(f) {
  const w=f.walk;
  if (w?.area!=='moon' || w.jump) return;
  leaveEarthView(w);
  const velocity=walkVelocity(f);
  const launch=w.stride.air && !velocity.vx && !velocity.vz ? w.stride : velocity;
  beginMoonJump(w,launch.vx,launch.vz);
  f.onJump?.(w.jump);
  refresh(f);
}

export function advanceSpaceWalk(f,delta) {
  const w=f.walk;
  if (!w || delta<=0) return;
  const dt=Math.min(.08,delta), moon=w.area==='moon';
  if (w.float) return advanceStationFloat(f,dt,w.area==='eva' ? moveOutside : undefined);
  const airborne=!!w.jump;
  const {vx,vz}=w.jump ?? walkVelocity(f);
  const drift=moon && !airborne && !vx && !vz ? coastTime(w.stride,dt) : 0;
  const dx=drift ? w.stride.vx*drift : vx*dt;
  const dz=drift ? w.stride.vz*drift : vz*dt;
  const action=w.action;
  if (w.landing) w.landing=Math.max(0,w.landing-dt);
  const moved=airborne ? advanceMoonJump(w,dt,f.lunarGround) :
    moon ? moveMoonWalk(w,dx,dz,f.lunarGround) : moveStationWalk(w,dx,dz);
  if (moon) {
    w.action=w.canBoard ? 'board' : null;
    const visible=earthAboveHorizon(w);
    if (w.earthVisible!==visible) {
      w.earthVisible=visible;
      if (!visible) leaveEarthView(w);
      f.notify?.();
    }
  }
  const landed=airborne && !w.jump;
  if (w.action!==action || landed) f.notify?.();
  const step=stepAt(w.gait);
  w.time+=dt;
  w.distance+=moved;
  if (!airborne) w.gait+=moved;
  const pace=airborne ? 0 : moved/dt;
  w.speed+=clamp(pace-w.speed,-14*dt,14*dt);
  if (moon && airborne) fadeStrideForJump(w.stride,dt);
  else if (moon) {
    const strike=advanceLunarStride(w.stride,dt,pace,vx,vz);
    w.height=w.stride.lift;
    if (strike) f.onFootstep?.(w.stride.steps,false);
  }
  if (moved>0) {
    const turn=Math.atan2(dx,dz)-w.heading;
    w.heading+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-14*dt,14*dt);
    if (!moon && step!==stepAt(w.gait)) f.onFootstep?.(stepAt(w.gait),true);
  }
  if (w.earthView && (moved>0 || airborne || w.stride.weight)) aimAtEarth(w);
  if (landed) f.onFootstep?.(step,false);
  if (w.jump || w.landing || w.stride?.weight || w.speed>0 || vx || vz) f.invalidate?.();
}

const frame=new Matrix4(), forward=new Vector3(), up=new Vector3(), focus=new Vector3();
export function spaceWalkCamera(w,base,camera,aspect) {
  const {yaw,pitch,area}=w;
  const moon=area==='moon', eva=area==='eva';
  const indoor=area==='lounge'||area==='concourse';
  frame.multiplyMatrices(base,w.frame);
  forward.set(Math.sin(yaw),0,Math.cos(yaw)).transformDirection(frame);
  up.setFromMatrixColumn(frame,1);
  const limit=w.boom*Math.cos(pitch);
  let back=limit;
  const torso=w.float ? w.height+1.12 : 1.3;
  // The floating resident pitches about the hips, dropping the eyes
  // slightly in a fast glide. Sweep up to eye level as the camera retracts.
  const eyeHeight=w.float ? w.height+1.61-.11*smoothstep(w.float.speed,0,glideSpeed) : helmetHeight;
  if (eva) back=evaCameraLimit(w,back,pitch,torso,eyeHeight);
  else if (w.float) back=stationFloatCameraLimit(w,back,pitch,torso,eyeHeight);
  else if (!moon) back=stationCameraLimit(w,back,pitch);
  else if (w.range<16) back=hullCameraLimit(w,back,pitch);
  // Retract to the resident's eyes at the window, behind a door, or when
  // looking straight up. Keep the head mesh out of the near clipping plane.
  back*=w.firstPerson ? 0 : eva ? 1 : smoothstep(pitch,-.12,.05);
  // In space the camera can orbit below the astronaut. Use the actual
  // boom length even when the camera is almost directly overhead.
  const separation=eva ? back/Math.cos(pitch) : back;
  w.hideActor=separation<1.04;
  const follow=smoothstep(separation,.55,Math.max(1.9,w.boom*.81));
  // Follow the full arc in first person. Leave the takeoff point and
  // ground shadow in view when the camera has room to pull back.
  // Stabilise the repeating gait in first person. In third person the
  // horizon stays steady so the full separation of the boots is visible.
  const lift=moon ? w.height*(w.jump ? 1-.56*follow : .35*(1-follow)) : 0;
  const height=lerp(eyeHeight,torso,smoothstep(separation,.55,1.9))+lift;
  focus.setFromMatrixPosition(frame).addScaledVector(up,height);
  camera.position.copy(focus).addScaledVector(forward,-back).addScaledVector(up,Math.tan(pitch)*back);
  focus.add(forward).addScaledVector(up,-Math.tan(pitch));
  camera.up.copy(up);
  camera.lookAt(focus);
  camera.fov=lerp(indoor?85:75,indoor?70:59,smoothstep(aspect,.65,1.5))/(w.firstPerson ? w.zoom ?? 1 : 1);
  camera.near=.04;
}
