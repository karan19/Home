import test from 'node:test';
import assert from 'node:assert/strict';
import { sunlight, previewHour, cycleHour } from '../src/config/sunlight.js';
import { TIME_BASED_CONFIG } from '../src/config/timeBasedSettings.js';

test('the light travels across the open facade and casts shorter shadows at noon', () => {
  const morning = sunlight(7), noon = sunlight(12), afternoon = sunlight(17);
  assert.ok(morning.sun[0] > 0 && afternoon.sun[0] < 0);
  assert.ok(noon.sun[1] > morning.sun[1] && noon.sun[1] > afternoon.sun[1]);
  assert.ok(morning.golden > .9 && afternoon.golden > .9 && noon.golden === 0);
  assert.ok(afternoon.intensity > 0);
  assert.ok(sunlight(17.01).sun[0] < afternoon.sun[0]);
});

test('daylight follows the house clock and fades through both horizon crossings', () => {
  const { dayStartHour, dayEndHour } = TIME_BASED_CONFIG.dayNight;
  for (let minute = 0; minute < 1440; minute++) {
    const hour = minute / 60;
    const { day, sun, intensity, twilight, daylight, golden } = sunlight(hour);
    assert.equal(day, hour >= dayStartHour && hour < dayEndHour);
    assert.ok(Math.abs(Math.hypot(...sun) - 1) < 1e-9);
    assert.ok(sun[2] > 0 && intensity >= 0);
    for (const factor of [twilight, daylight, golden]) assert.ok(factor >= 0 && factor <= 1);
  }
  for (const hour of [dayStartHour, dayEndHour]) {
    assert.ok(sunlight(hour - .001).intensity < .001 && sunlight(hour + .001).intensity < .001);
    assert.ok(Math.abs(sunlight(hour).sun[1]) < 1e-9);
  }
});

test('preview times are optional and the local time-lapse loops after dark', () => {
  assert.equal(previewHour('17:30'), 17.5);
  assert.equal(previewHour('golden'), 17);
  assert.equal(previewHour('noon'), 12);
  assert.equal(sunlight(previewHour('evening')).day, false);
  for (const t of [null, 'real', '24:00', '08:60', 'toString']) assert.equal(previewHour(t), null);
  assert.ok(Math.abs(cycleHour(0) - cycleHour(56)) < 1e-9);
  assert.equal(sunlight(cycleHour(48)).day, false);
  assert.ok(sunlight(cycleHour(0)).day);
});
