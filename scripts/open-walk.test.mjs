import {test} from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { load } from './street-test-rig.mjs';
import { createWalker } from '../src/street/walker.js';
import { soleShadows } from '../src/street/soleShadows.js';
import { createPlanetPose } from '../src/street/planetMotion.js';
import { flights, housePosition, houseScale, islandFloors } from '../src/street/beachPlan.js';
import { freeWalk, advanceFreeWalk } from '../src/street/freeWalk.js';
import { addresses } from '../src/street/addresses.js';
import { coastDistance, lapLength } from '../src/street/planet.js';
import { coastalFloor, locationLabel, walkLayout, syncWalkLayout } from '../src/street/coastalWalk.js';
import { shops } from '../src/street/shopWalk.js';
import { homeFloor, homeLayout } from '../src/street/homeWalk.js';
import { placementOffsets } from '../src/config/furnitureLayout.js';
import { planting } from '../src/street/planting.js';
import { landAt, marina, nearbyPort, island, launchIsland, interactBoat } from '../src/street/waterfront.js';
import { cabana } from '../src/street/islandGarden.js';
import { launchAccess } from '../src/street/shuttleFlight.js';
import { waterfrontView } from '../src/street/waterfrontCamera.js';
import { bayFloor } from '../src/street/bay.js';
import { swimLabel } from '../src/street/swimming.js';
import { nearEntrance, joinWalk, entryPose } from '../src/street/entryWalk.js';
import { streetTrips } from '../src/street/activities.js';
import { walkPace } from '../src/street/walkStairs.js';

const near=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const flip={w:'s',s:'w',a:'d',d:'a'};
const reverse=legs=>legs.slice().reverse().map(([key,m])=>[flip[key],m]);
const climb=[['a',5.47],['s',2.75],['a',5.10],['s',1.95],['d',5.10],['w',5.87]];

function walk(run,legs,fps=60) {
  for (const [key,length] of legs) {
    run.keys=new Set([key]);
    const start=run.motion?.gait ?? 0;
    for(let left=length;left>1e-8;) {
      const pace=walkPace(run),dt=Math.min(1/fps,left/pace);
      const m=advanceFreeWalk(run,dt);
      left-=dt*pace;
      assert.ok([m.heading,m.gait,m.x,m.y,m.z].every(Number.isFinite));
    }
    near(run.motion.gait-start,length);
  }
}

test('walk from the street up both staircases to the telescope, then back to the same sidewalk',()=>{
  for(const lap of [-1,0,1]) for(const fps of [15,60,120]) {
    const run=freeWalk(lap*lapLength);
    walk(run,climb,fps);
    near(run.elevation,6.25);
    assert.equal(locationLabel(run),'Home · Loft');
    walk(run,reverse(climb),fps);
    near(run.distance,lap*lapLength);
    near(run.z,9.18);
    near(run.elevation,0);
  }
});

test('both houses keep the planted ankle on the tread and the camera level changing smoothly',async()=>{
  const [person,clip]=await Promise.all([load('resident'),load('walk')]);
  const rig=createWalker(person.scene,clip.animations[0]),base=new Group(),actor=new Group();
  base.add(actor);
  actor.add(rig.scene);
  const pose=createPlanetPose(rig,base,actor);
  const shadows=soleShadows(rig.scene,base);
  const feet=['LeftFoot','RightFoot'].map(name=>rig.scene.getObjectByName(name));
  const ankle=new Vector3();
  const villaX=island.x+housePosition[0]+flights[0].x*houseScale;
  for (const [x,z,elevation,sign,frames] of [
    [-2.75,3.75,.35,-1,345],[-4.7,-1.35,3.25,1,345],
    [villaX,island.z+housePosition[2]+.32,islandFloors[0],1,321],
  ]) {
    const run=Object.assign(freeWalk(x),{z,elevation,yaw:sign*Math.PI/2});
    for (const key of ['w','s']) {
      run.keys=new Set([key]);
      let contacts=0;
      for(let i=0;i<frames;i++) {
        const previous=run.motion;
        const m=advanceFreeWalk(run,1/60);
        pose(m);
        if (previous) assert.ok(Math.abs(m.y-previous.y)<.04);
        if (!m.stairs || m.stairs.weight<.999) continue;
        const {index,flight,level}=m.stairs;
        shadows.update(m);
        const {sole,tread}=shadows.mesh.material.uniforms;
        near(shadows.mesh.position.y+level,flight.heights[index]+.009);
        near(tread.value.y,flight.depth/2);
        base.worldToLocal(feet[index%2].getWorldPosition(ankle));
        near(ankle.y+level,flight.heights[index]+.13,.008);
        const foot=sole.value[2*(index%2)];
        near(foot.x,ankle.x);
        near(foot.z,ankle.z);
        assert.ok(foot.y<.008 && Math.abs(foot.z-tread.value.x)<tread.value.y);
        near(ankle.z+run.z+.032*Math.cos(m.heading),flight.z+(index-1)*flight.sign*flight.depth,.008);
        contacts++;
      }
      assert.ok(contacts>200);
    }
    near(run.elevation,elevation);
    near(run.z,z);
  }
  shadows.dispose();
  rig.dispose();
});

