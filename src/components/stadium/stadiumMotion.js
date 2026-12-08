import { MathUtils } from 'three';
import { players } from '../../config/foosball.js';
import { segment } from '../loft/finalEvents.js';
import runs from './finalRuns.json' with {type: 'json'};
export { stadiumBallAt } from './stadiumBall.js';

const slots = players.map(p => p.team + p.number);
export function stadiumPlayerAt(goal, index, time, out) {
  const track = runs[goal.minute][slots[index]];
  const n = segment(track,time);
  const [t,x,z] = track[n], [end,u,v] = track[n+1];
  const f = MathUtils.clamp((time-t)/(end-t),0,1);
  return out.set(goal.side * (MathUtils.lerp(x,u,f)-60) * .875, 0,
    goal.side * (MathUtils.lerp(z,v,f)-40) * .85);
}
