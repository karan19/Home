import { MathUtils } from 'three';
import { counter } from './counterReplay.js';
import { penalty } from './penaltyReplay.js';
import { rebound } from './reboundReplay.js';
import { volley } from './volleyReplay.js';

// Event locations and times from StatsBomb Open Data, match 3869685.
// Runs, keeper reactions and trajectories are adapted for the table.
// https://github.com/statsbomb/open-data/blob/master/data/events/3869685.json
export const PITCH_Y = .9171;
export const BALL_RADIUS = .018;
export const x = u => (u - 60) * .704 / 60;
export const z = v => (v - 40) * .36 / 40;

export function segment(track, time) {
  let i = 0;
  while (i < track.length - 2 && time > track[i + 1][0]) i++;
  return i;
}

// Use the same attacking coordinates for both sides, then turn the whole
// play around for France. The original shirt slots remain stable across subs.
function replay(minute, side, clock, before, after, play) {
  const [goalTime, , , v] = play.touches.at(-1);
  const scorer = play.touches.at(-2)[1];
  const touches = [...play.touches,
    [goalTime + .265, 0, 129.8, v + Math.sign(v - 40), 0],
    [goalTime + .54, 0, 126.4, v, 0],
  ];
  return {
    minute, side, clock: clock - (play.runUp ?? 0), before, after, scorer, goalTime, end: goalTime + 3.2,
    touches, diveStart: play.diveStart, diveDirection: play.diveDirection * side,
  };
}

// Match clock at the first recorded touch. Penalty run-ups begin earlier.
// Official minutes and scores from FIFA's 2022 final match report.
export const goals = [
  replay(23,   1, 22 * 60 + 24.114, '0–0', '1–0', penalty(23)),
  replay(36,   1, 35 * 60 + 12.890, '1–0', '2–0', counter),
  replay(80,  -1, 79 * 60 + 24.975, '2–0', '2–1', penalty(80)),
  replay(81,  -1, 80 * 60 + 52.598, '2–1', '2–2', volley),
  replay(108,  1, 107 * 60 + 53.024, '2–2', '3–2', rebound),
  replay(118, -1, 117 * 60 + 5.189, '3–2', '3–3', penalty(118)),
];

export function ballAt(goal, time, point) {
  const { touches, side } = goal;
  const i = segment(touches, time);
  const [t, , u, v, lift, height = 0] = touches[i];
  const [next, , endU, endV, , endHeight = 0] = touches[i + 1];
  const f = MathUtils.clamp((time - t) / (next - t), 0, 1);
  const progress = f + .12 * f * (1 - f);
  return point.set(side * x(MathUtils.lerp(u, endU, progress)),
    PITCH_Y + BALL_RADIUS + MathUtils.lerp(height, endHeight, f) + 4 * lift * f * (1 - f),
    side * z(MathUtils.lerp(v, endV, progress)));
}
