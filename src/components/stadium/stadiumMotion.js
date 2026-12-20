import { blockTracks, lastSave } from './martinez.js';
import { saveTracks } from './lloris.js';
import { MathUtils } from 'three';
import { players } from '../../config/foosball.js';
import { segment } from '../loft/finalEvents.js';
import runs from './finalRuns.json' with {type: 'json'};
export { stadiumBallAt } from './stadiumBall.js';

const slots = players.map(p => p.team + p.number);
export function stadiumPlayerAt(goal, index, time, out) {
  let track;
  if(goal===lastSave) track=blockTracks[index];
  else if(goal.keeperView && !goal.quarter) track=saveTracks[index];
  else if (goal.kick) {
    const player=players[index];
    const strike=goal.touches[1][0];
    const dt=time-strike;
    if (player.keeper && player.side!==goal.team) {
      const dive=MathUtils.smoothstep(dt,-.075,.59);
      return out.set(52.32-.87*dive,0,goal.diveDirection*1.67*dive);
    }
    if (player.side===goal.team && player.number===goal.scorer) {
      const left=goal.quarter?goal.left:goal.kick===2 || goal.kick===4;
      const run=MathUtils.clamp(time/strike,0,1);
      const remaining=1-run**(goal.kick===2?1.35:1.65);
      const follow=1-(1-MathUtils.clamp(dt/.94,0,1))**2;
      return out.set(40.95-4.2*remaining+1.66*follow,0,
        (left?1:-1)*(.09+1.47*remaining-.48*follow));
    }
    track=goal.runs[index];
  } else if(goal.quarter) track=goal.runs[index];
  else track=runs[goal.minute][slots[index]];
  const n = segment(track,time);
  const [t,x,z] = track[n], [end,u,v] = track[n+1];
  const f = MathUtils.clamp((time-t)/(end-t),0,1);
  return out.set(goal.side * (MathUtils.lerp(x,u,f)-60) * .875, 0,
    goal.side * (MathUtils.lerp(z,v,f)-40) * .85);
}
