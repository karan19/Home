import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createFlight, flightCamera } from '../src/street/shuttleFlight.js';
import { arrive } from '../src/street/spaceFlight.js';
import { moon, moonRadius } from '../src/street/spaceMap.js';
import { lunarGeometry } from './lunar-fixture.mjs';
import { moveMoonWalk } from '../src/street/lunarWalk.js';
import { hullCameraLimit, shipHit } from '../src/street/stationWalk.js';
import { advanceSpaceWalk, interactOnFoot, jumpOnMoon, stepOutside, toggleWalkCamera, walkInput } from '../src/street/spaceWalk.js';

import { earthJump, moonJump, takeoffSpeed } from '../src/street/gravity.js';

const {geometry}=lunarGeometry(moonRadius);
const near=(actual,expected,tolerance=1e-6)=>assert.ok(Math.abs(actual-expected)<tolerance,actual+' vs '+expected);

function surface() {
  const f=createFlight();
  arrive(f,'land');
  f.lunarGround=geometry;
  stepOutside(f);
  return f;
}

test('lunar push-off, apex and landing agree with the ballistic arc across frame rates',()=>{
  for (const fps of [15,30,60,144]) {
    const f=surface(), w=f.walk;
    const ship=f.pose.clone();
    let peak=0, sounds=0, redraws=0;
    f.invalidate=()=>redraws++;
    f.onFootstep=()=>sounds++;
    walkInput(f,'space',true);
    for (let i=1;i<=4*fps && w.jump;i++) {
      advanceSpaceWalk(f,1/fps);
      const t=i/fps;
      near(w.height,Math.max(0,2.4*t-.81*t*t));
      peak=Math.max(w.height,peak);
      if (w.jump) {
        near(w.jump.velocity,2.4-1.62*t);
        assert.equal(sounds,0);
        assert.ok(redraws>i);
      }
    }
    near(peak,2.4**2/(2*1.62),.001);
    near(w.time,4.8/1.62,1/fps);
    assert.equal(w.landings,1);
    assert.equal(sounds,1);
    assert.equal(w.height,0);
    assert.ok(f.pose.equals(ship));
    for (let i=0;i<fps;i++) advanceSpaceWalk(f,1/fps);
    assert.equal(w.landing,0);
    assert.equal(w.jump,null);
  }
});

test('one jump per press, no boost or boarding midair, and no jump on the station',()=>{
  const f=surface(), w=f.walk;
  walkInput(f,'space',true);
  advanceSpaceWalk(f,.05);
  const original=w.jump;
  walkInput(f,'space',false);
  walkInput(f,'space',true);
  jumpOnMoon(f);
  interactOnFoot(f);
  assert.equal(w.jump,original);
  assert.equal(f.walk,w);
  for (let i=0;i<65;i++) advanceSpaceWalk(f,.05);
  walkInput(f,'space',true);
  assert.equal(w.jump,null);
  walkInput(f,'space',false);
  walkInput(f,'space',true);
  assert.ok(w.jump);
  const station=createFlight();
  arrive(station,'dock');
  stepOutside(station);
  walkInput(station,'space',true);
  jumpOnMoon(station);
  assert.ok(!station.walk.jump);
  assert.equal(station.walk.area,'eva');
  walkInput(station,'space',false);
  assert.equal(station.keys.size,0);
});

test('a running jump preserves takeoff momentum, with no footsteps or turning in midair',()=>{
  const f=surface(), w=f.walk;
  let sounds=0;
  f.onFootstep=()=>sounds++;
  walkInput(f,'w',true);
  jumpOnMoon(f);
  walkInput(f,'w',false);
  const direction=w.yaw;
  w.yaw+=Math.PI;
  walkInput(f,'d',true);
  for (let i=0;i<120;i++) advanceSpaceWalk(f,1/60);
  near(w.distance,2*1.38);
  near(w.heading,direction);
  assert.equal(w.gait,0);
  assert.equal(sounds,0);
  walkInput(f,'d',false);
  for (let i=0;i<70;i++) advanceSpaceWalk(f,1/60);
  near(w.distance,1.38*4.8/1.62,.014);
  assert.equal(w.gait,0);
  assert.equal(sounds,1);
  assert.equal(w.action,null);
});

