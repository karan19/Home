import { MathUtils } from 'three';
import { segment } from '../loft/finalEvents.js';

// The wooden table has an oversized ball and pockets. Restore the shot and
// save locations for a 105 × 68 m pitch. The second finish coordinate is the ball height
// above the turf. Intermediate flight arcs are illustrative.
const finishes = {
  23: [41.8, .2], 36: [41.7, .5], 80: [37.3, .3],
  81: [41.5, .3], 108: [40.9, .3], 118: [36.7, 1.1],
};
const clips = new WeakMap();

function flight(goal) {
  const [target, height] = finishes[goal.minute];
  const penalty = [23, 80, 118].includes(goal.minute);
  const frames = goal.touches.slice(0, -2).map(([t, , u, v, lift], i) => {
    let x = (u - 60) * .875, z = (v - 40) * .85;
    let y = .11, arc = lift * 24;
    if (penalty) x = 41.5;
    if (goal.minute === 81 && i === 3) y = 1.86;
    if (goal.minute === 81 && i === 6) y = .79;
    if (goal.minute === 108 && i === 5) {
      x = 51.36; z = 3.48; y = 1.8; arc = .16;
    }
    if (goal.minute === 108 && i === 7) { x = 49.525; z = 2.55; }
    if (t === goal.goalTime) { x = 52.5; z = (target - 40) * .85; y = height; arc = .02; }
    return [t, x, y, z, arc];
  });
  const [t, , y, z] = frames.at(-1);
  frames.push([t + .115, 54.36, Math.max(.13, y - .12), z * 1.05, .055],
    [t + .42, 53.78, .11, z * .99, .085], [t + .68, 53.56, .11, z * .97, .021],
    [t + .82, 53.5, .11, z * .96, 0]);
  clips.set(goal, frames);
  return frames;
}

export function stadiumBallAt(goal, seconds, out) {
  const frames = clips.get(goal) ?? flight(goal);
  const i = segment(frames, seconds);
  const [t, x, y, z, arc] = frames[i], [end, u, h, v] = frames[i+1];
  const f = MathUtils.clamp((seconds - t)/(end-t), 0, 1);
  const progress = f + .12*f*(1-f);
  return out.set(goal.side * MathUtils.lerp(x,u,progress), MathUtils.lerp(y,h,f) + 4*arc*f*(1-f),
    goal.side * MathUtils.lerp(z,v,progress));
}
