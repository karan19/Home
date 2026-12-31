import { MathUtils } from 'three';
import { BACK, FRONT, WEST, EAST, CENTER_X, CENTER_Z, WIDTH, DEPTH, stairwell } from '../config/footprint.js';
import { STAIRCASE, STAIR_TREADS } from '../config/staircase.js';
import { LOFT, LOFT_FURNITURE, ROOF } from '../config/loft.js';
import { placementOffsets } from '../config/furnitureLayout.js';
import { ENTERTAINMENT, KITCHEN, LIVING_ROOM } from '../config/groundFloorCoordinates.js';
import { BEDROOM, DECORATIONS, FITNESS, OFFICE, SEATING_AREA } from '../config/upperFloorCoordinates.js';
import { OUTSIDE, driveway, lampPost } from '../config/outsideCoordinates.js';
import { HOUSE_PROPS } from '../config/houseProps.js';
import { pavementY } from './plan.js';
import { blocked, solid } from './walkBounds.js';
import { houseFrontBounds, houseLintels } from './houseFacade.js';

const {abs}=Math;
const foot=2*lampPost.foot*lampPost.gardenScale;
const {rear,front,divider,east}=stairwell;
const lowerEdge=STAIRCASE.x-STAIRCASE.width/2, upperEdge=LOFT.stairX+LOFT.stairWidth/2;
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
  solid(divider+.04,(rear-.05+front)/2,.04,front-rear+.05,.92,loft),
  solid((WEST+divider)/2,rear-.05,divider-WEST,.04,.92,loft),
  solid(upperEdge,front+.08,.04,.04,.92,loft),
  solid((lowerEdge+upperEdge)/2,rear-.06,lowerEdge-upperEdge,.11,.93,upper),
  solid(east-.027,rear-.06,.04,.04,.93,upper),
  solid(gym.position[0],gym.position[2],...gym.footprint,gym.targetSize,gym.position[1]),
  // Both groups in PersonalProps face the house (a quarter turn).
  ...[HOUSE_PROPS.bench,HOUSE_PROPS.dumbbells].map(({position:[x,y,z],modelSize:[w,h,d]})=>solid(x,z,d,w,h,y)),
  solid(mailbox.position[0],mailbox.position[2],.32,mailbox.depth,1.5,pavementY),
  ...yard.lamps.map(([x,z])=>solid(x,z,foot,foot,lampPost.height*lampPost.gardenScale,pavementY)),
];

// Only the closed portions of the slabs intercept the orbit camera.
// Preserve the two different stairwell cutouts and the overhang.
const ceilings=[
  [WEST,2.7,BACK,EAST,upper,rear],[east,2.7,rear,EAST,upper,3.8],
  solid(bx,bz,bw,bd,.1,upper-.1),
  [divider,5.7,BACK,EAST,loft,FRONT],[WEST,5.7,BACK,divider,loft,rear],[WEST,5.7,front,divider,loft,FRONT],
  ...homeStairs.flatMap(({x,width,steps,depth})=>steps.map(({z,y})=>solid(x,z,width,depth,.11,y-.11))),
];
const roof=solid(CENTER_X,CENTER_Z,ROOF.size[0],ROOF.size[2],ROOF.size[1],9);

