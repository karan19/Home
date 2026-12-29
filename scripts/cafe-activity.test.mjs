import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { load } from './street-test-rig.mjs';
import { createWalker } from '../src/street/walker.js';
import { station, createActivity } from '../src/street/cafeActivity.js';
import { cafeCenter, places } from '../src/street/plan.js';
import { cafeCasePosition, displayLayout } from '../src/cafe/bakery.js';

test('v4 customer and barista share one cup across the Chapter 19 counter', async ctx => {
  const [body, walk] = await Promise.all([load('resident'), load('walk')]);
  const walker = createWalker(body.scene, walk.animations[0]);
  const { scene } = walker;
  const actor = new Group();
  actor.position.fromArray(station.position);
  actor.rotation.y = station.heading;
  actor.add(scene);
  const activity = createActivity(scene, body.scene);
  ctx.after(() => { activity.dispose(); walker.dispose(); });
  const [barista, cup] = activity.group.children;
  const world = node => node.getWorldPosition(new Vector3());
  const wrist = who => world(who.getObjectByName('RightHand'));
  const sample = t => {
    walker.pose({ t: t ?? 0, speed: 0, distance: 0, glance: 0 });
    activity.pose(t);
    return [world(cup), wrist(scene), wrist(barista)];
  };
  const [start] = sample(null);
  const toes = [barista, scene].flatMap(person =>
    ['LeftToeBase', 'RightToeBase'].map(name => person.getObjectByName(name)));
  const planted = toes.map(world);
  const barTop = cafeCenter[1] + 1.0745;
  const leftEdge = cafeCenter[0] + cafeCasePosition[0] - displayLayout(false).width/2;
  assert.equal(station.position[0], places.cafe.door[0]);
  let previous = start;
  for (let frame = 0; frame <= station.duration * 60; frame++) {
    const t = frame / 60;
    const [center, guest, staff] = sample(t);
    toes.forEach((toe, i) => assert.ok(world(toe).distanceTo(planted[i]) < .001));
    assert.ok(center.distanceTo(previous) < .02, 'continuous cup travel');
    assert.ok(center.y - .08 >= barTop - .001, 'cup clears counter');
    assert.ok(Math.max(center.x,staff.x,guest.x)+.09 < leftEdge, 'cup and wrists clear the bakery case');
    if (t >= 2.28 && t <= 3.68)
      assert.ok(staff.distanceTo(cup.localToWorld(new Vector3(-.074, -.004, -.115))) < .001);
    if (t >= 3.48 && t <= 7.32)
      assert.ok(guest.distanceTo(cup.localToWorld(new Vector3(.074, -.004, .115))) < .001);
    if (t >= 5.51 && t <= 6.35) {
      const mouth = scene.getObjectByName('Head').localToWorld(new Vector3(-.4, 4.3, 9.65));
      assert.ok(mouth.distanceTo(cup.localToWorld(new Vector3(0, .082, .044))) < .001);
    }
    previous = center;
  }
  assert.ok(previous.z > start.z + .6 && Math.abs(previous.y - start.y) < .001);
  const midSip = sample(5.93);
  sample(2.52);
  assert.deepEqual(sample(5.93), midSip);
  assert.deepEqual(sample(null)[0], start);
});
