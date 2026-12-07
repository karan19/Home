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
