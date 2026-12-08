import { BACK } from './footprint.js';
import { COOKING_RESIDENT } from './cookingResident.js';

export const BALL_RADIUS = .11;
export const PASS_SECONDS = 1.25;

// Keep the existing ?view=juggle link and roaming slot. The resident faces +Z.
const x = -1.2, z = BACK - 2.15;
export const JUGGLER = {
  label: 'Ground passes behind the house',
  model: COOKING_RESIDENT.model,
  position: [x, -.25, z], heading: 0,
  camera: [x - 2.67, 1.31, z - 1.36], target: [x, .46, z + .72],
};
export const WALL_CONTACT_Z = BACK - z - BALL_RADIUS;
