import { players } from '../../config/foosball.js';

// 2022 final shootout outcomes in order. These are original miniature
// trajectories, in the same 120 x 80 coordinates as the match replays.
// Both teams use the right goal. The numbers select generic table figures.
const kicks = [
  // team, slot, result, target, height, run-up, flight, dive
  [-1,  9, 'GOAL', 31, .028, 1.98, .38,  1],
  [ 1,  7, 'GOAL', 45, .005, 2.34, .57, -1],
  [-1, 11, 'SAVE', 48, .049, 1.86, .42,  1],
  [ 1, 19, 'GOAL', 32, .042, 2.10, .36,  1],
  [-1,  5, 'WIDE', 24, .009, 2.05, .39, -1],
  [ 1, 24, 'GOAL', 41, .051, 1.83, .37, -1],
  [-1, 14, 'GOAL', 49, .013, 2.26, .43, -1],
  [ 1,  3, 'GOAL', 33, .006, 2.08, .44,  1],
];

export function routes(team, slot, run, dive) {
  const ranks = [0, 0];
  return players.map(player => {
    const attack = player.side === team;
    if (player.keeper && !attack) return [
      [0, 119, 40], [run - .1, 119, 40], [run + .36, 117.6, 40 + dive * 3.2],
      [run + .72, 117, 40 + dive * 5],
    ];
    if (attack && player.number === slot) return [
      [0, 92, 35], [run * .33, 94, 35.6], [run * .73, 100, 38],
      [run, 104.8, 39.5], [run + .34, 108, 40], [run + .8, 109, 41],
    ];
    // Two ranks for each team near halfway, spare keeper off the shooting lane.
    const n = ranks[Number(attack)]++;
    const u = player.keeper ? 111 : 55 + 6 * Math.floor(n / 5);
    const v = player.keeper ? 72 : 40 + player.side * (4 + 6 * (n % 5));
    return [[0,u,v], [run + 2,u,v]];
  });
}

const score = [0, 0];
export const shootout = kicks.map(([team, scorer, result, v, height, run, flight, dive], index) => {
  const goalTime = run + flight;
  const before = score.join('–');
  const scored = result === 'GOAL';
  if (scored) score[team === 1 ? 0 : 1]++;
  const finish = scored ? [[129.8, v], [126, v]] :
    result === 'SAVE' ? [[113, 53], [110, 57]] : [[127, 21], [129, 20]];
  return {
    kick: index + 1, team, scorer, result, scored, before, after: score.join('–'),
    minute: 120, side: 1, goalTime, diveStart: run - .095, diveDirection: dive,
    end: goalTime + (index === kicks.length - 1 ? 4.6 : 3.1),
    runs: routes(team, scorer, run, dive),
    touches: [
      [0, 0, 108, 40, 0], [run, scorer, 108, 40, .008],
      [goalTime, 0, result === 'SAVE' ? 117.6 : 120, v, .003, height],
      [goalTime + .265, 0, ...finish[0], .002], [goalTime + .64, 0, ...finish[1], 0],
    ],
  };
});

// Advance before the stadium starts folding. Only the last kick closes it.
export function advanceKick(state, sequence=shootout) {
  const { goal, seconds } = state;
  const next = sequence[goal.kick];
  if (!next || seconds < goal.end - 1.35) return false;
  state.goal = next;
  state.seconds = 0;
  return true;
}
