import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { LOFT, LOFT_FURNITURE, OVERVIEW } from '../src/config/loft.js';
import { BACK, EAST, FRONT, stairwell } from '../src/config/footprint.js';
test('return stair has equal risers and joins the new floor', () => {
  const rise=(LOFT.floor-3)/(LOFT.steps.length+1);
  assert.ok(rise<=.19 && LOFT.treadDepth>=.275);
  let last=3,edge=stairwell.rear;
  for (const step of LOFT.steps) {
    assert.ok(Math.abs(step.y-last-rise)<1e-8);
    assert.ok(Math.abs(step.z-LOFT.treadDepth/2-edge)<1e-8);
    edge=step.z+LOFT.treadDepth/2;
    last=step.y;
  }
  assert.ok(Math.abs(LOFT.floor-last-rise)<1e-8);
  assert.ok(Math.abs(edge-stairwell.front)<1e-8);
  assert.ok(LOFT.stairX-LOFT.stairWidth/2 >= LOFT.west);
  assert.ok(LOFT.stairX+LOFT.stairWidth/2 < -4);
  assert.ok(FRONT-edge>=.69,'turning space clear of the top step');
});
test('all loft model references exist locally', () => {
 const source=readFileSync(new URL('../src/components/loft/CreativeLoft.jsx',import.meta.url),'utf8');
 for(const [,asset] of source.matchAll(/modelPath="([^"]+)"/g)) assert.ok(existsSync(new URL(`../public${asset}`,import.meta.url)),asset);
});
test('overview includes the taller structure',()=>{
 assert.ok(OVERVIEW.position[1]>LOFT.floor+3);
 assert.ok(OVERVIEW.target[1]>4);
});

test('configured loft models fit on the floor and clear the stair opening', async () => {
  const { LOFT_OBJECTS } = await import('../src/config/loft.js');
  for (const item of Object.values(LOFT_OBJECTS)) {
    const bytes = readFileSync(new URL(`../public${item.modelPath}`, import.meta.url));
    const doc = JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
    assert.equal(doc.nodes.length,1,'bounds check expects the optimized single-node model');
    const accessor = doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
    const dimensions = accessor.max.map((max,i)=>max-accessor.min[i]);
    const scale = item.targetSize/Math.max(...dimensions);
    const halfX = (Math.abs(Math.cos(item.rotation))*dimensions[0]+Math.abs(Math.sin(item.rotation))*dimensions[2])*scale/2;
    const halfZ = (Math.abs(Math.sin(item.rotation))*dimensions[0]+Math.abs(Math.cos(item.rotation))*dimensions[2])*scale/2;
    assert.ok(item.position[0]-halfX > -3.8,'clear stairwell');
    assert.ok(item.position[0]+halfX < EAST - .25,'clear side wall');
    assert.ok(item.position[2]-halfZ > BACK + .25,'clear back wall');
    assert.ok(item.position[2]+halfZ < 3.8,'clear open floor edge');
    assert.equal(item.position[1],0,'grounded on loft floor');
  }
});

test('loft keeps room to walk around the games rug and between the work areas', () => {
  const { foosball, feeding, listening, sketching } = LOFT_FURNITURE;
  assert.ok(foosball[0] - 1.85 > -4 + .9, 'clear the stair landing');
  assert.ok(foosball[2] - 1.7 > feeding[2] + 1 + .9, 'walk past the feeding steps');
  assert.ok(sketching[0] - .4 > foosball[0] + 1.85 + .9, 'walk past the workbench');
  assert.ok(listening[0] - 1.25 > feeding[0] + .945 + .9, 'separate the wall displays');
  assert.ok(feeding[2] - .305 > BACK + .25 && listening[2] - .3 > BACK + .25);
  assert.ok(sketching[0] + .4 < EAST - .25);
});

