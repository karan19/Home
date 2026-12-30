import assert from 'node:assert/strict';
import test from 'node:test';
import { boatSound, createFootsteps, streetPrecipitation, streetSound } from '../src/street/atmosphere.js';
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
  assert.equal(day,.82 * 1.41);
  assert.equal(rain.value,0);
  mix('rain', false, 1, 1, true);
  assert.equal(street.value,.82 * 2);
  assert.equal(rain.value,1);
  mix('clear', true, 1, 1, true);
  assert.equal(street.value,.56 * 2);
  mix('snow', true, 1, 1);
  assert.ok(street.value < day && rain.value === 0);
  mix('rain', false, .5, .5);
  assert.equal(street.value, day / 4);
  assert.equal(rain.value, .25);
  for (const [master, ambient] of [[0,1],[1,0]]) {
    mix('rain', false, master, ambient, true);
    assert.ok(street.value === 0 && rain.value === 0);
  }
  assert.equal(starts, 2);
});

test('footsteps alternate two reusable shoe sounds, soften indoors and follow the ambient mix', () => {
  const shots = [];
  const gain = { setTargetAtTime(value) { this.value = value; } };
  const steps = createFootsteps({
    currentTime:0,
    createGain: () => ({ gain, connect() {} }),
    createBuffer(channels,frames) {
      const samples = new Float32Array(frames);
      return {getChannelData: () => samples};
    },
    createBufferSource: () => ({playbackRate:{},connect() {},start() { shots.push(this); }}),
  });
  assert.equal(gain.value,0);
  steps.volume(.4);
  assert.equal(gain.value,.4);
  steps.play(1,false);
  steps.play(2,false);
  steps.play(3,true);
  assert.equal(shots.length,3);
  assert.notEqual(shots[0].buffer,shots[1].buffer);
  assert.equal(shots[0].buffer,shots[2].buffer);
  assert.ok(shots[2].playbackRate.value < shots[0].playbackRate.value);
  for (const shot of shots) {
    const samples = shot.buffer.getChannelData(0);
    assert.ok(samples.every(n => Math.abs(n) <= 1));
    assert.ok(samples.some(n => Math.abs(n) > .12));
  }
  steps.volume(0);
  assert.equal(gain.value,0);
});

test('outboard and prop wash follow speed and mute together', () => {
  const sounds=[],levels=[];
  const control=()=>({setTargetAtTime(v){this.value=v;}});
  const audio=boatSound({
    currentTime:0,
    createBuffer:(_,length)=>({data:new Float32Array(length),getChannelData(){return this.data;}}),
    createGain:()=>{const gain=control();levels.push(gain);return {gain,connect(){}};},
    createBufferSource:()=>({playbackRate:control(),start(){sounds.push(this);},connect:g=>g}),
  });
  for (const sound of sounds) {
    assert.ok(sound.loop);
    assert.ok(sound.buffer.data.every(x=>Math.abs(x)<1));
  }
  audio(0,.5);
  const idle=sounds[0].playbackRate.value;
  assert.equal(levels[1].value,0);
  audio(-3,.5);
  assert.ok(sounds[0].playbackRate.value>idle);
  assert.ok(levels.every(level=>level.value>0));
  audio(9,0);
  assert.ok(levels.every(level=>level.value===0));
});
