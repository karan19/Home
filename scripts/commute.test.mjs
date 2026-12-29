import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Vector3 } from 'three';
import { load } from './street-test-rig.mjs';
import { commuteAt, commuteDuration } from '../src/street/commute.js';
import { crossings, pavementY, places, road, officeCenter, officeFloor } from '../src/street/plan.js';
import { createWalker, stepAt, stride } from '../src/street/walker.js';
import { activities, createStations, trips } from '../src/street/activities.js';

const first = commuteAt(0);
const last = commuteAt(commuteDuration);
const samples = Array.from({ length: Math.ceil(commuteDuration * 60) + 1 }, (_, i) => commuteAt(i / 60));
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} should be near ${b}`);

test('the resident walks continuously through both open doorways to the reception mat', () => {
  assert.ok(first.z < places.home.door[1]);
  near(first.y, .1);
  near(first.inside, 0);
  for (const m of samples) {
    if (Math.abs(m.z - places.home.door[1]) < .52) {
      near(m.x, places.home.door[0]);
      assert.ok(m.y >= pavementY && m.y <= first.y);
    }
    if (Math.abs(m.z - places.office.door[1]) < .4) {
      near(m.y, officeFloor, .001);
      assert.ok(Math.abs(m.x - places.office.door[0]) < .3);
    }
    if (m.z > places.office.door[1] && officeCenter[0] - m.x < 2.4) {
      assert.ok(officeCenter[2] - m.z > 4.5, 'keep clear of the lab counter');
    }
  }
  for (let i = 1; i < samples.length; ++i) {
    const a = samples[i-1], b = samples[i];
    assert.ok(b.distance >= a.distance && b.distance - a.distance < .024);
    near(Math.hypot(a.x - b.x, a.z - b.z), b.distance - a.distance, .00001);
    assert.ok(Math.abs(a.heading - b.heading) < .04);
    assert.ok(Math.abs(a.y - b.y) < .025);
  }
  near(last.x, officeCenter[0] - 5.41);
  near(last.z, officeCenter[2] - 4.32);
  near(last.y, officeFloor + .024);
  near(last.heading, 0);
  near(last.speed, 0);
  near(last.inside, 1);
  assert.deepEqual(commuteAt(1000), last);
  assert.deepEqual(commuteAt(-1), first);
});

test('the resident checks both ways from the sidewalk and stays on the office crossing', () => {
  const pause = samples.filter(m => m.stage === 'Checking the road' && m.speed < .001);
  assert.ok(pause.length > 60);
  assert.ok(pause.some(m => m.glance < -.6) && pause.some(m => m.glance > .6));
  assert.ok(pause.every(m => m.z < road.near && m.z > road.near - 1));
  const crossing = samples.filter(m => m.z >= road.near && m.z <= road.far);
  assert.ok(crossing.length > 240);
  for (const m of crossing) {
    near(m.x, crossings[1]);
    near(m.y, pavementY + .016);
    near(m.heading, 0);
    assert.ok(m.speed > 1);
  }
});

test('the rig stays grounded, alternates feet and returns to the same pose after seeking', async () => {
  const [{ scene }, { animations }] = await Promise.all([load('resident'), load('walk')]);
  const rig = createWalker(scene, animations[0]);
  const root = new Group();
  root.add(rig.scene);
  function pose(m) {
    root.position.set(m.x, m.y, m.z);
    root.rotation.y = m.heading;
    rig.pose(m);
    root.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(rig.scene, true);
    near(bounds.min.y, m.y, .007);
    assert.ok(bounds.max.y - m.y > 1.58 && bounds.max.y - m.y < 1.83);
    const joint = name => rig.scene.getObjectByName(name).getWorldPosition(new Vector3());
    return { left: joint('LeftFoot'), right: joint('RightFoot'), face: joint('headfront') };
  }
  const a = pose(commuteAt(18.1));
  const b = pose(commuteAt(18.1));
  near(a.face.distanceTo(b.face), 0);
  const steps = Array.from({length: 12}, (_, i) => pose(commuteAt(8 + stride * i / (1.39 * 12))));
  assert.ok(steps.some(({left,right}) => left.x - right.x > .4));
  assert.ok(steps.some(({left,right}) => right.x - left.x > .4));
  for (const t of [0, 1.35, 1.8, 4.82, 18.95, 22, 27.4, 31, commuteDuration]) pose(commuteAt(t));
  near(a.face.distanceTo(pose(commuteAt(18.1)).face), 0);
  rig.dispose();
});

for (const [id, trip] of Object.entries(trips)) {
  test(id + ' keeps a continuous stride from home to the exact activity position', () => {
    const { station } = activities[id];
    const [x,y,z] = station.position;
    const [doorX,doorZ] = places[id].door;
    const door = trip.sample(trip.enter);
    near(door.x,doorX);
    near(door.z,doorZ);
    const arrival = trip.sample(trip.arrival);
    near(arrival.x,x);
    near(arrival.y,y);
    near(arrival.z,z);
    near(arrival.heading,station.heading);
    near(arrival.activityTime,0);
    near(trip.sample(Infinity).activityTime,station.duration);
    let prev = trip.sample(0), crossed = false, stopped = false;
    near(prev.x,first.x);
    near(prev.z,first.z);
    for (let i = 1; i <= trip.duration * 60; i++) {
      const m = trip.sample(i / 60);
      const d = m.distance - prev.distance;
      assert.ok(d >= 0 && d < .024);
      near(Math.hypot(m.x-prev.x,m.z-prev.z),d,.00001);
      assert.ok(Math.abs(m.y-prev.y) < .025);
      assert.ok(Math.abs(m.heading-prev.heading) < .06);
      if (m.z >= road.near && m.z <= road.far) {
        crossed = true;
        near(m.x,doorX);
      }
      if (m.stage === 'Checking the road' && m.speed === 0) stopped = true;
      if (m.activityTime !== null) near(m.distance,arrival.distance);
      const steps = stepAt(m.distance) - stepAt(prev.distance);
      assert.ok(steps === 0 || (steps === 1 && m.speed > 0));
      prev = m;
    }
    assert.equal(crossed,id !== 'cafe');
    assert.equal(stopped,crossed);
  });
}

test('one resident can switch stations and rewind without retaining a grip or a seated pose', async t => {
  const [body, walk] = await Promise.all([load('resident'),load('walk')]);
  const rig = createWalker(body.scene,walk.animations[0]);
  const root = new Group(), actor = new Group();
  actor.add(rig.scene);
  const sets = createStations(rig.scene,body.scene);
  root.add(actor,sets.group);
  t.after(() => { sets.dispose(); rig.dispose(); });
  function sample(id, seconds, grip) {
    const m = trips[id].sample(seconds);
    actor.position.set(m.x,m.y,m.z);
    actor.rotation.y = m.heading;
    rig.pose(m);
    sets.pose(id,m.activityTime);
    root.updateMatrixWorld(true);
    const influences = {};
    rig.scene.traverse(mesh => {
      for (const [name, index] of Object.entries(mesh.morphTargetDictionary ?? {})) {
        influences[name] = mesh.morphTargetInfluences[index];
      }
    });
    for (const name of ['DumbbellGrip','SleeveGrip']) near(influences[name],name === grip ? 1 : 0);
    return ['Head','LeftFoot','RightFoot','LeftHand','RightHand','Hips'].map(name =>
      rig.scene.getObjectByName(name).getWorldPosition(new Vector3()));
  }
  const before = sample('office',12);
  const coffee = sample('cafe',trips.cafe.arrival + 5.9,'SleeveGrip');
  sample('gym',trips.gym.arrival + 4.5,'DumbbellGrip');
  sample('office',trips.office.arrival + 5);
  sample('office',12).forEach((joint,i) => near(joint.distanceTo(before[i]),0));
  sample('cafe',trips.cafe.arrival + 5.9,'SleeveGrip').forEach((joint,i) => near(joint.distanceTo(coffee[i]),0));
});
