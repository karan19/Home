import { Euler, MathUtils, Vector3 } from 'three';
import { leaveSkyView, walkFrame, walkView } from './streetScale.js';
import { longitude, midX } from './planet.js';
import { pavementY, road } from './plan.js';
import { crossingHeight } from './roadGeometry.js';
import { streetCrossings } from './addresses.js';
import { streetVehicles as vehicles } from './parkedCars.js';
import { benches, lamps } from './streetFurniture.js';
import { stepAt } from './walker.js';
import { advanceBoat, createBoat, deckHeight, walkingHeight, pathStart } from './waterfront.js';

const {clamp, smoothstep} = MathUtils;
const clearance = .32;
const offset=new Vector3(), rotation=new Euler();
const obstacles = [
  ...vehicles.map(({x,z})=>[x,z,2.3,1.08]),
  ...benches.map(([x,z])=>[x,z,.97,.29]),
  ...lamps.map(([x,z])=>[x,z,.13,.13]),
];

export function freeWalk(distance=0, direction=1, returnTo='planet') {
  return {
    manual:true, distance, z:9.18, follow:true, keys:new Set(), returnTo, boat:createBoat(),
    ...walkView, yaw:direction===1 ? 0 : Math.PI,
  };
}

// Test a circular footprint in unrolled street coordinates. The same
// five cars and the same furniture must block the resident on every lap.
function canStand(distance,z) {
  for (const [x,at,w,d] of obstacles) {
    const dz=Math.abs(z-at)-d;
    if (dz>=clearance) continue;
    const dx=Math.abs(longitude(distance-x+midX))-w;
    if (Math.max(dx,0)**2+Math.max(dz,0)**2 < clearance**2) return false;
  }
  return true;
}

export function advanceFreeWalk(run, delta) {
  if (run.beforeSky && run.keys.size) leaveSkyView(run);
  const dt=Math.min(delta,.08);
  const {boat}=run;
  const t=(run.motion?.t ?? 0)+dt;
  boat.swell=.021*Math.sin(2.45*t)+.009*Math.sin(3.91*t);
  boat.trim=.007*Math.sin(2.45*t+.4)-Math.max(0,boat.speed)*.003;
  const steer=Number(run.keys.has('a'))-Number(run.keys.has('d'));
  const bank=boat.aboard && !boat.slip ? -steer*boat.speed*.009 : 0;
  boat.bank=MathUtils.damp(boat.bank ?? 0,bank,5,dt);
  if (boat.aboard) {
    advanceBoat(run,dt);
    if (boat.aboard) {
      const last=run.motion;
      // Apply the deck transform in the hull's frame. Using a second
      // longitude for the feet would separate them at the lap boundary.
      const frame=walkFrame(boat.x,boat.z,boat.swell);
      const {trim,heading,bank}=boat;
      offset.set(0,.45,-.45).applyEuler(rotation.set(trim,heading,bank,'YXZ'))
        .applyEuler(rotation.set(frame.latitude,0,frame.angle,'ZXY'));
      run.motion={...frame,manual:true,pilot:true,distance:boat.x,
        x:frame.x+offset.x,y:pavementY+frame.y+offset.y,z:frame.z+offset.z,
        trim,heading,bank,gait:last?.gait ?? 0,speed:0,t,footfall:false};
      return run.motion;
    }
  }
  const {keys, yaw, motion:last}=run;
  const forward=Number(keys.has('w'))-Number(keys.has('s'));
  const right=Number(keys.has('d'))-Number(keys.has('a'));
  const length=dt*(keys.has('shift') ? 2.55 : 1.65)/Math.max(1,Math.hypot(forward,right));
  const dx=length*(forward*Math.cos(yaw)-right*Math.sin(yaw));
  const dz=length*(forward*Math.sin(yaw)+right*Math.cos(yaw));
  const x0=run.distance, z0=run.z;
  // Separate axes let the resident slide along a car or a sidewalk edge.
  function tryStep(x,z) {
    const height=walkingHeight(x,z,run.elevation);
    if (height==null || (z<=pathStart-clearance && !canStand(x,z))) return false;
    run.distance=x;
    run.z=z;
    run.elevation=height;
    return true;
  }
  if (dx) tryStep(x0+dx,z0);
  const z=Math.max(z0+dz,road.near-2.5+clearance);
  if (dz && !tryStep(run.distance,z) && z0<=pathStart-clearance && z>pathStart-clearance) run.z=pathStart-clearance;
  const xMove=run.distance-x0, zMove=run.z-z0;
  const moved=Math.hypot(xMove,zMove);
  const gait=(last?.gait ?? 0)+moved;
  const step=stepAt(gait);
  const heading=last?.heading ?? Math.PI/2-yaw;
  const turn=moved>length*.075 ? Math.atan2(xMove,zMove)-heading : 0;
  const targetSpeed=dt ? moved/dt : 0;
  const speed=(last?.speed ?? 0)+clamp(targetSpeed-(last?.speed ?? 0),-dt*14,dt*14);
  const curb=Math.min(run.z-road.near,road.far-run.z);
  const drop=run.z>pathStart ? deckHeight(run.distance,run.z,run.elevation ?? .38) :
    crossingHeight(midX+longitude(run.distance),streetCrossings)*smoothstep(curb,0,.17);
  const frame=walkFrame(run.distance,run.z,drop);
  run.motion={
    ...frame, manual:true, distance:run.distance, y:pavementY+frame.y,
    heading:heading+clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*14,dt*14),
    gait, speed, t, step, footfall:moved>0 && step!==(last?.step ?? 0),
    activityTime:null,
  };
  return run.motion;
}
