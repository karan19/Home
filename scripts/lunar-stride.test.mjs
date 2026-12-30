import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { lunarGeometry } from '../src/street/lunarGeometry.js';
import { moonRadius } from '../src/street/spaceMap.js';
import { createFlight, flightCamera } from '../src/street/shuttleFlight.js';
import { arrive } from '../src/street/spaceFlight.js';
import { advanceSpaceWalk, stepOutside, toggleWalkCamera, walkInput } from '../src/street/spaceWalk.js';

const {geometry}=lunarGeometry(moonRadius);
const near=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b);

function start(destination='land') {
  const f=createFlight();
  arrive(f,destination);
  f.lunarGround=geometry;
  stepOutside(f);
  const sounds=[];
  f.onFootstep=index=>sounds.push(index);
  return {f,w:f.walk,sounds};
}

test('ordinary and quick bounds alternate boots and sound only at touchdown across frame rates',()=>{
  for (const fps of [15,30,60,144]) for (const running of [false,true]) {
    const {f,w,sounds}=start();
    const speed=running ? 2.38 : 1.38, period=running ? 1 : .98;
    const flight=running ? .79 : .69;
    walkInput(f,'w',true);
    if (running) walkInput(f,'shift',true);
    let peak=0;
    for (let i=0;i<2.6*fps;i++) {
      advanceSpaceWalk(f,1/fps);
      const s=w.stride;
      peak=Math.max(peak,w.height);
      assert.equal(s.steps,Math.floor((i+1)/fps/period+1e-8));
      assert.equal(sounds.length,s.steps);
      assert.equal(s.side,s.steps%2 ? -1 : 1);
      near(w.height,.5*1.62*flight**2*s.air*(1-s.air));
      if (s.air>0) assert.equal(s.contact,1);
    }
    near(peak,1.62*flight**2/8,.001);
    // Releasing in flight finishes that bound and then settles to idle.
    walkInput(f,'w',false);
    for (let i=0;i<fps;i++) advanceSpaceWalk(f,1/fps);
    near(w.distance,3*speed*period);
    assert.deepEqual(sounds,[1,2,3]);
    assert.equal(w.stride.weight,0);
    assert.equal(w.height,0);
    assert.equal(w.speed,0);
  }
});

test('short taps and walking against the hull do not launch phantom steps',()=>{
  const {f,w,sounds}=start();
  walkInput(f,'w',true);
  for (let i=0;i<9;i++) advanceSpaceWalk(f,1/60);
  walkInput(f,'w',false);
  const distance=w.distance;
  for (let i=0;i<60;i++) advanceSpaceWalk(f,1/60);
  near(w.distance,distance);
  assert.equal(w.stride.weight,0);
  assert.equal(sounds.length,0);
  w.yaw=Math.PI/2;
  walkInput(f,'w',true);
  for (let i=0;i<180;i++) advanceSpaceWalk(f,1/60);
  assert.ok(w.x< -1.88);
  assert.equal(w.stride.weight,0);
  const before=sounds.length;
  for (let i=0;i<100;i++) advanceSpaceWalk(f,1/60);
  assert.equal(sounds.length,before);
});

test('Space blends from an ordinary bound into the full jump and resumes without extra prints',()=>{
  const {f,w,sounds}=start();
  walkInput(f,'w',true);
  for (let i=0;i<38;i++) advanceSpaceWalk(f,1/60);
  const lift=w.height;
  assert.ok(lift>.09);
  walkInput(f,'space',true);
  near(w.height,lift);
  for (let i=0;i<90;i++) advanceSpaceWalk(f,1/60);
  assert.ok(w.height>1.7 && w.height<1.9);
  assert.equal(w.stride.weight,0);
  assert.equal(sounds.length,0);
  for (let i=0;i<100;i++) advanceSpaceWalk(f,1/60);
  assert.equal(w.landings,1);
  assert.equal(sounds.length,1);
  assert.equal(w.stride.steps,0);
  for (let i=0;i<60;i++) advanceSpaceWalk(f,1/60);
  assert.equal(w.stride.steps,1);
  assert.equal(sounds.length,2);
});

test('first-person stride lift is damped and the station berth retains the normal walking clip',()=>{
  const {f,w}=start();
  toggleWalkCamera(f);
  walkInput(f,'w',true);
  for (let i=0;i<38;i++) advanceSpaceWalk(f,1/60);
  const camera=new PerspectiveCamera();
  flightCamera(f,camera,1.5);
  const top=camera.position.clone(), lift=w.height;
  w.height=0;
  flightCamera(f,camera,1.5);
  near(top.distanceTo(camera.position),lift*.35);
  const station=start('dock');
  walkInput(station.f,'w',true);
  for (let i=0;i<100;i++) advanceSpaceWalk(station.f,1/60);
  assert.equal(station.w.stride,undefined);
  near(station.w.gait,1.65*100/60);
  assert.ok(station.sounds.length>=3);
});
