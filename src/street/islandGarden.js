import { houseSite } from './islandLayout.js';
export { islandRadius, sandRadius } from './islandLayout.js';

// Island metres, shared by the landscape and the resident's collision map.
// The two beach shelters stay on the house side of the arrival path.
export const cabana=[-13.65,.35,2,1.9];
export const loungers=[-10.5,-4.9,1.55,1.1];
export const forkZ=-4.5;
export const signpost=[-2.32,forkZ+1.32,1,.09];
export const pathLights=[
  [-1.13,-8],[1.13,-8],[1.13,forkZ],[-1.08,-.7],
  [houseSite.x+1.16,forkZ-1.13],[houseSite.x-1.13,-2.16],
];

// Trunk bases, crown heights and horizontal drift away from the house.
export const palms=[
  [-6.93,-8.56,5.28,-1.47,-1.31],
  [10.55,-7.95,5.63,1.26,-1.12],
  [-15.48,-3.82,6.34,-1.55,-1.1],
  [16.35,-2.17,4.9,1.34,-.4],
  [-12.46,6.35,5.72,-1.86,1.28],
  [-4.25,9.33,6.57,-.77,1.62],
  [2.82,9.12,5.46,.36,1.17],
];

export const gardenObstacles=[
  cabana,loungers,signpost,
  ...palms.map(([x,z])=>[x,z,.55,.55]),...pathLights.map(([x,z])=>[x,z,.08,.08]),
];
