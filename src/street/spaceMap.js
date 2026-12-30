import { Matrix4, Quaternion, Vector3 } from 'three';
import { radius } from './planet.js';
import { launchIsland, padSite } from './islandLayout.js';

// All destinations share the pad's coordinate system. These are model
// metres in the little planet, not distances or ephemerides for Earth.
export const pad={...padSite,x:launchIsland.x+padSite.x,z:launchIsland.z+padSite.z};
// Keep the jetty in view on the far side of the pad. Use the equivalent
// negative azimuth for the short pan to the chase camera.
export const padView={az:.93-2*Math.PI,tilt:.64};
export const homeRadius=Math.hypot(padSite.x,radius+padSite.y,padSite.z);
export const homeCenter=new Vector3(0,-homeRadius,0);
export const homeTilt=(90-47.6)*Math.PI/180;
export const homeLongitude=(270-122.33)/360;
export const moon=new Vector3(-232,234,585);
export const moonRadius=82;
// This is a teaching model. Compress orbital distances separately from
// body sizes and preserve their ratio from the centre of the globe.
export const lunarDistanceKm=384400;
export const lunarDistance=moon.distanceTo(homeCenter);
export const stationRange=2*lunarDistance;
export const station=new Vector3(0,132,Math.sqrt(stationRange**2-(132-homeCenter.y)**2));
// The shuttle origin is at its feet. The coupling and roll axis pass
// through the centre of the nose, level with the station axle.
export const portHeight=1.65;
// In shuttle coordinates, directly under the starboard pressure hatch.
export const ladderHinge=[-1.405,1.574,3.16];
export const ladderDrop=1.50,ladderReach=.67,ladderWidth=.84;
export function ladderHit(x,z,r) {
  const [side,,hatch]=ladderHinge;
  return x>side-ladderReach-.07-r && x<side+r && Math.abs(z-hatch)<ladderWidth/2+.055+r;
}

const ladderLength=Math.hypot(ladderDrop,ladderReach);
export function ladderCameraHit(x,y,z,r,lift=0) {
  if (!ladderHit(x,z,r)) return false;
  // A camera above the low end can look over the rungs. Test its swept
  // distance from the inclined plane, including the 9 cm tread overhang.
  const distance=((y-ladderHinge[1])*ladderReach-(x-ladderHinge[0])*ladderDrop)/ladderLength;
  return distance<r+.10 && distance+lift*ladderReach/ladderLength> -r-.10;
}
export const airlockX=-3.6;
export const bridgeBounds={left:-6.75,right:-1.87,near:1.32,far:10.66};
export const dock=station.clone().add(new Vector3(0,-portHeight,-29));
export const approachPoint=station.clone().add(new Vector3(14,6,-70));
// Coordinates local to the Moon's near side.
export const sunDirection=new Vector3(-.69,.44,.59).normalize();

const up=new Vector3(0,1,0);
export function facing(forward,vertical=up) {
  const z=forward.clone().normalize();
  const x=vertical.clone().cross(z);
  if (x.lengthSq()<1e-9) x.set(1,0,0).cross(z);
  x.normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,z.clone().cross(x),z));
}

export const approachAttitude=facing(dock.clone().sub(approachPoint).setZ(station.z-approachPoint.z));

export const nearSide=homeCenter.clone().sub(moon).normalize();
export const moonRotation=facing(nearSide);
export const orbitalSun=sunDirection.clone().applyQuaternion(moonRotation);
export const landingSite=moon.clone().addScaledVector(nearSide,moonRadius);
export const lunarGate=landingSite.clone().addScaledVector(nearSide,44);
export const siteRotation=facing(up.clone().projectOnPlane(nearSide),nearSide);

// The ship is beyond lunar orbit. Both Home and the Moon are now on
// the approach side, so mount the lift forward of the spinning habitat.
const deckAnchor=station.clone().add(new Vector3(0,0,-11.7));
const deckAxis=homeCenter.clone().sub(deckAnchor).cross(moon.clone().sub(deckAnchor)).normalize();
export const deckEye=deckAnchor.clone().addScaledVector(deckAxis,-13.1);
const homeRay=homeCenter.clone().sub(deckEye).normalize();
const moonRay=moon.clone().sub(deckEye).normalize();
export const deckRotation=facing(homeRay,deckAxis);
const localMoon=moonRay.applyQuaternion(deckRotation.clone().invert());
export const moonYaw=-Math.atan2(localMoon.x,localMoon.z);
export const moonPitch=-Math.asin(localMoon.y);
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
