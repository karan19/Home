import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { createFlight, flightBase, flightCamera } from '../src/street/shuttleFlight.js';
import { arrive, observe } from '../src/street/spaceFlight.js';
import { maxEVAReach } from '../src/street/evaCollision.js';
import { dock, station } from '../src/street/spaceMap.js';
import { advanceSpaceWalk, faceDestination, interactOnFoot, returnToShuttle,
  startSpacewalk, stepOutside, toggleWalkCamera, walkInput } from '../src/street/spaceWalk.js';

function ship() {
  const f=createFlight({boat:{aboard:false}},true);
  arrive(f,'dock');
  f.onFootstep=()=>assert.fail('no footsteps during a spacewalk');
  return f;
}

function fly(f,keys,seconds,hz=60) {
  for (const key of keys) walkInput(f,key,true);
  for (let i=0;i<Math.round(hz*seconds);i++) advanceSpaceWalk(f,1/hz);
  for (const key of keys) walkInput(f,key,false);
}

test('spacewalk requires docking, returns through the airlock, and preserves the parked ship',()=>{
  const f=ship(), pose=f.pose.clone(), frame=f.frame.clone(), island=f.previous;
  for (const location of ['home','moon','land','station']) {
    arrive(f,location);
    startSpacewalk(f);
    assert.ok(!f.walk);
  }
  arrive(f,'dock');
  for (const startingPoint of ['ship','inside','lounge','panorama']) {
    if (startingPoint==='panorama') observe(f,'home');
    else if (startingPoint!=='ship') stepOutside(f,startingPoint);
    startSpacewalk(f);
    const w=f.walk;
    assert.equal(w.area,'eva');
    assert.ok(w.float.eva && !w.firstPerson && !f.observing && w.height>.5);
    faceDestination(f,'airlock');
    fly(f,['w'],2.4);
    assert.equal(w.action,'concourse');
    interactOnFoot(f);
    assert.equal(f.walk.area,'concourse');
    assert.ok(f.walk.float && !f.walk.float.eva && !f.walk.float.moving);
    returnToShuttle(f);
    assert.equal(f.previous,island);
    assert.ok(!f.walk && !f.keys.size && f.cockpit && f.pose.equals(pose) && f.frame.equals(frame));
  }
});

test('lift off while walking and set the boots back down at the same berth coordinates',()=>{
  const f=ship();
  stepOutside(f);
  const {x,z,yaw}=f.walk;
  walkInput(f,'d',true);
  walkInput(f,'space',true);
  assert.deepEqual([f.walk.x,f.walk.z,f.walk.yaw],[x,z,yaw]);
  assert.ok(f.keys.has('d') && f.keys.has('space'));
  fly(f,['d','space'],.7);
  fly(f,[],3);
  const w=f.walk;
  assert.ok(w.x<x-1 && w.height>1.7 && !w.action);
  fly(f,['shift'],2);
  assert.equal(w.action,'berth');
  assert.equal(w.height,0);
  interactOnFoot(f);
  assert.equal(f.walk.area,'berth');
  assert.ok(!f.walk.float && !f.keys.size);
  assert.deepEqual([f.walk.x,f.walk.z,f.walk.yaw],[w.x,w.z,w.yaw]);
});

test('the pilot can fly under the deck, look straight up and switch to helmet view',()=>{
  const f=ship();
  startSpacewalk(f);
  const w=f.walk;
  fly(f,['w'],5);
  fly(f,['shift'],3);
  fly(f,[],4);
  assert.ok(w.z< -9 && w.height< -6 && !w.action);
  const depth=w.height;
  w.pitch=-1.55;
  const camera=new PerspectiveCamera();
  flightCamera(f,camera,16/9);
  assert.ok(!w.hideActor && camera.position.toArray().every(Number.isFinite));
  toggleWalkCamera(f);
  flightCamera(f,camera,16/9);
  const eyes=new Vector3(w.x,depth+1.61,w.z).add(dock).applyMatrix4(flightBase(f,new Matrix4()));
  assert.ok(w.hideActor && camera.position.distanceTo(eyes)<1e-6);
  toggleWalkCamera(f);
  assert.equal(w.pitch,-1.55);
  fly(f,['s'],3);
  assert.equal(w.height,depth);
  assert.ok(w.z> -8 && w.z<10 && !w.action);
});

test('spacewalk coasts, stops and holds altitude independently of frame rate',()=>{
  let rise;
  for (const hz of [30,60,120]) {
    const f=ship();
    stepOutside(f,'eva');
    const w=f.walk, start=w.height;
    fly(f,['w','space'],1,hz);
    const {height,z}=w;
    assert.ok(height>start+3.5 && w.float.moving && !w.jump);
    fly(f,[],4,hz);
    assert.ok(w.height>height+1 && w.z>z+1 && !w.float.moving);
    const hover=[w.x,w.z,w.height];
    fly(f,[],1,hz);
    assert.deepEqual([w.x,w.z,w.height],hover);
    rise ??= w.height-start;
    assert.ok(Math.abs(w.height-start-rise)<.001);
    assert.equal(w.gait,0);
  }
});

test('maximum suit range allows lateral glide and immediate return',()=>{
  const f=ship();
  stepOutside(f,'eva');
  const w=f.walk;
  w.yaw=Math.atan2(-w.x,station.z-dock.z-w.z);
  fly(f,['s','space'],14);
  assert.ok(w.atLimit);
  assert.ok(Math.abs(Math.hypot(w.x,w.height+dock.y-station.y,w.z+dock.z-station.z)-maxEVAReach)<1e-6);
  const x=w.x;
  fly(f,['a'],1);
  assert.ok(w.x>x+3);
  faceDestination(f,'airlock');
  fly(f,['w','shift'],1);
  assert.ok(!w.atLimit);
});
