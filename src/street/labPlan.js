import { MathUtils, Vector3 } from 'three';
import { labPier, labSite, nearestX, pathStart } from './piers.js';
import { landscapeHeight } from './planet.js';
import { wrappedX } from './addresses.js';
import { furnitureFrame, streetArc, walkingRadius } from './streetScale.js';
import { blocked, solid } from './walkBounds.js';

// Horizontal coordinates are local metres from the centre of the deck.
// Heights, like the marina and beach, are measured up from the water.
const {deck,halfWidth,halfDepth}=labSite;
const {abs}=Math;
const {smoothstep,lerp}=MathUtils;
export const levelHeight=3.66;
export const labLevels=[deck,deck+levelHeight,deck+2*levelHeight];
export const wallX=8, wallZ=5.4, opening=1.23, bridgeHalf=1.76;
export const railStart=33, bridgeEnd=labSite.z-halfDepth;
export const steps=20, going=.30, riser=levelHeight/steps;
export const stairHalf=steps*going/2;
export const labFlights=[{x:-6.84,sign:1,base:labLevels[0]},{x:6.84,sign:-1,base:labLevels[1]}];
export const desk={x:0,z:1.12};
export const chairPark={x:.73,z:-.7};
export const robot={x:3.51,z:1.44};
export const board={x:-3.16,z:1.48};
export const studioDesk={x:1.35,z:-1.48,floor:1};
export const drone={x:-4.43,z:.58};
export const rackXs=[-4.99,-4.22,-3.45,-2.68];
export const coworkers=[
  {x:6.59,z:3.38,floor:0},
  {x:3.47,z:-1.48,floor:1},
];
export const meetingChairs=[-2.62,-1.62,-.62].flatMap(z=>[-4.18,-2.14].map(x=>[x,z]));
export const pots=[[1.95,-4.65,1.52],[-1.95,-4.65,1.81],[7.31,4.67,1.42],[-5.35,4.69,1.86]];
export const raisedBeds=[[-4.3,-4.94,6.98,.69],[-4.3,4.94,6.98,.69],[2.72,4.94,4.87,.69],
  [7.92,-.01,.66,8.52],[-7.95,0,.66,8.52],[2.72,-4.94,4.87,.69]];

export function labX(x) {return x-nearestX(labSite.x,x);}
export const bridgeHeight=(z,R=walkingRadius)=>.012+(deck-.012+R*(1-Math.cos(halfDepth/R)))*smoothstep(z,pathStart,railStart+6);
export const landingHeight=z=>lerp(deck,.38,smoothstep(z-labPier.z,0,3.35));

const railEnds=[-1,1].flatMap(s=>[
  solid(s*9.92,0,.09,14.8,1.12,deck),
  solid(s*5.87,-7.32,8.1,.09,1.12,deck),
  solid(s*5.84,7.32,8.16,.09,1.12,deck),
  solid(s*5.14,-6.68,4.51,.79,.83,deck),
]);
const skin=[];
for (const [i,y] of labLevels.entries()) {
  for (const s of [-1,1]) {
    skin.push(solid(s*wallX,0,.126,10.81,i===2?1.13:levelHeight,y));
    const gap=i===0?opening:0;
    for (const a of [-1,1]) skin.push(solid(a*(gap+wallX)/2,s*wallZ,wallX-gap,.13,i===2?1.13:levelHeight,y));
  }
}
const ground=[
  [desk.x,desk.z+.785,1.81,.873,1.32],[desk.x+chairPark.x,desk.z+chairPark.z,.65,.65,1.06],
  [robot.x,robot.z,2.68,1.87,2.27],[robot.x,robot.z+1.03,2.8,.12,2.22],
  [-3.84,2.62,3.74,2.42,3.31],
  [4.99,-4.49,3.51,.94,.99],[6.89,-4.44,.49,.51,.67],[4.96,-3.19,1.29,.69,.45],
  [-4.06,-2.6,2.69,.63,1.02],
  ...pots.map(([x,z,h])=>[x,z,.52,.52,h]),
];
const upper=[
  [-3.16,-1.62,1.27,3.02,.77],...meetingChairs.map(([x,z])=>[x,z,.6,.56,.87]),
  [-5.73,-1.8,.086,6.93,3.39],[-3.06,1.65,5.36,.086,3.39],
  [-.4,-3.68,.086,3.36,3.39],[-.4,.61,.086,2.08,3.39],
  [board.x,board.z,3.81,.25,2.52],
  [2.7,4.83,4.31,1,2.42],[5.26,4.86,.7,.78,1.96],
  [.54,-4.77,.54,.54,1.73],[4.94,-4.7,.57,.57,1.55],[-5.16,-4.79,.48,.48,1.54],
];
for(const {x,z,floor} of [...coworkers,studioDesk]) {
  (floor?upper:ground).push([x,z+.785,1.81,.873,1.32],[x,z,.74,.78,1.53]);
}
const roof=[
  ...raisedBeds.map(([x,z,w,d])=>[x,z,w,d,.84]),
  [drone.x,drone.z,1.15,1.15,.48],
  [2.69,2.56,3.55,.77,.98],[2.69,-2.56,3.55,.77,.98],
  [2.69,0,1.85,.82,.74],
  ...[.3,5.04].flatMap(x=>[-3.43,3.43].map(z=>[x,z,.15,.15,2.82])),
];
// The side guards flank the open well at both elevations. A low rail
// closes the drop at the foot of each flight on the storey above.
const guards=labFlights.flatMap(f=>[
  ...[-1,1].map(s=>solid(f.x+s*.91,0,.088,6,levelHeight+1.1,f.base)),
  solid(f.x,-stairHalf*f.sign,1.84,.08,1.1,f.base+levelHeight),
  solid(f.x,stairHalf*f.sign,1.84,.09,levelHeight-.29,f.base),
]);
export const labBounds=[
  ...skin,...railEnds,...guards,
  ...[ground,upper,roof].flatMap((items,i)=>items.map(([x,z,w,d,h])=>solid(x,z,w,d,h,labLevels[i]))),
];

