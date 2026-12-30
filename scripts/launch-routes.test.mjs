import test from 'node:test';
import assert from 'node:assert/strict';
import { freeWalk, advanceFreeWalk } from '../src/street/freeWalk.js';
import { lapLength } from '../src/street/planet.js';
import { nearShuttle } from '../src/street/shuttleFlight.js';
import { launchRadius } from '../src/street/islandLayout.js';
import { interactBoat, island, landAt, launchIsland, mainland, nearbyPort,
  nearestX, openWater, ports, sailTo, waterLabel } from '../src/street/waterfront.js';

const dt=1/30;
function steer(run,key,seconds) {
  run.keys.add(key);
  for (let i=0;i<Math.round(seconds/dt);i++) advanceFreeWalk(run,dt);
  run.keys.delete(key);
}

function sail(run,to) {
  if (!run.boat.aboard) interactBoat(run);
  const {boat}=run;
  const mooring=nearestX(to.x+to.berthX,boat.x);
  sailTo(run,to);
  assert.equal(boat.route?.port,to);
  for (let i=0;i<42/dt && boat.aboard;i++) {
    const {x,z}=boat;
    advanceFreeWalk(run,dt);
    assert.ok(Math.hypot(x-boat.x,z-boat.z)<10*dt);
    assert.ok(!boat.aboard || boat.slip || openWater(boat.x,boat.z));
  }
  assert.ok(Math.abs(boat.x-mooring)<1e-6);
  assert.equal(boat.moored,to);
  assert.equal(nearbyPort(run),to);
  assert.equal(waterLabel(run),to.name);
}

test('Launch Island round trips from every other mooring work across the lap seam',()=>{
  assert.ok(ports.includes(launchIsland));
  for (const lap of [-1,1]) for (const from of [...mainland,island]) {
    const run=landAt(freeWalk(from.x+lap*lapLength),from);
    sail(run,launchIsland);
    assert.equal(run.boat.heading,Math.PI);
    steer(run,'w',5.5);
    assert.ok(nearShuttle(run));
    assert.equal(run.boat.moored,launchIsland);
    steer(run,'s',5.5);
    sail(run,from);
  }
});

test('manual departure clears the launch pier bow-first and leaves room to dock again',()=>{
  const run=landAt(freeWalk(),launchIsland);
  interactBoat(run);
  const {boat}=run, start=boat.z;
  steer(run,'w',2.2);
  assert.equal(boat.slip,null);
  assert.ok(boat.z<=start-launchIsland.launch && openWater(boat.x,boat.z));
  assert.equal(nearbyPort(run),launchIsland);
  interactBoat(run);
  for (let i=0;i<10/dt && boat.aboard;i++) advanceFreeWalk(run,dt);
  assert.equal(boat.moored,launchIsland);
});

test('manual launch clears both turns in the channel facing the mainland',()=>{
  for (const key of ['a','d']) {
    const run=landAt(freeWalk(),launchIsland);
    interactBoat(run);
    const {boat}=run, x=boat.x;
    run.keys.add('w');
    steer(run,key,3.2);
    assert.ok(openWater(boat.x,boat.z) && boat.speed>1);
    assert.ok((boat.x-x)*(key==='a' ? -1 : 1)>.8);
  }
});

test('taking the wheel while backing into the launch slip permits a new route',()=>{
  const run=landAt(freeWalk(),island);
  interactBoat(run);
  sailTo(run,launchIsland);
  const {boat}=run;
  for (let i=0;i<42/dt && boat.slip!==launchIsland;i++) advanceFreeWalk(run,dt);
  assert.equal(boat.slip,launchIsland);
  for (let i=0;i<1/dt;i++) advanceFreeWalk(run,dt);
  assert.ok(boat.speed<0);
  steer(run,'w',.5);
  assert.equal(boat.route,null);
  assert.ok(boat.aboard && (boat.slip || openWater(boat.x,boat.z)));
  sail(run,mainland[0]);
});

test('manual steering respects the new reef on either side of the repeated world',()=>{
  for (const lap of [-1,0,1]) {
    const run=landAt(freeWalk(),launchIsland);
    interactBoat(run);
    const centre=launchIsland.x+lap*lapLength;
    Object.assign(run.boat,{x:centre+launchRadius+8,z:launchIsland.z,heading:-Math.PI/2,slip:null});
    steer(run,'w',3);
    const gap=run.distance-centre-launchRadius;
    assert.ok(gap>=3.5 && gap<3.6);
    assert.ok(openWater(run.distance,run.z));
    steer(run,'s',1);
    assert.ok(run.distance-centre-launchRadius>gap);
  }
});
