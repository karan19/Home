import { MathUtils, Quaternion, Vector3 } from 'three';
import { approachPoint, dock, escapeAltitude, facing, homeCenter, homeGate, homeRadius,
  landingSite, lunarGate, moon, moonRadius, moonYaw, padView, siteRotation, station, stationClearance } from './spaceMap.js';
import { flightDuration, locateFlight, sampleFlight } from './shuttleFlight.js';

const {damp,lerp,smoothstep,clamp}=MathUtils;
const identity=new Quaternion(), axisY=new Vector3(0,1,0);
const up=new Vector3(), nose=new Vector3(), delta=new Vector3(), turn=new Quaternion();
const destinations={station:dock,moon:landingSite,home:new Vector3()};
const hazards=[[homeCenter,homeRadius+14],[moon,moonRadius+10],[station,stationClearance]];
const stationView={az:-3.095,tilt:.11};
const berthView={az:-2.26,tilt:.32};

function refresh(f) {
  f.notify?.();
  f.invalidate?.();
}

export function observe(f,target) {
  if (f.walk || f.mode!=='docked') return;
  Object.assign(f,{observing:!!target,lookYaw:target==='moon'?moonYaw:0,lookPitch:target ? .12 : 0,lens:1});
  refresh(f);
}

export function targetReadout(f) {
  const e=f.frame.elements;
  delta.copy(destinations[f.navigation]).sub(f.position);
  f.padDistance=delta.length();
  const left=delta.dot(nose.set(e[0],e[1],e[2])), ahead=delta.dot(nose.set(e[8],e[9],e[10]));
  f.padBearing=Math.hypot(left,ahead)<.01 ? 0 : Math.atan2(-left,ahead);
  f.targetHeight=delta.dot(up.set(e[4],e[5],e[6]));
}

export function cycleTarget(f) {
  if (f.mode!=='manual' || f.zone!=='space') return;
  f.navigation={station:'moon',moon:'home',home:'station'}[f.navigation];
  targetReadout(f);
  refresh(f);
}

export function updateSpacePose(f) {
  f.frame.makeRotationFromQuaternion(f.attitude).setPosition(f.position);
  f.pose.copy(f.frame).multiply(f.tiltMatrix.makeRotationX(f.pitch)).multiply(f.tiltMatrix.makeRotationZ(f.bank));
  f.altitude=Math.max(0,Math.min(f.position.distanceTo(homeCenter)-homeRadius,f.position.distanceTo(moon)-moonRadius));
  targetReadout(f);
}

export function leaveOrbit(f) {
  f.level=null;
  f.zone='space';
  f.position.setFromMatrixPosition(f.frame);
  f.navigation=f.position.distanceTo(station)<f.position.distanceTo(moon) ? 'station':'moon';
  f.windowTilt=-.13;
  updateSpacePose(f);
  refresh(f);
}

// Align the ship with a body's tangent plane while preserving its heading.
// If the nose points straight down, use the pilot's left axis as a reference.
export function captureOrbit(f) {
  const body=f.position.distanceTo(moon)<moonRadius+57 ? 'moon' :
    f.position.distanceTo(homeCenter)<homeRadius+62 ? 'home' : null;
  if (!body) return false;
  const center=body==='moon'?moon:homeCenter;
  const incoming=f.attitude.clone();
  const windowTilt=f.windowTilt;
  up.copy(f.position).sub(center).normalize();
  nose.set(0,0,1).applyQuaternion(f.attitude).projectOnPlane(up);
  if (nose.lengthSq()<1e-7) nose.set(1,0,0).applyQuaternion(f.attitude).cross(up);
  f.attitude.copy(facing(nose,up));
  f.zone=body;
  f.vertical=0;
  f.speed=clamp(f.speed,-7,19);
  f.navigation=body==='moon'?'moon':'home';
  f.altitude=Math.max(0,f.position.distanceTo(center)-(body==='moon'?moonRadius:homeRadius));
  if (body==='moon') lunarPose(f);
  else {
    f.frame.makeRotationFromQuaternion(f.attitude);
    locateFlight(f);
  }
  // Physics is now tangent to the surface. Ease the hull and the pilot's
  // sightline into that frame together, even on a nose-first approach.
  f.level={offset:f.attitude.clone().invert().multiply(incoming),windowTilt,time:0,frame:f.frame.clone()};
  levelFlight(f,0);
  refresh(f);
  return true;
}

