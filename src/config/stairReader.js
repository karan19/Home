import { STAIRCASE, STAIR_TREADS } from './staircase.js';

const seatTread=4, footTread=2;
const seat=STAIR_TREADS[seatTread], foot=STAIR_TREADS[footTread];
const seatHeight=.50, cushionHeight=seatHeight-(seat.y-foot.y);
const z=seat.z+STAIRCASE.depth;

export const STAIR_READER = {
  model: '/models/stair-reader/reader.glb?shirt=clean-2',
  // Keep the authored 50 cm hip-to-sole distance on the shallower stairs.
  position: [STAIRCASE.x, foot.y, z],
  seatTread, footTread,
  cushion: {
    position: [0,seatHeight-cushionHeight/2,seat.z-z],
    size: [.60,cushionHeight,STAIRCASE.depth-.014],
  },
};
