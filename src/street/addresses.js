import { lapLength, midX, longitude } from './planet.js';
import { places, road } from './plan.js';

// Street addresses are metres from home. Keep the authored coordinates
// inside the rooms so that animation targets still line up with furniture.
export const spacing=lapLength/4;
export const addresses={home:0, cafe:spacing, office:2*spacing, gym:-spacing};
export const streetCrossings=Object.values(addresses);
export const streetOffset=id=>addresses[id]-places[id].door[0];
export const wrappedX=x=>midX+longitude(x);
export const nearestAddress=(id,x)=>addresses[id]+lapLength*Math.round((x-addresses[id])/lapLength);

export function streetRoute(id) {
  if (id==='home') return [];
  const x=addresses[id], z=places[id].door[1], near=road.near-1.35;
  const path=[places.home.door,[0,near],[x,near]];
  if (z>road.far) path.push([x,road.far+1.35]);
  return [...path,[x,z]];
}

const stops=['Home','Café','Office','Gym'];
export function nextStop(x,direction=1) {
  // At a crossing the next stop is the one beyond it. Allow a metre
  // either way so rounding never leaves a "0 m" destination on screen.
  const index=Math.floor((x*direction+1)/spacing)+1;
  const name=stops[(index*direction%4+4)%4];
  return name+' in '+Math.round(index*spacing-x*direction)+' m';
}
