import { BACK } from './footprint.js';

// Original 3DPortfolio CH_Companion SoccerJuggle clip, in local metres.
// Each position is the ball centre at a shoe contact, including the loop seam.
export const JUGGLE_CONTACTS = [
  [-0.2258722, 0.3159915, 0.2871747],
  [0.2350973, 0.3156306, 0.2763201],
  [-0.2258721, 0.3154086, 0.2862481],
  [0.2350974, 0.3162095, 0.2772503],
  [-0.2258721, 0.3154086, 0.2862481],
  [0.2350973, 0.3156306, 0.2763201],
  [-0.2258722, 0.3159915, 0.2871747],
];
export const JUGGLE_SECONDS = 4.166666666666667;
export const BALL_RADIUS = .11;

// Face out into the yard. Keep the player and close-up relative to the rear wall.
const x = -1.2, z = BACK - 1.6;
export const JUGGLER = {
  label: 'Juggling behind the house',
  model: '/models/soccer-juggler/juggle.glb',
  position: [x, -.25, z], heading: Math.PI - .62,
  camera: [x - .42, 1.04, z - 2.82], target: [x + .07, .59, z - .09],
};
