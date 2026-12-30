import { MathUtils } from 'three';
import { lapLength, coastDistance } from './planet.js';
import { walkingRadius } from './streetScale.js';
import { beachRim, beachSlope, island, launchIsland, launchRim, sandRadius, stretch } from './islandLayout.js';

const {lerp,clamp,smoothstep}=MathUtils;
const across=(x,site)=>x-site.x-lapLength*Math.round((x-site.x)/lapLength);

// Signed distances along the walking globe. The private beach's five
// strips stay tangent to its house, while the bay follows the horizon.
export function sandLevel(dx,dz,r) {
  const rim=beachRim(Math.atan2(dz,dx/stretch));
  const u=clamp((r-sandRadius)/(rim-sandRadius),0,1)*beachSlope.length;
  const i=Math.min(Math.floor(u),beachSlope.length-1);
  return lerp(i===0?.38:beachSlope[i-1],beachSlope[i],u-i)+(dx*dx+dz*dz)/(2*walkingRadius);
}

export function beachDistance(x,z) {
  const dx=across(x,island)/stretch, dz=z-island.z;
  const r=Math.hypot(dx,dz);
  const gradient=Math.hypot(dx/stretch,dz)/(r || 1);
  return (r-beachRim(Math.atan2(dz,dx)))/Math.max(.6,gradient);
}

export function rockDistance(x,z) {
  const dx=across(x,launchIsland),dz=z-launchIsland.z;
  return Math.hypot(dx,dz)-launchRim(Math.atan2(dx,dz));
}

// Height of the seabed relative to the waves. The same depth drives
// wading, dive clearance, the follow camera and the visible sand shelf.
export function bayFloor(x,z) {
  const beach=beachDistance(x,z);
  if (beach<0) {
    const dx=across(x,island),dz=z-island.z;
    return sandLevel(dx,dz,Math.hypot(dx/stretch,dz));
  }
  const mainland=coastDistance(x,z);
  if (mainland<=0) return 0;
  const rock=rockDistance(x,z);
  const d=Math.min(mainland,beach,rock*1.45);
  const a=x*Math.PI*2/lapLength;
  const ridges=.42*Math.sin(a*12+z*.19)+.31*Math.sin(a*23-.43*z)+.11*Math.cos(a*69+.27*z);
  const deep=8.35+.82*Math.sin(a*6+z*.08);
  const sand=deep*Math.tanh(Math.max(0,d)*.68/deep)-smoothstep(d,2,10)*ridges;
  return -Math.max(.025,sand);
}
