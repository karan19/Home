import { MathUtils, Matrix4, Vector3 } from 'three';
import { driveway } from '../config/outsideCoordinates.js';
import { streetCrossings, wrappedX } from './addresses.js';
import { buildingLots } from './buildingLots.js';
import { carPoint } from './driving.js';
import { streetFrame } from './planet.js';
import { pavementY, road } from './plan.js';
import { crossingHeight } from './roadGeometry.js';
import { furnitureFrame } from './streetScale.js';

const {smoothstep,lerp}=MathUtils;
const pathEnd=road.near-2.5;
const up=new Vector3();

// The garage stands on the house's rigid foundation. Blend to the same
// tangent as the asphalt across the sidewalk, including at the lap seam.
export function carFrame(x,z,street=true) {
  const streetPose=street?furnitureFrame(x,z):streetFrame(x,z);
  if(z>=road.near) return streetPose;
  const lot=buildingLots(street).home;
  const flat=new Matrix4().makeTranslation(0,-pavementY,0).multiply(lot.pathMatrix)
    .multiply(new Matrix4().makeTranslation(wrappedX(x),pavementY,z));
  if(z<=pathEnd) return flat;
  const w=smoothstep(z,pathEnd,road.near);
  const p=new Vector3().setFromMatrixPosition(flat).lerp(new Vector3().setFromMatrixPosition(streetPose),w);
  const normal=up.setFromMatrixColumn(flat,1).lerp(new Vector3().setFromMatrixColumn(streetPose,1),w).normalize();
  return flat.makeRotationZ(Math.atan2(-normal.x,normal.y))
    .multiply(new Matrix4().makeRotationX(Math.asin(normal.z))).setPosition(p);
}

function tyreHeight({x,z}) {
  if(z<pathEnd) return driveway.rise*(1-smoothstep(z,pathEnd-.36,pathEnd));
  return crossingHeight(wrappedX(x),streetCrossings)*smoothstep(z,road.near-.24,road.near+.065);
}

// Fit a plane to the four tyre patches. The body follows the mean grade
// and the wheels take the remaining travel independently over a ramp.
export function roadSupport(car) {
  const {track,front,rear}=car.spec;
  const heights=[tyreHeight(carPoint(car,track,front)),tyreHeight(carPoint(car,-track,front)),
    tyreHeight(carPoint(car,track,-rear)),tyreHeight(carPoint(car,-track,-rear))];
  const [fl,fr,rl,rr]=heights;
  const nose=(fl+fr)*.5,tail=(rl+rr)*.5;
  const trim=Math.atan((tail-nose)/(front+rear));
  const bank=Math.atan((fl-fr+rl-rr)/(4*track));
  const lift=lerp(tail,nose,rear/(front+rear));
  return {lift,trim,bank,heights};
}

export function drivingMotion(d,t,gait) {
  const car=d.car;
  const frame=carFrame(wrappedX(car.x),car.z);
  const normal=up.setFromMatrixColumn(frame,1);
  const {lift,trim,bank,heights}=roadSupport(car);
  const point=new Vector3().setFromMatrixPosition(frame).addScaledVector(normal,lift);
  const pitch=trim-.0019*(d.acceleration??0);
  const roll=bank+MathUtils.clamp(d.turn*d.speed*d.speed*.0014,-.044,.044);
  return {
    x:point.x,y:point.y+pavementY,z:point.z,latitude:Math.asin(normal.z),angle:Math.atan2(-normal.x,normal.y),
    trim:pitch,bank:roll,lift,heights,grade:trim,crossfall:bank,heading:Math.PI/2-car.yaw,
    manual:true,driving:true,distance:car.x,speed:Math.abs(d.speed),gait,t,footfall:false,
  };
}
