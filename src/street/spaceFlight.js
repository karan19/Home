import { MathUtils, Quaternion, Vector3 } from 'three';
import { approachAttitude, approachPoint, dock, portHeight, escapeAltitude, facing, homeCenter, homeGate, homeRadius,
  landingSite, lunarGate, moon, moonRadius, moonPitch, moonYaw, padView, siteRotation, station, stationClearance } from './spaceMap.js';
import { flightDuration, locateFlight, sampleFlight } from './shuttleFlight.js';
import { berthTime, capturePort, contactTime, releasePort, syncTime } from './stationMotion.js';
import { atVista, cruiseFraction, departurePoints, limitSaturn, nearSaturn, onSaturnSide, prepareSaturn,
  planPullback, samplePullback, sampleRingPass, saturnRange, saturnRotation, saturnRadius, kmPerUnit } from './saturnSystem.js';

const {damp,lerp,smoothstep,clamp}=MathUtils;
const identity=new Quaternion(), axisY=new Vector3(0,1,0);
const up=new Vector3(), nose=new Vector3(), delta=new Vector3(), turn=new Quaternion();
const destinations={station:dock,moon:landingSite,home:new Vector3()};
const hazards=[[homeCenter,homeRadius+14],[moon,moonRadius+10],[station,stationClearance]];
const stationView={az:-3.35,tilt:.327,window:-.061};
const berthView={az:-2.08,tilt:.34,window:.175};
const saturnView={az:-Math.PI-.095,tilt:.29,window:-.102};
const ringView={az:-Math.PI+.15,tilt:.16,window:-.195};
const polarUp=new Vector3(0,1,0).applyQuaternion(saturnRotation);

function refresh(f) {
  f.notify?.();
  f.invalidate?.();
}

export function observe(f,target,telescope=false) {
  if (f.walk || f.mode!=='docked') return;
  Object.assign(f,{observing:!!target,observationTarget:target,lookYaw:target==='moon'?moonYaw:0,
    lookPitch:target==='moon'?moonPitch:0,lens:target ? (telescope?.132:.75) : 1});
  refresh(f);
}

export function targetReadout(f) {
  const e=f.frame.elements;
  delta.copy(f.navigation==='saturn'?f.saturn.center:destinations[f.navigation]).sub(f.position);
  f.padDistance=delta.length();
  const left=delta.dot(nose.set(e[0],e[1],e[2])), ahead=delta.dot(nose.set(e[8],e[9],e[10]));
  f.padBearing=Math.hypot(left,ahead)<.01 ? 0 : Math.atan2(-left,ahead);
  f.targetHeight=delta.dot(up.set(e[4],e[5],e[6]));
}

export function cycleTarget(f) {
  if (f.mode!=='manual' || f.zone!=='space') return;
  f.navigation={station:'moon',moon:'home',home:nearSaturn(f)?'saturn':'station',saturn:'station'}[f.navigation];
  targetReadout(f);
  refresh(f);
}

export function updateSpacePose(f) {
  f.frame.makeRotationFromQuaternion(f.attitude).setPosition(f.position);
  f.pose.copy(f.frame).multiply(f.tiltMatrix.makeRotationX(f.pitch));
  // With the wheels tucked away the nose probe is the roll centre.
  if (f.phase==='Docking') {
    f.pose.multiply(f.tiltMatrix.makeTranslation(0,portHeight,0))
      .multiply(f.tiltMatrix.makeRotationZ(f.bank))
      .multiply(f.tiltMatrix.makeTranslation(0,-portHeight,0));
  } else f.pose.multiply(f.tiltMatrix.makeRotationZ(f.bank));
  f.altitude=Math.max(0,Math.min(f.position.distanceTo(homeCenter)-homeRadius,f.position.distanceTo(moon)-moonRadius));
  targetReadout(f);
}

export function leaveOrbit(f) {
  f.level=null;
  f.navigation=f.zone==='moon'?'moon':'station';
  f.zone='space';
  f.position.setFromMatrixPosition(f.frame);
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
    p.distanceTo(homeCenter)-homeRadius,saturnRange(f)/kmPerUnit-saturnRadius-8);
  const max=lerp(12,nearSaturn(f)?37:72,smoothstep(close,2,100));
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
  const limited=f.saturn && limitSaturn(p,f.saturn);
  if (captureOrbit(f)) return;
  f.pitch=damp(f.pitch,-f.vertical*.002,4,dt);
  f.bank=damp(f.bank,-f.turn*.21,5,dt);
  f.viewAz=damp(f.viewAz,-Math.PI,3,dt);
  f.viewTilt=damp(f.viewTilt,.21,3,dt);
  f.windowTilt=damp(f.windowTilt,-.14,3,dt);
  f.power=clamp(f.speed/max,0,1);
  f.lift=Math.min(1,Math.abs(f.vertical)/25);
  f.gear=0;
  f.phase=limited?'Clearance limit':f.speed<-.3?'Reverse':Math.hypot(f.speed,f.vertical)>.3?'Spaceflight':
    nearSaturn(f)?'Saturn · Free flight':'Hover';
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

