import { MathUtils, Vector3 } from 'three';
import { players } from '../../config/foosball.js';
import { ballAt, playerAt, PITCH_Y, BALL_RADIUS } from './goalReplay.js';

// The table tracks already spread out crowded runs and fit the goal pockets.
// Keep a uniform scale for the skeleton so its gait and proportions survive
// the change from the 105 m pitch to this much shorter playing surface.
export const FIGURE_SCALE = .061;
export const MATCH_RADIUS = .010;

const airTouches = [[3, 1.86], [6, .79]];

function miniatureBall(goal, t, out) {
  ballAt(goal, t, out);
  const lift = out.y - PITCH_Y - BALL_RADIUS;
  out.y = MATCH_RADIUS + lift;
  // Preserve the head and volley heights of the full-size performance.
  if (goal.minute === 81) {
    for (const [index, height] of airTouches) {
      const [time, , , , , recordedLift] = goal.touches[index];
      const weight = 1 - MathUtils.smoothstep(Math.abs(t - time), 0, .55);
      out.y += weight * (height * FIGURE_SCALE - MATCH_RADIUS - recordedLift);
    }
  }
  return out.divideScalar(FIGURE_SCALE);
}

function miniaturePlayer(goal, index, t, out) {
  playerAt(goal, index, t, out);
  out.y = 0;
  const player = players[index];
  if (!goal.kick && goal.touches.length === 5 && !player.keeper) {
    // Reserve a run-up lane for penalties. Spread the waiting players
    // around the arc while retaining their order and post-kick runs.
    const strike = goal.touches[1][0];
    if (player.side === goal.side && player.number === goal.scorer) {
      out.x -= goal.side * .082 * (1 - MathUtils.smoothstep(t, strike - 1.45, strike));
    } else {
      const arc = 1 - MathUtils.smoothstep(Math.abs(out.z), .01, .135);
      const wait = 1 - .55 * MathUtils.smoothstep(t, strike, strike + 1.1);
      out.x -= goal.side * wait * (.086 + .073 * arc + .25 * (.48 - out.x * goal.side));
      out.z = MathUtils.clamp(out.z * 1.33, -.347, .347);
    }
  }
  out.divideScalar(FIGURE_SCALE);
  if (goal.minute === 81 && player.side === goal.side && player.number === 10) {
    // The wooden model had a boot-length clearance even for a header.
    const weight = 1 - MathUtils.smoothstep(Math.abs(t - goal.touches[3][0]), 0, .48);
    out.x -= .395 * weight;
    out.z -= .147 * weight;
  }
  return out;
}

export const tableMotion = { playerAt: miniaturePlayer, ballAt: miniatureBall, paceScale: 2.5, miniature: true };

// Aim just ahead of the ball and smooth changes of possession. Limit the pan
// near the goal so the kicker, goalkeeper and ball stay in the same shot.
const sample = new Vector3();
const weights = [1, 2, 3, 4, 3, 2, 1];
export function frameCloseUp(camera, target, origin, goal, time) {
  let x = 0, z = 0;
  for (let i = 0; i < weights.length; i++) {
    ballAt(goal, time + (i - 2) * .14, sample);
    x += sample.x * weights[i] / 16;
    z += sample.z * weights[i] / 16;
  }
  if (goal.touches.length === 5) x = goal.side * .566;
  target.set(MathUtils.clamp(x, -.6, .6), PITCH_Y + .047, z * .74);
  const distance = Math.max(.77, .62 / camera.aspect);
  // Lift the sightline above the near rail when a pass hugs the touchline.
  const rise = Math.min(1.7, distance * (.63 + .25 * MathUtils.smoothstep(target.z, .05, .24)));
  target.add(origin);
  camera.position.set(target.x, target.y + rise, target.z + Math.sqrt(distance ** 2 - rise ** 2));
  camera.lookAt(target);
}