test('the follow camera stays clear of the treads without jumping through gaps between them',()=>{
  for(const yaw of [Math.PI/2,-Math.PI/2]) for(const pitch of [.19,.36]) {
    for(const [x,z,elevation,direction,frames] of [[-2.75,3.75,.35,-1,345],[-4.7,-1.35,3.25,1,345]]) {
      const run=Object.assign(freeWalk(x),{z,elevation,yaw,pitch});
      const up=yaw*direction>0?'w':'s';
      let last=waterfrontView(run).back;
      for(const key of [up,flip[up]]) {
        run.keys=new Set([key]);
        for(let i=0;i<frames;i++) {
          advanceFreeWalk(run,1/60);
          const {back}=waterfrontView(run);
          assert.ok(back>0 && back<=run.boom);
          assert.ok(Math.abs(back-last)<.24,'camera jumped from '+last+' to '+back);
          last=back;
        }
      }
    }
  }
});

test('second floor opens onto the balcony, protects edges and has a way back past the reading chairs',()=>{
  const run=freeWalk();
  const legs=[...climb.slice(0,3),['w',2.55],['d',6.02],['w',1.4]];
  walk(run,legs);
  assert.equal(locationLabel(run),'Home · Balcony');
  near(run.elevation,3.25);
  assert.equal(homeFloor(1.2,5.19,3.25),null);
  assert.equal(homeFloor(3.2,3.84,3.25),null);
  assert.equal(homeFloor(-4.7,.9,6.25),null);
  walk(run,reverse(legs));
  near(run.z,9.18);
  near(run.elevation,0);
});

test('collision bounds follow saved furniture positions, including the telescope',()=>{
  const edits=homeLayout(placementOffsets({telescope:[1,0]}));
  assert.equal(homeFloor(1.97,2.8,6.25),null);
  assert.equal(homeFloor(1.97,2.8,6.25,edits),6.25);
  assert.equal(homeFloor(2.97,2.8,6.25,edits),null);
});

const shopRoutes={
  cafe:[['a',8.4],['w',2.82]],
  gym:[['d',14.08],['s',3.08],['d',3.17]],
  office:[['d',12.03],['s',2.75],['d',2.8],['w',2.75]],
};
for(const [id,legs] of Object.entries(shopRoutes)) test('enter '+id+' freely, round its furnishings and exit on every lap',()=>{
  for(const lap of [-1,0,1]) {
    const x=addresses[id]+lap*lapLength,run=freeWalk(x);
    walk(run,legs);
    near(run.elevation,{cafe:.08,gym:.272,office:.11}[id]);
    assert.equal(nearEntrance(run),null);
    walk(run,reverse(legs));
    near(run.distance,x);
    near(run.z,9.18);
    assert.equal(run.swim,undefined);
  }
});

test('hidden storefronts open the floor and switching them back on never traps the walker',()=>{
  const open=walkLayout({},false,'all'),closed=walkLayout();
  for(const [id,shop] of Object.entries(shops)) {
    const {sign,z,depth}=shop;
    const x=addresses[id]+sign*(id==='gym'?1.35:2.9);
    const run=Object.assign(freeWalk(x),{z,yaw:-sign*Math.PI/2});
    syncWalkLayout(run,open);
    assert.ok(coastalFloor(x,z,0,open)!=null);
    assert.equal(coastalFloor(x,z,0,closed),null);
    assert.equal(coastalFloor(addresses[id],z-sign*depth,0,open),null);
    walk(run,[['w',.55],['s',.55]]);
    syncWalkLayout(run,closed);
    assert.ok(Math.hypot(x-run.distance,z-run.z)<.6);
    assert.ok(coastalFloor(run.distance,run.z,run.elevation,closed)!=null);
    const {distance,z:after}=run;
    syncWalkLayout(run,open);
    near(run.distance,distance);
    near(run.z,after);
  }
});

