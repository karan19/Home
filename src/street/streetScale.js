import { Vector3 } from 'three';
import { sphereFrame, landscapePoint, lapLength, midX, midZ, longitude, surfaceFrame, streetFrame } from './planet.js';
import { pavementY } from './plan.js';
import { ROOF } from '../config/loft.js';

export const walkView = {yaw:0, pitch:.36, boom:4.25};
export function leaveSkyView(run) {
  if (run.beforeSky) Object.assign(run,run.beforeSky);
  run.beforeSky=null;
  run.skyTarget=null;
  run.skyZoom=1;
}
export const focusHeight = 1.24;
export const cameraHeight = focusHeight + walkView.boom*Math.sin(walkView.pitch);
const houseHeight = ROOF.position[1]+ROOF.size[1]/2-pavementY;
// A tangent from the default walking camera to the pavement should reach
// ten house heights. d² = (R+h)² - R², rounded to the nearest 10 metres.
const sightline = 10*houseHeight;
const radiusForSightline = (sightline**2-cameraHeight**2)/(2*cameraHeight);
export const walkingRadius = 10*Math.round(radiusForSightline/10);
export const horizon = Math.sqrt(cameraHeight*(2*walkingRadius+cameraHeight));

// Use one continuous arc through the neighborhood and both approaches.
export function streetArc(x,z=midZ,height=0) {
  return sphereFrame(x,z,walkingRadius,height);
}

// Recenter once per lap. The two approaches are copies of one another
// under a rigid rotation. Only scenery beyond the horizon changes sides.
export const walkFrame = (x,z,height)=>streetArc(midX+longitude(x),z,height);
export const furnitureFrame = (x,z)=>streetFrame(x,z,streetArc);
export const treeFrame = (x,z)=>surfaceFrame(x,z,streetSurface);
export const extent = lapLength-20;
export const waterEdge = 248;

export function streetSurface(x,z,out=new Vector3()) {
  return landscapePoint(x,z,streetArc,.48,out);
}

// Duplicate only the outer stretches of verge. Both copies keep the
// source tree's species, height and colour at the wrap.
export function approaches(items) {
  return items.flatMap(item=>{
    const x=midX+longitude(item[0]);
    const other=x+(x<midX?lapLength:-lapLength);
    const result=[[x,...item.slice(1)]];
    if (Math.abs(other-midX)<extent) result.push([other,...item.slice(1)]);
    return result;
  });
}
