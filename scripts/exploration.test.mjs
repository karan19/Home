import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { lunarGeometry } from '../src/street/lunarGeometry.js';
import { pilotInput } from '../src/street/pilotFlight.js';
import { createFlight, flightBase, flightCamera } from '../src/street/shuttleFlight.js';
import { arrive, observe } from '../src/street/spaceFlight.js';
import { moonRadius } from '../src/street/spaceMap.js';
import { advanceSpaceWalk, interactOnFoot, returnToShuttle, stepOutside,
  toggleWalkCamera, walkInput } from '../src/street/spaceWalk.js';

function view(f) {
  const camera=new PerspectiveCamera();
  flightCamera(f,camera,16/9);
  return camera;
}

function parked(destination) {
  const island={boat:{aboard:false},distance:43,z:12};
  const f=createFlight(island,true);
  arrive(f,destination);
  const cockpit=view(f);
  const {mode}=f, frame=f.frame.clone(), pose=f.pose.clone(), position=f.position.clone();
  function checkBoarding() {
    assert.equal(f.walk,null);
    assert.equal(f.keys.size,0);
    assert.equal(f.previous,island);
    assert.equal(f.mode,mode);
    assert.ok(f.frame.equals(frame) && f.pose.equals(pose) && f.position.equals(position));
    assert.ok(f.cockpit && !f.playing && !f.observing);
    const seated=view(f);
    assert.ok(seated.position.distanceTo(cockpit.position)<1e-6);
    assert.ok(seated.quaternion.angleTo(cockpit.quaternion)<1e-6);
  }
  return {f,checkBoarding};
}

function hold(f,key,frames) {
  walkInput(f,key,true);
  for (let i=0;i<frames;i++) advanceSpaceWalk(f,1/60);
  walkInput(f,key,false);
}

test('stepping outside requires touchdown or docking',()=>{
  const f=createFlight();
  for (const destination of ['home','moon','station']) {
    arrive(f,destination);
    stepOutside(f);
    walkInput(f,'w',true);
    assert.equal(f.walk,null);
    assert.equal(f.keys.size,0);
  }
});

test('walk out across the Moon with W, back with S and reboard the parked shuttle',()=>{
  const {f,checkBoarding}=parked('land');
  f.lunarGround=lunarGeometry(moonRadius).geometry;
  f.keys.add('shift');
  stepOutside(f);
  const w=f.walk, start=w.frame.clone();
  assert.equal(w.area,'moon');
  assert.equal(w.action,'board');
  assert.equal(f.keys.size,0);
  pilotInput(f,'w',true);
  assert.equal(f.keys.size,0);
  hold(f,'w',480);
  assert.ok(w.range>12);
  assert.equal(w.action,null);
  interactOnFoot(f);
  assert.equal(f.walk,w);

  // Follow the local horizon as the surface curves away from the landing site.
  const world=flightBase(f,new Matrix4()).multiply(w.frame);
  const eyes=new Vector3(0,1.68,0).applyMatrix4(world);
  assert.ok(view(f).position.distanceTo(eyes)>2 && !w.hideActor);
  toggleWalkCamera(f);
  const camera=view(f);
  assert.ok(w.hideActor && camera.position.distanceTo(eyes)<1e-6);
  const sight=new Vector3(Math.sin(w.yaw),-Math.tan(w.pitch),Math.cos(w.yaw)).transformDirection(world);
  assert.ok(camera.getWorldDirection(new Vector3()).distanceTo(sight)<1e-6);

  hold(f,'s',480);
  assert.ok(w.frame.elements.every((v,i)=>Math.abs(v-start.elements[i])<1e-6));
  assert.equal(w.action,'board');
  interactOnFoot(f);
  checkBoarding();
  f.lunarGround.dispose();
});

test('walk from the berth, float to the observation windows and return to the cockpit',()=>{
  const {f,checkBoarding}=parked('dock');
  stepOutside(f);
  assert.equal(f.walk.area,'berth');
  assert.equal(f.walk.action,'board');
  function through(action) {
    // Interact while still holding W. No movement should carry through a door.
    walkInput(f,'w',true);
    for (let i=0;i<720 && f.walk.action!==action;i++) advanceSpaceWalk(f,1/60);
    assert.equal(f.walk.action,action);
    interactOnFoot(f);
    assert.equal(f.keys.size,0);
    if (action!=='board') {
      assert.equal(f.walk.area,action);
      const entry=f.walk.frame.clone();
      advanceSpaceWalk(f,1/60);
      assert.ok(f.walk.frame.equals(entry));
    }
  }
  through('concourse');
  through('lounge');
  hold(f,'w',120);
  assert.ok(f.walk.z>3 && !f.walk.action);
  hold(f,'s',120);
  assert.equal(f.walk.action,'concourse');
  through('concourse');
  through('berth');
  through('board');
  checkBoarding();
});

test('leaving observation keeps the view toward the Moon and enables first-person floating',()=>{
  const {f,checkBoarding}=parked('dock');
  observe(f,'moon');
  const before=view(f);
  stepOutside(f);
  const after=view(f);
  assert.equal(f.walk.area,'lounge');
  assert.ok(!f.observing && f.walk.firstPerson && f.walk.hideActor);
  assert.ok(before.position.distanceTo(after.position)<.03);
  assert.ok(before.quaternion.angleTo(after.quaternion)<1e-6);
  hold(f,'a',30);
  const left=new Vector3(-1,0,0).applyQuaternion(after.quaternion);
  assert.ok(view(f).position.sub(after.position).dot(left)>.8);
  walkInput(f,'d',true);
  returnToShuttle(f);
  checkBoarding();
});
