import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { load } from './street-test-rig.mjs';
import { createWalker } from '../src/street/walker.js';
import { walkPace } from '../src/street/walkStairs.js';
import { createPlanetPose } from '../src/street/planetMotion.js';
import { furnitureFrame } from '../src/street/streetScale.js';
import { wrappedX } from '../src/street/addresses.js';
import { pavementY } from '../src/street/plan.js';
import { advanceFreeWalk, freeWalk } from '../src/street/freeWalk.js';
import { lapLength, midX, radius, streetFrame } from '../src/street/planet.js';
import { islandRadius, gardenObstacles, forkZ } from '../src/street/islandGarden.js';
import { islandFloors, flights, halfWidth, back, front } from '../src/street/beachPlan.js';
import { houseSite, onSand, launchIsland, onLaunchLand, padSite, stretch, apronRadius } from '../src/street/islandLayout.js';
import { coastalGrass, launchShore, pierGrade } from '../src/street/launchShore.js';
import { createFlight, flightBase, launchFrame } from '../src/street/shuttleFlight.js';
import { waterfrontView } from '../src/street/waterfrontCamera.js';
import {
  createBoat, interactBoat, island, landAt, mainland, nearbyPort, onFootpath,
  openWater, ports, sailTo, waterLabel,
} from '../src/street/waterfront.js';

