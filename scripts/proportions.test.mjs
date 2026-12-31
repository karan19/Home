import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OUTSIDE, paving, lawnY } from '../src/config/outsideCoordinates.js';
import { KITCHEN } from '../src/config/groundFloorCoordinates.js';
import { HOUSE_PROPS } from '../src/config/houseProps.js';
import { placementOffsets, furniture } from '../src/config/furnitureLayout.js';
import { STAIRCASE } from '../src/config/staircase.js';
import { stairwell } from '../src/config/footprint.js';
import { displayLayout } from '../src/cafe/bakery.js';
import { freeWalk, advanceFreeWalk } from '../src/street/freeWalk.js';
import { homeFloor, homeLayout, homeStairs } from '../src/street/homeWalk.js';
import { shops, shopFloor } from '../src/street/shopWalk.js';
import { pavementY } from '../src/street/plan.js';
import { beachFloor, housePosition, houseScale, islandFloors, diningChairs, suiteBed, tops } from '../src/street/beachPlan.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);

test('the same McLaren fits the driveway and rests on the pavers',()=>{
  const {position:[x,y,z],targetSize,footprint}=OUTSIDE.car;
  const {positions,size}=paving[1];
  near(targetSize,4.54);
  near(footprint[0],2.092);
  near(footprint[1],targetSize);
  const [cx,cy]=positions.find(([,,pz])=>Math.abs(z-pz)<size[2]/2);
  near(cx,x);
  near(y,lawnY+cy+size[1]/2);
  near(homeFloor(x-1.5,z),y-pavementY);
});

test('walk up to the measured edges of all four outdoor props and stop without clipping',()=>{
  // Post-rotation half-widths of the imported meshes, including the frame feet.
  for(const [item,half] of [[HOUSE_PROPS.bench,.30],[HOUSE_PROPS.dumbbells,.225],
    [OUTSIDE.gym,.3991],[OUTSIDE.car,1.0461]]) {
    const [x,,z]=item.position;
    assert.equal(homeFloor(x,z),null);
    for(const fps of [15,60,120]) {
      const run=freeWalk(x-half-.495);
      run.z=z;
      run.elevation=homeFloor(run.distance,z);
      assert.ok(run.elevation!=null);
      run.keys.add('w');
      for(let i=0;i<fps;i++) advanceFreeWalk(run,1/fps);
      const gap=x-half-run.distance;
      assert.ok(gap>=.244 && gap<.247+1.65/fps,`clearance ${gap} m at ${fps} fps`);
      near(run.motion.speed,0);
      assert.equal(run.motion.footfall,false);
    }
  }
});

test('island stool feet, counter clearance and collisions follow a moved island',()=>{
  const {position,barStools,countertop}=KITCHEN.kitchenIsland;
  const [first,second]=barStools.positions;
  near(first[2],second[2]);
  const seat=HOUSE_PROPS.stool.modelSize[1];
  near(seat,KITCHEN.barStool.seat.positionY+KITCHEN.barStool.seat.height/2);
  for (const [x,y,z] of barStools.positions) {
    near(y+position[1],STAIRCASE.ground);
    assert.ok(countertop.positionY-countertop.height/2-(y+seat)>.18);
    const offsets=placementOffsets({island:[.5,-.2]});
    const px=position[0]+x+offsets.island[0],pz=position[2]+z+offsets.island[2];
    assert.equal(homeFloor(px,pz,.35,homeLayout(offsets)),null);
    near(homeFloor(px,pz+.50,.35,homeLayout(offsets)),.35);
  }
});

test('sixteen equal rises end on each slab with a passable turn at every desk limit',()=>{
  for(const {steps,base,top,depth,sign,x} of homeStairs) {
    assert.equal(steps.length+1,16);
    near(depth,.28);
    const rise=(top-base)/16;
    assert.ok(rise<.19);
    for(const [i,step] of steps.entries()) {
      near(step.y,base+(i+1)*rise);
      near(step.z,(sign>0?stairwell.rear:stairwell.front)+sign*(i+.5)*depth);
      for(const delta of [-rise,rise]) near(homeFloor(x,step.z,step.y+delta-pavementY),step.y-pavementY);
    }
  }
  for(const dx of furniture.desk.x) for(const dz of furniture.desk.z) {
    const layout=homeLayout(placementOffsets({desk:[dx,dz]}));
    for(let x=-4.7;x<=-2.75;x+=.025) near(homeFloor(x,-1.39,3.25,layout),3.25);
  }
});

test('walk support uses the visible floor, platform, mat, belt and rug tops',()=>{
  const gym=(x,z)=>shopFloor(shops.gym,x,z)-shops.gym.lift;
  near(gym(0,-4),0);
  for(const x of [2.11,3.53]) near(gym(x,-2.4),.04);
  for(const x of [-4.95,-2.52]) near(gym(x,-7.6),.027);
  for(const x of [1.78,3.08,4.38]) {
    near(gym(x,-6.48),.212);
    near(gym(x,-5.3),0);
  }
  near(homeFloor(0,3.48,.35),.37);
  near(homeFloor(-.14,-3.28,3.25),3.265);
  near(homeFloor(-.93,1.05,6.25),6.2885);
});

test('office plant pots and the ends of the rotated whiteboard block only their own aisle',()=>{
  const office=(x,z)=>shopFloor(shops.office,x,z-shops.office.depth/2);
  for(const [x,z] of [[-7.33,-4.69],[-.55,-4.78],[-7.37,-1.62],[-7.59,-3.39]]) assert.equal(office(x,z),null);
  near(office(-6.99,-2.47),shops.office.lift+.03);
  near(office(2.23,-.51),shops.office.lift+.038);
  near(office(5.6,-3.42),shops.office.lift);
});

test('the office and café serve the same size pastries',()=>{
  const cafe=displayLayout(false),studio=displayLayout(true);
  for (const [i,tray] of studio.trays.entries()) {
    assert.equal(cafe.trays[i].id,tray.id);
    for(const [j,item] of tray.items.entries()) near(item[3],cafe.trays[i].items[j][3]);
  }
});

test('beach furniture retains human dimensions and a continuous path around the dining table',()=>{
  for(const [name,world] of Object.entries({galley:.88,bar:.89,dining:.75,dressing:.84})) near(tops[name]*houseScale,world);
  near(suiteBed.size[2]*houseScale,2.12);
  near(diningChairs.size[1]*houseScale,.79);
  const visit=(x,z,i=0)=>beachFloor(housePosition[0]+x*houseScale,housePosition[2]+z*houseScale,islandFloors[i]);
  for(const x of diningChairs.xs) assert.equal(visit(x,6.125),null);
  assert.equal(visit(suiteBed.x,suiteBed.z-1.29,1),null);
  for(let x=0;x<=4.7;x+=.025) near(visit(x,5.20),islandFloors[0]);
  for(let z=5.2;z<=7;z+=.025) near(visit(4.69,z),islandFloors[0]);
  for(let x=4.69;x>1.4;x-=.025) near(visit(x,7),islandFloors[0]);
});
