import assert from 'node:assert/strict';
import test from 'node:test';
import { createPrecipitation, advancePrecipitation } from '../src/components/weather/precipitation.js';

for (const weather of ['snow', 'rain']) {
  test(`${weather} starts and stays outside sheltered areas while reaching the lawn`, () => {
    let seed = 419;
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
    const particles = createPrecipitation(weather, random);
    const { positions } = particles;
    let reachedLawn = false;
    for (let frame = 0; frame <= 800; frame++) {
      if (frame) advancePrecipitation(particles, frame / 60, 1 / 60, random);
      for (let i = 0; i < positions.length; i += 3) {
        const x = positions[i], y = positions[i + 1], z = positions[i + 2];
        if (x >= -5.7 && x <= 5.5 && z >= -5.5 && z <= 4.3) assert.ok(y >= 9.4, 'inside house or stair tower');
        if (x >= -.6 && x <= 2.4 && z >= 3.75 && z <= 5.25) assert.ok(y >= 3, 'under balcony');
        if (frame && Math.abs(x) < 8 && z > 5.5 && z < 8 && y < .5) reachedLawn = true;
      }
    }
    assert.ok(reachedLawn);
  });
}

test('snow falls above the exposed balcony and stops at the deck', () => {
  const snow = createPrecipitation('snow', () => .5);
  snow.positions.set([.9, 4, 4.8, .9, 3.06, 4.8]);
  advancePrecipitation(snow, 0, 1 / 60);
  assert.ok(snow.positions[1] < 4 && snow.positions[1] > 3);
  assert.equal(snow.positions[4], 15);
});

test('wind cannot carry a low flake through the open side of the stair tower', () => {
  const snow = createPrecipitation('snow', () => .5);
  snow.positions.set([-5.86, 5, 0]);
  for (let frame = 0; frame < 35; frame++) {
    advancePrecipitation(snow, Math.PI / 2 + frame / 60, 1 / 60, () => .98);
    assert.ok(snow.positions[0] < -5.7 || snow.positions[1] >= 9.4);
  }
  assert.ok(snow.positions[1] > 9.4, 'flake recycled into the sky');
});
