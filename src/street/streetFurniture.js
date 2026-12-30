import { addresses, spacing, streetCrossings } from './addresses.js';

// Stagger the lights on opposite curbs at roughly 10 m intervals, leaving
// both ends of every zebra crossing free of poles.
export const lamps = streetCrossings.flatMap(x=>
  Array.from({length:8},(_,i)=>[x-5+i*spacing/8,i%2===0 ? 10 : 18])
);

export const benches = [
  [addresses.home-3.5,8.34],[addresses.home+4,8.34],
  [addresses.cafe+5.6,8.34],[addresses.office+4,19.6],[addresses.gym-4,19.6],
];