const dockGate=dock.clone().add(new Vector3(0,0,-10));
function poseAt(f) {
  return {p:new Vector3().setFromMatrixPosition(f.frame),q:new Quaternion().setFromRotationMatrix(f.level?.frame ?? f.frame),
    tilt:f.viewTilt,az:f.viewAz,window:f.windowTilt,gear:f.gear,pitch:f.pitch,bank:f.bank};
}

// Transfers use the ship's live position and orientation. The approach
// to a parking bay or a landing site is separate from the open-space leg.
export function setCourse(f,destination) {
  if (f.walk) return;
  const saturn=destination==='saturn' || destination==='rings';
  if(saturn) prepareSaturn(f,true);
  const legs=[];
  let from=poseAt(f);
  f.level=null;
  function add(p,q,duration,phase,options={}) {
    const to={p,q,tilt:.22,az:-2.975,window:-.14,gear:0,pitch:0,bank:0,...options};
    legs.push({from,to,phase,duration,travel:from.p.distanceTo(p)});
    from=to;
  }
  const docked=f.mode==='docked';
  if (docked) {
    add(dock,identity,1.5,'Undocking',{locked:true,release:true,...berthView});
    add(dockGate,identity,1.45,'Undocking',{locked:true,velocity:-10,az:-2.52,tilt:.27});
    add(approachPoint,approachAttitude,3.4,'Undocking',{locked:true,...stationView});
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
  const goal=saturn?f.saturn.vista:destination==='home'?homeGate:destination==='moon'||destination==='land'?lunarGate:
    aligned?from.p:approachPoint;
  // Return to the clear side of the planet before the long burn. Manual
  // pilots may start below the rings, or behind the planet entirely.
  if(onSaturnSide(f) && !atVista(f)) {
    const pullback=nearSaturn(f) && planPullback(from.p,from.q,f.saturn);
    if(pullback) {
      const seconds=clamp(from.p.distanceTo(f.saturn.vista)/69,2.5,16);
      add(f.saturn.vista,f.saturn.attitude,seconds,'Leaving the rings',{pullback,...saturnView});
    } else for(const p of departurePoints(from.p,f.saturn)) {
      const q=facing(p.clone().sub(from.p),polarUp);
      add(p,q,Math.max(1,from.p.distanceTo(p)/68),'Climbing clear');
    }
  }
  const points=[];
  if (destination!=='undock') waypoints(from.p,goal,points);
  for (const p of points) {
    const distance=from.p.distanceTo(p);
    const cruise=!!f.saturn && distance>100000;
    const q=cruise && saturn ? f.saturn.attitude : facing(p.clone().sub(from.p));
    if (from.q.angleTo(q)>.12) add(from.p,q,.45+from.q.angleTo(q)*.44,'Aligning');
    if(cruise) add(p,q,19,'Time-lapse',{cruise:true,locked:true,...(saturn?saturnView:{})});
    else add(p,q,Math.max(.7,distance/53),destination==='home'?'Returning':'Transfer');
  }
  if(saturn) {
    const s=f.saturn;
    if((!legs.length && destination!=='rings') || from.q.angleTo(s.attitude)>.001)
      add(s.vista,s.attitude,1.6,'Saturn approach',saturnView);
    if(destination==='rings') add(s.end,s.exit,19,'Ring approach',{ringPass:true,...ringView});
  } else if (destination==='station' || destination==='dock') {
    const aim=aligned ? identity : approachAttitude;
    if (destination==='station' || from.q.angleTo(aim)>.01 || Math.abs(from.bank)+Math.abs(from.pitch)>.001)
      add(goal,aim,aligned ? .65 : 1.15,'Approach',stationView);
    if (destination==='dock') {
      add(dockGate,identity,syncTime,'Docking',{locked:true,spinAt:0,velocity:10,az:-2.71,tilt:.23,window:.018});
      add(dock,identity,contactTime-syncTime,'Docking',{locked:true,spinAt:syncTime,az:-2.3,tilt:.29,window:.175});
      add(dock,identity,berthTime-contactTime,'Docking',{locked:true,spinAt:contactTime,...berthView});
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
    navigation:saturn?'saturn':destination==='moon'||destination==='land'?'moon':destination==='home'?'home':'station',
    lookYaw:0,lookPitch:0,lens:1,az:0,tilt:0,distance:1});
  f.position.copy(legs[0].from.p);
  refresh(f);
}

export function arrive(f,destination) {
  f.keys.clear();
  Object.assign(f,{playing:false,paused:false,route:null,turn:0,speed:0,vertical:0,power:0,brake:0,lift:0,
    gear:0,bank:0,pitch:0,probe:0,latch:0,bridge:0,dockingCue:null,mode:'manual',zone:'space',rate:1,viewTilt:stationView.tilt,viewAz:stationView.az,
    windowTilt:destination==='station'||destination==='undock' ? stationView.window : -.14,
    attitude:new Quaternion(),navigation:'station',phase:'Meridian Station'});
  if(destination==='saturn' || destination==='rings') {
    const s=prepareSaturn(f),rings=destination==='rings';
    const view=rings?ringView:saturnView;
    Object.assign(f,{phase:rings?'Saturn · B ring':'Saturn · Panorama',navigation:'saturn',
      viewTilt:view.tilt,viewAz:view.az,windowTilt:view.window});
    f.position.copy(rings?s.end:s.vista);
    f.attitude.copy(rings?s.exit:s.attitude);
    updateSpacePose(f);
  } else if (destination==='home') {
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
    if (destination==='dock') Object.assign(f,{mode:'docked',phase:'Docked · Meridian',
      bridge:1,probe:1,latch:1,portAngle:0,windowTilt:berthView.window,viewTilt:berthView.tilt,viewAz:berthView.az});
    else f.attitude.copy(approachAttitude);
    f.position.copy(destination==='dock'?dock:approachPoint);
    updateSpacePose(f);
  }
  refresh(f);
}

export function followCourse(f,dt) {
  const r=f.route;
  r.time+=dt*f.rate;
  // Carry overshoot across phase boundaries so the hull and port advance
  // by exactly the same interval even at accelerated playback rates.
  let leg=r.legs[0];
  while (r.time>=leg.duration) {
    applyLeg(f,r,leg,1);
    r.time-=leg.duration;
    r.legs.shift();
    if (!r.legs.length) return arrive(f,r.destination);
    leg=r.legs[0];
    refresh(f);
  }
  const t=Math.min(1,r.time/leg.duration);
  applyLeg(f,r,leg,t);
}

// A powered departure, free coast and equal braking impulse along a
// straight transfer leg. Integrate a half-sine acceleration pulse twice
// so thrust, speed and position all agree through both engine cutoffs.
const burn=.21, cruise=1/(1-burn);
export function transferMotion(t) {
  const end=t>.5, u=end?1-t:t;
  const firing=u<burn, angle=firing ? u*Math.PI/burn : Math.PI;
  const thrust=firing ? Math.sin(angle) : 0;
  const speed=cruise*(1-Math.cos(angle))*.5;
  const distance=cruise*(firing ? (u-burn*thrust/Math.PI)*.5 : u-burn*.5);
  return {distance:end?1-distance:distance,speed,power:end?0:thrust,brake:end?thrust:0,
    phase:!firing?'Coasting':end?'Braking burn':'Departure burn'};
}

function applyLeg(f,r,leg,t) {
  const k=smoothstep(t,0,1);
  const {from,to}=leg;
  const transit=leg.phase==='Transfer' || leg.phase==='Returning' ? transferMotion(t) : null;
  f.position.lerpVectors(from.p,to.p,to.cruise?cruiseFraction(t):transit?.distance??k);
  f.attitude.slerpQuaternions(from.q,to.q,k);
  f.pitch=lerp(from.pitch,to.pitch,k);
  f.bank=lerp(from.bank,to.bank,k);
  f.viewAz=lerp(from.az,to.az,k);
  f.viewTilt=lerp(from.tilt,to.tilt,k);
  f.windowTilt=lerp(from.window,to.window,k);
  f.speed=leg.travel*(transit?.speed??6*t*(1-t))/leg.duration;
  // Cross the alignment gate without stopping there. Both legs have
  // the same axial velocity at the seam, with zero lateral velocity.
  if (from.velocity || to.velocity) {
    const a=from.velocity ?? 0, b=to.velocity ?? 0;
    f.position.z+=leg.duration*t*(1-t)*(a*(1-t)-b*t);
    const slope=6*t*(1-t)/leg.duration;
    delta.subVectors(to.p,from.p).multiplyScalar(slope);
    delta.z+=a*(1-t)*(1-3*t)+b*t*(3*t-2);
    f.speed=delta.length();
  }
  f.phase=transit?.phase??leg.phase;
  if(to.ringPass) sampleRingPass(f,t);
  if(to.pullback) {
    samplePullback(f,to.pullback,k);
    f.speed*=-1;
  }
  if(to.cruise) {
    f.phase=r.destination==='saturn'||r.destination==='rings'?'Time-lapse · Saturn':'Time-lapse · Earth';
    f.speed=0;
  }
  f.gear=lerp(from.gear,to.gear,k);
  f.dockingCue=null;
  if (to.spinAt!=null) capturePort(f,r,to.spinAt+t*leg.duration);
  if (to.release) releasePort(f,t*leg.duration);
  f.power=transit?.power??0;
  f.brake=transit?.brake??0;
  if(to.cruise || to.ringPass || to.pullback) {
    const burnTime=to.pullback?1-t:t;
    f.power=burnTime<.15?Math.sin(burnTime*Math.PI/.15):0;
    f.brake=burnTime>.85?Math.sin((burnTime-.85)*Math.PI/.15):0;
  }
  f.lift=(leg.phase==='Landing'||leg.phase==='Ascent')?Math.sin(t*Math.PI):0;
  updateSpacePose(f);
}