test('terrain on the far side shortens uphill jumps and lengthens downhill ones',()=>{
  // The LOLA grid crosses a ridge here on the far side of the Moon.
  for (const distance of [235,240]) {
    const f=surface(), w=f.walk;
    w.yaw=0;
    moveMoonWalk(w,0,distance,geometry);
    const radius=()=>new Vector3().setFromMatrixPosition(w.frame).distanceTo(moon);
    const start=radius();
    walkInput(f,'w',true);
    jumpOnMoon(f);
    walkInput(f,'w',false);
    for (let i=0;i<480 && w.jump;i++) {
      advanceSpaceWalk(f,1/120);
      if (w.jump) near(radius()+w.height-start,2.4*w.time-.81*w.time**2,.001);
    }
    const rise=radius()-start;
    assert.ok(distance===235 ? rise>.1 : rise<-.1);
    near(w.time,(2.4+Math.sqrt(2.4**2-3.24*rise))/1.62,.009);
    assert.equal(w.height,0);
    assert.equal(w.landings,1);
  }
});

test('first-person eyes rise with the astronaut, third person keeps the ground in frame',()=>{
  const f=surface(), camera=new PerspectiveCamera();
  const eye=()=>{
    flightCamera(f,camera,1.3);
    return camera.position.clone();
  };
  const behind=eye();
  toggleWalkCamera(f);
  const before=eye();
  jumpOnMoon(f);
  for (let i=0;i<90;i++) advanceSpaceWalk(f,1/60);
  const rise=eye().sub(before);
  near(rise.dot(camera.up),f.walk.height);
  near(rise.length(),f.walk.height);
  toggleWalkCamera(f);
  const follow=eye().sub(behind).dot(camera.up);
  assert.ok(follow>0 && follow<f.walk.height);
});

test('the rising follow camera clears the new trailing flaps and the split rudders',()=>{
  for(const side of [-1,1]) {
    const walk={x:side*6.1,z:-4.65,yaw:side*Math.PI/2,height:0};
    for(const height of [0,.35,1.12,1.78]) {
      walk.height=height;
      const range=hullCameraLimit(walk,4,.1);
      assert.ok(range>1.1 && range<1.4);
      assert.equal(shipHit(side*(6.1-range),1.3+range*Math.tan(.1),walk.z,.12,height),false);
    }
    // The broad flap fills what used to be clear air below the fin.
    walk.x=side*4.2;
    assert.equal(hullCameraLimit(walk,4,.1),0);
    assert.equal(shipHit(side*3.63,2.96,walk.z,.05),true);
  }
});

test('the live gravity experiment uses the exact takeoff, peak and touchdown of a stationary jump',()=>{
  const f=surface();
  assert.equal(takeoffSpeed,2.4);
  assert.equal(earthJump.duration.toFixed(2),'0.49');
  assert.equal(earthJump.peak.toFixed(2),'0.29');
  assert.equal(moonJump.duration.toFixed(2),'2.96');
  assert.equal(moonJump.peak.toFixed(2),'1.78');
  let signal=null;
  f.onJump=j=>{signal=j;};
  jumpOnMoon(f);
  assert.equal(signal,f.walk.jump);
  const dt=moonJump.peakTime/64;
  for(let i=1;i<=128;i++) {
    advanceSpaceWalk(f,dt);
    near(f.walk.height,moonJump.height(i*dt),1e-6);
    if(i===64) near(f.walk.height,moonJump.peak);
  }
  advanceSpaceWalk(f,dt);
  assert.equal(f.walk.jump,null);
  assert.equal(f.walk.landings,1);
  assert.equal(earthJump.height(.5),0);
  assert.equal(moonJump.height(3),0);
});
