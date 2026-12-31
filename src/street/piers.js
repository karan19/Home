import { MathUtils } from 'three';
import { addresses } from './addresses.js';
import { coastAt, lapLength, midZ } from './planet.js';
import { road } from './plan.js';
import { island, launchIsland } from './islandLayout.js';

export const pathStart=road.far+2.5;
export const nearestX=(x,viewer)=>x+lapLength*Math.round((viewer-x)/lapLength);
export const shore=x=>midZ+coastAt(x,1);
// Each mooring is measured from its own pier. Leave a straight run long
// enough for the outboard to clear the roof before the helm turns.
export const marina={id:'marina',name:'Marina',x:addresses.home,z:shore(addresses.home),
  berthX:-5.55,berthZ:3.6,launch:8};
const cafe={id:'cafe',name:'Café pier',x:addresses.cafe,z:shore(addresses.cafe),
  berthX:2.8,berthZ:5.6,launch:6};
export const mainland=[marina,cafe];
// The lab stands on its own piles. Its public boat landing is on the
// seaward edge of the deck, not at the head of the mainland path.
export const labSite={x:102,z:59,halfWidth:10,halfDepth:7.4,deck:.72};
export const labPier={id:'lab',name:'AI lab',x:labSite.x,z:labSite.z+labSite.halfDepth,
  berthX:2.8,berthZ:5.6,launch:6};
export const ports=[marina,island,cafe,launchIsland,labPier];

// The walkway rises gently from the sidewalk to the pier's timber deck.
export const pathHeight=z=>.38*MathUtils.smoothstep(z,pathStart,pathStart+9);