// Four rectangles around each stairwell. Used for both slabs and camera
// clipping, so neither an invisible slab nor a ceiling cuts off the climb.
export function labSlabs(f) {
  const w=8.46,h=5.92;
  return [[-w,w,-h,-stairHalf],[-w,w,stairHalf,h],
    [-w,f.x-.91,-stairHalf,stairHalf],[f.x+.91,w,-stairHalf,stairHalf]];
}
export const labCameraBounds=[
  ...labBounds,
  solid(0,0,20,14.8,.42,deck-.42),
  ...labFlights.flatMap(f=>[
    ...labSlabs(f).map(([l,r,a,b])=>[l,f.base+levelHeight-.34,a,r,f.base+levelHeight,b]),
    ...Array.from({length:steps},(_,i)=>solid(f.x,f.sign*((i+.5)*going-stairHalf),1.8,going,.17,f.base+(i+1)*riser-.17)),
  ]),
  solid(2.66,0,5.08,7.11,.19,labLevels[2]+2.66),
  solid(0,-6.25,5.56,1.89,.48,deck+2.63),
  solid(0,6.25,5.56,1.89,.48,deck+2.63),
];

export function labFootprint(x,z,margin=0) {
  const dx=abs(labX(x));
  return dx<=halfWidth+margin && abs(z-labSite.z)<=halfDepth+margin ||
    dx<=bridgeHalf+margin && z>=railStart && z<=bridgeEnd;
}

// undefined hands off to the public landscape, null means a solid face.
export function labFloor(x,z,previous=deck) {
  if(z<pathStart || z>labPier.z+7.65) return;
  const u=labX(x),a=abs(u),v=z-labSite.z;
  if(z<bridgeEnd) {
    if(abs(u-2.57)<.838 && abs(z-pathStart-1.45)<.337) return null;
    if(a>bridgeHalf+.32) return;
    if(z>railStart-.25 && a>bridgeHalf-.36) return null;
    return lerp(bridgeHeight(z),landscapeHeight(x,z,.48),smoothstep(a,bridgeHalf-.16,bridgeHalf+.32));
  }
  if(z>labPier.z) return a<=1.22 ? landingHeight(z) : undefined;
  if(a>halfWidth) return;
  if(a>halfWidth-.25) return null;
  for (const f of labFlights) {
    if(abs(u-f.x)>.92 || v< -stairHalf || v>=stairHalf || previous<f.base-.19 || previous>f.base+levelHeight+.19) continue;
    if(abs(u-f.x)>.61) return null;
    const step=MathUtils.clamp(Math.floor((stairHalf+v*f.sign)/going)+1,1,steps);
    const y=f.base+step*riser;
    return abs(y-previous)<.209 ? y : null;
  }
  const floor=labLevels[MathUtils.clamp(Math.round((previous-deck)/levelHeight),0,2)];
  if(abs(previous-floor)>.22 && previous>0) return null;
  if(floor>deck && (a>wallX || abs(v)>wallZ)) return null;
  if(blocked(labBounds,u,floor,v,.249)) return null;
  return floor;
}

// On the long road the platform, actor, keyboard and feet use one rigid
// tangent. This also keeps the furniture fixed when the longitude wraps.
const point=new Vector3();
export function labFrame(x,z,y) {
  if(z<bridgeEnd || z>labPier.z+7.65 || abs(labX(x))>halfWidth) return;
  const cx=nearestX(labSite.x,wrappedX(x));
  const m=streetArc(cx,labSite.z);
  point.set(labX(x),y,z-labSite.z).applyMatrix4(furnitureFrame(cx,labSite.z));
  return {...m,x:point.x,y:point.y,z:point.z};
}

export function labLabel(run) {
  const x=labX(run.distance),z=run.z-labSite.z;
  if(abs(x)<bridgeHalf && run.z>=pathStart-.5 && z< -halfDepth)
    return 'AI lab · '+Math.ceil(-wallZ-z)+' m';
  if(abs(x)<=1.24 && z>halfDepth && z<halfDepth+8) return labPier.name;
  if(abs(x)>halfWidth || abs(z)>halfDepth) return;
  const y=run.elevation??deck;
  if(run.motion?.stairs) return 'AI lab · Stairs';
  if(y>labLevels[2]-.1) return 'AI lab · Roof garden';
  if(y>labLevels[1]-.1) return x<-.4 && z<1.65?'AI lab · Meeting room':'AI lab · Research studio';
  if(abs(z)>wallZ || abs(x)>wallX) return 'AI lab · Waterfront';
  if(run.lab?.seat) return 'AI lab · Vision desk';
  return z<0?'AI lab · Work straight ahead':x< -2?'AI lab · Compute':x>2?'AI lab · Robotics':'AI lab · Vision desk';
}
