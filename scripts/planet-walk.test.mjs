import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Vector3 } from 'three';
import { load } from './street-test-rig.mjs';
import { lapLength, midX, roadFrame } from '../src/street/planet.js';
import { advancePlanetWalk, createPlanetPose } from '../src/street/planetMotion.js';
import { createWalker, stride } from '../src/street/walker.js';

const walk = (distance = 0, direction = 1) => ({ distance, direction, rate:1, paused:false });
const near = (a,b,eps=1e-6) => assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`);

test('footfalls alternate without double strikes or skips across forward and reverse laps', () => {
  for (const direction of [-1,1]) {
    const run = walk(0,direction);
    let m = advancePlanetWalk(run, 1);
    const old = m;
    let steps = 0;
    while (Math.abs(run.distance) < 2*lapLength) {
      const next = advancePlanetWalk(run, 1/30);
      near(next.distance-m.distance,direction*1.39/30);
      assert.ok(Math.hypot(next.x-m.x,next.y-m.y) < .047);
      if (next.footfall) {
        assert.ok(next.step >= 0);
        assert.equal(next.step%2, ++steps%2);
      }
      m = next;
    }
    assert.equal(old.distance,0);
    assert.equal(steps,4*Math.round(lapLength/stride));
  }
});

test('pause, seek and reverse keep the resident and shadow sample in sync', () => {
  const run = walk();
  const start = advancePlanetWalk(run, .8);
  run.paused = true;
  assert.deepEqual(advancePlanetWalk(run, .9), start);
  run.distance = -100*lapLength + 47;
  run.seek = true;
  run.paused = false;
  const seek = advancePlanetWalk(run, .9);
  near(seek.x,roadFrame(47,9.18).x);
  assert.notEqual(seek.t,start.t);
  assert.equal(seek.footfall,false);
  assert.equal(run.seek,false);
  run.direction = -1;
  let m = seek;
  for (let i = 0; i<96; i++) {
    const next = advancePlanetWalk(run, 1/60);
    assert.ok(Math.abs(next.heading-m.heading)<.12);
    if (Math.abs(next.heading)<1.5) {
      near(next.speed,0);
      assert.equal(next.footfall,false);
    }
    m = next;
  }
  near(m.heading,-Math.PI/2);
  run.rate = 2;
  near(advancePlanetWalk(run,1/60).distance, m.distance-2*1.39/60);
});

test('a complete turn covers the same distance at normal and fast playback', () => {
  for (const rate of [1,2,4,8]) {
    const run = walk();
    advancePlanetWalk(run,0);
    run.direction = -1;
    run.rate = rate;
    for (let i=0; i<120/rate; i++) advancePlanetWalk(run,1/60);
    near(run.distance,-(2-1.52)*1.39);
  }
});

test('the resident plants each supporting ankle through the bend and on the underside', async () => {
  const [body,walkClip] = await Promise.all([load('resident'), load('walk')]);
  const rig = createWalker(body.scene, walkClip.animations[0]);
  const actor = new Group(), floor = new Group();
  floor.add(actor);
  actor.add(rig.scene);
  const pose = createPlanetPose(rig,floor,actor);
  const joint = name => rig.scene.getObjectByName(name).getWorldPosition(new Vector3());
  const cycle = lapLength/Math.round(lapLength/stride);
  for (const direction of [-1,1]) for (const x of [0,30,midX+lapLength/2]) {
    for (const side of [0,1]) {
      let plant;
      const base = cycle * (Math.round(x/cycle) + side/2);
      for (const d of [.07,.19,.31,.48]) {
        const m = advancePlanetWalk(walk(base + d*direction,direction),0);
        pose(m);
        const ankle = joint(side ? 'RightFoot':'LeftFoot');
        const {angle} = roadFrame(base + .29*direction);
        const tangent = new Vector3(Math.cos(angle), Math.sin(angle),0);
        plant ??= ankle;
        near(ankle.z,plant.z,.001);
        near(ankle.dot(tangent),plant.dot(tangent),.001);
        // The same gait sample should need the same sole correction in any frame.
        const lift = rig.scene.position.y;
        floor.rotation.set(0,0,0);
        rig.pose({distance:m.gait,t:m.t,speed:m.speed,glance:0});
        near(rig.scene.position.y,lift,.0001);
      }
    }
  }
  const run = walk(midX + lapLength/2);
  pose(advancePlanetWalk(run,0));
  const head = joint('Head');
  run.direction = -1;
  for (let i=0; i<45; i++) {
    pose(advancePlanetWalk(run,1/30));
    assert.ok(joint('Head').y < floor.position.y-1.3);
  }
  pose(advancePlanetWalk(walk(midX-lapLength/2),0));
  near(joint('Head').distanceTo(head),0);
  // Reverse at heel strike, when the old supporting leg is almost extended.
  for (const rate of [1,8]) {
    const turn = walk(.63);
    turn.rate = rate;
    pose(advancePlanetWalk(turn,0));
    turn.direction = -1;
    for (let i=0; i<48/rate; i++) {
      pose(advancePlanetWalk(turn,1/30));
      // The soles touch the local floor even when the whole rig is tilted.
      floor.position.set(0,0,0);
      floor.rotation.set(0,0,0);
      floor.updateMatrixWorld(true);
      near(new Box3().setFromObject(rig.scene,true).min.y,0,.007);
    }
  }
  rig.dispose();
});
