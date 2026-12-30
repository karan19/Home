import { MathUtils } from 'three';
import { BACK, FRONT, WEST, EAST, CENTER_X, CENTER_Z, WIDTH, DEPTH } from '../config/footprint.js';
import { STAIRCASE, STAIR_TREADS } from '../config/staircase.js';
import { LOFT, LOFT_FURNITURE, ROOF } from '../config/loft.js';
import { placementOffsets } from '../config/furnitureLayout.js';
import { ENTERTAINMENT, KITCHEN, LIVING_ROOM } from '../config/groundFloorCoordinates.js';
import { BEDROOM, DECORATIONS, FITNESS, OFFICE, SEATING_AREA } from '../config/upperFloorCoordinates.js';
import { OUTSIDE } from '../config/outsideCoordinates.js';
import { pavementY } from './plan.js';
import { blocked, solid } from './walkBounds.js';

const {abs}=Math;
const ground=STAIRCASE.ground, upper=STAIRCASE.upper, loft=LOFT.floor;
const {yard,balcony,mailbox,car,gym}=OUTSIDE;
const [bx,,bz]=balcony.position, {width:bw,depth:bd}=balcony.floor;
const lower={x:STAIRCASE.x,width:STAIRCASE.width,steps:STAIR_TREADS,depth:STAIRCASE.depth,sign:-1,base:ground,top:upper};
const higher={x:LOFT.stairX,width:LOFT.stairWidth,steps:LOFT.steps,depth:LOFT.treadDepth,sign:1,base:upper,top:loft};
export const homeStairs=[lower,higher];

const structure=[
  solid(CENTER_X,BACK+.125,WIDTH,.25,9),solid(EAST-.125,CENTER_Z,.25,DEPTH,9),
  ...[BACK+.3,3.7].map(z=>solid(-5.3,z,.2,.2,9)),
  solid(bx,bz+bd/2,bw,.04,1,upper),
  ...[-1,1].map(s=>solid(bx+s*bw/2,bz,.04,bd,1,upper)),
  solid(-3.96,1.49,.04,3.07,.92,loft),solid(-4.63,-.05,1.34,.04,.92,loft),
  solid(-3.72,-.41,.62,.13,.93,upper),
  solid(car.position[0],car.position[2],2.23,car.targetSize,1.8,pavementY),
  solid(gym.position[0],gym.position[2],1.75,1.32,2,pavementY),
  solid(mailbox.position[0],mailbox.position[2],.32,mailbox.depth,1.5,pavementY),
  ...yard.lamps.map(([x,z])=>solid(x,z,.11,.11,3,pavementY)),
];

// Only the closed portions of the slabs intercept the orbit camera.
// Preserve the two different stairwell cutouts and the overhang.
const ceilings=[
  [WEST,2.7,BACK,EAST,upper,0],[-4,2.7,0,EAST,upper,.2],[-2.2,2.7,.2,EAST,upper,3.8],
  solid(bx,bz,bw,bd,.1,upper-.1),
  [-4,5.7,BACK,EAST,loft,FRONT],[WEST,5.7,BACK,-4,loft,0],[WEST,5.7,3,-4,loft,FRONT],
  ...homeStairs.flatMap(({x,width,steps,depth})=>steps.map(({z,y})=>solid(x,z,width,depth,.11,y-.11))),
];
const roof=solid(CENTER_X,CENTER_Z,ROOF.size[0],ROOF.size[2],ROOF.size[1],9);

