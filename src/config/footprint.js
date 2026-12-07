// Extend the rooms away from the fixed stair flights and front entrance.
// Dimensions in metres, measured from the original 8 × 8 m main room.
export const EXTRA_WIDTH = 1.2;
export const EXTRA_DEPTH = 1.2;
export const WEST = -5.4;
export const EAST = 4 + EXTRA_WIDTH;
export const BACK = -4 - EXTRA_DEPTH;
export const FRONT = 4;
export const WIDTH = EAST - WEST;
export const DEPTH = FRONT - BACK;
export const CENTER_X = (WEST + EAST) / 2;
export const CENTER_Z = (FRONT + BACK) / 2;

// The office used to end at x = -4. Extend it to the outside pier, stopping
// at the first tread of the return flight. Points are in world (x, z).
export const OFFICE_EXTENSION = -4 - WEST;
export const SECOND_FLOOR_OUTLINE = [
  [WEST, BACK], [EAST, BACK], [EAST, 3.8], [-2.2, 3.8],
  [-2.2, .2], [-4, .2], [-4, 0], [WEST, 0],
];
