import { MathUtils } from 'three';
import { driveway, OUTSIDE, vehicleSizes } from '../config/outsideCoordinates.js';
import { addresses } from './addresses.js';
import { nearestX } from './piers.js';
import { road } from './plan.js';
import { midZ } from './planet.js';
import { streetVehicles } from './parkedCars.js';
import { benches, lamps, lantern } from './streetFurniture.js';
import { leaveSkyView, walkView } from './streetScale.js';
import { walkingHeight } from './waterfront.js';

const {abs,cos,sin,hypot,PI}=Math;
const {clamp,damp,smoothstep,lerp}=MathUtils;
const radius=.32;
const furniture=[
  ...benches.map(([x,z])=>[x,z,.97,.29,radius]),
  ...lamps.map(([x,z])=>[x,z,0,0,radius+lantern.foot]),
];

// Axles and seat positions are measured in the centred GLBs. Local +Z is
// the nose, +X is the driver's side. Street yaw runs from east towards +Z.
export const vehicles={
  mclaren:{name:'McLaren 675LT',front:1.187,rear:1.476,track:.798,tyres:[.323,.331],
    seat:[.319,.324,-.144],wheel:[.319,.69,.452],power:7.85,limit:25.5},
  carrera:{name:'Porsche 911',front:1.218,rear:1.268,track:.763,tyres:[.334,.334],
    seat:[.316,.392,-.279],wheel:[.316,.743,.256],power:6.8,limit:23.5},
};

export function createCars() {
  const [x,,z]=OUTSIDE.car.position;
  return [...streetVehicles,{x,z,model:'mclaren',tint:'#ffffff'}].map((car,id)=>({
    ...car,id,spec:vehicles[car.model],size:vehicleSizes[car.model],
    yaw:id===streetVehicles.length ? PI/2 : car.z<midZ ? PI : 0,
  }));
}

// Launch beside the selected destination, or in the driveway at Home.
export function carForPlace(cars,place) {
  const home=place==='home';
  const x=home?driveway.x:addresses[place]??0,z=home?OUTSIDE.car.position[2]:midZ;
  const gap=car=>hypot(nearestX(car.x,x)-x,car.z-z);
  return cars.reduce((best,car)=>gap(car)<gap(best)?car:best);
}

export function carPoint(car,left,ahead) {
  const {x,z,yaw}=car;
  return {x:x+sin(yaw)*left+cos(yaw)*ahead,z:z-cos(yaw)*left+sin(yaw)*ahead};
}

function relative(car,x,z) {
  const dx=x-nearestX(car.x,x),dz=z-car.z;
  return {left:dx*sin(car.yaw)-dz*cos(car.yaw),ahead:dx*cos(car.yaw)+dz*sin(car.yaw)};
}

function distanceToCar(car,x,z) {
  const {left,ahead}=relative(car,x,z);
  return hypot(Math.max(0,abs(left)-car.size.width/2),Math.max(0,abs(ahead)-car.size.length/2));
}

// A parked car is an oriented obstacle wherever the player left it, even
// after the globe recentres. Keep the same clearance as the old fixed bays.
export function clearOnFoot(cars,x,z) {
  if(z< -6 || z>road.far+3) return true;
  for(const car of cars) {
    if(abs(z-car.z)<3 && distanceToCar(car,x,z)<(car.z<road.near-2.5 ? .245 : radius)) return false;
  }
  for(const [u,v,w,d,r] of furniture) {
    const dz=abs(z-v)-d;
    if(dz>=r) continue;
    const dx=abs(x-nearestX(u,x))-w;
    if(Math.max(dx,0)**2+Math.max(dz,0)**2<r*r) return false;
  }
  return true;
}

export function nearbyCar(run) {
  if(!run?.manual || !run.cars || run.drive || run.boat.aboard || run.swim || run.elevation>.32) return;
  let nearest, distance=1.78;
  for(const car of run.cars) {
    if(abs(car.z-run.z)>4.2) continue;
    const d=distanceToCar(car,run.distance,run.z);
    if(d<distance) { nearest=car; distance=d; }
  }
  return nearest;
}

