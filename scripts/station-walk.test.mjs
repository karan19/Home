import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import { deckEye, deckRotation, dock } from '../src/street/spaceMap.js';
import { concourseGeometry } from '../src/street/concourseGeometry.js';
import { concourseOrigin, hall, hullCameraLimit, initStationWalk, moveStationWalk,
  stationCameraLimit } from '../src/street/stationWalk.js';

function start(area) {
  const w={frame:new Matrix4()};
  initStationWalk(w,area);
  return w;
}

test('forward leads from parked shuttle through arrivals to a window, then back via the centre lift',()=>{
  const w=start('berth');
  assert.equal(w.action,'board');
  assert.ok(new Vector3().setFromMatrixPosition(w.frame).distanceTo(
    dock.clone().add(new Vector3(-3.6,.006,3.2)))<1e-6);
  function forward(distance) {
    moveStationWalk(w,Math.sin(w.yaw)*distance,Math.cos(w.yaw)*distance);
  }
  function enter(expected) {
    assert.equal(w.action,expected);
    initStationWalk(w,w.action,w.area);
    assert.equal(w.heading,w.yaw);
  }
  forward(6);
  enter('concourse');
  assert.equal(w.action,null);
  forward(16);
  enter('lounge');
  forward(4);
  assert.ok(w.z>3.8 && w.z<4);
  assert.equal(w.action,null);
  const feet=new Vector3(0,-1.639,w.z).applyQuaternion(deckRotation).add(deckEye);
  assert.ok(new Vector3().setFromMatrixPosition(w.frame).distanceTo(feet)<1e-6);
  forward(-4);
  enter('concourse');
  forward(16);
  enter('berth');
  forward(5);
  assert.equal(w.action,'board');
});

test('transfer bridge stops boots at the steps, edges and airlock',()=>{
  const w=start('berth');
  const moved=moveStationWalk(w,16,0);
  assert.ok(moved>.72 && moved<.81 && w.x<= -2.8);
  moveStationWalk(w,3,4);
  assert.ok(w.x> -2.55 && w.x<= -2.47 && w.z>7);
  moveStationWalk(w,-16,7);
  assert.ok(w.x< -6.07 && w.x>= -6.15 && w.z>10 && w.z<10.12);
  moveStationWalk(w,0,-30);
  assert.ok(w.z>=1.76 && w.z<1.84);
  assert.ok(moveStationWalk(w,-1,-1)<.07);
  assert.equal(moveStationWalk(w,-1,-1),0);
});

test('arrivals furniture and both end walls stop long steps without leaving the floor',()=>{
  for (const [dz,dx,edge] of [[.35,9,2.97],[4.75,9,3.07],[4.75,-9,1.61]]) {
    const w=start('concourse');
    moveStationWalk(w,0,dz);
    const moved=moveStationWalk(w,dx,0);
    assert.ok(moved<=edge && moved>edge-.08);
    assert.ok(new Vector3().setFromMatrixPosition(w.frame).distanceTo(
      concourseOrigin.clone().add(new Vector3(w.x,.006,w.z)))<1e-6);
  }
  for (const s of [-1,1]) {
    const w=start('concourse');
    moveStationWalk(w,0,s*25);
    assert.ok(s*w.z>9 && s*w.z<=hall.length/2-.9);
    assert.equal(w.action,s>0?'lounge':'berth');
  }
});

test('four aisles lead to the observation windows while tables block corner cutting',()=>{
  for (const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const w=start('lounge');
    const moved=moveStationWalk(w,x*9,z*9);
    assert.ok(moved>3.8 && moved<4);
    w.yaw=Math.atan2(-x,-z);
    assert.ok(stationCameraLimit(w,3,.15)<.4);
  }
  assert.ok(moveStationWalk(start('lounge'),4,4)<2);
});

test('camera retracts at the lift, ceiling, shuttle and transported lunar ship bearing',()=>{
  const room=start('concourse');
  assert.ok(stationCameraLimit(room,4,.2)<2.6);
  moveStationWalk(room,0,7);
  assert.equal(stationCameraLimit(room,4,.2),4);
  assert.ok(stationCameraLimit(room,4,1)<1.6);
  const w=start('berth');
  assert.equal(stationCameraLimit(w,3,.2),3);
  w.yaw=-Math.PI/2;
  const near=stationCameraLimit(w,3,.2);
  assert.ok(near>1.6 && near<2);
  w.siteYaw=w.yaw;
  w.yaw=0;
  assert.equal(hullCameraLimit(w,3,.2),near);
  // At a lower pitch the deployed lunar boarding ladder crosses the view.
  const low=hullCameraLimit(w,3,-.16);
  assert.ok(low>1.5 && low<near);
  w.z=4.2;
  assert.ok(hullCameraLimit(w,3,-.16)>near);
});

test('the gallery is a single finite mesh inside the station shaft',()=>{
  const geometry=concourseGeometry();
  const {position,color}=geometry.attributes;
  assert.equal(position.count,color.count);
  assert.ok(color.array.every(Number.isFinite));
  for (let i=0;i<position.count;i++) {
    assert.ok(Math.hypot(position.getX(i),position.getY(i)-1.35)<5.7);
    assert.ok(Math.abs(position.getZ(i))<10.1);
  }
  geometry.dispose();
});
