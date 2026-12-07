import { ROOF } from '../../config/loft.js';
import { OUTSIDE } from '../../config/outsideCoordinates.js';

const SKY = 15;
const [roofX, roofY, roofZ] = ROOF.position;
const [width, height, depth] = ROOF.size;
const { position: [deckX, deckY, deckZ], floor } = OUTSIDE.balcony;
const roofTop = roofY + height / 2;
const deckTop = deckY + floor.positionY + floor.height / 2;

// The cutaway has open sides, so exclude the entire sheltered volume, including
// the stair tower. Allow flakes above the exposed part of the balcony.
function surfaceHeight(x, z, radius) {
  if (Math.abs(x - roofX) <= width / 2 + radius && Math.abs(z - roofZ) <= depth / 2 + radius) return roofTop + radius;
  if (Math.abs(x - deckX) <= floor.width / 2 + radius && Math.abs(z - deckZ) <= floor.depth / 2 + radius) return deckTop + radius;
  return 0;
}

export function createPrecipitation(weather, random = Math.random) {
  if (weather !== 'rain' && weather !== 'snow') return null;
  const snow = weather === 'snow';
  const count = snow ? 250 : 500;
  const size = snow ? .1 : .05;
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const k = i * 3;
    positions[k] = (random() - .5) * 30;
    positions[k + 2] = (random() - .5) * 30;
    const surface = surfaceHeight(positions[k], positions[k + 2], size / 2);
    positions[k + 1] = surface + random() * (SKY - surface);
    velocities[i] = snow ? .02 + random() * .03 : .1 + random() * .2;
  }
  return { positions, velocities, count, size, snow };
}

export function advancePrecipitation(particles, elapsedTime, delta, random = Math.random) {
  const { positions, velocities, count, size, snow } = particles;
  const frameScale = Math.min(delta, .05) * 60;
  for (let i = 0; i < count; i++) {
    const k = i * 3;
    positions[k + 1] -= velocities[i] * frameScale;
    if (snow) positions[k] += Math.sin(elapsedTime + i) * .01 * frameScale;
    // Check after wind drift as well as descent, before uploading the frame.
    if (positions[k + 1] <= surfaceHeight(positions[k], positions[k + 2], size / 2)) {
      positions[k] = (random() - .5) * 30;
      positions[k + 1] = SKY;
      positions[k + 2] = (random() - .5) * 30;
    }
  }
}
