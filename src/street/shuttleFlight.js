import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { longitude, midX, radius, streetFrame } from './planet.js';
import { pavementY } from './plan.js';
import { deckEye, deckRotation, distanceToHome, escapeAltitude, homeRadius, pad, padView, sunDirection } from './spaceMap.js';
import { island, padSite } from './islandLayout.js';
import { spaceWalkCamera } from './spaceWalk.js';

export { pad };
export const pilotEye=[0,2.55,2.1];
export const flightDuration=30;
const {smoothstep,lerp,clamp}=MathUtils;
const launchSite=new Matrix4().makeTranslation(0,pavementY,0)
  .multiply(streetFrame(island.x,island.z))
  .multiply(new Matrix4().makeTranslation(padSite.x,padSite.y,padSite.z));
const base=new Matrix4(), rotation=new Quaternion();
const radial=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),
  new Vector3(padSite.x,radius+padSite.y,padSite.z).normalize());

// The island is one rigid plane. Launch perpendicular to the concrete,
// then align with the globe's radial direction once clear of the beach.
export function launchRotation(f,out) {
  return out.identity().slerp(radial,smoothstep(distanceToHome(f),1,14));
}

export function flightBase(f,out) {
  return out.makeRotationFromQuaternion(launchRotation(f,rotation)).premultiply(launchSite);
}

export function launchAccess(x,z) {
  const dx=longitude(x-pad.x+midX), dz=z-pad.z;
  if (Math.hypot(dx,dz)>pad.radius) return false;
  // Room to circle the hull, wingtips and tail.
  return Math.abs(dx)>4.95 || Math.abs(dz)>5.93;
}

export function nearShuttle(run) {
  return !run.boat.aboard && launchAccess(run.distance,run.z);
}

export function createFlight(previous=null,cockpit=false) {
  return sampleFlight({previous,playing:false,rate:1,distance:1,az:0,tilt:0,
    mode:'pad',zone:'home',sunDirection,keys:new Set(),cockpit,lookYaw:0,lookPitch:0,lens:1,
    observing:false,walk:null,position:new Vector3(),navigation:'station',
    speed:0,vertical:0,turn:0,pitch:0,bank:0,paused:false,
    pose:new Matrix4(),frame:new Matrix4(),power:0,lift:0,gear:1,
    eye:new Vector3(),focus:new Vector3(),up:new Vector3(),tiltMatrix:new Matrix4()},0);
}

// The second basis vector points away from the planet. The pad is the
// north pole of this local coordinate system, even after a full circuit.
export function locateFlight(f) {
  const e=f.frame.elements, r=homeRadius+f.altitude;
  const horizontal=Math.hypot(e[1],e[9]);
  f.padDistance=radius*Math.atan2(horizontal,e[5]);
  f.padBearing=horizontal<1e-9 ? 0 : Math.atan2(-e[1],e[9]);
  f.frame.setPosition(e[4]*r,e[5]*r-homeRadius,e[6]*r);
  f.pose.copy(f.frame).multiply(f.tiltMatrix.makeRotationX(f.pitch)).multiply(f.tiltMatrix.makeRotationZ(f.bank));
  // Tilt the pilot's sightline with the limb of the small world. At high
  // altitude a level window would show only stars, even directly over land.
  f.windowTilt=lerp(.93*Math.acos(radius/(r+pilotEye[1]))*smoothstep(f.altitude,0,10)-f.pitch*.65,
    -.13,smoothstep(f.altitude,47,escapeAltitude));
  return f;
}