// Separating axes of both cars. A small margin keeps the wing mirrors
// apart. The other vehicle may be on the opposite side of the lap seam.
export function carsOverlap(a,b) {
  const x=nearestX(b.x,a.x)-a.x,z=b.z-a.z;
  if(abs(x)>5.2 || abs(z)>5.2) return false;
  const c=abs(cos(a.yaw-b.yaw)),s=abs(sin(a.yaw-b.yaw));
  for (const car of [a,b]) {
    const other=car===a ? b : a;
    const u=cos(car.yaw),v=sin(car.yaw);
    if (2*abs(x*u+z*v)>car.size.length+c*other.size.length+s*other.size.width+.08 ||
        2*abs(x*v-z*u)>car.size.width+c*other.size.width+s*other.size.length+.08) return false;
  }
  return true;
}

const apron=road.near-2.5;
// The only interruption to the curb is the drive at home. Check the
// corners and the points where an angled vehicle straddles the driveway.
export function onRoad(car) {
  const {size,yaw,z}=car;
  const extent=abs(sin(yaw))*size.length/2+abs(cos(yaw))*size.width/2;
  if(z+extent>road.far-.035) return false;
  if(z-extent>=road.near+.035) return true;
  const center=nearestX(driveway.x,car.x);
  if(abs(car.x-center)>4.8 || z-extent<driveway.z-driveway.depth/2) return false;
  const corners=[];
  for(const i of [-1,1]) for(const j of [-1,1]) {
    corners.push(carPoint(car,i*size.width/2,j*size.length/2));
  }
  const fits=(x,v)=>abs(x-center)<driveway.width/2-.055+1.05*clamp((v-apron)/(road.near-apron),0,1);
  for(const {x,z:v} of corners) if(v<road.near+.035 && !fits(x,v)) return false;
  for(const [a,b] of [[0,1],[1,3],[3,2],[2,0]]) {
    const from=corners[a],to=corners[b];
    for (const v of [apron,road.near+.035]) {
      const t=(v-from.z)/(to.z-from.z);
      if(t>0 && t<1 && !fits(lerp(from.x,to.x,t),v)) return false;
    }
  }
  return true;
}

export function driveable(car,cars) {
  if(!onRoad(car)) return false;
  for(const other of cars) if(car!==other && carsOverlap(car,other)) return false;
  if(car.z<road.near+2.6) {
    for(const [x,z] of lamps) if(abs(z-car.z)<3 && distanceToCar(car,x,z)<lantern.foot+.04) return false;
  }
  return true;
}

// Search both doors before trying the ends. Use the walking solver to
// reject blocked pavement, garden furniture and exits into other cars.
export function doorSpace(run,car,side=1) {
  for(const end of [false,true]) for(const sign of [side,-side]) {
    for(const shift of [0,-.52,.52,-1.08,1.08]) {
      const left=end ? shift : sign*(car.size.width/2+.52);
      const ahead=end ? sign*(car.size.length/2+.56) : -.29+shift;
      const {x,z}=carPoint(car,left,ahead);
      if(!clearOnFoot(run.cars,x,z)) continue;
      const elevation=walkingHeight(x,z,0,run.layout);
      if(elevation!=null) return {x,z,left,ahead,elevation,side:sign};
    }
  }
}

function resetInput(run) {
  run.keys.clear();
  run.showKeys?.(new Set());
  run.updateHelm?.();
  run.invalidate?.();
}

export function enterCar(run,car=nearbyCar(run),seated=false) {
  if (!car || run.drive || !run.manual || run.swim || run.boat.aboard || !run.cars.includes(car)) return false;
  leaveSkyView(run);
  car.x=nearestX(car.x,run.distance);
  const approach=relative(car,run.distance,run.z);
  const door=doorSpace(run,car,seated || approach.left>=0 ? 1 : -1);
  if(!door) return false;
  const view={yaw:run.yaw,pitch:run.pitch,boom:run.boom};
  run.travelDirection=cos(car.yaw)>=0?1:-1;
  run.drive={
    car,door,approach,view,speed:0,steer:0,spin:0,braking:false,stopping:false,slip:0,
    horn:0,bump:0,turn:0,gear:1,rpm:870,gas:0,shift:0,impact:0,delay:0,
    stage:seated?'driving':'entering',progress:seated?1:0,open:0,seat:seated?1:0,
    chaseYaw:car.yaw,orbit:0,tilt:.255,range:6.35,look:0,cockpit:false,lights:null,
  };
  Object.assign(run,{distance:car.x,z:car.z,yaw:car.yaw,eye:false,skyZoom:1,firstPerson:false,elevation:0});
  run.onDrive?.(run.drive);
  resetInput(run);
  return true;
}