export function levelFlight(f,dt) {
  const level=f.level;
  if (!level) return;
  level.time+=dt;
  if (level.time>=1.35) {
    f.level=null;
    return;
  }
  const t=smoothstep(level.time,0,1.35);
  turn.slerpQuaternions(level.offset,identity,t);
  level.frame.copy(f.frame).multiply(f.tiltMatrix.makeRotationFromQuaternion(turn));
  f.pose.copy(level.frame).multiply(f.tiltMatrix.makeRotationX(f.pitch)).multiply(f.tiltMatrix.makeRotationZ(f.bank));
  f.windowTilt=lerp(level.windowTilt,f.windowTilt,t);
}

export function lunarPose(f) {
  const height=f.altitude;
  up.set(0,1,0).applyQuaternion(f.attitude);
  f.position.copy(moon).addScaledVector(up,moonRadius+height);
  updateSpacePose(f);
  // Preserve exact clearance at the hover limit across repeated rotations.
  f.altitude=height;
  f.windowTilt=lerp(.9*Math.acos(moonRadius/(moonRadius+f.altitude+2.55))*smoothstep(f.altitude,0,8),
    -.13,smoothstep(f.altitude,48,escapeAltitude));
}

// Space motion is inertial in a fixed frame, with damped thrust for
// station keeping. W no longer traces a circle about Home after escape.
export function spaceStep(f,dt,thrust,steer,climb) {
  const p=f.position;
  const close=Math.min(p.distanceTo(station)-stationClearance,p.distanceTo(moon)-moonRadius,
    p.distanceTo(homeCenter)-homeRadius);
  const max=lerp(12,72,smoothstep(close,2,100));
  f.speed=damp(f.speed,thrust*max*(thrust<0 ? .45 : 1),thrust?2.8:4.3,dt);
  f.vertical=damp(f.vertical,climb*max*.68,4,dt);
  f.turn=damp(f.turn,steer*1.05,7,dt);
  f.attitude.multiply(turn.setFromAxisAngle(axisY,f.turn*dt)).normalize();
  nose.set(0,0,1).applyQuaternion(f.attitude);
  up.set(0,1,0).applyQuaternion(f.attitude);
  p.addScaledVector(nose,f.speed*dt).addScaledVector(up,f.vertical*dt);
  // Only the guided final approach enters the moving station's envelope.
  if (p.distanceTo(station)<stationClearance) {
    delta.subVectors(p,station).normalize();
    p.copy(station).addScaledVector(delta,stationClearance);
  }
  if (captureOrbit(f)) return;
  f.pitch=damp(f.pitch,-f.vertical*.002,4,dt);
  f.bank=damp(f.bank,-f.turn*.21,5,dt);
  f.viewAz=damp(f.viewAz,-Math.PI,3,dt);
  f.viewTilt=damp(f.viewTilt,.21,3,dt);
  f.windowTilt=damp(f.windowTilt,-.14,3,dt);
  f.power=clamp(f.speed/max,0,1);
  f.lift=Math.min(1,Math.abs(f.vertical)/25);
  f.gear=0;
  f.phase=f.speed<-.3?'Reverse':Math.hypot(f.speed,f.vertical)>.3?'Spaceflight':'Hover';
  if (!f.keys.size && Math.abs(f.speed)+Math.abs(f.turn)+Math.abs(f.vertical)+Math.abs(f.bank)
      +Math.abs(f.viewAz+Math.PI)+Math.abs(f.viewTilt-.21)<.01) {
    Object.assign(f,{speed:0,vertical:0,turn:0,pitch:0,bank:0,playing:false,lift:0,power:0});
  }
  updateSpacePose(f);
}

