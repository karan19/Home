import test from 'node:test';
import assert from 'node:assert/strict';
import { furniture, normalizeLayout, placementOffsets } from '../src/config/furnitureLayout.js';
import { BACK, EAST, FRONT, WEST, EXTRA_DEPTH, EXTRA_WIDTH, SECOND_FLOOR_OUTLINE, stairwell } from '../src/config/footprint.js';
import { OFFICE, DECORATIONS } from '../src/config/upperFloorCoordinates.js';
import { HOUSE_PROPS } from '../src/config/houseProps.js';
import { LOFT_FURNITURE, ROOF } from '../src/config/loft.js';
import { ISLAND_RESIDENT, islandHeading } from '../src/config/islandResident.js';
import { OUTSIDE } from '../src/config/outsideCoordinates.js';

test('the full office reaches the west edge without covering either flight', () => {
  // Intersect a line parallel to X with the slab at each change of width.
  function edgesAt(z) {
    return SECOND_FLOOR_OUTLINE.flatMap(([x, a], i, points) => {
      const [, b] = points[(i + 1) % points.length];
      return (a > z) !== (b > z) ? [x] : [];
    }).sort((a, b) => a - b);
  }
  for (const z of [BACK + .01, -2.8, stairwell.rear-.01]) assert.deepEqual(edgesAt(z), [WEST, EAST]);
  for (const z of [stairwell.rear+.01,.1,1,stairwell.front]) assert.deepEqual(edgesAt(z), [stairwell.east, EAST]);
});

test('desk and cabinet retain their setbacks and the backpack stays off the stairs', () => {
  const { desk, drawer } = placementOffsets({});
  const { workDesk } = OFFICE;
  const cabinet = DECORATIONS.drawerTable;
  assert.equal(desk[0], drawer[0]);
  assert.ok(Math.abs(workDesk.position[0] + desk[0] - WEST - 1) < 1e-8);
  assert.ok(cabinet.position[0] + drawer[0] - cabinet.dimensions.tableWidth / 2 > WEST);
  for (const dx of furniture.desk.x) for (const dz of furniture.desk.z) {
    const [x, , z] = placementOffsets({ desk: [dx, dz] }).desk;
    // The desk is turned 90 degrees. Allow the bag to rotate freely.
    const [width, , depth] = workDesk.desk.modelSize;
    assert.ok(workDesk.position[0] + x - depth / 2 > WEST);
    assert.ok(workDesk.position[2] + z + width / 2 < stairwell.rear-.85);
    const bag = HOUSE_PROPS.backpack;
    const radius = Math.hypot(bag.modelSize[0], bag.modelSize[2]) / 2;
    assert.ok(bag.position[0] + x - radius > WEST);
    assert.ok(bag.position[2] + z + radius < stairwell.rear-.85);
  }
});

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

test('the refrigerator clears the pier and wall and meets the longer worktop', async () => {
  const { KITCHEN: { kitchen, refrigerator } } = await import('../src/config/groundFloorCoordinates.js');
  const [x, y, z] = refrigerator.position;
  const { width, depth, height, positionY } = refrigerator.mainBody;
  assert.ok(x - width / 2 > WEST + .2);
  assert.ok(z + placementOffsets({}).cooking[2] - depth / 2 > BACK + .25);
  assert.ok(Math.abs(y + positionY - height / 2 - .1) < 1e-8);
  const center = kitchen.position[0] + kitchen.cabinetCenter;
  const gap = center - kitchen.countertop.width / 2 - (x + width / 2);
  assert.ok(gap > .02 && gap < .04);
  assert.ok(Math.abs(center + kitchen.countertop.width / 2 + .45) < 1e-8);
  assert.deepEqual(kitchen.upperCabinets.door.xPositions, kitchen.baseCabinets.door.xPositions);
});
