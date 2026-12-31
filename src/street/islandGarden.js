import { houseSite } from './islandLayout.js';
export { islandRadius, sandRadius } from './islandLayout.js';

// Island metres, shared by the landscape and the resident's collision map.
// The parasol faces the water across the pier from the house and cabana.
export const cabana=[-13.65,.35,2,1.9];
export const loungers=[7.65,-6.25,1.55,1.1];
export const forkZ=-4.5;
export const signpost=[-2.32,forkZ+1.32,1,.09];
export const pathLights=[
  [-1.13,-8],[1.13,-8],[1.13,forkZ-1.13],[-1.13,forkZ-1.13],
  [houseSite.x+1.16,forkZ-1.13],[houseSite.x-1.13,-2.16],
];

// Trunk bases, crown heights and horizontal drift away from the house.
export const palms=[
  [-8.67,-8.23,5.61,-1.87,-1.04],
  [10.55,-7.95,5.63,1.26,-1.12],
  [-15.48,-3.82,6.34,-1.55,-1.1],
  [16.35,-2.17,4.9,1.34,-.4],
  [12.7,4.8,6.02,1.55,.88],
  [-12.46,6.35,5.72,-1.86,1.28],
  [-4.25,9.33,6.57,-.77,1.62],
  [2.82,9.12,5.46,.36,1.17],
];

// Use the same tapered, leaning trunk for rendering and the camera.
export const palmLean=t=>t*(1.76-.76*t);
export const palmRadius=t=>.099+.066*(1-t)**2+.113*(1-t)**33+.063*t**19;
const [cx,cz]=cabana,[lx,lz]=loungers;
export const gardenObstacles=[
  // The raised front of the pavilion is open. Only the daybed, screens
  // and posts occupy its floor.
  [cx,cz+.53,1.535,.915],[cx,cz+1.71,1.8,.03],[cx-1.83,cz+.56,.03,1.15],
  ...[-1,1].flatMap(i=>[-1,1].map(j=>[cx+i*1.82,cz+j*1.72,.105,.105])),
  ...[-1,1].map(i=>[lx+i*1.02,lz,.465,1.065]),[lx,lz+.04,.36,.36],[lx,lz+.58,.05,.05],
  signpost,...palms.map(([x,z])=>[x,z,.215,.215]),...pathLights.map(([x,z])=>[x,z,.08,.08]),
];