const [marina,cafe]=mainland;
const dt=1/30;
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`);

function hold(run,keys,seconds) {
  run.keys=new Set(keys);
  for (let i=0;i<Math.round(seconds/dt);i++) advanceFreeWalk(run,dt);
}

function board(from=marina) {
  const run=landAt(freeWalk(),from);
  interactBoat(run);
  assert.equal(run.boat.aboard,true);
  assert.equal(run.boat.slip,from);
  return run;
}

test('the pilot and both wrists follow the deck through the lap seam',async()=>{
  const [model,clip]=await Promise.all([load('resident'),load('walk')]);
  const rig=createWalker(model.scene,clip.animations[0]);
  const floor=new Group(),actor=new Group();
  floor.add(actor);
  actor.add(rig.scene);
  const pose=createPlanetPose(rig,floor,actor);
  const run=board(), {boat}=run;
  Object.assign(boat,{x:midX+lapLength/2-.45,z:78,heading:Math.PI/2,slip:null,speed:8});
  run.keys=new Set(['w','a']);
  for (let i=0;i<6;i++) {
    pose(advanceFreeWalk(run,dt));
    const launch=new Group();
    launch.applyMatrix4(furnitureFrame(wrappedX(boat.x),boat.z));
    launch.position.y+=pavementY;
    const deck=new Group();
    launch.add(deck);
    deck.position.y=boat.swell;
    deck.rotation.set(boat.trim,boat.heading,boat.bank,'YXZ');
    near(deck.worldToLocal(floor.getWorldPosition(new Vector3())).distanceTo(new Vector3(0,.45,-.45)),0);
    for(const side of ['Left','Right']) {
      const wrist=rig.scene.getObjectByName(side+'Hand').getWorldPosition(new Vector3());
      const goal=new Vector3(side==='Left'?.17:-.17,1.56,-.045);
      near(deck.worldToLocal(wrist).distanceTo(goal),0,.01);
    }
  }
  rig.dispose();
});

function arrive(run,to) {
  const {boat}=run;
  assert.equal(boat.route?.port,to);
  let reversed=false;
  for (let i=0;i<40/dt && boat.aboard;i++) {
    const {x,z}=boat;
    const pose=advanceFreeWalk(run,dt);
    assert.ok(Math.hypot(boat.x-x,boat.z-z)<10*dt,'boat must move continuously');
    if (!boat.aboard) break;
    assert.ok(boat.slip || openWater(boat.x,boat.z),'guided route entered a hazard');
    if (boat.slip===to && boat.speed<0) reversed=true;
    assert.equal(pose.pilot,true);
    assert.equal(pose.footfall,false);
    assert.equal(run.distance,boat.x);
    assert.equal(run.z,boat.z);
  }
  assert.ok(reversed,'back into the berth with the bow facing open water');
  assert.equal(boat.aboard,false);
  assert.equal(boat.moored,to);
  assert.equal(boat.route,null);
  assert.equal(boat.speed,0);
  assert.equal(nearbyPort(run),to);
  assert.ok(onFootpath(run.distance,run.z));
  assert.equal(waterLabel(run),to.name);
}

for (const from of ports) for (const to of ports) {
  if (from===to) continue;
  test(`guided trip from ${from.name} to ${to.name} lands on the destination pier`,()=>{
    const run=board(from);
    sailTo(run,to);
    arrive(run,to);
  });
}

test('walk from home to the marina, board, explore the island and return to the same boat',()=>{
  const run=freeWalk();
  interactBoat(run);
  assert.equal(run.boat.aboard,false);
  hold(run,['d','shift'],18);
  assert.equal(nearbyPort(run),marina);
  interactBoat(run);
  assert.equal(run.keys.size,0);
  sailTo(run,island);
  arrive(run,island);
  hold(run,['w'],7);
  near(run.z,island.z-4.5,1);
  assert.equal(nearbyPort(run),undefined);
  interactBoat(run);
  assert.equal(run.boat.aboard,false);
  hold(run,['s'],7);
  assert.equal(nearbyPort(run),island);
  interactBoat(run);
  assert.equal(run.boat.slip,island);
  assert.equal(run.keys.size,0);
  sailTo(run,marina);
  arrive(run,marina);
  hold(run,['w','shift'],17);
  near(run.z,9,1);
});

test('the boat can leave a berth, steer both ways, coast to rest and reverse',()=>{
  const run=board();
  const {boat}=run, start=boat.z;
  hold(run,['s'],1);
  near(boat.z,start);
  hold(run,['w'],2);
  assert.equal(boat.slip,null);
  const z=boat.z;
  hold(run,['a'],.5);
  assert.ok(boat.heading>0 && boat.z>z);
  hold(run,['d'],.5);
  near(boat.heading,0);
  near(run.yaw,Math.PI/2);
  hold(run,[],2);
  near(boat.speed,0);
  const stop=boat.z;
  hold(run,['s'],1);
  assert.ok(boat.speed<0 && boat.z<stop);
});

test('the covered berth is accessible from the pier and the boat clears it bow-first',()=>{
  const run=landAt(freeWalk(),marina,true);
  const {boat}=run, x=boat.x-marina.x, z=boat.z-marina.z;
  assert.ok(x-1.05>-7.2 && x+1.05< -3.9 && z-2.72>.47 && z+2.72<6.7);
  assert.ok(onFootpath(run.distance,run.z));
  assert.equal(nearbyPort(run),marina);
  assert.ok(waterfrontView(run).back>10);
  run.yaw=0;
  hold(run,['w'],2.9/1.65);
  near(run.distance,marina.x,.04);
  hold(run,['s'],2.9/1.65);
  near(run.distance,marina.x-2.9,.04);
  interactBoat(run);
  const view=waterfrontView(run);
  assert.ok(view.back>2.8 && view.back<3.9);
  assert.ok(view.pitch<run.pitch);
  hold(run,['w','a'],1.2);
  near(boat.heading,0);
  assert.equal(boat.slip,marina);
  hold(run,['w'],1.2);
  assert.equal(boat.slip,null);
  assert.ok(openWater(boat.x,boat.z));
  near(waterfrontView(run)?.pitch ?? run.pitch,run.pitch);
});

test('the house sits on sand and the former launch site is walkable beach',()=>{
  const run=landAt(freeWalk(),island);
  run.distance=island.x+8;
  run.z=island.z+.75;
  advanceFreeWalk(run,dt);
  assert.equal(waterLabel(run),island.name);
  near(run.elevation,.38);
  for (const x of [-halfWidth,halfWidth]) for (const z of [front,back]) {
    assert.ok(onSand(houseSite.x+x*houseSite.scale,houseSite.z+z*houseSite.scale));
  }
});

test('the launch pier stays clear of the terrain and meets the boat on the curved globe',()=>{
  const {berthX,berthZ}=launchIsland;
  near(pierGrade(true),0);
  near((berthZ+padSite.radius)*pierGrade(false),Math.sqrt(radius**2-berthX**2-berthZ**2)-radius);
  for (const street of [true,false]) {
    const shore=launchShore(street);
    const {position}=shore.attributes;
    for (let i=0;i<position.count;i++) {
      const z=position.getZ(i);
      if (z> -padSite.radius || Math.abs(position.getX(i))>1.6) continue;
      assert.ok(position.getY(i)<.38+pierGrade(street)*(z+padSite.radius));
    }
    shore.dispose();
  }
});

test('the sun and sky use the launch tangent when the pilot boards',()=>{
  const frame=flightBase(createFlight(),streetFrame(0,0));
  const up=new Vector3(0,1,0).transformDirection(frame);
  const {angle,latitude}=launchFrame;
  near(up.distanceTo(new Vector3(-Math.sin(angle)*Math.cos(latitude),
    Math.cos(angle)*Math.cos(latitude),Math.sin(latitude))),0);
  const shadowCenter=new Vector3(launchFrame.x,launchFrame.y,launchFrame.z);
  assert.ok(shadowCenter.distanceTo(new Vector3().setFromMatrixPosition(frame))<1);
});

test('wind-blown vegetation and the windsock use one repeatable mesh clear of landing and boarding',()=>{
  const g=coastalGrass(),copy=coastalGrass();
  const {position:p,normal:n}=g.attributes;
  assert.deepEqual(p.array,copy.attributes.position.array);
  assert.ok(g.index.count/3<15000);
  let low=0,high=0;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    assert.ok(Math.hypot(x,z)>apronRadius-.3 && (z> -8 || Math.abs(x)>1.6));
    near(Math.hypot(n.getX(i),n.getY(i),n.getZ(i)),1);
    if (y>1) {
      assert.ok(x< -8.5 && y>3.9 && y<4.8 && Math.abs(z-5.27)<.34);
      high++;
    } else low++;
  }
  assert.ok(low>1000 && high>100);
  g.dispose();
  copy.dispose();
});

test('the exposed apron remains clear of rock and wetness follows the globe waterline',()=>{
  const g=launchShore(false);
  const {position:p,shoreData:surface,normal:n}=g.attributes;
  assert.equal(surface.count,p.count);
  assert.ok(g.index.count/3<20000);
  for(let i=0;i<p.count;i++) {
    const r=Math.hypot(p.getX(i),p.getZ(i));
    if(surface.getY(i)) assert.ok(r>apronRadius);
    near(surface.getX(i),p.getY(i)+radius-Math.sqrt(radius**2-r**2),2e-6);
    near(Math.hypot(n.getX(i),n.getY(i),n.getZ(i)),1);
  }
  g.dispose();
});

test('Launch Island has a continuous apron and remains separate from the beach on both maps',()=>{
  for (let i=0;i<96;i++) {
    const angle=i*Math.PI/48;
    assert.ok(onLaunchLand(padSite.x+padSite.radius*Math.cos(angle),padSite.z+padSite.radius*Math.sin(angle)));
  }
  for (const street of [false,true]) {
    const frame=street ? furnitureFrame : streetFrame;
    const toBeach=frame(island.x,island.z).invert().multiply(frame(launchIsland.x,launchIsland.z));
    const shore=launchShore(street);
    const {position,normal}=shore.attributes;
    const p=new Vector3();
    assert.ok(normal.getY(0)>.99);
    for (let i=0;i<position.count;i++) {
      p.fromBufferAttribute(position,i).applyMatrix4(toBeach);
      assert.ok(Math.hypot(p.x/stretch,p.z)>islandRadius+1);
    }
    shore.dispose();
  }
});

test('walk from the jetty up one flight to the suite, across its terrace and back to the boat',()=>{
  const run=landAt(freeWalk(),island);
  function walk(key,metres) {
    run.keys=new Set([key]);
    const start=run.motion?.gait ?? 0;
    for(let remaining=metres;remaining>1e-8;) {
      const before=run.elevation;
      const pace=walkPace(run),tick=Math.min(remaining/pace,dt);
      advanceFreeWalk(run,tick);
      remaining-=tick*pace;
      assert.ok(Math.abs(run.elevation-before)<=.22,'only one riser per step');
      const view=waterfrontView(run);
      if (view) assert.ok(view.back>0 && view.back<=run.boom);
    }
    near(run.motion.gait-start,metres,.001);
  }
  const across=run.distance-island.x-houseSite.x;
  assert.equal(flights.length,1);
  assert.equal(islandFloors.length,2);
  const stairs=-flights[0].x*houseSite.scale;
  const turn=stairs+.14;
  const landing=6.5*houseSite.scale;
  walk('w',forkZ-island.berthZ);
  walk('d',across);
  walk('w',houseSite.z-forkZ);
  near(run.distance,island.x+houseSite.x,.04);
  near(run.elevation,islandFloors[0]);
  assert.equal(waterLabel(run),'Beach house');
  walk('d',stairs);
  walk('w',landing);
  near(run.elevation,islandFloors[1]);
  assert.equal(waterLabel(run),'Beach house · Upstairs');
  walk('a',turn);
  walk('s',landing);
  near(run.z,island.z+houseSite.z,.08);
  near(run.elevation,islandFloors[1]);
  walk('w',landing);
  walk('d',turn);
  walk('s',landing);
  near(run.elevation,islandFloors[0]);
  walk('a',stairs);
  walk('s',houseSite.z-forkZ);
  walk('a',across);
  walk('s',forkZ-island.berthZ);
  near(run.elevation,.38);
  assert.equal(nearbyPort(run),island);
});

test('boarding and turning back inside a slip never strands the resident',()=>{
  for (const port of ports) {
    const run=board(port);
    interactBoat(run);
    assert.equal(run.boat.moored,port);
    interactBoat(run);
    hold(run,['w'],.9);
    hold(run,[],.2);
    assert.equal(nearbyPort(run),port);
    interactBoat(run);
    arrive(run,port);
  }
});

test('steering cancels a guided trip and the pilot can choose a different destination',()=>{
  const run=board();
  sailTo(run,cafe);
  hold(run,[],4);
  assert.equal(run.boat.route.port,cafe);
  assert.equal(run.boat.slip,null);
  const heading=run.boat.heading;
  hold(run,['d'],.5);
  assert.equal(run.boat.route,null);
  assert.ok(run.boat.heading<heading);
  run.keys.clear();
  sailTo(run,island);
  arrive(run,island);
});

test('navigation around the far side of the island and across the lap seam uses open water',()=>{
  for (const [x,z,to,lap] of [[island.x,island.z+18,island,0],[midX+lapLength/2-1,90,marina,1],
    [-41,56,marina,0],[-62,82,cafe,0]]) {
    const run=board();
    Object.assign(run.boat,{x,z,slip:null});
    advanceFreeWalk(run,dt);
    assert.ok(openWater(x,z));
    sailTo(run,to);
    arrive(run,to);
    near(run.boat.x,createBoat(to).x+lap*lapLength);
  }
});

test('the open sea limit stops forward motion and allows a return',()=>{
  const run=board();
  hold(run,['w'],12);
  const limit=run.z;
  assert.ok(run.boat.edge);
  assert.ok(openWater(run.distance,limit));
  hold(run,['w'],1);
  near(run.z,limit,.01);
  hold(run,['s'],1);
  assert.ok(run.z<limit && !run.boat.edge);
  run.keys.clear();
  sailTo(run,marina);
  arrive(run,marina);
});

test('manual steering stops before hitting the island and can reverse away',()=>{
  const run=board();
  Object.assign(run.boat,{x:island.x-islandRadius*stretch-6,z:island.z,heading:Math.PI/2,slip:null});
  hold(run,['w'],3);
  assert.ok(openWater(run.distance,run.z));
  near(island.x-run.distance,islandRadius*stretch+3.5,.1);
  near(run.boat.speed,0);
  const stop=run.distance;
  hold(run,['s'],1);
  assert.ok(run.distance<stop);
});

test('piers, boathouse, shore, palms and furniture remain solid on repeated laps',()=>{
  for (const lap of [-1,0,1]) {
    const offset=lap*lapLength;
    for (const port of ports) {
      const x=port.x+offset, z=createBoat(port).z;
      assert.ok(onFootpath(x,z));
      assert.ok(!onFootpath(x+2,z));
      assert.ok(!openWater(x,z));
      assert.ok(!openWater(x,port.z));
    }
    assert.ok(!openWater(offset+marina.x-7,marina.z+5));
    assert.ok(!openWater(offset+marina.x+16,marina.z-10));
    for (const [dx,dz] of [...gardenObstacles,[0,islandRadius]]) {
      assert.ok(!onFootpath(offset+island.x+dx,island.z+dz));
    }
  }
});
