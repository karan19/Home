import test from 'node:test';
import assert from 'node:assert/strict';
import { initStationWalk, moveStationFloat, stationFloatCameraLimit } from '../src/street/stationWalk.js';

const start=(area,height=.5,speed=0)=>initStationWalk({height,speed},area);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);

test('thrust changes height, leaving the deck frame and nearby lift action intact',()=>{
  const w=start('lounge');
  const frame=w.frame.clone();
  close(moveStationFloat(w,0,8,0),1.3);
  close(w.height,1.8);
  assert.equal(w.action,'concourse');
  assert.ok(w.frame.equals(frame));
  close(moveStationFloat(w,0,-8,0),1.8);
  assert.ok(w.frame.equals(frame));
  assert.equal(w.height,0);
});

test('both pressure doors and all four window aisles remain reachable in flight',()=>{
  const hall=start('concourse',.5,2.5);
  moveStationFloat(hall,0,0,30);
  assert.equal(hall.action,'lounge');
  moveStationFloat(hall,0,0,-30);
  assert.equal(hall.action,'berth');
  for (const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const w=start('lounge',.5,2.5);
    w.heading=Math.atan2(x,z);
    const distance=moveStationFloat(w,x*10,0,z*10);
    assert.ok(distance>3 && distance<3.9);
    close(w.height,.5);
    assert.equal(w.action,null);
    moveStationFloat(w,0,5,0);
    assert.ok(w.height>.95 && w.height<1.2);
    moveStationFloat(w,-distance*x,0,-distance*z);
    assert.equal(w.action,'concourse');
  }
});

test('the gallery bench can be cleared, landed on and left without falling',()=>{
  const w=start('concourse',0);
  moveStationFloat(w,0,0,4.75);
  moveStationFloat(w,9,0,0);
  assert.ok(w.x>3 && w.x<3.1);
  moveStationFloat(w,0,1,0);
  moveStationFloat(w,4,0,0);
  assert.ok(w.x>3.7 && w.x<3.9);
  moveStationFloat(w,0,-6,0);
  assert.ok(w.height>.51 && w.height<.6);
  const y=w.height;
  moveStationFloat(w,-3,0,0);
  close(w.height,y);
  moveStationFloat(w,0,-1,0);
  assert.equal(w.height,0);
});

test('large steps cannot tunnel into the armillary or the corner gardens',()=>{
  const w=start('concourse',1.1);
  moveStationFloat(w,0,0,4.75);
  moveStationFloat(w,-12,0,0);
  assert.ok(w.x< -1.45 && w.x> -1.6);
  const g=start('concourse',1.1);
  moveStationFloat(g,9,0,1);
  assert.ok(g.x>2.8 && g.x<3);
  close(g.z,-6);
});

test('floating over tables and curved banquettes prevents descending into their tops',()=>{
  for (const [x,z] of [[-1.99*Math.sin(.48),1.99*Math.cos(.48)],[2,2]]) {
    const w=start('lounge',1);
    close(moveStationFloat(w,x,0,z),Math.hypot(x,z));
    moveStationFloat(w,0,-4,0);
    assert.ok(w.height>=.78 && w.height<.9);
    close(moveStationFloat(w,0,-.5,0),0);
  }
  const edge=start('lounge',.9);
  moveStationFloat(edge,0,0,3.5);
  moveStationFloat(edge,5,0,0);
  // The fronds are taller than the seat backs.
  assert.ok(edge.x<1 && edge.z>3.4);
});

test('accelerating or turning in a tight spot cannot force the pose into an obstacle',()=>{
  const w=start('lounge',.5);
  moveStationFloat(w,0,0,6);
  const frame=w.frame.clone();
  w.speed=3;
  for (let i=0;i<12;i++) {
    w.heading=i*Math.PI/6;
    close(moveStationFloat(w,0,0,0),0);
    close(w.height,.5);
    assert.ok(w.frame.equals(frame));
  }
  w.heading=0;
  moveStationFloat(w,0,0,-1);
  assert.ok(w.z<3);
});

test('the chase camera clears the floor, the overhead arches and the gallery sculptures',()=>{
  for (const area of ['concourse','lounge']) {
    const w=start(area);
    if (area==='concourse') moveStationFloat(w,0,0,7);
    const high=stationFloatCameraLimit(w,4,.7,3.1);
    const low=stationFloatCameraLimit(w,4,.7,1.3);
    assert.ok(high>0 && high<1.2 && low>2);
    // Retraction blends the chase focus up to the astronaut's eyes.
    close(stationFloatCameraLimit(w,4,.7,2.61,3.1),high);
    assert.ok(stationFloatCameraLimit(w,4,-1,1.3)<.8);
  }
  const w=start('concourse');
  moveStationFloat(w,0,0,4.75);
  w.yaw=Math.PI/2;
  assert.ok(stationFloatCameraLimit(w,3,0,1.8)<1.9);
});