export function requestExit(run) {
  const d=run.drive;
  if(!d || d.stage==='leaving') return;
  d.stopping=true;
  d.cockpit=false;
  resetInput(run);
}

export function switchDriverView(run) {
  const d=run.drive;
  if(!d || d.stage!=='driving' || d.stopping) return;
  Object.assign(d,{cockpit:!d.cockpit,orbit:0,look:0,tilt:.255});
  run.updateHelm?.();
  run.invalidate?.();
}

function leaveCar(run,d) {
  const {x,z,elevation}=d.door;
  Object.assign(run,{...walkView,distance:x,z,elevation,drive:null,motion:null,
    yaw:d.car.yaw-(d.door.side>0?-1:1)*1.05,pitch:.29,firstPerson:false});
  run.onDrive?.(null);
  resetInput(run);
}

function shiftGears(d,dt) {
  const speed=abs(d.speed),ratio=d.car.model==='mclaren'?1.06:1;
  const bands=[0,8.6,15.7,21.2,28];
  d.shift=Math.max(0,d.shift-dt);
  if(d.speed<-.04) d.gear=-1;
  else if(d.gear<0 && d.speed>=0) d.gear=1;
  else if(d.gear>0 && !d.shift) {
    if(d.gear<4 && speed>bands[d.gear]*ratio) { d.gear++; d.shift=.17; }
    else if(d.gear>1 && speed<bands[d.gear-1]*ratio*.76) { d.gear--; d.shift=.11; }
  }
  const target=clamp(870+speed*(d.gear<0?460:5550/(bands[d.gear]*ratio))+d.gas*550,850,7300);
  d.rpm=damp(d.rpm,target,d.shift>0?18:10,dt);
}

function step(d,cars,keys,dt) {
  const car=d.car,{spec}=car;
  const throttle=d.stopping?0:Number(keys.has('w'))-Number(keys.has('s'));
  const hand=keys.has(' '),brake=d.stopping || throttle*d.speed<0;
  const speed=abs(d.speed);
  const steer=d.stopping?0:Number(keys.has('a'))-Number(keys.has('d'));
  d.braking=brake || hand || (throttle<0 && d.speed===0);
  d.delay=Math.max(0,d.delay-dt);
  d.impact=Math.max(0,d.impact-dt*4);
  d.gas=damp(d.gas,throttle && !brake && !hand && !d.delay?1:0,9,dt);
  d.steer=damp(d.steer,steer,steer?6.1:11,dt);
  if(abs(d.steer)<.001) d.steer=0;
  const previous=d.speed;
  if(brake || hand || !throttle) {
    const decel=hand?13.8:brake?10.9:1.29+.075*speed+.004*speed*speed;
    d.speed=Math.sign(previous)*Math.max(0,speed-dt*decel);
    if(brake && previous && !d.speed) d.delay=.24;
  } else if(!d.delay) {
    const power=throttle>0 ? spec.power*(1-.46*speed/spec.limit) : 4.75;
    // Ease down the short driveway at parking speed.
    const limit=lerp(4.35,spec.limit,smoothstep(car.z,apron+1,road.near+2));
    d.speed=clamp(previous+dt*throttle*power*(d.shift>.1?.5:1),-6.2,Math.max(previous,limit));
  }
  d.acceleration=damp(d.acceleration??0,(d.speed-previous)/dt,8,dt);
  shiftGears(d,dt);
  // Short steering lock at speed, full lock for manoeuvring. Rotate about
  // the rear axle so the front wheels actually lead the turn out of a bay.
  const manoeuvre=smoothstep(abs(sin(car.yaw)),.28,.85);
  d.turn=d.steer*lerp(.71/(1+speed*speed*.016),.8/(1+speed*speed*.003),manoeuvre);
  // The garden walls restrict steering until the nose clears the driveway.
  if(car.z<road.near+1.6 && sin(car.yaw)>.86 && d.speed>0) {
    const exit=road.near+(d.turn<0?.59:-.28);
    d.turn*=smoothstep(car.z,exit-.94,exit+.94);
  }
  d.slip=damp(d.slip,hand && speed>3 ? d.steer*.64 : 0,hand?8:4.5,dt);
  if(abs(d.slip)<.001) d.slip=0;
  if(!d.speed) return;
  const dist=d.speed*dt;
  const yaw=car.yaw, axis=PI*Math.round(yaw/PI);
  let angle=-dist*Math.tan(d.turn)/(spec.front+spec.rear)-dist*d.slip*.278;
  // Let go near the road heading to settle parallel with the lane.
  if(!steer && abs(yaw-axis)<.42 && speed>1 && !hand && car.z>road.near)
    angle+=(axis-yaw)*(1-Math.exp(-dt*4.3));
  const next=yaw+angle;
  const travel=yaw+angle/2+d.slip;
  const pivot=spec.rear*(1-abs(d.slip));
  const x=car.x,z=car.z;
  car.x+=dist*cos(travel)+pivot*(cos(next)-cos(yaw));
  car.z+=dist*sin(travel)+pivot*(sin(next)-sin(yaw));
  car.yaw=next;
  const sweeping=hand && abs(d.slip)>.08;
  if(!onRoad(car) && z>road.near && (abs(sin(next))<.49 || sweeping)) {
    // A glancing contact slides along the curb. Turn away without having
    // to reverse out of an invisible corner at every shallow contact.
    const away=(midZ-car.z)*dist*sin(next)>0;
    if(!away && !sweeping) car.yaw=axis+(yaw-axis)*Math.exp(-9*dt);
    const edge=.04+(abs(sin(car.yaw))*car.size.length+abs(cos(car.yaw))*car.size.width)/2;
    const slide=clamp(car.z,road.near+edge,road.far-edge);
    // Never snap a car sideways over a driveway corner to resolve a hit.
    if(abs(slide-car.z)<.24) car.z=slide;
    d.speed*=Math.exp(-dt*(away?.23:1.2));
    if(!away && !sweeping) d.slip*=.85;
  }
  if (!driveable(car,cars)) {
    Object.assign(car,{x,z,yaw});
    if(!d.bump || speed>1) d.reversing=d.speed<0;
    d.bump=1.1;
    d.impact=Math.max(d.impact,Math.min(1,speed/8));
    d.speed=0;
    d.slip=0;
    d.braking=true;
    return;
  }
  if(abs(d.speed)>.5) d.bump=0;
  d.spin+=dist;
}

