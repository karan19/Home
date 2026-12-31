import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freeWalk, advanceFreeWalk } from '../src/street/freeWalk.js';
import { walkFrame } from '../src/street/streetScale.js';
import { lapLength, midX } from '../src/street/planet.js';
import { pavementY, road } from '../src/street/plan.js';
import { streetCrossings, nextStop, spacing, addresses, wrappedX } from '../src/street/addresses.js';
import { nearbyLot } from '../src/street/buildingLots.js';
import { Vector3 } from 'three';
import { streetVehicles as vehicles } from '../src/street/parkedCars.js';
import { lantern } from '../src/street/streetFurniture.js';

const near = (a,b,eps=1e-6) => assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`);
function hold(run,keys,frames=60) {
  run.keys=new Set(keys);
  for(let i=0;i<frames;i++) advanceFreeWalk(run,1/60);
  return run.motion;
}

test('WASD follows the view, normalizes diagonal movement and stops on release',()=>{
  const run=freeWalk();
  const start=hold(run,['w']);
  near(run.distance,1.65);
  const back=hold(run,['s']);
  near(run.distance,0);
  near(back.gait,2*start.gait);
  const before=run.z;
  const diagonal=hold(run,['d','w']);
  near(diagonal.gait-back.gait,1.65);
  near(run.z-before,1.65/Math.sqrt(2));
  const rest=hold(run,[]);
  near(rest.speed,0);
  near(rest.gait,diagonal.gait);
  assert.equal(rest.footfall,false);
  run.yaw=Math.PI/2;
  const acrossStart=run.z;
  const across=hold(run,['shift','w']);
  near(across.distance,rest.distance);
  near(run.z-acrossStart,2.55);
  near(hold(run,['a']).distance-across.distance,1.65);
});

test('both unobstructed sidewalk lanes complete laps in both directions',()=>{
  for (const z of [9.18,18.82]) for (const dir of [1,-1]) {
    const run=freeWalk(0,dir);
    run.z=z;
    const frames=Math.ceil(lapLength*60/2.55);
    const m=hold(run,['shift','w'],frames);
    near(m.distance,dir*lapLength,.043);
    const frame=walkFrame(m.distance,z);
    near(m.x,frame.x);
    near(m.y,pavementY+frame.y);
    near(m.z,frame.z);
  }
});

test('repeated crossings stay level and lead into the shops and both boardwalks',()=>{
  for (const at of streetCrossings) for(const lap of [-1,0,1]) {
    const run=freeWalk(at+lapLength*lap);
    const crossing=hold(run,['d'],180);
    const f=walkFrame(at,14.13);
    near(crossing.z,f.z);
    near(crossing.y,pavementY+f.y);
    near(crossing.x,f.x);
    hold(run,['d'],360);
    // The studio's lab bench is just inside the door.
    if (at===addresses.office) near(run.z,21.4,.04);
    else near(run.z,24.03);
    const from=run.z;
    hold(run,['a'],600);
    near(run.z,from-16.5);
    assert.ok(run.z<road.near-2.5);
  }
  const far=freeWalk(midX+lapLength/2);
  const middle=hold(far,['d'],180);
  const frame=walkFrame(far.distance,far.z);
  near(middle.y,pavementY+frame.y-.105*Math.cos(frame.angle));
  near(middle.x,frame.x+.105*Math.sin(frame.angle));
});

test('parked cars, street lamps and benches block travel without walking in place',()=>{
  for (const {x,z,model} of vehicles) {
    const run=freeWalk(x+lapLength);
    run.z=14;
    const hit=hold(run,[z>14 ? 'd':'a'],150);
    // Both footprints include mirrors, plus 32 cm of body clearance.
    const halfWidth=model==='carrera'?1.006:1.046;
    const gap=Math.abs(hit.z-z)-halfWidth;
    assert.ok(gap>=.32-1e-6 && gap<.32+1.65/60);
    near(hit.speed,0);
    assert.equal(hit.footfall,false);
    assert.ok(hold(run,['w']).distance>hit.distance);
  }
  const bench=freeWalk(4);
  assert.ok(hold(bench,['a']).z>8.94);
  const lamp=freeWalk(-5);
  near(hold(lamp,['d']).z,lantern.rows[0]-lantern.foot-.32,.03);
});

test('WASD passes every address once per lap and reports the next stop in both directions',()=>{
  for(const dir of [-1,1]) {
    const run=freeWalk(0,dir);
    const stops=dir>0 ? ['cafe','office','gym','home'] : ['gym','office','cafe','home'];
    for(const id of stops) {
      const label=nextStop(run.distance,dir);
      assert.ok(label.startsWith(id==='cafe' ? 'Café' : id[0].toUpperCase()+id.slice(1)),label);
      const m=hold(run,['w','shift'],Math.round(spacing*60/2.55));
      const at=wrappedX(m.distance);
      const lot=nearbyLot(id,at);
      near(lot.streetCenter-(id==='home' ? .6 : 0),at,.1);
      near((m.distance-addresses[id])/lapLength,Math.round((m.distance-addresses[id])/lapLength),.001);
    }
  }
});

test('the office and neighboring lots stay in the same camera coordinates across the wrap',()=>{
  function local(id,at) {
    const lot=nearbyLot(id,at);
    const center=new Vector3(lot.center,0,lot.middle).applyMatrix4(lot.matrix);
    const frame=walkFrame(at);
    const origin=new Vector3(frame.x,pavementY+frame.y,14);
    return center.sub(origin).applyAxisAngle(new Vector3(0,0,1),-frame.angle);
  }
  const end=midX+lapLength/2;
  for (const id of ['cafe','office','gym']) {
    near(local(id,end-.0001).distanceTo(local(id,end-lapLength+.0001)),0,.0003);
  }
});
