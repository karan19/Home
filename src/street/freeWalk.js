import { Euler, MathUtils, Vector3 } from 'three';
import { leaveSkyView, walkFrame, walkView } from './streetScale.js';
import { longitude, midX, midZ } from './planet.js';
import { pavementY, road } from './plan.js';
import { crossingHeight } from './roadGeometry.js';
import { streetCrossings } from './addresses.js';
import { advanceDrive, clearOnFoot, createCars, doorSpace, enterCar } from './driving.js';
import { drivingMotion } from './vehicleMotion.js';
import { stepAt } from './walker.js';
import { advanceBoat, createBoat, deckHeight, walkingHeight, pathStart } from './waterfront.js';
import { advanceSwim, bayStep, swimVector } from './swimming.js';
import { lotFrame } from './coastalWalk.js';
import { stairContact, walkPace } from './walkStairs.js';
import { advanceLab, labBusy } from './labWork.js';
import { labFrame } from './labPlan.js';

const {clamp, smoothstep} = MathUtils;
const offset=new Vector3(), rotation=new Euler();

export function freeWalk(distance=0, direction=1, returnTo='planet', cars=createCars()) {
  return {
    manual:true, distance, z:9.18, follow:true, keys:new Set(), returnTo, boat:createBoat(), cars,
    ...walkView, yaw:direction===1 ? 0 : Math.PI,
  };
}

export function startDrive(cars,car=cars[0],returnTo='planet',outside=false) {
  const run=freeWalk(car.x,1,returnTo,cars);
  const door=doorSpace(run,car);
  if(door) Object.assign(run,{distance:door.x,z:door.z,elevation:door.elevation,yaw:car.yaw+door.side*1.12,pitch:.33});
  if (!outside) enterCar(run,car,true);
  return run;
}

export function advanceFreeWalk(run, delta) {
  if (run.beforeSky && run.keys.size) leaveSkyView(run);
  // A demand-rendered frame can be seconds old. A tap after a pause
  // should take the same small step as a tap while already moving.
  const dt=delta>.13 && !run.motion?.speed && !run.swim && !run.boat.aboard && !labBusy(run) ? 1/60 : Math.min(delta,.08);
  const {boat}=run;
  const t=(run.motion?.t ?? 0)+dt;
  const work=advanceLab(run,dt,t);
  if(work) return run.motion=work;
  if(run.drive) {
    const d=advanceDrive(run,dt);
    if(d) return run.motion=drivingMotion(d,t,run.motion?.gait ?? 0);
  }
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
  const scale=1/Math.max(1,Math.hypot(forward,right));
  const vx=scale*(forward*Math.cos(yaw)-right*Math.sin(yaw));
  const vz=scale*(forward*Math.sin(yaw)+right*Math.cos(yaw));
  const length=dt*walkPace(run);
  const [dx,dz]=run.swim && !run.swim.crossing ? swimVector(run.swim,vx,vz,keys.has('shift'),dt) :
    [length*vx,length*vz];
  const x0=run.distance, z0=run.z;
  // Separate axes let the resident slide along a car or a sidewalk edge.
  function tryStep(x,z) {
    if (!clearOnFoot(run.cars,x,z)) return false;
    const height=walkingHeight(x,z,run.swim ? .38 : run.elevation,run.layout);
    if (run.swim || height==null && Math.abs(z-midZ)>28) return bayStep(run,x,z,height);
    if (height==null) return false;
    run.distance=x;
    run.z=z;
    run.elevation=height;
    return true;
  }
  if (dx) tryStep(x0+dx,z0);
  if (dz) tryStep(run.distance,z0+dz);
  const xMove=run.distance-x0, zMove=run.z-z0;
  const moved=Math.hypot(xMove,zMove);
  const water=run.swim ? advanceSwim(run,dt,moved,t) : null;
  const gait=(last?.gait ?? 0)+moved*(1-(water?.weight ?? 0));
  const stairs=water ? null : stairContact(run.distance,run.z,run.elevation ?? 0);
  const step=stairs ? stairs.index : stepAt(gait);
  const heading=last?.heading ?? Math.PI/2-yaw;
  const turn=water?.heading!=null ? water.heading-heading : moved>length*.075 ? Math.atan2(xMove,zMove)-heading : 0;
  const targetSpeed=dt ? moved/dt : 0;
  const speed=(last?.speed ?? 0)+clamp(targetSpeed-(last?.speed ?? 0),-dt*14,dt*14);
  const curb=Math.min(run.z-road.near,road.far-run.z);
  const drop=water ? water.drop : run.z>pathStart ? deckHeight(run.distance,run.z,run.elevation ?? .38) :
    curb>0 ? crossingHeight(midX+longitude(run.distance),streetCrossings)*smoothstep(curb,0,.17) : run.elevation ?? 0;
  const support=drop+(stairs?.lift ?? 0);
  const frame=(!water && labFrame(run.distance,run.z,(run.elevation??.38)+(stairs?.lift??0))) ||
    lotFrame(run.distance,run.z,support) || walkFrame(run.distance,run.z,support);
  run.motion={
    ...frame, manual:true, distance:run.distance, y:pavementY+frame.y,
    heading:heading+clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*14,dt*14),
    gait, speed, t, step, water, stairs, footfall:!water && moved>0 && step!==(last?.step ?? 0),
    activityTime:null,
  };
  return run.motion;
}