// Smooth vertical takeoff, a great circle around the miniature globe,
// then vertical descent onto the same set of landing marks.
export function sampleFlight(f,t) {
  f.t=clamp(t,0,flightDuration);
  const left=flightDuration-f.t, edge=Math.min(f.t,left);
  const cruise=smoothstep(edge,1,9);
  const progress=clamp((f.t-3)/(flightDuration-6),0,1);
  const angle=Math.PI*2*smoothstep(progress,0,1);
  const altitude=43*cruise;
  const climb=smoothstep(edge,2.5,4.7)*(1-smoothstep(edge,4.7,9));
  f.pitch=(f.t<left?-.51:.23)*climb;
  f.bank=.16*Math.sin(angle*2)*cruise;
  f.speed=(homeRadius+altitude)*Math.PI*12*progress*(1-progress)/(flightDuration-6);
  f.gear=1-smoothstep(edge,2.8,5.4);
  f.lift=smoothstep(edge,0,1.2)*(1-smoothstep(edge,2.8,5.5));
  f.power=smoothstep(edge,2.5,4.8)*(.34+.66*climb);
  f.altitude=altitude;
  f.phase=f.t===0?'Launch pad':left===0?'Landed':f.t<1?'Ignition':f.t<9?'Ascent':left<9?'Approach':'In orbit';
  // Keep camera roll independent of the vehicle's pitch and bank.
  f.frame.makeRotationX(angle);
  f.viewAz=lerp(padView.az,-2.44,smoothstep(edge,1,7))+.26*Math.sin(angle)*cruise;
  f.viewTilt=lerp(padView.tilt,.82,smoothstep(edge,2,10));
  return locateFlight(f);
}

export function flightCamera(f,camera,aspect) {
  flightBase(f,base);
  if (f.walk) {
    spaceWalkCamera(f.walk,base,camera,aspect);
  } else if (f.observing) {
    camera.position.copy(deckEye).applyMatrix4(base);
    camera.quaternion.setFromRotationMatrix(base).multiply(deckRotation);
    camera.rotateY(Math.PI-f.lookYaw);
    camera.rotateX(-f.lookPitch);
    camera.up.set(0,1,0).applyQuaternion(camera.quaternion);
    camera.fov=lerp(80,66,smoothstep(aspect,.65,1.5))*f.lens;
    camera.near=.05;
  } else if (f.cockpit) {
    camera.position.set(...pilotEye).applyMatrix4(f.pose).applyMatrix4(base);
    camera.quaternion.setFromRotationMatrix(f.tiltMatrix.multiplyMatrices(base,f.pose));
    camera.rotateX(f.windowTilt);
    camera.rotateY(-f.lookYaw);
    // Leave the lower edge of the instrument panel clear of the controls.
    camera.rotateX(.208+f.lookPitch);
    camera.rotateY(Math.PI);
    camera.up.set(0,1,0).applyQuaternion(camera.quaternion);
    camera.fov=lerp(86,78,smoothstep(aspect,.65,1.4))*f.lens;
    camera.near=.05;
  } else {
    const frame=f.level?.frame ?? f.frame;
    const yaw=f.viewAz+f.az;
    const tilt=clamp(f.viewTilt+f.tilt,.055,1.45);
    const groundRange=distanceToHome(f)<44 ? 25.2 : 18.8;
    const range=lerp(groundRange,25.7,smoothstep(f.altitude,1,42))*f.distance/Math.max(.34,Math.min(1,aspect));
    const side=range*Math.cos(tilt);
    f.up.set(0,1,0).transformDirection(frame).transformDirection(base);
    f.focus.set(0,1.62,0).applyMatrix4(frame).applyMatrix4(base);
    f.eye.set(side*Math.sin(yaw),1.62+range*Math.sin(tilt),side*Math.cos(yaw))
      .applyMatrix4(frame).applyMatrix4(base);
    camera.position.copy(f.eye);
    camera.up.copy(f.up);
    camera.lookAt(f.focus);
    camera.fov=lerp(48,58,smoothstep(distanceToHome(f),60,180)*smoothstep(f.altitude,44,120));
    camera.near=.12;
  }
  camera.aspect=aspect;
  camera.far=Math.max(1450,camera.position.length()+960);
  if (camera.view?.enabled) camera.clearViewOffset();
  else camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
