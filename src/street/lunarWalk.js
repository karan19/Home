import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { ladderHit, moon, moonRadius, moonRotation, siteRotation } from './spaceMap.js';

import { shipHit } from './stationWalk.js';
import { lunarGravity, takeoffSpeed } from './gravity.js';
export { lunarGravity } from './gravity.js';

const tau=2*Math.PI;
const up=new Vector3(0,1,0), normal=new Vector3(), position=new Vector3(), home=new Vector3();
const stepAxis=new Vector3(), forward=new Vector3(), turn=new Quaternion(), next=new Quaternion();
const orientation=new Quaternion(), level=new Quaternion(), identity=new Quaternion();
const siteToMoon=moonRotation.clone().invert().multiply(siteRotation);
const ray=new Vector3(), cross=new Vector3(), a=new Vector3(), b=new Vector3(), c=new Vector3(), d=new Vector3();
export const beacons=Array.from({length:12},(_,i)=>{
  const angle=(i+.5)*tau/12;
  return [5.8*Math.sin(angle),5.8*Math.cos(angle)];
});

// Ray from the lunar centre. Allow tiny negative barycentric weights
// on shared edges and the longitude seam so a foot never falls through.
function triangle(p,q,r) {
  const u=ray.dot(cross.crossVectors(q,r));
  const v=ray.dot(cross.crossVectors(r,p));
  const w=ray.dot(cross.crossVectors(p,q));
  const sum=u+v+w;
  if (sum<=0 || Math.min(u,v,w)<-1e-8*sum) return 0;
  return r.dot(cross)/sum;
}

// The rendered SphereGeometry has a regular angular grid. Intersect only
// the two triangles of the relevant cell, including the single cap triangles.
// Near the levelled landing zone a vertex can cross a cell boundary.
// direction is expressed in the lunar mesh's local frame (+Z at the pad).
export function lunarRadiusAt(geometry,direction) {
  const v=ray.copy(direction).normalize();
  if (!geometry) return v.z>.995 ? moonRadius/v.z : moonRadius;
  const {widthSegments:w,heightSegments:h,phiStart}=geometry.parameters;
  const vertices=geometry.attributes.position;
  const longitude=Math.atan2(v.z,-v.x)-phiStart;
  const col=Math.floor(MathUtils.euclideanModulo(longitude,tau)*w/tau)%w;
  const row=Math.min(h-1,Math.floor(Math.acos(MathUtils.clamp(v.y,-1,1))*h/Math.PI));
  for (let i=0;i<9;i++) {
    const cell=(4+i)%9;
    const y=row+Math.floor(cell/3)-1;
    if (y<0 || y>=h) continue;
    const x=(col+cell%3-1+w)%w;
    const k=y*(w+1)+x;
    a.fromBufferAttribute(vertices,k+1);
    b.fromBufferAttribute(vertices,k);
    c.fromBufferAttribute(vertices,k+w+1);
    d.fromBufferAttribute(vertices,k+w+2);
    const distance=(y>0 && triangle(a,b,d)) || (y<h-1 && triangle(b,c,d));
    if (distance) return distance;
  }
  return moonRadius;
}

// Fit a plane across the boot span. A single triangle normal would snap
// the ankles at every mesh edge. Keep the body and camera upright.
const patchCentre=new Vector3(), across=new Vector3(), sample=new Vector3();
function patchSlope(geometry,x,z) {
  across.set(x,0,z).applyQuaternion(orientation).applyQuaternion(siteToMoon);
  sample.copy(patchCentre).add(across);
  const ahead=lunarRadiusAt(geometry,sample)-sample.length();
  sample.copy(patchCentre).sub(across);
  const behind=lunarRadiusAt(geometry,sample)-sample.length();
  return (ahead-behind)/.64;
}

function locate(walk,geometry) {
  normal.copy(up).applyQuaternion(walk.lunarAttitude);
  const radius=lunarRadiusAt(geometry,position.copy(normal).applyQuaternion(siteToMoon));
  position.copy(normal).multiplyScalar(radius);
  walk.x=position.x;
  walk.z=position.z;
  walk.range=moonRadius*Math.atan2(Math.hypot(normal.x,normal.z),normal.y);
  walk.canBoard=walk.range<=6.5;
  // Keep both feet level on the touchdown apron. Away from it the
  // transported frame is continuous even when walking over a pole.
  orientation.copy(walk.lunarAttitude);
  if (walk.range<11) {
    level.setFromUnitVectors(normal,up).slerp(identity,MathUtils.smoothstep(walk.range,7,11));
    orientation.premultiply(level);
  }
  if (geometry && walk.range>7) {
    patchCentre.copy(position).applyQuaternion(siteToMoon);
    walk.groundNormal.set(-patchSlope(geometry,.32,0),1,-patchSlope(geometry,0,.32)).normalize();
  } else walk.groundNormal.copy(up);
  home.set(-position.x,moonRadius-position.y,-position.z)
    .applyQuaternion(turn.copy(orientation).invert());
  walk.bearing=Math.atan2(home.x,home.z);
  // A loop on a sphere can rotate the traveller's axes relative to the
  // parked ship. Its camera clearance checks use the landing site's axes.
  forward.set(0,0,1).applyQuaternion(orientation);
  walk.siteYaw=Math.atan2(forward.x,forward.z);
  position.applyQuaternion(siteRotation).add(moon);
  walk.frame.makeRotationFromQuaternion(orientation.premultiply(siteRotation)).setPosition(position);
}

