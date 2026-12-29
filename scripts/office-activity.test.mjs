import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Vector3 } from 'three';
import { load } from './street-test-rig.mjs';
import { createActivity, station } from '../src/street/officeActivity.js';
import { createWalk } from '../src/street/commute.js';
import { createWalker } from '../src/street/walker.js';
import { officeCenter } from '../src/street/plan.js';

test('walk into the engineering bay, sit, type on the workstation and seek back', async t => {
  const [body, walk] = await Promise.all([load('resident'), load('walk')]);
  const rig = createWalker(body.scene, walk.animations[0]);
  const office = createActivity(rig.scene);
  t.after(() => { office.dispose(); rig.dispose(); });
  const root = new Group(), actor = new Group(), chair = new Group();
  chair.name = 'Engineering desk chair';
  root.add(actor, office.group, chair);
  actor.add(rig.scene);
  const trip = createWalk('office', station);
  const origin = new Vector3(...station.position);
  const bone = name => rig.scene.getObjectByName(name).getWorldPosition(new Vector3()).sub(origin);
  const mesh = rig.scene.getObjectByProperty('isSkinnedMesh', true);
  const vertex = i => mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld).sub(origin);
  const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
  const fingers = ['LeftHand', 'RightHand'].map(name => {
    const index = mesh.skeleton.bones.findIndex(b => b.name === name);
    const vertices = [];
    for (let i = 0; i < position.count; i++) {
      for (let k = 0; k < 4; k++) {
        if (skinIndex.getComponent(i, k) === index && skinWeight.getComponent(i, k) > .6) vertices.push(i);
      }
    }
    return vertices;
  });
  function pose(elapsed) {
    const m = trip.sample(trip.arrival + elapsed);
    actor.position.set(m.x, m.y, m.z);
    actor.rotation.y = m.heading;
    rig.pose(m);
    office.pose(m.activityTime);
    if (elapsed >= 0) assert.ok(actor.position.distanceTo(origin) < 1e-6);
  }
  pose(0);
  const parked = chair.position.clone();
  const standing = bone('Hips');
  assert.equal(station.position[0], officeCenter[0] - 2.23);
  for (let i = 0; i < 32; ++i) {
    pose(-1.6 + i * .05);
    for (let j = 0; j < position.count; j += 6) {
      const p = vertex(j);
      if (p.y > .7) continue;
      const dx = Math.abs(p.x + parked.x), dz = p.z + parked.z - 1.23;
      assert.ok(dx > .32 || dz > (p.y < .2 ? .32 : .22) || dz < -.32, 'walk around the chair');
    }
  }
  pose(1.6);
  assert.ok(standing.y - bone('Hips').y > .2);
  assert.ok(bone('LeftLeg').z - bone('Hips').z > .3);
  assert.ok(chair.position.z < parked.z);
  const presses = [0, 0];
  for (let i = 0; i < 45; ++i) {
    pose(3.1 + i / 30);
    fingers.forEach((vertices, hand) => {
      const wrist = bone(hand ? 'RightHand' : 'LeftHand');
      const tips = vertices.map(vertex).filter(v => v.z > wrist.z + .145);
      const { min, max } = new Box3().setFromPoints(tips);
      // The keyboard is part of workstation.glb, 835 mm above the rug.
      assert.ok(min.x >= -.105 && max.x <= .246 && min.z > .485 && max.z < .713);
      assert.ok(min.y > .833 && max.y < .9);
      assert.ok(max.y - min.y < .05 && max.x - min.x > .1, 'flat fingers, palms down');
      if (min.y < .837) ++presses[hand];
    });
  }
  assert.ok(presses.every(n => n > 2));
  pose(station.duration);
  const hand = bone('RightHand'), face = bone('headfront');
  pose(7);
  assert.ok(face.distanceTo(bone('headfront')) > .02);
  pose(-.8);
  assert.ok(chair.position.equals(parked));
  assert.equal(office.group.visible, false);
  pose(station.duration);
  assert.ok(hand.distanceTo(bone('RightHand')) < 1e-6);
  assert.ok(face.distanceTo(bone('headfront')) < 1e-6);
  assert.match(station.stage(station.duration), /Typing/);
});
