import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { createFlight, flightCamera } from '../src/street/shuttleFlight.js';
import { arrive, observe } from '../src/street/spaceFlight.js';
import { advanceSpaceWalk, interactOnFoot, stepOutside, toggleWalkCamera, walkInput } from '../src/street/spaceWalk.js';
import { stopStationFloat } from '../src/street/stationFloat.js';

function start(area='inside') {
  const f=createFlight();
  arrive(f,'dock');
  stepOutside(f,area);
  f.onFootstep=()=>assert.fail('no footsteps in zero gravity');
  return f;
}

function glide(f,keys,seconds,hz=60) {
  for (const key of keys) walkInput(f,key,true);
  for (let i=0;i<Math.round(seconds*hz);i++) advanceSpaceWalk(f,1/hz);
  for (const key of keys) walkInput(f,key,false);
}

test('a push coasts to rest in midair without a jump, footfall or downward drift',()=>{
  for (const area of ['inside','lounge']) {
    const f=start(area), w=f.walk;
    const {height,z}=w;
    assert.ok(height>0 && !w.firstPerson);
    glide(f,['space','w'],.5);
    assert.ok(w.height>height+.3 && w.z>z+.7 && w.float.moving && !w.jump);
    const release={y:w.height,z:w.z};
    glide(f,[],3);
    assert.ok(w.height>release.y+.1 && w.z>release.z+.35 && !w.float.moving);
    const hover=[w.x,w.height,w.z];
    glide(f,[],4);
    assert.deepEqual([w.x,w.height,w.z],hover);
    assert.equal(w.gait,0);
    glide(f,['shift'],.5);
    assert.ok(w.height<hover[1]-.3 && w.z===hover[2]);
  }
});

test('camera yaw steers the glide and pitching up does not turn forward into climb',()=>{
  const f=start(), w=f.walk;
  w.yaw=Math.PI/2;
  w.pitch=-1.2;
  const {z,height}=w;
  glide(f,['w'],.5);
  assert.ok(w.x>.7 && Math.abs(w.z-z)<1e-6);
  assert.equal(w.height,height);
  assert.ok(w.heading>1.5 && w.float.bank>0);
  stopStationFloat(w);
  const position=w.frame.clone();
  glide(f,[],1);
  assert.ok(position.equals(w.frame) && !w.float.moving);
});

test('diagonal pushes, descent and different frame rates keep the same horizontal pace',()=>{
  function horizontal(keys,hz) {
    const f=start(), w=f.walk, {z,x}=w;
    glide(f,keys,.4,hz);
    return Math.hypot(w.x-x,w.z-z);
  }
  const distance=horizontal(['w'],60);
  for (const hz of [30,60,120]) {
    for (const keys of [['a','w'],['s','d','shift'],['w','space']]) {
      assert.ok(Math.abs(horizontal(keys,hz)-distance)<1e-6);
    }
  }
});

test('both cameras track altitude, stop at the ceiling and respond immediately to descent',()=>{
  const f=start('lounge'), w=f.walk, camera=new PerspectiveCamera();
  function view() {
    flightCamera(f,camera,16/9);
    assert.ok(camera.position.toArray().every(Number.isFinite));
    return camera.position.clone();
  }
  const third=view();
  glide(f,['space'],.25);
  assert.ok(third.distanceTo(view())>.1 && !w.hideActor);
  toggleWalkCamera(f);
  const first=view(), height=w.height;
  glide(f,['space'],3);
  assert.equal(w.float.vy,0);
  assert.ok(w.height>1.5 && w.height<2);
  assert.ok(Math.abs(first.distanceTo(view())-(w.height-height))<1e-6 && w.hideActor);
  glide(f,['shift'],.1);
  assert.ok(w.float.vy<0 && w.height<1.8);
  glide(f,['shift'],3);
  assert.equal(w.height,0);
  assert.equal(w.float.vy,0);
});

test('the lift clears thrust and momentum, and the outdoor berth restores walking',()=>{
  const f=start('lounge');
  walkInput(f,'space',true);
  advanceSpaceWalk(f,1/30);
  interactOnFoot(f);
  const w=f.walk;
  assert.equal(w.area,'concourse');
  assert.ok(!w.float.moving && !f.keys.size);
  glide(f,['w','space'],10);
  assert.equal(w.action,'berth');
  interactOnFoot(f);
  assert.equal(f.walk.area,'berth');
  assert.ok(!f.walk.float);
  assert.equal(f.walk.distance,0);
  glide(f,['space'],.25);
  assert.equal(f.keys.size,0);
  assert.equal(f.walk.area,'eva');
  assert.ok(f.walk.height>.3 && f.walk.float.moving);
});

test('Float on deck from a panorama keeps the viewing direction and reveals the resident',()=>{
  const f=createFlight();
  arrive(f,'dock');
  observe(f,'moon');
  const yaw=f.lookYaw;
  stepOutside(f,'lounge');
  assert.ok(f.walk.float && !f.walk.firstPerson && !f.observing);
  assert.equal(f.walk.yaw,-yaw);
  assert.ok(f.walk.height>.3);
});
