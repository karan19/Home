import { STAIRCASE, STAIR_TREADS } from './staircase.js';
import { LOFT } from './loft.js';

const lower = STAIRCASE.x - STAIRCASE.width / 2;
const inner = LOFT.stairX + LOFT.stairWidth / 2;
const outer = LOFT.stairX - LOFT.stairWidth / 2;
const height = .9;

// Describe the rail by its footprint on the walking surfaces. The tube and
// each vertical support share the same points, including the turn and exit.
const flight = (steps, x) => steps.map(({ y, z }) => [x, y, z]);
const bottom = flight(STAIR_TREADS, lower);
const turn = [
  [lower, STAIRCASE.upper, -.15], [-3.5, STAIRCASE.upper, -.48],
  [-3.88, STAIRCASE.upper, -.48], [inner, STAIRCASE.upper, -.15],
];
const top = flight(LOFT.steps, inner);
const outside = flight(LOFT.steps, outer);
const exit = [inner, LOFT.floor, 3.35];
const raised = ([x, y, z]) => [x, y + height, z];
const supports = points => points.filter((_, i) => i % 2 === 0 || i === points.length - 1);

export const STAIR_RAIL = {
  height,
  path: [...bottom, ...turn, ...top, exit].map(raised),
  outside: [raised(outside[0]), raised(outside.at(-1))],
  posts: [...supports(bottom), turn[1], turn[2], ...supports(top), exit, ...supports(outside)],
};
