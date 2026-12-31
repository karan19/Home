import { Matrix4, Vector3 } from 'three';
import { OUTSIDE } from '../config/outsideCoordinates.js';
import { pavementY, places, road } from './plan.js';
import { lapLength, midZ, roadFrame, streetFrame } from './planet.js';
import { streetArc } from './streetScale.js';
import { addresses, nearestAddress, streetOffset } from './addresses.js';

// Measured from the outside edge of each sidewalk to the rear of the slab.
// The house includes its lawn, the café its terrace, and both south lots
// include their half-metre entrance aprons.
export const foundationDepth=1.06;
const yard=OUTSIDE.yard;
const footprints = {
  home:[yard.position[0],yard.size[0],yard.size[2]],
  cafe:[17,13,11.41],
  gym:[0,12.8,9.56],
  office:[17,16.39,11.255],
};

function makeLots(sample,turn=0) {
  return Object.fromEntries(Object.entries(footprints).map(([id,[center,width,length]])=>{
    const [doorX,z]=places[id].door;
    const x=addresses[id]+turn*lapLength;
    const side=Math.sign(z-midZ);
    const edge=side<0 ? road.near-2.5 : road.far+2.5;
    const middle=edge+side*length/2;
    // Aim the rigid floor outwards and pin its front walk to the curb.
    // The interior has its original coordinates; the sidewalk uses metres
    // from home. Both frames put the same threshold on the sphere.
    const anchor=sample(x,edge);
    const origin=new Vector3(anchor.x,anchor.y,anchor.z);
    const pivot=streetFrame(x,middle,sample)
      .setPosition(anchor.x,anchor.y+pavementY,anchor.z);
    const matrix=pivot.clone().multiply(new Matrix4().makeTranslation(-doorX,-pavementY,-edge));
    const pathMatrix=pivot.multiply(new Matrix4().makeTranslation(-x,-pavementY,-edge));
    const up=new Vector3().setFromMatrixColumn(matrix,1);
    const streetCenter=center+streetOffset(id)+turn*lapLength;
    return [id,{matrix,pathMatrix,origin,up,center,streetCenter,width,length,edge,middle}];
  }));
}

const mapLots=makeLots(roadFrame), streetLots=makeLots(streetArc);
const turns=[makeLots(streetArc,-1),streetLots,makeLots(streetArc,1)];
export const buildingLots=street=>street ? streetLots : mapLots;

// A single mounted room changes its projection beyond the fog. At the
// wrap the camera and all visible buildings move together in one frame.
export function nearbyLot(id,viewerX) {
  const at=nearestAddress(id,viewerX);
  return turns[1+Math.round((at-addresses[id])/lapLength)][id];
}

export function fitFootings(point,x,z,street) {
  if (Math.abs(z-midZ)>25) return 1;
  for (const id in addresses) {
    const lot=street ? nearbyLot(id,x) : mapLots[id];
    if (Math.abs(x-lot.streetCenter)>lot.width/2+.85 || Math.abs(z-lot.middle)>lot.length/2+.85) continue;
    const overlap=point.dot(lot.up)-lot.origin.dot(lot.up)+.035;
    if (overlap>0) point.addScaledVector(lot.up,-overlap);
    // The lawns meet the shops at the walls, not at the edge of the
    // walkable apron. Fade contact shade around the actual corners.
    // The house has a separate garden with its own contact map.
    if (id==='home') return 1;
    const {size:[width,,depth],door:[,front]}=places[id];
    const dx=Math.max(0,Math.abs(x-lot.streetCenter)-width/2);
    const dz=Math.max(0,Math.abs(z-front-Math.sign(front-midZ)*depth/2)-depth/2);
    const influence=Math.max(0,1-(dx*dx+dz*dz)/(.85*.85));
    return 1-.49*influence*influence;
  }
  return 1;
}

// Scripted trips use street coordinates until the resident reaches the
// entrance. Inside the lot the floor and the actor share one orientation.
export function tripMatrix(x,z,street) {
  const lots=buildingLots(street);
  for (const id in lots) {
    const lot=lots[id];
    if (Math.abs(x-lot.streetCenter)<=lot.width/2 && Math.abs(z-lot.middle)<=lot.length/2+.001)
      return lot.pathMatrix;
  }
  const frame=streetFrame(x,z,street ? streetArc : roadFrame);
  frame.elements[13]+=pavementY;
  return frame.multiply(new Matrix4().makeTranslation(-x,-pavementY,-z));
}
