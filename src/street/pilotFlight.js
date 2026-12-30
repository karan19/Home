import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { radius } from './planet.js';
import { flightDuration, locateFlight, sampleFlight } from './shuttleFlight.js';
import { escapeAltitude, homeRadius, moonRadius, padView } from './spaceMap.js';
import { captureOrbit, followCourse, leaveOrbit, levelFlight, lunarPose, setCourse, spaceStep } from './spaceFlight.js';
import { spinStation } from './stationMotion.js';
import { nearSaturn } from './saturnSystem.js';

const {clamp,damp,lerp,smoothstep}=MathUtils;
const X=new Vector3(1,0,0), Y=new Vector3(0,1,0);
const rotation=new Quaternion();
const maxSpeed=19;
export const clearance=14;

function updateControls(f) {
  f.notify?.();
  f.invalidate?.();
}

function start(f,mode) {
  Object.assign(f,{mode,playing:true,paused:false,rate:1,turn:0,vertical:0,route:null,brake:0});
  f.keys.clear();
}

export function takeOver(f) {
  if (f.walk || f.mode==='docked' || f.route?.legs?.[0]?.to.locked) return;
  if (f.route?.legs?.[0]?.phase==='Ascent') f.speed=0;
  // Guided trajectories are time-compressed. Never hand their full
  // velocity to a student taking the controls above the rings.
  if (nearSaturn(f)) f.speed=clamp(f.speed,-16.65,37);
  start(f,'manual');
  f.attitude=new Quaternion().setFromRotationMatrix(f.frame);
  if (f.zone==='space') captureOrbit(f);
  f.viewAz=MathUtils.euclideanModulo(f.viewAz,Math.PI*2)-Math.PI*2;
  updateControls(f);
}

export function pilotInput(f,key,pressed) {
  if (f.walk) return;
  if (!pressed) {
    if (f.keys.delete(key)) updateControls(f);
    return;
  }
  if (f.mode==='docked' || f.route?.legs?.[0]?.to.locked) return;
  if ((f.mode==='pad'||f.mode==='surface') && key==='shift') return;
  if (f.mode!=='manual') takeOver(f);
  f.paused=false;
  f.playing=true;
  f.keys.add(key);
  updateControls(f);
}

export function toggleCamera(f) {
  if (f.observing || f.walk) return;
  f.cockpit=!f.cockpit;
  Object.assign(f,{lookYaw:0,lookPitch:0,lens:1});
  updateControls(f);
}

export function pauseFlight(f) {
  if (!f.playing) return;
  f.keys.clear();
  f.playing=false;
  f.paused=true;
  updateControls(f);
}

export function resumeFlight(f) {
  f.paused=false;
  f.playing=true;
  updateControls(f);
}

export function guidedFlight(f,t=0,play=true) {
  if (f.mode!=='guided') start(f,'guided');
  sampleFlight(f,t);
  f.playing=play;
  f.paused=!play;
  updateControls(f);
}

export function orbitMoon(f) {
  if (f.walk || f.zone!=='moon') return;
  takeOver(f);
  f.mode='orbit';
  f.phase='Lunar orbit';
  updateControls(f);
}

function land(f) {
  f.keys.clear();
  Object.assign(f,{mode:'pad',playing:false,paused:false,route:null,vertical:0,turn:0,rate:1});
  sampleFlight(f,flightDuration);
  updateControls(f);
}

function thrusters(f) {
  f.gear=1-smoothstep(f.altitude,3,10);
  f.lift=clamp(.2+Math.abs(f.vertical)/12,0,1)*smoothstep(f.altitude,0,.45);
  f.power=clamp(f.speed/maxSpeed,0,1);
}