export function initMoonWalk(walk) {
  walk.frame ??= new Matrix4();
  walk.groundNormal=new Vector3(0,1,0);
  Object.assign(walk,{height:0,jump:null,landing:0,landings:0});
  walk.lunarAttitude=new Quaternion().setFromUnitVectors(up,normal.set(-3.6,moonRadius,3.2).normalize());
  locate(walk);
  return walk;
}

function clearLandingSite(n) {
  if (n.y<.99) return true;
  const x=n.x*moonRadius/n.y, z=n.z*moonRadius/n.y;
  const side=Math.abs(x);
  // The cabin, engines and swept wings leave room to circle the ship.
  if (shipHit(x,null,z,.38) || ladderHit(x,z,.34) || (side<1.89 && z>-5.9 && z<5.95) ||
      (side<3.13 && z>-5.9 && z<1.98) ||
      (side<4.96 && z>-4.58 && z<1.21)) return false;
  for (const [bx,bz] of beacons) {
    if ((x-bx)**2+(z-bz)**2<.42**2) return false;
  }
  return true;
}

function step(walk,dx,dz) {
  const distance=Math.hypot(dx,dz);
  stepAxis.set(dz,0,-dx).multiplyScalar(1/distance);
  turn.setFromAxisAngle(stepAxis,distance/moonRadius);
  next.multiplyQuaternions(walk.lunarAttitude,turn).normalize();
  if (!clearLandingSite(normal.copy(up).applyQuaternion(next))) return 0;
  walk.lunarAttitude.copy(next);
  return distance;
}

export function moveMoonWalk(walk,dx,dz,geometry) {
  const distance=Math.hypot(dx,dz);
  if (!distance) return 0;
  // Short substeps keep the narrow landing lights solid. If a diagonal
  // meets an obstacle, slide along its free axis like the island walk.
  const count=Math.ceil(distance/.16);
  dx/=count;
  dz/=count;
  let travelled=0;
  for (let i=0;i<count;i++) {
    let moved=step(walk,dx,dz);
    if (!moved && dx && dz) moved=step(walk,dx,0) || step(walk,0,dz);
    if (!moved) break;
    travelled+=moved;
  }
  locate(walk,geometry);
  return travelled;
}

// Metres and seconds. Keep lunar surface gravity even on the miniature
// globe. A 2.4 m/s push-off would raise the same person about 29 cm on Earth.
const previousUp=new Vector3(), previousGround=new Vector3(), groundStep=new Vector3();
export function beginMoonJump(walk,vx,vz) {
  walk.jump={vx,vz,velocity:takeoffSpeed,time:0};
  walk.landing=0;
}

export function advanceMoonJump(walk,dt,geometry) {
  const jump=walk.jump;
  let distance=0;
  // Preserve the takeoff velocity in the transported tangent frame. The
  // camera can turn freely without steering the astronaut through a vacuum.
  const count=Math.ceil(dt*120);
  const h=dt/count;
  for (let i=0;i<count;i++) {
    previousGround.setFromMatrixPosition(walk.frame);
    previousUp.setFromMatrixColumn(walk.frame,1);
    distance+=moveMoonWalk(walk,jump.vx*h,jump.vz*h,geometry);
    // Subtract only the change in terrain elevation. Averaging the two
    // local verticals cancels the globe's curvature along a level arc.
    groundStep.setFromMatrixPosition(walk.frame).sub(previousGround);
    const rise=groundStep.dot(normal.setFromMatrixColumn(walk.frame,1).add(previousUp))*.5;
    walk.height+=(jump.velocity-.5*lunarGravity*h)*h-rise;
    jump.velocity-=lunarGravity*h;
    jump.time+=h;
    if (walk.height<=0) {
      walk.height=0;
      walk.jump=null;
      walk.landing=.26;
      walk.landings++;
      break;
    }
  }
  return distance;
}
