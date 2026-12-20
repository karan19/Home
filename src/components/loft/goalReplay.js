import { MathUtils } from 'three';
import { players } from '../../config/foosball.js';
import { goals as plays, PITCH_Y, x, z, segment } from './finalEvents.js';
import runs from './finalRuns.json' with { type: 'json' };

export { PITCH_Y, BALL_RADIUS, ballAt } from './finalEvents.js';
export const START = -2.45;
export const DECK_LIFT = .184;
const stages = {
  lift: [.16, .46],
  lower: [.445, .72],
  nets: [.60, .78],
  upper: [.6, .91],
  scoreboard: [.8, 1],
};
export function stadiumStage(blend, stage) {
  const [from, to] = stages[stage];
  return MathUtils.smoothstep(blend, from, to);
}
const smooth = MathUtils.smoothstep;

// Fitted offline from PFF game 10517 by scripts/fit-foosball-tracking.mjs.
// Each curve is keyed by the original rod slot even after a substitution.
export const goals = plays.map(play => ({
  ...play,
  runs: players.map(p => runs[play.minute][p.team + p.number]),
}));

export function tableZoom(camera, zoom) {
  if (camera.zoom === zoom) return;
  camera.zoom = zoom;
  camera.updateProjectionMatrix();
}

export function frameTable(camera, controls, origin, expanded = false, match = false) {
  // A wider lens on portrait screens preserves the sightline over the
  // near stand without putting the eye through the third-floor ceiling.
  const distance = expanded ? MathUtils.clamp(3.04 / camera.aspect, 1.98, 2.58)
    : Math.max(1.38, 1.96 / camera.aspect);
  const rise = Math.min(expanded ? 1.68 : 1.73, distance * .82);
  const height = expanded ? 1.145 : .95;
  // During play, frame the touchlines rather than the outer seats.
  tableZoom(camera, match ? Math.min(distance / 1.85, distance * camera.aspect / 2.04) : expanded ? Math.min(1, distance * camera.aspect / 3.04) : 1);
  controls.target.set(origin.x, origin.y + height, origin.z);
  camera.position.set(origin.x, origin.y + height + rise, origin.z + Math.sqrt(distance ** 2 - rise ** 2));
  camera.lookAt(controls.target);
  controls.update();
}

// Draw without replacement. At a round boundary exclude the last goal
// from the first draw only, so it can still appear later in the new round.
export function goalPicker(random = Math.random, pool = goals) {
  let remaining = [], previous;
  return () => {
    if (!remaining.length) remaining = pool.slice();
    const choices = remaining.filter(goal => goal !== previous);
    previous = choices[Math.floor(random() * choices.length)];
    remaining.splice(remaining.indexOf(previous), 1);
    return previous;
  };
}

export function playerAt(goal, index, seconds, point) {
  const route = goal.runs[index];
  const i = segment(route, seconds);
  const [t, u, v] = route[i], [next, endU, endV] = route[i + 1];
  const f = MathUtils.clamp((seconds - t) / (next - t), 0, 1);
  return point.set(goal.side * x(MathUtils.lerp(u, endU, f)), PITCH_Y, goal.side * z(MathUtils.lerp(v, endV, f)));
}

// Map the current opening position onto the closing half of the mechanism.
// The match clock stays frozen so switching off never skips to a scored goal.
export function foldTime(goal, t) {
  if (t <= START + .34) return goal.end - (t - START);
  if (t >= -.14) return Math.max(t, goal.end - 1.35);
  const progress = (t - START - .34) / (-.14 - START - .34);
  return goal.end - .34 - progress * 1.01;
}

export function replayBlend(goal, t) {
  return smooth(t, START + .34, -.14) * (1 - smooth(t, goal.end - 1.35, goal.end - .34));
}

export function shaftScale(goal, t) {
  return 1 - smooth(t, START, START + .34) * (1 - smooth(t, goal.end - .34, goal.end));
}
