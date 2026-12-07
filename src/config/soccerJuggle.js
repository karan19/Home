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

export const JUGGLER = {
  label: 'Juggling on the lawn',
  model: '/models/soccer-juggler/juggle.glb',
  position: [3.55, -.25, 6.04], heading: -.62,
  camera: [3.97, 1.04, 8.86], target: [3.48, .59, 6.13],
};
