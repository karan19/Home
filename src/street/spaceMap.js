import { Matrix4, Quaternion, Vector3 } from 'three';
import { radius } from './planet.js';
import { island, padSite } from './islandLayout.js';

// All destinations share the pad's coordinate system. These are model
// metres in the little planet, not distances or ephemerides for Earth.
export const pad={...padSite,x:island.x+padSite.x,z:island.z+padSite.z};
// Look across the pad toward the house, clear of the palms. Use the
// equivalent negative azimuth for the short pan to the chase camera.
export const padView={az:1.09-2*Math.PI,tilt:.51};
export const homeRadius=Math.hypot(padSite.x,radius+padSite.y,padSite.z);
export const homeCenter=new Vector3(0,-homeRadius,0);
export const station=new Vector3(0,132,336);
export const dock=station.clone().add(new Vector3(0,0,-29));
export const approachPoint=station.clone().add(new Vector3(0,4,-101));
export const moon=new Vector3(-232,234,585);
export const moonRadius=82;
export const sunDirection=new Vector3(-.69,.44,.59).normalize();

const up=new Vector3(0,1,0);
export function facing(forward,vertical=up) {
  const z=forward.clone().normalize();
  const x=vertical.clone().cross(z);
  if (x.lengthSq()<1e-9) x.set(1,0,0).cross(z);
  x.normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,z.clone().cross(x),z));
}

export const nearSide=homeCenter.clone().sub(moon).normalize();
export const moonRotation=facing(nearSide);
export const landingSite=moon.clone().addScaledVector(nearSide,moonRadius);
export const lunarGate=landingSite.clone().addScaledVector(nearSide,44);
export const siteRotation=facing(up.clone().projectOnPlane(nearSide),nearSide);

// Align two of the lounge's window bays with the actual sightlines.
export const deckEye=station.clone().add(new Vector3(0,56,0));
const homeRay=homeCenter.clone().sub(deckEye).normalize();
const moonRay=moon.clone().sub(deckEye).normalize();
export const deckRotation=facing(homeRay,homeRay.clone().cross(moonRay));
export const moonYaw=-homeRay.angleTo(moonRay);
export const homeGate=new Vector3(0,72,0);
export const escapeAltitude=76;
export const stationClearance=60;
export const distanceToHome=f=>f.zone==='home'?f.altitude:
  Math.hypot(f.frame.elements[12],f.frame.elements[13]+homeRadius,f.frame.elements[14])-homeRadius;

export function canDock(f) {
  if (f.zone!=='space' || f.mode!=='manual') return false;
  const e=f.frame.elements;
  return e[14]<station.z-28 && Math.hypot(e[12]-dock.x,e[13]-dock.y,e[14]-dock.z)<77;
}
