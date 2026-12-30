import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { homeCenter, homeRadius } from '../src/street/spaceMap.js';
import { createFlight, flightBase, flightCamera, pilotEye } from '../src/street/shuttleFlight.js';
import { advanceFlight, clearance, guidedFlight, pauseFlight, pilotInput, resumeFlight, returnToPad, takeOver, toggleCamera } from '../src/street/pilotFlight.js';

function advance(f,seconds,hz=60) {
  for (let i=0;i<Math.round(seconds*hz);i++) advanceFlight(f,1/hz);
}
function hold(f,keys,seconds,hz) {
  for (const key of keys) pilotInput(f,key,true);
  advance(f,seconds,hz);
  for (const key of keys) pilotInput(f,key,false);
}
function near(value,expected,eps=1e-6) {
  assert.ok(Math.abs(value-expected)<eps,value+' vs '+expected);
}
function sameMatrix(actual,expected,eps) {
  actual.elements.forEach((v,i)=>near(v,expected.elements[i],eps));
}

test('W lifts off into forward flight, S brakes and reverses, and release holds a fixed hover',()=>{
  const f=createFlight();
  hold(f,['w'],3);
  assert.equal(f.mode,'manual');
  assert.ok(f.speed>18 && f.padDistance>15);
  assert.ok(f.altitude>=clearance);
  assert.equal(f.gear,0);
  const distance=f.padDistance;
  hold(f,['s'],.2);
  assert.ok(f.speed>0 && f.speed<6);
  hold(f,['s'],1.2);
  assert.ok(f.speed< -6 && f.padDistance<distance);
  advance(f,4);
  assert.equal(f.speed,0);
  assert.equal(f.playing,false);
  const hover=f.pose.clone();
  advance(f,1);
  sameMatrix(f.pose,hover);
});

test('A and D steer, bank on opposite sides, and keep the craft on the sphere across many laps',()=>{
  for (const key of ['a','d']) {
    const f=createFlight();
    takeOver(f);
    advance(f,3);
    const sign=key==='a'?1:-1;
    hold(f,['w',key],1);
    assert.ok(f.frame.elements[8]*sign>.5);
    assert.ok(f.frame.elements[12]*sign>0);
    assert.ok(f.bank*sign<-.15);
    hold(f,['w'],110,30);
    const up=new Vector3().setFromMatrixColumn(f.frame,1);
    const offset=new Vector3().setFromMatrixPosition(f.pose).sub(homeCenter);
    near(offset.length(),homeRadius+f.altitude);
    near(offset.normalize().dot(up),1);
    near(f.pose.determinant(),1);
  }
});

test('combined controls are consistent at 30 and 120 Hz through escape and free flight',()=>{
  const runs=[30,120].map(hz=>{
    const f=createFlight();
    hold(f,['w','space'],10,hz);
    assert.equal(f.zone,'space');
    assert.ok(f.altitude>300);
    const altitude=f.altitude;
    hold(f,['w','a','shift'],4,hz);
    assert.ok(f.altitude<altitude && f.altitude>90);
    hold(f,['shift','d'],5,hz);
    assert.ok(f.altitude>clearance);
    return f;
  });
  sameMatrix(runs[0].frame,runs[1].frame);
});

test('WASD can take over a tour or return from its current pose and pause without stuck keys',()=>{
  const f=createFlight();
  guidedFlight(f,12,false);
  const guided=f.pose.clone();
  pilotInput(f,'d',true);
  sameMatrix(f.pose,guided);
  assert.equal(f.mode,'manual');
  advance(f,.5);
  pauseFlight(f);
  assert.equal(f.keys.size,0);
  const frozen=f.pose.clone();
  advance(f,2);
  sameMatrix(f.pose,frozen);
  resumeFlight(f);
  advance(f,.5);
  assert.ok(!f.pose.equals(frozen));
  returnToPad(f);
  advance(f,3);
  const approach=f.pose.clone();
  pilotInput(f,'w',true);
  sameMatrix(f.pose,approach);
  assert.equal(f.mode,'manual');
});

test('return from arbitrary headings and the antipode converges to pad before descent',()=>{
  for (const time of [0,6,11,15,18,23]) {
    const f=createFlight();
    const landed=f.pose.clone();
    guidedFlight(f,time,false);
    takeOver(f);
    if (time!==15) hold(f,['a','w'],1.2);
    returnToPad(f);
    for (let i=0;i<60*45 && f.playing;i++) {
      advanceFlight(f,1/60);
      if (f.phase==='Landing') near(f.padDistance,0);
    }
    assert.equal(f.phase,'Landed');
    assert.equal(f.mode,'pad');
    assert.equal(f.gear,1);
    sameMatrix(f.pose,landed);
  }
});

test('cockpit follows the actual pilot seat through banking, free look and view switches',()=>{
  const f=createFlight(null,true);
  const camera=new PerspectiveCamera();
  hold(f,['w'],4);
  hold(f,['d','w'],1);
  const base=flightBase(f,new Matrix4());
  const seat=new Vector3(...pilotEye).applyMatrix4(f.pose).applyMatrix4(base);
  const pose=f.pose.clone();
  const ahead=new Vector3(0,0,1).transformDirection(f.frame).transformDirection(base);
  flightCamera(f,camera,16/9);
  near(camera.position.distanceTo(seat),0);
  const view=camera.getWorldDirection(new Vector3());
  assert.ok(ahead.dot(view)>.35);
  f.lookYaw=.85;
  flightCamera(f,camera,.6);
  near(camera.position.distanceTo(seat),0);
  assert.ok(view.angleTo(camera.getWorldDirection(new Vector3()))>.6);
  toggleCamera(f);
  flightCamera(f,camera,16/9);
  assert.ok(camera.position.distanceTo(seat)>10);
  toggleCamera(f);
  flightCamera(f,camera,16/9);
  near(camera.position.distanceTo(seat),0);
  near(view.angleTo(camera.getWorldDirection(new Vector3())),0);
  sameMatrix(f.pose,pose);
});
