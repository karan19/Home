import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Group, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { commuteAt, commuteDuration } from '../src/street/commute.js';
import { crossings, pavementY, places, road, officeCenter, officeFloor } from '../src/street/plan.js';
import { createWalker, stride } from '../src/street/walker.js';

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

// Node has no browser image decoder. Keep the full skin, geometry and clip.
function load(id) {
  const glb = readFileSync(new URL('../public/models/lofi-resident-v4/' + id + '.glb', import.meta.url));
  if (id === 'resident') {
    const end = 20 + glb.readUInt32LE(12);
    const doc = JSON.parse(glb.subarray(20, end));
    delete doc.images;
    delete doc.textures;
    delete doc.materials;
    for (const mesh of doc.meshes) for (const p of mesh.primitives) delete p.material;
    glb.fill(32, 20, end);
    glb.write(JSON.stringify(doc), 20);
  }
  return new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), '');
}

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
