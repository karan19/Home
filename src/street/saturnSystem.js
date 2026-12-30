import { Body, HelioVector, KM_PER_AU } from 'astronomy-engine';
import { CatmullRomCurve3, MathUtils, Quaternion, Vector3 } from 'three';
import { facing, homeCenter, lunarDistance, lunarDistanceKm, orbitalSun } from './spaceMap.js';

// NASA Saturn Fact Sheet, JPL SAT441 and PDS Ring-Moon Systems Node.
// Distance in the orbital frame is shared by the planets and the rings.
// The ship and the home world's walkable locations remain enlarged.
export const kmPerUnit=lunarDistanceKm/lunarDistance;
export const equatorKm=60268, poleKm=54364, saturnGM=37931206.23;
export const saturnRadius=equatorKm/kmPerUnit;
export const ringInnerKm=74491, ringOuterKm=140612;
export const ringBands=[
  {name:'C ring',lo:ringInnerKm,hi:91975,at:83500,detail:'This faint inner band lets starlight pass between its particles.'},
  {name:'B ring',lo:91975,hi:117570,at:107000,detail:'The densest main ring blocks most of the light passing through it.'},
  // PDS gives overlapping bounds at this variable edge. Resolve the
  // overlap in favour of the B ring by checking its interval first.
  {name:'Cassini Division',lo:117500,hi:122050,at:119300,detail:'This dark lane between B and A contains sparse ringlets. It is wider than the Moon.'},
  {name:'A ring',lo:122050,hi:136770,at:129000,detail:'Look for a fine dark line near the outside. The little moon Pan helps keep the Encke Gap open.'},
  {name:'F ring',lo:139826,hi:ringOuterKm,at:140224,detail:'A narrow outer strand of ice lies beyond the bright main rings.'},
];
const gaps=[
  {lo:133423,hi:133745,name:'Encke Gap',detail:'The little moon Pan orbits in this gap in the A ring.'},
  {lo:136487,hi:136522,name:'Keeler Gap',detail:'The tiny moon Daphnis orbits inside this gap.'},
  {lo:136770,hi:139380,name:'Roche Division',detail:'This faint region lies beyond the outer edge of the A ring.'},
  {lo:139380,hi:139826,name:'F ring approach',detail:'This orbit lies just inside the inner edge of the narrow F ring.'},
];
export function ringAt(km) {
  return gaps.find(g=>km>=g.lo && km<g.hi) || ringBands.find(g=>km>=g.lo && km<g.hi);
}
export function ringOrbit(km) {
  const speed=Math.sqrt(saturnGM/km);
  return {speed,hours:2*Math.PI*km/speed/3600};
}

export function earthSaturnKm(date) {
  const a=HelioVector(Body.Earth,date),b=HelioVector(Body.Saturn,date);
  return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)*KM_PER_AU;
}

// An illustrative sunlit season. Align the lighting with the same star
// that casts the shadows on the shuttle. Only the range uses the date.
// The viewpoint and pole are chosen for a clear view of the lit rings.
export const saturnSun=new Vector3(-.69,.39,.61).normalize();
export const saturnRotation=new Quaternion().setFromAxisAngle(orbitalSun,Math.PI/6)
  .multiply(new Quaternion().setFromUnitVectors(saturnSun,orbitalSun));
const inverse=saturnRotation.clone().invert();
const north=new Vector3(0,1,0).applyQuaternion(saturnRotation);
const approachDirection=new Vector3(0,.375,.927).normalize();
const towardEarth=approachDirection.clone().applyQuaternion(saturnRotation);
const roll=new Quaternion().setFromAxisAngle(new Vector3(0,0,1),-.20);
const vistaKm=460000;
const local=new Vector3(),forward=new Vector3(),axis=new Vector3();
const toOrbit=(p,center)=>p.multiplyScalar(1/kmPerUnit).applyQuaternion(saturnRotation).add(center);
export const saturnLocal=(p,system,out=new Vector3())=>out.subVectors(p,system.center).applyQuaternion(inverse);

export function prepareSaturn(f,departing=false) {
  // A changed preview date applies to the next outbound trip. Keep a
  // single snapshot during the crossing and all local passes.
  if(f.saturn && (!departing || !f.epoch || +f.saturn.date===+f.epoch || onSaturnSide(f))) return f.saturn;
  const date=f.epoch ?? new Date(), km=earthSaturnKm(date);
  const center=homeCenter.clone().addScaledVector(towardEarth,-km/kmPerUnit);
  const vista=center.clone().addScaledVector(towardEarth,vistaKm/kmPerUnit);
  const attitude=facing(towardEarth.clone().negate(),north).multiply(roll);
  const path=[vista];
  // Approach from well above the ring plane, skim over the F ring and
  // continue across A and the Cassini Division, ending over the B ring.
  for(const [radius,height,a] of [[283000,103000,-.14],[181000,41800,-.41],
    [141000,16700,-.67],[129000,12300,-.86],[119400,13400,-1.1],[107000,18800,-1.35]]) {
    path.push(toOrbit(new Vector3(radius*Math.sin(a),height,radius*Math.cos(a)),center));
  }
  const pass=new CatmullRomCurve3(path);
  const end=path.at(-1);
  const exit=ringAttitude(center,end);
  f.saturn={center,km,date,vista,attitude,pass,end,exit,highlight:0};
  f.onSceneChange?.();
  return f.saturn;
}
function ringAttitude(center,p) {
  // Look slightly along the annulus. The moving foreground gives a sense
  // of speed while the limb stays in frame above the rings.
  forward.subVectors(center,p).normalize();
  axis.crossVectors(north,forward).normalize();
  return facing(forward.addScaledVector(axis,.48),north);
}
export function sampleRingPass(f,t) {
  const s=f.saturn;
  const a=MathUtils.smoothstep(t,0,1);
  // Spend most of the flyby over the rings, using the waypoint parameter
  // so the last few thousand kilometres are as legible as the approach.
  s.pass.getPoint(a,f.position);
  f.attitude.copy(s.attitude).slerp(ringAttitude(s.center,f.position),MathUtils.smoothstep(a,0,.68));
  const p=saturnLocal(f.position,s,local);
  const km=Math.hypot(p.x,p.z)*kmPerUnit;
  f.phase=ringAt(km)?.name ?? (km<153000?'Approaching F ring':'Ring approach');
}
export function ringPlaneKm(f) {
  const p=saturnLocal(f.position,f.saturn,local);
  return {radius:Math.hypot(p.x,p.z)*kmPerUnit,height:Math.abs(p.y)*kmPerUnit};
}
export function saturnRange(f) {
  return f.saturn?f.position.distanceTo(f.saturn.center)*kmPerUnit:Infinity;
}
export const nearSaturn=f=>!!f.saturn && f.zone==='space' && saturnRange(f)<1600000;
export const onSaturnSide=f=>!!f.saturn && f.zone==='space' &&
  f.position.distanceToSquared(f.saturn.center)<f.position.distanceToSquared(homeCenter);
