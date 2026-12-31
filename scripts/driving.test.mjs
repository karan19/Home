import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, PerspectiveCamera, Vector3 } from 'three';
import { load, parkedModel } from './street-test-rig.mjs';
import { createWalker } from '../src/street/walker.js';
import { createPlanetPose } from '../src/street/planetMotion.js';
import { driverPose } from '../src/street/driverPose.js';
import { advanceFreeWalk, freeWalk, startDrive } from '../src/street/freeWalk.js';
import {
  carForPlace, carsOverlap, clearOnFoot, createCars, doorSpace, driveable, enterCar,
  nearbyCar, onRoad, requestExit, switchDriverView,
} from '../src/street/driving.js';
import { drivingCamera, lookAroundCar, resetCarView } from '../src/street/drivingCamera.js';
import { carFrame, roadSupport } from '../src/street/vehicleMotion.js';
import { createCarRig } from '../src/street/carRig.js';
import { carBatches } from '../src/street/parkedCars.js';
import { lapLength, midZ } from '../src/street/planet.js';
import { road } from '../src/street/plan.js';
import { carLights } from '../src/street/carLights.js';
import { carSound } from '../src/street/carSound.js';
import { walkingHeight } from '../src/street/waterfront.js';

function hold(run,keys,seconds,fps=60) {
  run.keys=new Set(keys);
  for(let i=0;i<Math.round(seconds*fps);i++) advanceFreeWalk(run,1/fps);
}
const close=(a,b,eps=.00001)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);

test('Drive finds a car near each address including the private driveway, even after a lap',()=>{
  const cars=createCars();
  for(const [place,id] of Object.entries({planet:0,street:0,home:5,gym:1,cafe:3,office:4})) {
    assert.equal(carForPlace(cars,place).id,id);
  }
  cars[5].x+=lapLength;
  assert.equal(carForPlace(cars,'home').id,5);
  cars[5].x+=60;
  assert.equal(carForPlace(cars,'home').id,2);
});

test('the resident can leave and re-enter all six existing cars with the car in its new spot',()=>{
  for(const car of createCars()) {
    const fleet=createCars(),target=fleet[car.id];
    const run=startDrive(fleet,target,'planet',true);
    const transitions=[];
    run.onDrive=d=>transitions.push(d?.car.id);
    assert.equal(fleet.length,6);
    assert.ok(driveable(target,fleet));
    assert.equal(nearbyCar(run),target);
    assert.ok(enterCar(run));
    assert.equal(nearbyCar(run),undefined);
    assert.equal(enterCar(run,target),false);
    hold(run,'',.47);
    assert.ok(run.drive.open>.9 && run.drive.seat>0 && run.drive.seat<1);
    hold(run,'',.61);
    assert.equal(run.drive.stage,'driving');
    assert.equal(run.drive.open,0);
    hold(run,'w',1.2);
    assert.equal(run.motion.footfall,false);
    assert.ok(run.drive.speed>3);
    requestExit(run);
    assert.equal(run.keys.size,0);
    hold(run,'',.09);
    assert.ok(run.drive.braking && run.drive.speed>0);
    hold(run,'',2.5);
    assert.equal(run.drive,null);
    assert.equal(nearbyCar(run),target);
    assert.ok(clearOnFoot(fleet,run.distance,run.z));
    assert.ok(clearOnFoot(fleet,car.x,car.z));
    assert.ok(walkingHeight(car.x,car.z,0)!=null);
    assert.equal(clearOnFoot(fleet,target.x,target.z),false);
    assert.deepEqual(transitions,[car.id,undefined]);
    assert.ok(enterCar(run));
    assert.equal(run.drive.car,target);
    assert.deepEqual(transitions,[car.id,undefined,car.id]);
  }
});

test('entry is proximity based and unavailable upstairs, underwater or while at the helm',()=>{
  const run=freeWalk(),car=run.cars[0];
  assert.equal(enterCar(run),false);
  Object.assign(run,{distance:car.x+lapLength,z:car.z+1.65,elevation:3});
  assert.equal(nearbyCar(run),undefined);
  run.elevation=0;
  run.swim={};
  assert.equal(enterCar(run),false);
  run.swim=null;
  run.boat.aboard=true;
  assert.equal(enterCar(run),false);
  run.boat.aboard=false;
  assert.equal(nearbyCar(run),car);
  assert.ok(enterCar(run));
  assert.ok(car.x>300);
});