// Split obstructed chords at a waypoint outside the body. Check both new
// chords too, including departures on the far side of the Moon or planet.
function waypoints(a,b,points) {
  const ab=b.clone().sub(a);
  if (ab.lengthSq()<1e-8) return;
  for (const [center,r] of hazards) {
    const t=clamp(center.clone().sub(a).dot(ab)/ab.lengthSq(),0,1);
    const side=a.clone().addScaledVector(ab,t).sub(center);
    if (t<1e-6 || t>1-1e-6 || side.length()>=r-.001) continue;
    if (side.lengthSq()<1) {
      side.copy(axisY).projectOnPlane(ab);
      if (side.lengthSq()<.001) side.set(1,0,0).projectOnPlane(ab);
    }
    const via=side.normalize().multiplyScalar(r*1.45).add(center);
    waypoints(a,via,points);
    waypoints(via,b,points);
    return;
  }
  points.push(b);
}

const dockGate=dock.clone().add(new Vector3(0,3,-1));
function poseAt(f) {
  return {p:new Vector3().setFromMatrixPosition(f.frame),q:new Quaternion().setFromRotationMatrix(f.level?.frame ?? f.frame),
    tilt:f.viewTilt,az:f.viewAz,window:f.windowTilt,gear:f.gear,pitch:f.pitch,bank:f.bank};
}

// Transfers use the ship's live position and orientation. The approach
// to a parking bay or a landing site is separate from the open-space leg.
export function setCourse(f,destination) {
  if (f.walk) return;
  const legs=[];
  let from=poseAt(f);
  f.level=null;
  function add(p,q,duration,phase,options={}) {
    const to={p,q,tilt:.22,az:-2.86,window:-.14,gear:0,pitch:0,bank:0,...options};
    legs.push({from,to,phase,duration,travel:from.p.distanceTo(p)});
    from=to;
  }
  const docked=f.mode==='docked';
  if (docked) {
    add(dockGate,identity,1.2,'Undocking',{gear:1,locked:true,...berthView});
    add(approachPoint,identity,3.4,'Undocking',{locked:true,...stationView});
  } else if (f.zone==='home' || f.zone==='moon') {
    const home=f.zone==='home', center=home?homeCenter:moon;
    const gate=home?homeRadius+72:moonRadius+44;
    const outward=from.p.clone().sub(center);
    if (outward.length()<gate-.01) {
      const p=outward.setLength(gate).add(center);
      add(p,from.q,Math.max(.8,p.distanceTo(from.p)/18),'Ascent',{tilt:.35,az:-2.78,window:-.12});
    }
  }
  // A pilot already in the approach corridor can dock straight ahead.
  const aligned=destination==='dock' && from.p.z<=station.z-stationClearance+1 &&
    Math.hypot(from.p.x-dock.x,from.p.y-dock.y)<12;
  const goal=destination==='home'?homeGate:destination==='moon'||destination==='land'?lunarGate:
    aligned?from.p:approachPoint;
  const points=[];
  if (destination!=='undock') waypoints(from.p,goal,points);
  for (const p of points) {
    const distance=from.p.distanceTo(p);
    const q=facing(p.clone().sub(from.p));
    if (from.q.angleTo(q)>.12) add(from.p,q,.45+from.q.angleTo(q)*.44,'Aligning');
    add(p,q,Math.max(.7,Math.min(18,distance/53)),destination==='home'?'Returning':'Transfer');
  }
  if (destination==='station' || destination==='dock') {
    if (!aligned || from.q.angleTo(identity)>.01) add(goal,identity,aligned ? .65 : 1.15,'Approach',stationView);
    if (destination==='dock') {
      add(dockGate,identity,4,'Docking',{locked:true,gear:1,az:-2.46,tilt:.3});
      add(dock,identity,1.75,'Docking',{locked:true,gear:1,...berthView});
    }
  } else if (destination==='moon' || destination==='land') {
    if (destination==='moon' || from.q.angleTo(siteRotation)>.01 || from.p.distanceTo(lunarGate)>.01) {
      add(lunarGate,siteRotation,2.4,'Lunar orbit',{window:.85,tilt:.86,az:-2.42});
    }
    if (destination==='land') add(landingSite,siteRotation,5,'Landing',{gear:1,az:-.96,tilt:.29,window:0,locked:true});
  } else if (destination==='home') {
    add(homeGate,identity,1.65,'Approach',{tilt:.66});
    add(destinations.home,identity,5.2,'Landing',{gear:1,...padView,window:0,locked:true});
  }
  f.keys.clear();
  Object.assign(f,{route:{legs,destination,time:0},mode:'transfer',zone:'space',playing:true,paused:false,
    observing:false,attitude:legs[0].from.q.clone(),speed:0,vertical:0,turn:0,rate:1,
    navigation:destination==='moon'||destination==='land'?'moon':destination==='home'?'home':'station',
    lookYaw:0,lookPitch:0,lens:1,az:0,tilt:0,distance:1});
  f.position.copy(legs[0].from.p);
  refresh(f);
}