// PlacementContext supplies the same offsets to the models and to
// these low-cost walking and camera bounds after a layout edit.
export function homeLayout(offsets=placementOffsets({}),showRoof=true) {
  const boxes=structure.slice();
  function put(key,item,y,w,d,h,dx=0,dz=0) {
    const [x,,z]=item.position ?? item;
    const [u,,v]=offsets[key] ?? [0,0,0];
    boxes.push(solid(x+u+dx,z+v+dz,w,d,h,y));
  }
  put('cooking',KITCHEN.refrigerator,ground,.9,.72,1.81);
  put('cooking',KITCHEN.kitchen,ground,3.88,.71,1.03,-.63);
  put('island',KITCHEN.kitchenIsland,ground,1.6,.85,.94);
  for(const [x,,z] of KITCHEN.kitchenIsland.barStools.positions) put('island',KITCHEN.kitchenIsland,ground,.42,.42,.74,x,z);
  put('station',KITCHEN.coffeeStationTable,ground,.64,.6,1.3);
  put('station',KITCHEN.waterCooler,ground,.42,.4,1.38);
  put('sofa',LIVING_ROOM.sofa,ground,2.2,.9,.72);
  put('sofa',LIVING_ROOM.coffeeTable,ground,1.2,.6,.44);
  put('sofa',ENTERTAINMENT.tvTable,ground,1.7,.4,1.41);
  put('bookshelf',LIVING_ROOM.bookshelf,ground,1,.3,1.8);
  put('coffee',BEDROOM.bed,upper,1.8,2.1,1.05);
  put('desk',OFFICE.workDesk,upper,.8,1.5,1.36);
  put('desk',OFFICE.workDesk,upper,.6,.58,.98,OFFICE.workDesk.chair.positionZ);
  put('drawer',DECORATIONS.drawerTable,upper,.4,.4,.71);
  put('rightWall',FITNESS.punchingBag,upper,.38,.38,1.97);
  for(const chair of [SEATING_AREA.accentChair1,SEATING_AREA.accentChair2]) put('reading',chair,upper,.72,.74,.75);
  put('reading',SEATING_AREA.smallTable,upper,.5,.5,.55);
  for(const plant of [DECORATIONS.pottedPlant1,DECORATIONS.pottedPlant2]) put(null,plant,upper,.37,.37,plant.height);
  put('foosball',LOFT_FURNITURE.foosball,loft,1.76,1.39,1.15);
  put('feeding',LOFT_FURNITURE.feeding,loft,1.67,.66,1.53);
  put('sketching',LOFT_FURNITURE.sketching,loft,.8,1.8,1.33);
  put('telescope',LOFT_FURNITURE.telescope,loft,.96,.91,1.65);
  put('listening',LOFT_FURNITURE.listening,loft,2.5,.64,1.27);
  put(null,[4.35,0,2.5],loft,.39,.39,1.2);
  put(null,[-3.3,0,2.6],loft,.31,.31,.95);
  const camera=[...boxes,...ceilings];
  if (showRoof) camera.push(roof);
  return {boxes,camera};
}
export const defaultHome=homeLayout();

export function flightHeight(flight,z) {
  const {steps,depth,sign,top,base}=flight;
  const index=Math.floor(.5+(z-steps[0].z)*sign/depth);
  return index<0?base:index>=steps.length?top:steps[index].y;
}

// A floor can overlap another in plan. Carry the last elevation through
// the turn so a step towards the stairwell never drops a whole storey.
function support(x,z,last) {
  const inside=x>=WEST && x<=EAST && z>=BACK && z<=FRONT;
  if (!inside && last<ground+.3) {
    const apron=z-FRONT;
    if (apron>0 && apron<=.64 && abs(x)<=1.06) return apron<=.33?ground:pavementY+.175;
    if (apron>0 && apron<=3.55 && abs(x)<.56) return pavementY+.055;
    if (x>=5.55 && x<=9 && z>=-3.4 && z<=8) return pavementY+.024;
    return pavementY;
  }
  if (abs(last-upper)<.29 && abs(x-bx)<=bw/2 && z>=3.76 && z<=bz+bd/2) return upper;
  if (!inside) return null;
  for (const flight of homeStairs) {
    const onLower=flight===lower;
    const start=onLower?.2:0, end=onLower?3.52:3;
    const dx=abs(x-flight.x);
    if (dx>flight.width/2+.23 || z<start || z>=end) continue;
    const tread=flightHeight(flight,z);
    if (last<flight.base-.3 || last>flight.top+.3) continue;
    // Walk under the high end of a flight only with enough headroom.
    if (tread-last>2.16 && abs(last-flight.base)<.29) continue;
    if (dx>flight.width/2-.225) return null;
    return tread;
  }
  if (last>loft-.36) {
    if (x< -4 && z>0 && z<3) return null;
    return loft;
  }
  if (last>upper-.36) {
    if (z>3.8 || (x< -2.2 && z>.2) || (x< -4 && z>0)) return null;
    return upper;
  }
  return ground;
}

export function homeFloor(x,z,previous=0,layout=defaultHome) {
  const last=pavementY+previous;
  const y=support(x,z,last);
  if (y==null || abs(y-last)>.355 || blocked(layout.boxes,x,y,z)) return null;
  return y-pavementY;
}
