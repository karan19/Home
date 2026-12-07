import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { Box3, BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { ACTIVITIES, STEP_HEIGHT } from '../src/components/character/standingActivities.js';
import { LOFT, LOFT_FURNITURE } from '../src/config/loft.js';
import { SPAWN_LOCATIONS } from '../src/components/character/residentSpawning.js';
import { poseHoodie } from '../src/components/character/hoodiePoses.js';
import { COOKING_RESIDENT } from '../src/config/cookingResident.js';
import { BACK, EAST } from '../src/config/footprint.js';
import { OUTSIDE } from '../src/config/outsideCoordinates.js';

function hoodie(model) {
  const bytes = readFileSync('public' + model);
  const size = bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.subarray(20, 20 + size));
  const geometry = new BufferGeometry();
  for (const type of ['POSITION', 'NORMAL']) {
    const accessor = doc.accessors[doc.meshes[0].primitives[0].attributes[type]];
    const view = doc.bufferViews[accessor.bufferView];
    const offset = bytes.byteOffset + 28 + size + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    geometry.setAttribute(type.toLowerCase(), new BufferAttribute(new Float32Array(bytes.buffer, offset, accessor.count * 3), 3));
  }
  return geometry;
}

for (const [view, spot] of Object.entries(ACTIVITIES)) {
  test(view + ' uses a grounded hoodie resident in the shared rotation', () => {
    assert.equal(SPAWN_LOCATIONS.filter(id => id === view).length, 1);
    const pose = spot.pose ?? view;
    const original = hoodie(COOKING_RESIDENT.model);
    const geometry = original.clone();
    poseHoodie(geometry, pose);
    const { position, normal } = geometry.attributes;
    const point = new Vector3(), before = new Vector3(), direction = new Vector3();
    const world = new Box3(), origin = new Vector3(...spot.position);
    const up = new Vector3(0, 1, 0);
    let moved = 0;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      before.fromBufferAttribute(original.attributes.position, i);
      assert.ok(Number.isFinite(point.lengthSq()));
      assert.ok(Math.abs(direction.fromBufferAttribute(normal, i).length() - 1) < .002);
      if (before.y < .72) assert.ok(point.equals(before), 'feet or legs moved');
      if ((view === 'car' || view === 'feeding') && before.y > 1.19) {
        assert.ok(point.equals(before), 'preserve shoulders, hood, neck and face');
        assert.ok(direction.equals(new Vector3().fromBufferAttribute(original.attributes.normal, i)));
      }
      if (view === 'feeding' && before.y < .01) {
        assert.ok(Math.abs(point.x + .02) < .31 && Math.abs(point.z + .055) < .20, 'feet fit the top step');
      }
      if (point.distanceTo(before) > .025) moved++;
      world.expandByPoint(point.applyAxisAngle(up, spot.heading).add(origin));
      if (view === 'feeding' && point.y < LOFT.floor + 1.514) {
        assert.ok(point.z > LOFT_FURNITURE.feeding[2] + .28, 'hands and sleeves must clear the tank glass');
      }
    }
    assert.ok(moved > 300, 'pose must differ from source');
    assert.ok(Math.abs(world.min.y - spot.position[1]) < .001);
    if (view === 'backyard') assert.ok(world.max.z < BACK);
    if (view === 'car') assert.ok(world.min.x > EAST && world.max.x < OUTSIDE.car.position[0] - 1.16 && world.min.z > 1);
    if (view === 'feeding') {
      assert.ok(Math.abs(world.min.y - LOFT.floor - STEP_HEIGHT) < .001);
      const reach = world.min.z - LOFT_FURNITURE.feeding[2];
      assert.ok(reach < .28 && reach > .07);
    }
    if (view === 'foosball') {
      const [tableX, , tableZ] = LOFT_FURNITURE.foosball;
      for (const x of [tableX - .244, tableX + .132]) {
        assert.ok(Array.from({length: position.count}, (_, i) => i).some(i => {
          point.fromBufferAttribute(position, i).add(origin);
          return Math.abs(point.x - x) < .032 && Math.abs(point.y - LOFT.floor - 1.015) < .024
            && point.z < tableZ - .535 && point.z > tableZ - .753;
        }), 'hand must touch the handle');
      }
    }
  });
}

test('car and backyard share the phone pose at separate locations', () => {
  assert.equal(ACTIVITIES.car.pose, 'phone');
  assert.equal(ACTIVITIES.car.pose, ACTIVITIES.backyard.pose);
  assert.notDeepEqual(ACTIVITIES.car.position, ACTIVITIES.backyard.position);
});
