import { STAIRCASE, STAIR_TREADS } from './staircase.js';
import { LOFT } from './loft.js';
import { stairwell } from './footprint.js';

const lower = STAIRCASE.x - STAIRCASE.width / 2;
const inner = LOFT.stairX + LOFT.stairWidth / 2;
const outer = LOFT.stairX - LOFT.stairWidth / 2;
const height = .9;

// Describe the rail by its footprint on the walking surfaces. The tube and
// each vertical support share the same points, including the turn and exit.
const flight = (steps, x) => steps.map(({ y, z }) => [x, y, z]);
const bottom = flight(STAIR_TREADS, lower);
const {rear,front}=stairwell;
const turn = [
  [lower, STAIRCASE.upper, rear], [lower-.10, STAIRCASE.upper, rear-.09],
  [inner+.10, STAIRCASE.upper, rear-.09], [inner, STAIRCASE.upper, rear],
];
const top = flight(LOFT.steps, inner);
const outside = flight(LOFT.steps, outer);
const exit = [inner, LOFT.floor, front+.08];
const raised = ([x, y, z]) => [x, y + height, z];
const supports = points => points.filter((_, i) => i % 2 === 0 || i === points.length - 1);

// Align a narrow light with a straight run of rail. Its local -Z faces
// down the slope and tilts inward over the steps, even on the return flight.
function railLight(first, last, centerX) {
  const [x, y, z] = raised(first);
  const dy = last[1] - first[1], dz = last[2] - first[2];
  return {
    position: [x, y + dy / 2, z + dz / 2],
    rotation: [-Math.PI / 2 - Math.atan(dy / dz), Math.sign(x - centerX) * .52, 0],
    length: Math.hypot(dy, dz),
  };
}

export const STAIR_RAIL = {
  height,
  path: [...bottom, ...turn, ...top, exit].map(raised),
  lowerFoot: bottom[0],
  upperFoot: top[0],
  // Tuck the light under the bend, aimed across the landing toward the return flight.
  landingLight: {
    position: [(turn[1][0] + turn[2][0]) / 2, STAIRCASE.upper + height - .04, turn[1][2] - .04],
    target: [inner - .2, STAIRCASE.upper, turn[2][2] - .45],
    distance: 2.1,
  },
  // Shine forward from the end of the handrail, away from the stairwell.
  loftLandingLight: {
    position: [inner, LOFT.floor + height - .04, exit[2] + .04],
    target: [LOFT.stairX + .18, LOFT.floor, exit[2] + .55],
    distance: 2.1,
  },
  lights: [
    railLight(bottom[0], bottom.at(-1), STAIRCASE.x),
    railLight(top[0], top.at(-1), LOFT.stairX),
  ],
  outside: [raised(outside[0]), raised(outside.at(-1))],
  posts: [...supports(bottom), turn[1], turn[2], ...supports(top), exit, ...supports(outside)],
};