test('visits still start at the current position on the room side of each entrance',()=>{
  for (const [id,trip] of Object.entries(streetTrips)) {
    const walk=freeWalk(addresses[id]+lapLength+.26);
    walk.z=id==='cafe'?5.34:21.18;
    assert.equal(nearEntrance(walk),id);
    const entry=joinWalk(trip,walk);
    let p=entryPose(trip,entry.time,entry);
    near(p.x,addresses[id]+.26);near(p.z,walk.z);
    for(let time=entry.time;time<=entry.end+.2;time+=1/60) {
      const next=entryPose(trip,time,entry);
      assert.ok(Math.hypot(next.x-p.x,next.z-p.z)<.049);
      p=next;
    }
    assert.deepEqual(entryPose(trip,trip.arrival,entry),trip.sample(trip.arrival));
  }
});

for (const id of ['gym','office','cafe']) test('open aisles connect to the street throughout '+id,()=>{
  const width=id==='office'?200:160,n=width*160,seen=new Uint8Array(n);
  const cells=Array.from({length:n},(_,k)=>{
    const dz=Math.floor(k/width)/10;
    return coastalFloor(addresses[id]+(k%width-width/2)/10,id==='cafe'?8.81-dz:19.2+dz);
  });
  const queue=[width/2];
  seen[width/2]=1;
  for (let head=0;head<queue.length;head++) {
    const k=queue[head];
    for(const j of [k-1,k+1,k+width,k-width]) {
      if (cells[j]==null || seen[j] || Math.abs(k%width-j%width)>1) continue;
      seen[j]=1;queue.push(j);
    }
  }
  assert.ok(queue.length>10000);
  for (let k=0;k<n;k++) {
    if (cells[k]==null || seen[k]) continue;
    const x=(k%width-width/2)/10,d=Math.floor(k/width)/10,z=id==='cafe'?8.81-d:19.2+d;
    assert.fail('Unreachable floor near '+x+', '+z);
  }
});

test('walk through both woods, wade into the sea, dive and return from either coast',()=>{
  for (const x of [30,30+lapLength,-14-lapLength]) for(const direction of ['a','d']) {
    const run=freeWalk(x);
    run.keys=new Set([direction,'shift']);
    let waded=false;
    for(let i=0;i<1200;i++) {
      const m=advanceFreeWalk(run,1/60);
      if (m.water?.weight<.45) waded=true;
    }
    assert.ok(waded && run.motion.water.weight===1);
    if(direction==='a') assert.match(swimLabel(run),/North shore/);
    assert.ok(coastDistance(run.distance,run.z)>4);
    run.keys=new Set(['c']);
    for(let i=0;i<110;i++) advanceFreeWalk(run,1/60);
    assert.ok(run.swim.depth>1);
    assert.ok(bayFloor(run.distance,run.z)<run.elevation);
    run.keys=new Set([flip[direction],'shift']);
    for(let i=0;i<1250;i++) advanceFreeWalk(run,1/60);
    assert.ok(!run.swim && !run.motion.water);
    assert.ok(Math.abs(run.z-9.18)<3);
  }
});

test('solid north and south trunks block the resident and shorten the camera boom',()=>{
  const roots=planting(true).roots;
  for(const [x,,z] of [roots.find(p=>p[2]< -8),roots.find(p=>p[2]>35)]) {
    const run=freeWalk(x+lapLength+1.4);
    run.z=z;
    assert.equal(coastalFloor(x+lapLength,z),null);
    assert.ok(waterfrontView(run).back<1.4);
  }
});

test('walk behind the boat and along both pontoons, then board from the far side',()=>{
  const r=landAt(freeWalk(),marina,true);
  r.yaw=0;
  walk(r,[['a',3.71],['s',4.97],['d',5.8]]);
  assert.equal(nearbyPort(r),marina);
  assert.ok(r.distance<r.boat.x);
  interactBoat(r);
  assert.ok(r.boat.aboard);
});

test('step onto the open cabana deck, with a clear route to the sand',()=>{
  const run=landAt(freeWalk(),island);
  Object.assign(run,{distance:island.x+cabana[0],z:island.z+cabana[1]-3,yaw:0});
  walk(run,[['d',1.7]]);
  near(run.elevation,.595);
  walk(run,[['a',1.7]]);
  near(run.elevation,.38);
});

test('walk around the tapered shuttle nose while keeping the wing, fuselage and steps solid',()=>{
  for (const lap of [-1,0,1]) {
    const x=launchIsland.x+lap*lapLength,z=launchIsland.z;
    assert.ok(launchAccess(x+3.6,z+3.4));
    assert.ok(launchAccess(x+1.64,z+4.94));
    for(const [dx,dz] of [[.1,.1],[4.1,-2.7],[-2.1,3.4]]) assert.ok(!launchAccess(x+dx,z+dz));
  }
});