export function arrive(f,destination) {
  f.keys.clear();
  Object.assign(f,{playing:false,paused:false,route:null,turn:0,speed:0,vertical:0,power:0,lift:0,
    gear:0,bank:0,pitch:0,mode:'manual',zone:'space',rate:1,viewTilt:stationView.tilt,viewAz:stationView.az,
    windowTilt:-.14,attitude:new Quaternion(),navigation:'station',phase:'Meridian Station'});
  if (destination==='home') {
    f.mode='pad';
    f.zone='home';
    sampleFlight(f,flightDuration);
  } else if (destination==='moon'||destination==='land') {
    const landed=destination==='land';
    Object.assign(f,{zone:'moon',altitude:landed?0:44,navigation:'moon',phase:landed?'Touchdown':'Lunar orbit',
      mode:landed?'surface':'manual',viewTilt:landed ? .29 : .86,viewAz:landed?-.96:-2.42,gear:landed?1:0});
    f.attitude.copy(siteRotation);
    lunarPose(f);
  } else {
    if (destination==='dock') Object.assign(f,{mode:'docked',phase:'Docked · Meridian',gear:1,
      viewTilt:berthView.tilt,viewAz:berthView.az});
    f.position.copy(destination==='dock'?dock:approachPoint);
    updateSpacePose(f);
  }
  refresh(f);
}

export function followCourse(f,dt) {
  const r=f.route, leg=r.legs[0];
  r.time+=dt*f.rate;
  const t=Math.min(1,r.time/leg.duration);
  const k=smoothstep(t,0,1);
  const {from,to}=leg;
  f.position.lerpVectors(from.p,to.p,k);
  f.attitude.slerpQuaternions(from.q,to.q,k);
  f.pitch=lerp(from.pitch,to.pitch,k);
  f.bank=lerp(from.bank,to.bank,k);
  f.viewAz=lerp(from.az,to.az,k);
  f.viewTilt=lerp(from.tilt,to.tilt,k);
  f.windowTilt=lerp(from.window,to.window,k);
  f.speed=leg.travel*6*t*(1-t)/leg.duration;
  f.phase=leg.phase;
  f.gear=lerp(from.gear,to.gear,k);
  f.power=clamp(f.speed/40,0,1);
  f.lift=(leg.phase==='Landing'||leg.phase==='Ascent'||to.locked)?Math.sin(t*Math.PI):0;
  updateSpacePose(f);
  if (t===1) {
    r.time-=leg.duration;
    r.legs.shift();
    if (!r.legs.length) arrive(f,r.destination);
    else refresh(f);
  }
}