// Bounded steps protect the mirrors and lamp bases even on slow displays.
// Progress drives the door, the seating pose and the camera together.
export function advanceDrive(run,dt) {
  const d=run.drive,{car}=d;
  d.notice=Math.max(0,(d.notice??0)-dt);
  d.horn=Math.max(0,d.horn-dt);
  d.bump=Math.max(0,d.bump-dt);
  if(d.stage==='driving') {
    let remaining=dt;
    while(remaining>1e-8) {
      const slice=Math.min(remaining,1/120);
      step(d,run.cars,run.keys,slice);
      remaining-=slice;
    }
    if(d.stopping && !d.speed) {
      const door=doorSpace(run,car);
      if(door) {
        d.door=door;
        d.stage='leaving';
        d.approach=door;
        d.lights=false;
      } else { d.stopping=false; d.notice=2; }
    }
  }
  if(d.stage!=='driving') {
    d.progress=clamp(d.progress+dt*(d.stage==='entering'?1:-1)/1.04,0,1);
    d.seat=smoothstep(d.progress,.23,.78);
    d.open=smoothstep(d.progress,.035,.29)*(1-smoothstep(d.progress,.73,1));
    if(d.progress>=1) d.stage='driving';
    if(!d.progress && d.stage==='leaving') { leaveCar(run,d); return; }
  }
  run.distance=car.x;
  run.z=car.z;
  run.yaw=car.yaw;
  // Let the chase camera trail the car slightly through a turn. During
  // a handbrake slide keep more of the direction of travel in view.
  const follow=car.yaw+d.slip*.32;
  d.chaseYaw=damp(d.chaseYaw,follow,9,dt);
  if(abs(d.chaseYaw-car.yaw)<.0005) d.chaseYaw=car.yaw;
  if(d.look>0) d.look=Math.max(0,d.look-dt);
  if(!d.look && !d.dragging && (abs(d.speed)>.3 || d.stopping)) {
    d.orbit=damp(d.orbit,0,4.3,dt);
    if(abs(d.orbit)<.001) d.orbit=0;
  }
  return d;
}