export const atVista=f=>!!f.saturn && f.position.distanceToSquared(f.saturn.vista)<.01;
export const interplanetary=f=>!!f.route?.legs?.[0]?.to.cruise;
export const outerMission=f=>!!f.saturn && f.zone==='space' &&
  (f.navigation==='saturn' || interplanetary(f) || f.position.distanceToSquared(homeCenter)>10000**2);
export const shiftedOrigin=f=>!!f.saturn && f.zone==='space' && f.position.distanceToSquared(homeCenter)>8000**2;

const ringEdge=ringOuterKm/kmPerUnit,clearance=9;
const vistaRadius=vistaKm/kmPerUnit*approachDirection.z;
const vistaHeight=vistaKm/kmPerUnit*approachDirection.y;

// Climb along a widening arc while looking back at the rings. Radius
// and height move monotonically toward the high panorama. Where the
// arc cannot guarantee clearance, take the waypoints below instead.
export function planPullback(position,orientation,system) {
  const p=saturnLocal(position,system);
  const radius=Math.hypot(p.x,p.z);
  if (p.y<0 || radius<1 || (p.y<clearance && radius<ringEdge+clearance)) return null;
  const inward=facing(forward.subVectors(system.center,position),north);
  return {angle:Math.atan2(p.x,p.z),height:p.y,radius,offset:inward.invert().multiply(orientation)};
}
const offset=new Quaternion();
export function samplePullback(f,start,k) {
  const angle=start.angle*(1-k)*(1-.75*k);
  const radius=MathUtils.lerp(start.radius,vistaRadius,k*(.28+.72*k));
  const height=MathUtils.lerp(start.height,vistaHeight,k*(1.42-.42*k));
  const center=f.saturn.center;
  f.position.set(radius*Math.sin(angle),height,radius*Math.cos(angle)).applyQuaternion(saturnRotation).add(center);
  // Retain the pilot's live orientation on handover, then level out as
  // the full disc fits in the window. This works in the cockpit too.
  offset.slerpQuaternions(start.offset,roll,MathUtils.smoothstep(k,0,.78));
  f.attitude.copy(facing(forward.subVectors(center,f.position),north)).multiply(offset);
}

// The atmospheric limit protects the entire spacecraft, including its
// wings. Cross the plane through the clear corridor inside the C ring
// or from outside the F ring. There is no solid surface to land on.
export function limitSaturn(p,system) {
  if(p.distanceToSquared(system.center)>(ringEdge+30)**2) return false;
  saturnLocal(p,system,local);
  const radius=Math.hypot(local.x,local.z);
  let limited=false;
  if(radius>ringInnerKm/kmPerUnit-clearance && radius<ringEdge+clearance && Math.abs(local.y)<clearance) {
    local.y=local.y<0?-clearance:clearance;
    limited=true;
  }
  if(local.length()<saturnRadius+clearance) {
    if(!local.lengthSq()) local.y=1;
    local.setLength(saturnRadius+clearance);
    limited=true;
  }
  if(limited) p.copy(local).applyQuaternion(saturnRotation).add(system.center);
  return limited;
}

// Guide a manual pilot back to the outer approach without cutting
// through the rings or the gas giant, including from the unlit side.
export function departurePoints(position,system) {
  if(position.distanceToSquared(system.vista)<1e-8) return [];
  const p=saturnLocal(position,system),points=[];
  const route=(x,y,z)=>points.push(new Vector3(x,y,z).applyQuaternion(saturnRotation).add(system.center));
  const high=saturnRadius+48;
  if(p.y<0) {
    const lower=Math.min(-high,p.y);
    if(p.y>lower) route(p.x,lower,p.z);
    const sign=p.z>=0?1:-1;
    route(p.x,lower,sign*(ringEdge+58));
    route(p.x,high,sign*(ringEdge+58));
  } else if(p.y<high) route(p.x,high,p.z);
  points.push(system.vista);
  return points;
}

// Continuous time compression with zero end velocity. Real kilometres
// are maintained in double precision. Show progress rather than a bogus
// metres-per-second reading during this explicitly time-lapsed leg.
export function cruiseFraction(t) {
  const a=Math.cosh(11*t)-1,b=Math.cosh(11*(1-t))-1;
  return a/(a+b);
}