test('brake to a stop before reversing, then accelerate forward and shift gears',()=>{
  const r=startDrive(createCars());
  hold(r,'w',1.8);
  assert.ok(r.drive.gear>=2 && r.drive.rpm>2600 && r.drive.speed>10);
  hold(r,'s',.28);
  assert.ok(r.drive.braking && r.drive.speed>0 && r.drive.speed<10);
  for(let i=0;i<100 && r.drive.speed>0;i++) hold(r,'s',1/60);
  hold(r,'s',.12);
  assert.equal(r.drive.speed,0);
  const at=r.distance;
  hold(r,'s',1.6);
  assert.equal(r.drive.gear,-1);
  assert.ok(r.distance>at && r.drive.speed<0);
  hold(r,'w',2);
  assert.ok(r.drive.speed>0 && r.drive.gear>0);
  hold(r,' ',2);
  assert.equal(r.drive.speed,0);
  assert.ok(r.drive.braking);
});

test('steering follows the nose, the wheels unwind, and the handbrake slips and slows faster',()=>{
  const r=startDrive(createCars());
  hold(r,'w',1);
  hold(r,'wa',.36);
  assert.ok(r.yaw<Math.PI-.2 && r.z>12.35);
  hold(r,'w',1.1);
  close(r.yaw,Math.PI,.01);
  assert.equal(r.drive.steer,0);
  const speed=r.drive.speed;
  hold(r,' d',.22);
  assert.ok(r.drive.slip<-.25 && r.drive.speed<speed-2.8);
  hold(r,' ',2);
  assert.equal(r.drive.speed,0);
  assert.ok(onRoad(r.drive.car));
});

test('both driveway turns clear the apron and the two nearest parked cars',()=>{
  for(const side of ['a','d']) {
    const cars=createCars(),car=cars.at(-1);
    const r=startDrive(cars,car);
    hold(r,'w'+side,3.42);
    hold(r,'w',1.5);
    assert.ok(side==='d'?r.distance< -20:r.distance>30);
    assert.ok(r.z>road.near+1 && r.z<road.far-1);
    assert.ok(driveable(car,cars));
    assert.ok(r.drive.speed>18);
  }
});

test('a clear lane loops without seams or differences between slow and fast displays',()=>{
  const positions=[];
  for(const fps of [15,30,60,120,144]) {
    const cars=createCars();
    const car=cars[0],start=car.x;
    car.z=midZ;
    const r=startDrive(cars);
    hold(r,'w',17,fps);
    assert.equal(r.drive.gear,4);
    close(r.drive.speed,car.spec.limit);
    assert.ok(r.distance<start-lapLength);
    close(r.drive.spin,start-r.distance,.001);
    assert.ok(!clearOnFoot(cars,car.x+lapLength,car.z));
    positions.push(r.distance);
  }
  assert.ok(Math.max(...positions)-Math.min(...positions)<.1);
  for(const street of [false,true]) {
    const first=carFrame(7.28,0,street),second=carFrame(7.28+lapLength,0,street);
    first.elements.forEach((n,i)=>close(n,second.elements[i]));
  }
});

test('the car stops at parked vehicles on either side of the seam and can back off',()=>{
  for(const forward of [1,-1]) {
    const cars=createCars(),[car,other]=cars;
    other.z=car.z;
    other.x=car.x-18*forward+lapLength;
    const r=startDrive(cars);
    hold(r,forward===1?'w':'s',4);
    assert.equal(r.drive.speed,0);
    assert.ok(r.drive.bump>0);
    assert.ok(!carsOverlap(car,other));
    assert.ok(!driveable({...car,x:car.x-forward*.28},[other]));
    hold(r,forward===1?'s':'w',.6);
    assert.ok(r.drive.speed*forward< -1);
  }
});

test('a blocked driver door yields to the clear passenger side',()=>{
  const [car,other]=createCars();
  const run=freeWalk(car.x,1,'planet',[car,other]);
  other.x=car.x;
  other.z=car.z+2.27;
  const door=doorSpace(run,car);
  assert.equal(door.side,-1);
  assert.ok(clearOnFoot(run.cars,door.x,door.z));
  car.yaw+=Math.PI/4;
  assert.ok(carsOverlap(car,other) && carsOverlap(other,car));
  assert.equal(onRoad(car),false);
});