// PlacementContext supplies the same offsets to the models and to
// these low-cost walking and camera bounds after a layout edit.
export function homeLayout(offsets=placementOffsets({}),showRoof=true,fixedCar=true,facade=true) {
  const boxes=structure.slice();
  if(facade) boxes.push(...houseFrontBounds);
  if(fixedCar) boxes.push(solid(car.position[0],car.position[2],...car.footprint,car.height,car.position[1]));
  function put(key,item,y,w,d,h,dx=0,dz=0) {
    const [x,,z]=item.position ?? item;
    const [u,,v]=offsets[key] ?? [0,0,0];
    boxes.push(solid(x+u+dx,z+v+dz,w,d,h,y));
  }
  put('cooking',KITCHEN.refrigerator,ground,.9,.72,1.81);
  put('cooking',KITCHEN.kitchen,ground,3.88,.71,1.03,-.63);
  const {countertop,barStools}=KITCHEN.kitchenIsland;
  put('island',KITCHEN.kitchenIsland,ground,countertop.width,countertop.depth,countertop.positionY+countertop.height/2-ground);
  const [sw,sh,sd]=HOUSE_PROPS.stool.modelSize;
  for(const [x,y,z] of barStools.positions) put('island',KITCHEN.kitchenIsland,y,sw,sd,sh,x,z);
  put('station',KITCHEN.coffeeStationTable,ground,.64,.6,1.12);
  put('station',KITCHEN.coffeeStationTable,1.12,.59,.22,.694,0,-.126);
  put('station',KITCHEN.waterCooler,ground,.42,.4,1.38);
  put('sofa',LIVING_ROOM.sofa,ground,2.2,.9,.72);
  put('sofa',LIVING_ROOM.coffeeTable,ground,1.2,.6,.44);
  put('sofa',ENTERTAINMENT.tvTable,ground,1.7,.4,1.41);
  put('bookshelf',LIVING_ROOM.bookshelf,ground,1,.3,1.8);
  put('coffee',BEDROOM.bed,upper,1.8,2.1,1.05);
  put('coffee',HOUSE_PROPS.lamp,upper,.4,.4,.95);
  put('desk',HOUSE_PROPS.backpack,upper,.346,.28,.42);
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
  // The tripod feet extend farther west and toward the open edge.
  put('telescope',LOFT_FURNITURE.telescope,loft,.993,1.028,1.65,-.15,.123);
  put('listening',LOFT_FURNITURE.listening,loft,2.5,.64,1.27);
  put(null,[4.35,0,2.5],loft,.39,.39,1.2);
  put(null,[-3.3,0,2.6],loft,.31,.31,.95);
  const camera=[...boxes,...ceilings];
  if (showRoof) camera.push(roof);
  if (facade) camera.push(...houseLintels);
  const rugs=[solid(0,FRONT-.52,1.36,.88,.02,ground)];
  function rug(id,[x,,z],w,d,h,base) {
    const [dx,,dz]=offsets[id] ?? [0,0,0];
    rugs.push(solid(x+dx,z+dz,w,d,h,base));
  }
  const {position,width,depth,surface}=DECORATIONS.rug;
  rug('meditation',position,width,depth,surface.positionY+surface.height/2,upper);
  rug('foosball',LOFT_FURNITURE.foosball,3.35,3.05,.0385,loft);
  rug('foosball',LOFT_FURNITURE.foosball,3.7,3.4,.0305,loft);
  return {boxes,camera,rugs};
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
    if (abs(x-driveway.x)<=driveway.width/2 && abs(z-driveway.z)<=driveway.depth/2) return pavementY+driveway.rise;
    return pavementY;
  }
  if (abs(last-upper)<.29 && abs(x-bx)<=bw/2 && z>=3.8-.17 && z<=bz+bd/2) return upper;
  if (!inside) return null;
  for (const flight of homeStairs) {
    const dx=abs(x-flight.x);
    if (dx>flight.width/2+.23 || z<rear || z>=front) continue;
    const tread=flightHeight(flight,z);
    if (last<flight.base-.3 || last>flight.top+.3) continue;
    // Walk under the high end of a flight only with enough headroom.
    if (tread-last>2.16 && abs(last-flight.base)<.29) continue;
    if (dx>flight.width/2-.225) return null;
    return tread;
  }
  if (last>loft-.36) {
    if (x<WEST+.17 || z>FRONT-.17 || (x<divider && z>rear && z<front)) return null;
    return loft;
  }
  if (last>upper-.36) {
    if (x<WEST+.17 || z>3.8-.17 || (x<east && z>rear)) return null;
    return upper;
  }
  return ground;
}

export function homeFloor(x,z,previous=0,layout=defaultHome) {
  const last=pavementY+previous;
  const y=support(x,z,last);
  if (y==null || abs(y-last)>.355 || blocked(layout.boxes,x,y,z)) return null;
  for(const [left,base,near,right,top,far] of layout.rugs) {
    if (y===base && x>=left && x<=right && z>=near && z<=far) return top-pavementY;
  }
  return y-pavementY;
}