test('stair posts reach both handrails at the first and last treads and the loft exit', async () => {
  const { STAIR_RAIL } = await import('../src/config/stairRailing.js');
  const { STAIR_TREADS, STAIRCASE } = await import('../src/config/staircase.js');
  const supported = (x, { y, z }) => STAIR_RAIL.posts.some(([px, py, pz]) =>
    Math.abs(px - x) < 1e-8 && py === y && pz === z);
  for (const [steps, edge] of [
    [STAIR_TREADS, STAIRCASE.x - STAIRCASE.width / 2],
    [LOFT.steps, LOFT.stairX - LOFT.stairWidth / 2],
    [LOFT.steps, LOFT.stairX + LOFT.stairWidth / 2],
  ]) {
    assert.ok(supported(edge, steps[0]) && supported(edge, steps.at(-1)));
    steps.slice(1).forEach((step, i) => assert.ok(supported(edge, step) || supported(edge, steps[i])));
  }
  const [x, y, z] = STAIR_RAIL.path.at(-1);
  assert.equal(y, LOFT.floor + STAIR_RAIL.height);
  assert.ok(z > stairwell.front && supported(x, { y: LOFT.floor, z }));
});

test('landing light reaches the turn but stops short of the floor below', async () => {
  const { landingLight, height } = (await import('../src/config/stairRailing.js')).STAIR_RAIL;
  const { STAIRCASE } = await import('../src/config/staircase.js');
  const { position, target, distance } = landingLight;
  const [x, y, z] = position;
  assert.ok(x > LOFT.stairX && x < STAIRCASE.x);
  assert.ok(y > STAIRCASE.upper && y < STAIRCASE.upper + height);
  assert.equal(target[1], STAIRCASE.upper);
  assert.ok(target[0] > LOFT.stairX && target[0] < x && target[2] < z && z < 0);
  assert.ok(Math.hypot(x - target[0], y - target[1], z - target[2]) < distance);
  assert.ok(distance < y - STAIRCASE.ground);
});

test('loft landing light aims past the last tread and stays clear of the lower landing', async () => {
  const { STAIR_RAIL } = await import('../src/config/stairRailing.js');
  const { STAIRCASE } = await import('../src/config/staircase.js');
  const { position, target, distance } = STAIR_RAIL.loftLandingLight;
  const [x, y, z] = position;
  const [tx, ty, tz] = target;
  assert.ok(Math.hypot(...position.map((v, i) => v - STAIR_RAIL.path.at(-1)[i])) < .1);
  assert.equal(ty, LOFT.floor);
  assert.ok(Math.abs(tx - LOFT.stairX) < LOFT.stairWidth / 2);
  assert.ok(tz > LOFT.steps.at(-1).z + LOFT.treadDepth / 2 && tz < FRONT);
  assert.ok(Math.hypot(x - tx, y - ty, z - tz) < distance);
  assert.ok(distance < y - STAIRCASE.upper);
});

test('handrail lights follow the rails and face every tread on both flights', async () => {
  const { Euler, Vector3 } = await import('three');
  const { STAIR_RAIL } = await import('../src/config/stairRailing.js');
  const { STAIR_TREADS, STAIRCASE } = await import('../src/config/staircase.js');
  const flights = [
    [STAIRCASE.x, STAIR_TREADS, STAIR_RAIL.lowerFoot],
    [LOFT.stairX, LOFT.steps, STAIR_RAIL.upperFoot],
  ];
  assert.equal(STAIR_RAIL.lights.length, flights.length);
  STAIR_RAIL.lights.forEach(({ position, rotation, length }, i) => {
    const [x, steps, foot] = flights[i];
    assert.deepEqual(foot, [position[0], steps[0].y, steps[0].z]);
    const center = new Vector3(...position), orientation = new Euler(...rotation);
    const normal = new Vector3(0, 0, -1).applyEuler(orientation);
    for (const sign of [-1, 1]) {
      const end = new Vector3(0, sign * length / 2, 0).applyEuler(orientation).add(center);
      assert.ok(STAIR_RAIL.path.some(point => end.distanceTo(new Vector3(...point)) < 1e-6));
    }
    assert.ok(normal.y < 0 && normal.x * (x - center.x) > 0);
    for (const { y, z } of steps) {
      assert.ok(normal.dot(new Vector3(x, y, z).sub(center)) > 0);
    }
  });
});