test('articulating either GLB preserves all original triangles, wheels, doors, brakes and lighting',async()=>{
  for(const model of ['mclaren','carrera']) {
    const cars=createCars(),car=cars.find(c=>c.model===model);
    const batches=carBatches(await parkedModel(model),model,cars);
    const rig=createCarRig(car,batches);
    const parts=rig.body.getObjectsByProperty('isMesh',true);
    const original=parts.filter(m=>m.name && batches.some(b=>b.geometry.attributes.position===m.geometry.attributes.position));
    assert.equal(original.reduce((n,m)=>n+m.geometry.index.count,0),batches.reduce((n,b)=>n+b.geometry.index.count,0));
    for(const mesh of parts) {
      mesh.geometry.computeBoundingSphere();
      assert.ok(Number.isFinite(mesh.geometry.boundingSphere.radius),mesh.name);
    }
    const run=startDrive(cars,car),d=run.drive;
    const first=advanceFreeWalk(run,1/60);
    rig.pose(d,first,false);
    const lamp=id=>parts.find(m=>m.name.startsWith(id+' ')).material.emissiveIntensity;
    assert.ok(lamp('head')<.1 && lamp('tail')<.1 && lamp('reverse')===0);
    d.open=1;
    rig.pose(d,first,true);
    assert.ok(Math.abs(rig.doors[0].hinge.rotation.y)>.4);
    assert.equal(rig.doors[1].hinge.rotation.y,0);
    assert.ok(lamp('head')>2 && lamp('tail')>1);
    d.open=0;
    hold(run,'wa',.6);
    rig.pose(d,run.motion,true);
    close(rig.doors[0].hinge.rotation.y,0);
    for(const [i,{wheel,swivel,r}] of rig.wheels.entries()) {
      assert.ok(wheel.children.length>0);
      if(i<2) assert.ok(swivel.rotation.y>.15);
      else assert.equal(swivel.rotation.y,0);
      close(wheel.rotation.x,d.spin/r%(Math.PI*2));
    }
    d.lights=false;
    hold(run,'s',.04);
    rig.pose(d,run.motion,true);
    assert.ok(lamp('tail')>4 && lamp('head')<.1);
    hold(run,'s',1.03);
    rig.pose(d,run.motion,true);
    assert.ok(lamp('reverse')>2);
    rig.dispose();
    batches.forEach(({geometry,material})=>{geometry.dispose();material.dispose();});
  }
});

test('the real seated resident fits below both roofs and keeps both hands at the rim through a turn',async()=>{
  const person=createWalker((await load('resident')).scene,(await load('walk')).animations[0]);
  const actor=new Group(),floor=new Group().add(actor);
  actor.add(person.scene);
  const sample=createPlanetPose(person,floor,actor),pose=driverPose(person.scene,actor);
  const skin=person.scene.getObjectByProperty('isSkinnedMesh',true),v=new Vector3();
  for(const id of [0,2]) {
    const cars=createCars(),car=cars[id],run=startDrive(cars,car);
    for(const steer of [-1,0,1]) {
      const m=advanceFreeWalk(run,1/60);
      run.drive.steer=steer;
      sample({...m,speed:0});
      pose(run.drive,run.keys);
      const bounds=new Box3(),local=actor.matrixWorld.clone().invert().multiply(skin.matrixWorld);
      for(let i=0;i<skin.geometry.attributes.position.count;i++)
        bounds.expandByPoint(skin.getVertexPosition(i,v).applyMatrix4(local));
      assert.ok(bounds.min.y>.04 && bounds.max.y<(id===0?1.15:1.224));
      const [wx,wy,wz]=car.spec.wheel;
      for(const [side,sign] of [['Left',1],['Right',-1]]) {
        const hand=actor.worldToLocal(person.scene.getObjectByName(side+'Hand').getWorldPosition(v));
        close(hand.x,wx+sign*.159*Math.cos(steer*.89),.018);
        close(hand.y,wy+sign*.159*Math.sin(steer*.89),.016);
        close(hand.z,wz-.081,.035);
      }
    }
  }
  person.dispose();
});

test('the driver and chase cameras keep a local horizon and clear the resident at the wrap',()=>{
  const cars=createCars(),car=cars[0],camera=new PerspectiveCamera();
  const run=startDrive(cars);
  car.z=midZ;
  hold(run,'w',9);
  for(const aspect of [16/9, .84, .45]) {
    const m=run.motion,base=new Vector3(m.x,m.y,m.z);
    drivingCamera(run,camera,aspect);
    assert.ok(camera.position.distanceTo(base)>5);
    switchDriverView(run);
    drivingCamera(run,camera,aspect);
    const facing=camera.getWorldDirection(new Vector3());
    assert.ok(run.firstPerson && camera.near>.14 && camera.position.distanceTo(base)<1.23);
    run.keys.add('c');
    drivingCamera(run,camera,aspect);
    assert.ok(!run.firstPerson && facing.dot(camera.getWorldDirection(new Vector3()))<-.91);
    run.keys.delete('c');
    lookAroundCar(run.drive,1500,100);
    assert.ok(run.drive.orbit<Math.PI/2);
    resetCarView(run.drive);
    assert.equal(run.drive.orbit,0);
    switchDriverView(run);
  }
});

