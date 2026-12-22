import assert from 'node:assert/strict';
import test from 'node:test';
import { streetPrecipitation, streetSound } from '../src/street/atmosphere.js';
import { pavementY, places, road, roomCenter } from '../src/street/plan.js';

test('a clear street has no precipitation', () => {
  assert.equal(streetPrecipitation('clear'), null);
});

test('a drifting flake recycles before entering the open office', () => {
  const { positions, advance } = streetPrecipitation('snow', () => .5);
  const [x,,z] = roomCenter('office');
  positions.set([x - places.office.size[0] / 2 - .09, 1.5, z, 0, 6, road.near]);
  advance(Math.PI / 2, 1 / 30);
  assert.ok(positions[1] > places.office.size[1]);
  assert.ok(positions[4] < 6);
});

for (const weather of ['snow', 'rain']) {
  test(`${weather} reaches both sidewalks and stays out of all four open rooms`, () => {
    let seed = 19;
    const random = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 2 ** 32;
    const { positions, advance } = streetPrecipitation(weather, random);
    const rooms = Object.entries(places).map(([id, { size:[w,h,d] }]) => {
      const [x,,z] = roomCenter(id);
      return { id, x, z, w, h, d };
    });
    const seen = new Set();
    for (let frame = 0; frame <= 210; frame++) {
      if (frame) advance(frame / 30, 1 / 30);
      if (frame % 7) continue;
      for (let k = 0; k < positions.length; k += 3) {
        const x = positions[k], y = positions[k + 1], z = positions[k + 2];
        assert.ok(y >= pavementY);
        if (x >= -.6 && x <= 2.4 && z >= 3.75 && z <= 5.25) assert.ok(y >= 3);
        if (Math.abs(x) < 20 && y < .55) {
          if (z < road.near && z > road.near - 2.5) seen.add('near');
          if (z > road.far && z < road.far + 2.5) seen.add('far');
        }
        for (const room of rooms) {
          if (Math.abs(room.x - x) <= room.w / 2 && Math.abs(room.z - z) <= room.d / 2) {
            assert.ok(y >= room.h, room.id);
            seen.add(room.id);
          }
        }
      }
    }
    assert.deepEqual(seen, new Set(['near','far',...Object.keys(places)]));
  });
}

test('street and shower loops contain a stereo signal and respond to both sliders without restarting', () => {
  const levels = [];
  const channels = [];
  let starts = 0;
  const context = {
    currentTime: 0,
    createBuffer: (count, frames) => {
      const data = Array.from({length:count}, () => new Float32Array(frames));
      channels.push(...data);
      return {getChannelData: index => data[index]};
    },
    createBufferSource: () => ({ start: () => starts++, connect: node => node }),
    createGain() {
      const gain = { setTargetAtTime(value) { this.value = value; } };
      levels.push(gain);
      return { gain, connect() {} };
    },
  };
  const mix = streetSound(context);
  assert.equal(channels.length, 4);
  for (const samples of channels) {
    const rms = Math.sqrt(samples.reduce((sum, sample) => sum + sample ** 2, 0) / samples.length);
    assert.ok(rms > .01 && rms < .5);
  }
  const [street, rain] = levels;
  mix('clear', false, 1, 1);
  const day = street.value;
  assert.ok(day > 0 && rain.value === 0);
  mix('snow', true, 1, 1);
  assert.ok(street.value < day && rain.value === 0);
  mix('rain', false, .5, .5);
  assert.equal(street.value, day / 4);
  assert.equal(rain.value, .25);
  for (const [master, ambient] of [[0,1],[1,0]]) {
    mix('rain', false, master, ambient);
    assert.ok(street.value === 0 && rain.value === 0);
  }
  assert.equal(starts, 2);
});
