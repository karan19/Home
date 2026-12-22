import test from 'node:test';
import assert from 'node:assert/strict';
import { FRONT } from '../src/config/footprint.js';
import { OUTSIDE } from '../src/config/outsideCoordinates.js';
import { sceneFor, scenes } from '../src/shared/scenes.js';
import { cafeCenter, crossings, gymEntrance, officeCenter, pavementY, places, road, roomCenter, routeLength, routeTo } from '../src/street/plan.js';
import { parkedCars } from '../src/street/parkedCars.js';

test('Places links open the corresponding scene and preserve existing shortcuts', () => {
  for (const [id, { href }] of Object.entries(scenes)) {
    const url = new URL(href, 'http://localhost:3000/?street');
    assert.equal(sceneFor(url.searchParams), id);
  }
  assert.equal(sceneFor(new URLSearchParams('?time=evening')), 'home');
  assert.equal(sceneFor(new URLSearchParams('?coffee')), 'cafe');
  assert.equal(sceneFor(new URLSearchParams('?studio')), 'office');
});

test('the sidewalk meets the front lawn at the level of the garden path', () => {
  const { position, size } = OUTSIDE.yard;
  assert.equal(pavementY, position[1] + size[1] / 2);
  assert.equal(road.near - 2.5, position[2] + size[2] / 2);
  assert.deepEqual(places.home.door, [0, FRONT]);
  assert.deepEqual(routeTo('home'), []);
});

for (const id of ['cafe', 'gym', 'office']) {
  test(`the route to ${id} uses the garden path, sidewalks and marked crossings`, () => {
    const points = routeTo(id);
    assert.deepEqual(points[0], places.home.door);
    assert.equal(points[1][0], places.home.door[0]);
    assert.deepEqual(points.at(-1), places[id].door);
    let crossed = 0;
    for (let i = 1; i < points.length; i++) {
      const [x0, z0] = points[i - 1], [x1, z1] = points[i];
      if (x0 !== x1) {
        assert.equal(z0, z1);
        assert.ok(z0 > road.near - 2.5 && z0 < road.near);
      } else if (Math.max(z0, z1) > road.near && Math.min(z0, z1) < road.far) {
        assert.ok(crossings.includes(x0));
        assert.ok(z0 < road.near && z1 > road.far);
        crossed++;
      }
    }
    assert.equal(crossed, id === 'cafe' ? 0 : 1);
    assert.equal(routeLength(points), { cafe: 25.5, gym: 16.5, office: 33.5 }[id]);
  });
}


test('the four open rooms sit in separate lots with each front edge on its route', () => {
  const lots = [];
  for (const [id, {door, size:[w,,d]}] of Object.entries(places)) {
    const [x,,z] = roomCenter(id);
    assert.ok(Math.abs(door[0] - x) < w/2);
    const front = z < road.near ? z + d/2 : z - d/2;
    assert.ok(Math.abs(front - door[1]) < 1e-6);
    assert.ok(z + d/2 <= road.near - 2.5 || z - d/2 >= road.far + 2.5);
    for (const other of lots) {
      assert.ok(Math.abs(x-other.x) > (w+other.w)/2 || Math.abs(z-other.z) > (d+other.d)/2);
    }
    lots.push({x,z,w,d});
  }
  // The café's authored centre is offset from its model origin.
  const [x,,z] = roomCenter('cafe');
  assert.ok(Math.hypot(cafeCenter[0]+.6-x, cafeCenter[2]+.85-z) < 1e-6);
  assert.deepEqual(gymEntrance.filter((_,i)=>i!==1), places.gym.door);
  assert.deepEqual(officeCenter.filter((_,i)=>i!==1), roomCenter('office').filter((_,i)=>i!==1));
});

test('parked vehicles stay clear of the sidewalks and both raised crossings', () => {
  function check(x,z,halfWidth,halfDepth) {
    assert.ok(z-halfDepth > road.near && z+halfDepth < road.far);
    assert.ok(crossings.every(at=>Math.abs(x-at) > halfWidth+2.21));
  }
  parkedCars({
    box(x,y,z,w,h,d,c,ry,rx,roll=0) {
      check(x,z,(w*Math.abs(Math.cos(roll))+h*Math.abs(Math.sin(roll)))/2,d/2);
    },
    tube(x,y,z,r,h) { check(x,z,r,h/2); },
    leaf(x,y,z,w,h,d) { check(x,z,w,d); },
  });
});
