import { Matrix4, Vector3, MathUtils } from 'three';
import { road } from './plan.js';

export const midX = (road.left + road.right) / 2;
export const midZ = (road.near + road.far) / 2;
export const radius = 52;
export const depth = radius;
export const lapLength = 2*Math.PI*radius;
export const pole = lapLength/4;
export const wrap = x => ((x % lapLength) + lapLength) % lapLength;
export const longitude = x => wrap(x - midX + lapLength/2) - lapLength/2;

// x and z are distances along the equator and meridian. Subtracting the
// radius via half angles keeps millimetre relief accurate at walking scale.
export function sphereFrame(x,z,r,height=0) {
  const angle = (midX-x)/r, latitude = (z-midZ)/r;
  const dy = height-2*(r+height)*Math.sin(latitude/2)**2;
  return {
    x:midX-(r+dy)*Math.sin(angle),
    y:dy-2*(r+dy)*Math.sin(angle/2)**2,
    z:midZ+(r+height)*Math.sin(latitude),
    angle, latitude,
  };
}

export function roadFrame(x,z=midZ,height=0) {
  return sphereFrame(midX+longitude(x),z,radius,height);
}

// Small hills only beyond the occupied plots. Keep the road, the four
// addresses, the shoreline and the polar caps on the sphere itself.
export function landscapeHeight(x,z,relief) {
  const d=Math.abs(z-midZ), s=longitude(x);
  const quarter=lapLength/4;
  const fromLot=Math.abs(x-Math.round(x/quarter)*quarter);
  return relief*MathUtils.smoothstep(d,9,22)*MathUtils.smoothstep(fromLot,13,27)
    *(1-MathUtils.smoothstep(d,21,29))*Math.sin(8*Math.PI*s/lapLength+z*.17)*Math.cos(14*Math.PI*s/lapLength-z*.3);
}

export function landscapePoint(x,z,sample,relief,out) {
  const f=sample(x,z,landscapeHeight(x,z,relief));
  return out.set(f.x,f.y,f.z);
}

export function surface(x,z,out=new Vector3()) {
  return landscapePoint(x,z,roadFrame,.64,out);
}

export function surfaceFrame(x,z,sample=surface) {
  const p = sample(x,z);
  const right = sample(x+.02,z).sub(sample(x-.02,z)).normalize();
  const up = sample(x,z+.02).sub(sample(x,z-.02)).cross(right).normalize();
  const forward = new Vector3().crossVectors(right,up);
  return new Matrix4().makeBasis(right,up,forward).setPosition(p);
}

export function streetFrame(x,z,sample=roadFrame) {
  const f = sample(x,z);
  return new Matrix4().makeRotationZ(f.angle)
    .multiply(new Matrix4().makeRotationX(f.latitude)).setPosition(f.x,f.y,f.z);
}

// The shoreline is fixed. Trees and the beach use the same distance field.
export function coastAt(x,side) {
  const a = 2*Math.PI*((x-midX)/lapLength+.5);
  return 36 + 3.6*Math.cos(3*a+side*.7) + 2.9*Math.sin(5*a-.8)
    + .47*Math.sin(8*a+side) + .21*Math.cos(14*a-.8);
}

// Signed meridian distance to the nearer shore. Positive on the sea
// side, negative on dry land. The two coasts have different contours.
export function coastDistance(x,z) {
  const d=z-midZ;
  return Math.abs(d)-coastAt(x,d<0 ? -1 : 1);
}