test('the headlights track the tangent, brake and reverse operate independently, and no light remains after exit',()=>{
  const cars=createCars(),car=cars[0],r=startDrive(cars);
  const lamps=carLights(),shader={uniforms:{},fragmentShader:''};
  lamps.install(shader);
  const {worldToCar,carLamps}=shader.uniforms;
  hold(r,'w',8.51);
  const m=r.motion;
  lamps.update(r,true);
  const p=new Vector3(m.x,m.y,m.z).applyMatrix4(worldToCar.value);
  close(p.length(),0);
  assert.equal(carLamps.value.x,1);
  r.drive.lights=false;
  hold(r,'s',.12);
  lamps.update(r,true);
  assert.deepEqual(carLamps.value.toArray(),[0,1,0,1]);
  hold(r,'s',3.2);
  lamps.update(r,true);
  assert.deepEqual(carLamps.value.toArray(),[0,0,1,1]);
  lamps.update(null,true);
  assert.deepEqual(carLamps.value.toArray(),[0,0,0,0]);
  const support=roadSupport(car);
  assert.equal(support.heights.length,4);
});

test('the in-game audio mix follows engine revs, horn, handbrake, mute and leaving the car',()=>{
  const sources=[];
  const param=()=>({value:0,setTargetAtTime(n,t,r){assert.ok(Number.isFinite(n) && r>0);this.value=n;}});
  const context={
    currentTime:0,
    createBuffer(channels,count) {
      const track=new Float32Array(count);
      return {getChannelData:()=>track};
    },
    createBufferSource() {
      const node={playbackRate:param(),start(){},connect(g){this.level=g.gain;return g;}};
      sources.push(node);
      return node;
    },
    createGain:()=>({gain:param(),connect(){}}),
  };
  const play=carSound(context),[eight,six,tyres,skid,horn]=sources;
  for(const source of sources) {
    const track=source.buffer.getChannelData(0);
    assert.ok(track.every(v=>Number.isFinite(v) && Math.abs(v)<1.3));
    const rms=Math.sqrt(track.reduce((sum,n)=>sum+n*n,0)/track.length);
    assert.ok(rms>.065 && rms<.42);
  }
  const r=startDrive(createCars());
  play(r.drive,r.keys,.5);
  const idle=eight.playbackRate.value;
  assert.ok(eight.level.value>0 && !six.level.value && !horn.level.value);
  hold(r,'wh',1);
  play(r.drive,r.keys,.5);
  assert.ok(eight.playbackRate.value>idle*3 && horn.level.value>0 && tyres.level.value>0);
  hold(r,' ',.12);
  play(r.drive,r.keys,.5);
  assert.ok(!horn.level.value && skid.level.value>0);
  play(null,null,0);
  assert.ok(sources.every(s=>s.level.value===0));
  const fleet=createCars(),p=startDrive(fleet,fleet[2]);
  play(p.drive,p.keys,1);
  assert.ok(six.level.value>0 && !eight.level.value);
  play(p.drive,p.keys,0);
  assert.ok(sources.every(s=>s.level.value===0));
});

test('a handbrake turn from either lane swings the tail out and leaves the opposite lane drivable',()=>{
  for(const id of [0,2]) {
    const fleet=createCars(),car=fleet[id],yaw=car.yaw;
    const run=startDrive(fleet,car);
    hold(run,'w',car.model==='carrera'?4:3.42);
    for(let i=0;i<102;i++) {
      hold(run,' a',1/60);
      assert.ok(driveable(car,fleet));
      if(i===32) {
        const lag=run.drive.chaseYaw-car.yaw;
        assert.ok(lag>.12 && lag<.75);
      }
    }
    assert.equal(run.drive.speed,0);
    close(Math.abs(car.yaw-yaw),Math.PI,.17);
    const pos=car.x;
    hold(run,'w',1.3);
    assert.ok((car.x-pos)*Math.cos(yaw)<-5);
    close(run.drive.chaseYaw,car.yaw,.002);
  }
});
