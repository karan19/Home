import { MathUtils, Matrix4, Vector3 } from 'three';
import { buildingLots } from './buildingLots.js';
import { places } from './plan.js';
import { shopfronts } from './shopfronts.js';

// Fit the whole building in the usable part of the view, including
// projecting awnings, the café tables, and the high end of the gym roof.
// The eye and the camera's vertical axis follow the lot around the globe.
export function facadeView(id,width,height) {
  const {position,yaw}=shopfronts[id],lot=buildingLots(true)[id];
  const basis=new Matrix4().makeRotationY(yaw).setPosition(...position).premultiply(lot.matrix);
  const [w,,d]=places[id].size;
  const aspect=width/height,tan=MathUtils.clamp(.431/aspect,.405,.836);
  const fov=2*Math.atan(tan)*180/Math.PI;
  const top=id==='gym'?4.82:id==='office'?4.26:4.184;
  const front=id==='cafe'?2.35:id==='office'?1.45:.57;
  const angle=id==='gym'?-.297:id==='office'?.294:.308;
  const center=new Vector3(0,top*.44,-1.35);
  const direction=new Vector3(angle,.146,1).normalize();
  const right=new Vector3(1,0,-angle).normalize();
  const up=new Vector3().crossVectors(direction,right);
  const vAllowance=.93-Math.min(.42,244/height);
  let distance=0;
  for(const x of [-1,1]) for(const y of [-.16,top]) for(const z of [-d,front]) {
    const r=new Vector3(x*(w*.5+.43),y,z).sub(center);
    const span=Math.max(Math.abs(r.dot(right)) / (tan*aspect*.914), Math.abs(r.dot(up)) / (tan*vAllowance));
    distance=Math.max(distance,span+r.dot(direction));
  }
  const eye=center.clone().addScaledVector(direction,distance).applyMatrix4(basis);
  return {up:lot.up,eye,target:center.applyMatrix4(basis),fov,offset:Math.min(64,height*.14,Math.max(48,height*.088))};
}

// The entry and roof occupy about 11.4 m vertically in the oblique
// townhouse shot. Measure the dock in CSS pixels, then leave 30 px of sky
// above the roof. Keep the original orbit pivot for close inspection.
export function homeOverview(width,height) {
  const footer=width>1200?130:height<=500?158:180;
  const distance=Math.max(20,5+16*height/width,16+3700/height,
    5.5+11.39*height/Math.max(120,height-footer-30));
  const focal=height/(2*Math.tan(25*Math.PI/180));
  const floorY=height/2+5.2*focal/(distance-5.6);
  return {distance,offset:MathUtils.clamp(floorY+footer-height,0,footer*.475)};
}