// Integrate heading and translation on a moving tangent frame. Rotating
// about local X carries the ship forward over either pole without a yaw flip.
// The nose points down +Z, so the pilot's left is the model's +X.
function manualStep(f,dt) {
  const pressed=k=>Number(f.keys.has(k));
  const thrust=f.mode==='orbit'?1:pressed('w')-pressed('s');
  const steer=pressed('a')-pressed('d');
  const climb=pressed('space')-pressed('shift');
  if (f.zone==='space') return spaceStep(f,dt,thrust,steer,climb);
  const lunar=f.zone==='moon';
  const floor=lunar?10:clearance;
  const lifting=f.altitude<floor;
  const vertical=lifting ? 11 : climb*lerp(11,26,smoothstep(f.altitude,35,escapeAltitude));
  f.vertical=damp(f.vertical,vertical,5,dt);
  f.altitude=Math.max(lifting ? 0 : floor,f.altitude+f.vertical*dt);
  if ((lifting && f.altitude>=floor && climb<=0) || (f.altitude===floor && f.vertical<0)) {
    if (lifting) f.altitude=floor;
    f.vertical=0;
  }

  const free=smoothstep(f.altitude,floor-5,floor);
  const target=thrust*(thrust<0 ? 7 : maxSpeed)*free;
  const braking=thrust && f.speed*thrust<0;
  f.speed=damp(f.speed,target,braking ? 5 : thrust ? 2.65 : 3.8,dt);
  f.turn=damp(f.turn,steer*1.16,7,dt);
  f.attitude.multiply(rotation.setFromAxisAngle(Y,f.turn*dt))
    .multiply(rotation.setFromAxisAngle(X,f.speed*dt/((lunar?moonRadius:homeRadius)+f.altitude))).normalize();
  f.frame.makeRotationFromQuaternion(f.attitude);
  f.bank=damp(f.bank,-f.turn*.26*free*Math.min(1,Math.abs(f.speed)/10),5,dt);
  f.pitch=damp(f.pitch,.058*f.speed/maxSpeed-.013*f.vertical,4.2,dt);
  f.viewAz=damp(f.viewAz,-Math.PI,3.1,dt);
  const tilt=lerp(.48,.94,smoothstep(f.altitude,0,55));
  f.viewTilt=damp(f.viewTilt,lerp(tilt,.21,smoothstep(f.altitude,48,escapeAltitude)),3.4,dt);
  f.phase=f.mode==='orbit'?'Lunar orbit':f.altitude<floor?'Ascent':f.vertical>1?'Climbing':f.vertical< -1?'Descending':
    f.speed<-.25?'Reverse':f.speed>.25?'Flying':'Hover';
  if (!f.keys.size && !f.level && f.altitude>=floor && Math.abs(f.speed)+Math.abs(f.vertical)+
      Math.abs(f.turn)+Math.abs(f.pitch)+Math.abs(f.bank)+Math.abs(f.viewAz+Math.PI)<.008) {
    Object.assign(f,{playing:false,speed:0,vertical:0,turn:0,pitch:0,bank:0,viewAz:-Math.PI});
  }
  thrusters(f);
  if (lunar) lunarPose(f);
  else locateFlight(f);
  levelFlight(f,dt);
  if (f.altitude>=escapeAltitude) leaveOrbit(f);
}

// Plot the shortest great circle from the actual flight position. Align
// the nose on departure, level over the landing marks and descend vertically.
export function returnToPad(f) {
  if (f.zone!=='home') return setCourse(f,'home');
  const angle=f.padDistance/radius;
  const yaw=-f.padBearing;
  const origin=f.frame.clone().setPosition(0,0,0);
  const end=origin.clone().multiply(new Matrix4().makeRotationY(yaw))
    .multiply(new Matrix4().makeRotationX(angle));
  const align=-Math.atan2(end.elements[8],end.elements[10]);
  const height=angle<.001 ? f.altitude : Math.max(clearance,f.altitude);
  const turnTime=.4+Math.abs(yaw)*.57;
  const cruiseTime=angle*(homeRadius+height)/18;
  const descentTime=Math.max(2,height/9);
  start(f,'return');
  f.route={origin,angle,yaw,align,height,initial:f.altitude,time:0,turnTime,cruiseTime,descentTime,
    pitch:f.pitch,bank:f.bank,viewAz:f.viewAz,viewTilt:f.viewTilt};
  updateControls(f);
}

function approach(f,dt) {
  const r=f.route;
  r.time+=dt;
  const elapsed=r.time-r.turnTime;
  const descent=elapsed-r.cruiseTime;
  if (descent>=r.descentTime) return land(f);
  const turn=smoothstep(r.time,0,r.turnTime);
  const fraction=r.cruiseTime ? clamp(elapsed/r.cruiseTime,0,1) : 0;
  const travelled=smoothstep(fraction,0,1);
  const landing=smoothstep(descent,0,r.descentTime);
  const level=smoothstep(descent,0,r.descentTime*.72);
  const height=lerp(r.initial,r.height,turn)*(1-landing);
  f.vertical=(height-f.altitude)/dt;
  f.altitude=height;
  f.speed=108*fraction*(1-fraction);
  f.pitch=r.pitch*(1-turn);
  f.bank=r.bank*(1-turn);
  f.frame.copy(r.origin).multiply(f.tiltMatrix.makeRotationY(r.yaw*turn))
    .multiply(f.tiltMatrix.makeRotationX(r.angle*travelled)).multiply(f.tiltMatrix.makeRotationY(r.align*level));
  f.viewAz=lerp(r.viewAz,padView.az,landing);
  f.viewTilt=lerp(r.viewTilt,padView.tilt,landing);
  f.phase=descent>=0?'Landing':'Returning';
  thrusters(f);
  locateFlight(f);
  levelFlight(f,dt);
}

export function advanceFlight(f,delta) {
  if (delta<=0) return;
  const dt=Math.min(delta,.08);
  spinStation(f,dt);
  if (!f.playing || f.walk) return;
  if (f.mode==='transfer') followCourse(f,dt);
  else if (f.mode==='guided') {
    sampleFlight(f,f.t+dt*f.rate);
    if (f.t===flightDuration) land(f);
  } else if (f.mode==='return') approach(f,dt);
  else if (f.mode==='manual' || f.mode==='orbit') {
    // Substeps keep combined acceleration and turning consistent across frame rates.
    const n=Math.ceil(dt*120);
    for (let i=0;i<n && f.playing;i++) manualStep(f,dt/n);
  }
}
