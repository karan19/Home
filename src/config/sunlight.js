import { TIME_BASED_CONFIG } from './timeBasedSettings.js';

const { dayStartHour: rise, dayEndHour: set } = TIME_BASED_CONFIG.dayNight;
const noon = (rise + set) / 2;
const clamp = x => Math.max(0, Math.min(1, x));
function smooth(x) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}

// Fixed previews never change the visitor's clock or the delivery schedule.
export function previewHour(time) {
  const presets = { morning: 8, noon, golden: set - 1, evening: 20 };
  if (Object.hasOwn(presets, time)) return presets[time];
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const [hours, minutes] = time.split(':').map(Number);
  return hours + minutes / 60;
}

// A preview day runs from dawn to dusk and loops while the sky is dark.
export function cycleHour(seconds) {
  return rise - 1 + ((seconds / 4 + 1.8) % (set - rise + 2));
}

// A local-clock arc across the open facade, with morning on the right.
// The sun crosses the horizon at the house's configured day/night boundaries.
export function sunlight(hour) {
  const phase = clamp((hour - rise) / (set - rise));
  const distance = Math.min(hour - rise, set - hour);
  const day = distance >= 0 && hour < set;
  const twilight = smooth((distance + .65) / 1.4);
  const daylight = smooth((distance - .65) / 2.25);
  const golden = twilight * (1 - daylight);
  const altitude = Math.sin(phase * Math.PI) * 1.155 + Math.max(-.45, Math.min(0, distance * .32));
  const azimuth = (1 - 2 * phase) * 1.06;
  const sun = [Math.cos(altitude) * Math.sin(azimuth), Math.sin(altitude), Math.cos(altitude) * Math.cos(azimuth)];
  // The key goes dark at the horizon before switching to a cool night fill.
  const intensity = day ? smooth(distance / .8) * (3.05 - .88 * daylight) : .38 * smooth(-distance / .7);
  return { day, sun, intensity, twilight, daylight, golden };
}
