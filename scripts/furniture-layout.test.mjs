import test from 'node:test';
import assert from 'node:assert/strict';
import { furniture, normalizeLayout, placementOffsets } from '../src/config/furnitureLayout.js';
import { BACK, EAST, FRONT, WEST, EXTRA_DEPTH, EXTRA_WIDTH } from '../src/config/footprint.js';
import { LOFT_FURNITURE, ROOF } from '../src/config/loft.js';
import { ISLAND_RESIDENT, islandHeading } from '../src/config/islandResident.js';
import { OUTSIDE } from '../src/config/outsideCoordinates.js';

test('the roof covers the enlarged shell with an even overhang', () => {
  const [x, , z] = ROOF.position;
  const [w, , d] = ROOF.size;
  for (const gap of [WEST - x + w/2, x + w/2 - EAST, BACK - z + d/2, z + d/2 - FRONT]) {
    assert.ok(Math.abs(gap - .3) < 1e-8);
  }
});

test('saved adjustments respect bounds, exclude anchored pieces, and snap to 5 cm', () => {
  assert.deepEqual(normalizeLayout({ cooking: [1, 0], desk: [0, NaN], island: ['1', 2],
    sofa: [-10, 4], reading: [.179, -.202], feeding: null }), { sofa: [-.5, 0], reading: [.2, -.2] });
  assert.deepEqual(normalizeLayout(null), {});
});

test('moving one group preserves heights, all other groups and the new room defaults', () => {
  const defaults = placementOffsets({});
  assert.deepEqual(defaults.bookshelf, [EXTRA_WIDTH, 0, -EXTRA_DEPTH]);
  for (const [id, item] of Object.entries(furniture)) {
    const pair = [item.x[0] || item.x[1], item.z[0] || item.z[1]];
    const saved = normalizeLayout(JSON.parse(JSON.stringify({ [id]: pair })));
    const offsets = placementOffsets(saved);
    const [x, , z] = defaults[id];
    assert.deepEqual(offsets, { ...defaults, [id]: [x + pair[0], 0, z + pair[1]] });
    assert.deepEqual(placementOffsets({ [id]: [0, 0] }), defaults);
  }
});

test('loft furniture stays inside the room across the adjustment range', () => {
  const extents = { feeding: [.945, .305], listening: [1.25, .3], foosball: [1.85, 1.7],
    sketching: [.4, .9], telescope: [.825, .825] };
  for (const [id, [halfWidth, halfDepth]] of Object.entries(extents)) {
    const [x, , z] = LOFT_FURNITURE[id];
    const bounds = furniture[id];
    assert.ok(x + bounds.x[0] - halfWidth > -4 && x + bounds.x[1] + halfWidth < EAST - .25, id);
    assert.ok(z + bounds.z[0] - halfDepth > BACK + .25 && z + bounds.z[1] + halfDepth < FRONT, id);
  }
});

test('the pulled-back stool still faces the outdoor gym when moved', () => {
  for (const dx of furniture.island.x) for (const dz of furniture.island.z) {
    const offset = placementOffsets({ island: [dx, dz] }).island;
    const [x, , z] = ISLAND_RESIDENT.position.map((v, i) => v + offset[i]);
    assert.ok(Math.abs(islandHeading(offset) - Math.atan2(OUTSIDE.gym.position[0] - x, OUTSIDE.gym.position[2] - z)) < 1e-8);
  }
});
