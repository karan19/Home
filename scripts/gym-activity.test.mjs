import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { load } from './street-test-rig.mjs';
import { createWalker } from '../src/street/walker.js';
import { station, createActivity } from '../src/street/gymActivity.js';
import { gymEntrance } from '../src/street/plan.js';

test('v4 picks up the rack pair, completes three curls and replaces both weights', async () => {
  const [body, walk] = await Promise.all([load('resident'),load('walk')]);
  const walker = createWalker(body.scene, walk.animations[0]);
  const { scene } = walker;
  const actor = new Group();
  actor.position.set(...station.position);
  actor.rotation.y = station.heading;
  actor.add(scene);
  const activity = createActivity(scene, body.scene);
  const bone = name => scene.getObjectByName(name);
  const world = node => node.getWorldPosition(new Vector3());
  function sample(t) {
    walker.pose({ t: t ?? 0, speed: 0, distance: 0, glance: 0 });
    activity.pose(t);
    actor.updateMatrixWorld(true);
    return [world(bone('Head')), ...activity.group.children.map(world)];
  }
  sample(null);
  const sides = ['Left', 'Right'].map((side,i) => {
    const sign = i ? -1 : 1;
    const slot = new Vector3(...gymEntrance).add(new Vector3(3.72 + sign * .407/2, .93 + .032 + .08 - .03, 3.44));
    const toe = bone(side+'ToeBase');
    const weight = activity.group.children[i];
    assert.ok(world(weight).distanceTo(slot) < 1e-6);
    return { slot, weight, toe, foot: world(toe), hand: bone(side+'Hand'), previous: slot, curls: 0 };
  });
  for (let frame = 0; frame <= Math.round(station.duration * 60); frame++) {
    const t = frame / 60;
    sample(t);
    for (const side of sides) {
      const center = world(side.weight);
      const palm = side.hand.localToWorld(new Vector3(0,10,0));
      assert.ok(world(side.toe).distanceTo(side.foot) < .001, 'planted toe');
      assert.ok(center.distanceTo(side.previous) < .023, 'continuous weight motion');
      if (t >= 1.47 && t <= station.duration - 1.47) {
        assert.ok(center.distanceTo(palm) < .001, 'palm contact');
      } else {
        assert.ok(center.distanceTo(side.slot) < 1e-6);
      }
      if (center.z > side.slot.z - .205) assert.ok(center.y >= side.slot.y - .001, 'clear shelf lip');
      const raised = gymEntrance[1] + 1.34;
      if (center.y > raised && side.previous.y <= raised) side.curls++;
      side.previous = center;
    }
  }
  for (const side of sides) {
    assert.equal(side.curls, 3);
    assert.ok(world(side.weight).distanceTo(side.slot) < 1e-6);
  }
  const midCurl = sample(4.24);
  sample(1.4);
  assert.deepEqual(sample(4.24), midCurl);
  sample(null);
  for (const side of sides) assert.ok(world(side.weight).distanceTo(side.slot) < 1e-6);
  activity.dispose();
  walker.dispose();
});
