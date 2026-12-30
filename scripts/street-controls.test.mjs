import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { INTERACTIVE_FEATURES } from '../src/config/interactiveFeatures.js';
import { initialSettings, markerLimits, streetTime, timeOptions } from '../src/street/streetSettings.js';
import { places, roomCenter } from '../src/street/plan.js';
import { mediaManager } from '../src/utils/mediaManager.js';

test('street entry keeps the roof visible and arms audio for the first gesture', () => {
  const defaults = initialSettings(new URLSearchParams('?street'));
  assert.equal(defaults.clock, 'real');
  assert.equal(defaults.showGrid, false);
  assert.equal(defaults.showRoof, true);
  assert.equal(defaults.enabled, true);
  assert.ok(defaults.masterVolume > 0 && defaults.ambientVolume > 0);
  assert.equal(defaults.performanceMode, 'Auto');
  const debug = initialSettings(new URLSearchParams('?street&debug=1&time=evening'));
  assert.equal(debug.showGrid, true);
  assert.equal(debug.clock, '20:00');
  assert.equal(initialSettings(new URLSearchParams('time=06:37')).clock, '06:37');
});

test('time presets stay fixed while live mode follows the Seattle clock and seasons', () => {
  const morning=new Date('2026-06-21T13:30Z'), evening=new Date('2026-06-22T01:00Z');
  for (const clock of Object.keys(timeOptions)) {
    if (clock === 'real') continue;
    const preset = streetTime(clock, morning);
    assert.deepEqual(preset, streetTime(clock, evening));
    assert.ok(preset.position.every(Number.isFinite));
    assert.ok(preset.intensity >= 0);
  }
  assert.deepEqual(streetTime('real', morning), streetTime('06:30', evening));
  assert.equal(streetTime('real', evening).night, false);
  assert.equal(streetTime('18:00', evening, '2026-12-21').night, true);
  assert.ok(streetTime('12:00').ambient > streetTime('00:00').ambient);
});

test('the time simulator uses the house delivery windows across the street', () => {
  const delivery = clock => {
    const { newspaper, mail } = streetTime(clock);
    return [newspaper, mail];
  };
  assert.deepEqual(delivery('06:00'), [true, false]);
  assert.deepEqual(delivery('08:00'), [true, true]);
  assert.deepEqual(delivery('11:00'), [false, true]);
  assert.deepEqual(delivery('17:00'), [false, false]);
});

test('the coordinate explorer spans every building including its upper floors', () => {
  for (const [id, place] of Object.entries(places)) {
    const center = roomCenter(id);
    for (const [i, key] of ['x', 'y', 'z'].entries()) {
      const [min, max] = markerLimits[key];
      assert.ok(min <= center[i] - place.size[i] / 2 + 1e-6, id + ' minimum ' + key);
      assert.ok(max >= center[i] + place.size[i] / 2 - 1e-6, id + ' maximum ' + key);
    }
  }
});

test('the interactive house clips are available locally, including the lamp and pull-up bar', () => {
  assert.ok(INTERACTIVE_FEATURES.dwight.audio.files.length);
  assert.ok(INTERACTIVE_FEATURES.pullup.audio.files.length);
  for (const {audio} of Object.values(INTERACTIVE_FEATURES)) {
    for (const path of audio.files) {
      const file = statSync(new URL('../public' + path, import.meta.url));
      assert.ok(file.isFile() && file.size > 0, path);
    }
  }
});

test('master volume adjusts active media and preserves the original mix across replays', async () => {
  const original = globalThis.window;
  globalThis.window = new EventTarget();
  const audio = { volume: .65, play: async () => {}, pause() {} };
  try {
    mediaManager.setMasterVolume(0);
    await mediaManager.play(audio, 'play', 'end');
    assert.equal(audio.volume, 0);
    mediaManager.setMasterVolume(.5);
    assert.equal(audio.volume, .325);
    await mediaManager.play(audio, 'play', 'end');
    assert.equal(audio.volume, .325);
    mediaManager.setMasterVolume(1);
    assert.equal(audio.volume, .65);
  } finally {
    mediaManager.stopCurrent();
    mediaManager.setMasterVolume(1);
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  }
});
