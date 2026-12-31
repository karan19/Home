import { modelUrl } from '../shared/streetModels.js';
import { EXTRA_WIDTH, EXTRA_DEPTH, WEST, EAST, WIDTH, DEPTH, CENTER_X, CENTER_Z } from './footprint.js';
import { flightSteps, STAIRCASE } from './staircase.js';

// Dimensions are in house metres. The return flight leaves the existing landing
// at y=3 and arrives at the new floor at y=6 without crossing occupied rooms.
const loftFloor=6;
export const LOFT = {
  floor: loftFloor, roofLift: 3, west: WEST, east: EAST,
  stairX: -4.7, stairWidth: STAIRCASE.width, treadDepth: STAIRCASE.depth,
  steps: flightSteps(STAIRCASE.upper,loftFloor,1),
};
// Shared by the roof mesh and the precipitation collision check.
export const ROOF = { position: [CENTER_X, 9.2, CENTER_Z], size: [WIDTH + .6, .4, DEPTH + .6] };
export const OVERVIEW = { position: [-14, 12.7, 26.5], target: [CENTER_X, 4.3, CENTER_Z] };

// Floor-relative group origins. Keep wall furniture against its wall and split
// the extra room between the independent activity areas.
export const LOFT_FURNITURE = {
  foosball: [-1.35 + EXTRA_WIDTH * .35, 0, .2 - EXTRA_DEPTH * .35],
  feeding: [-1.95 + EXTRA_WIDTH * .25, 0, -3.29 - EXTRA_DEPTH],
  sketching: [2.9 + EXTRA_WIDTH, 0, .05 - EXTRA_DEPTH / 2],
  telescope: [1.25 + EXTRA_WIDTH * .6, 0, 2.8],
  listening: [2.15 + EXTRA_WIDTH * .75, 0, -3.3 - EXTRA_DEPTH],
};

// Match the occupant and preview camera to the furniture without scaling them.
export function loftPoint(activity, dx, dy, dz) {
  const [x, y, z] = LOFT_FURNITURE[activity];
  return [x + dx, LOFT.floor + y + dy, z + dz];
}

export const LOFT_OBJECTS = {
  telescope: { modelPath: modelUrl('loft-telescope/telescope'), position: LOFT_FURNITURE.telescope, targetSize: 1.65, rotation: .85 },
};
