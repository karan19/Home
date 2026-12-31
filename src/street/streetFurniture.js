import { lampPost } from '../config/outsideCoordinates.js';
import { addresses, spacing, streetCrossings } from './addresses.js';

// The cast foot, collision disc, light source and curb spacing are in
// metres. Keep the repeating light field in step with the actual posts.
export const lantern = {
  ...lampPost, offset:-5, interval:spacing/8, rows:[10,18],
};
export const lamps = streetCrossings.flatMap(x=>
  Array.from({length:8},(_,i)=>[x+lantern.offset+i*lantern.interval,lantern.rows[i%2]])
);

// End-frame and foot centres, also used by the paving contact shader.
export const benchFrameX=.732;
export const benchFootZ=.208;
export const benches = [
  [addresses.home-3.5,8.34],[addresses.home+4,8.34],
  [addresses.cafe+5.6,8.34],[addresses.office+4,19.6],[addresses.gym-4,19.6],
];
