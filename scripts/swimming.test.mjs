import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { load } from './street-test-rig.mjs';
import { createWalker } from '../src/street/walker.js';
import { createPlanetPose } from '../src/street/planetMotion.js';
import { advanceFreeWalk, freeWalk } from '../src/street/freeWalk.js';
import { swimView, breathSeconds, canLeaveBoat, swimFromBoat, swimLabel, startSwim } from '../src/street/swimming.js';
import { canReboard, hullClearance, island, landAt, launchIsland, marina, interactBoat, nearbyPort,
  onFootpath, ports, sailTo, seaLimit, waterLabel } from '../src/street/waterfront.js';
import { bayFloor, beachDistance, rockDistance } from '../src/street/bay.js';
import { lapLength, midX } from '../src/street/planet.js';
import { waterfrontView } from '../src/street/waterfrontCamera.js';
import { createBayWater } from '../src/street/bayWater.js';
import { createHabitat } from '../src/street/bayHabitat.js';
import { swimSound } from '../src/street/swimSound.js';
import { walkFrame } from '../src/street/streetScale.js';
import { pavementY } from '../src/street/plan.js';

const dt=1/60;
const near=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`);
function hold(run,seconds,...keys) {
  run.keys=new Set(keys);
  for(let i=0;i<Math.round(seconds/dt);i++) advanceFreeWalk(run,dt);
  return run.motion;
}
const cove=deep=>startSwim(landAt(freeWalk(),island),deep);

test('walk from Home to the end of the marina, swim, climb the pier and return to the same boat',()=>{
  const r=freeWalk();
  hold(r,21,'shift','d');
  assert.ok(r.swim && !r.boat.aboard);
  assert.ok(r.z>marina.z+9);
  assert.ok(!r.motion.footfall);
  hold(r,3.4,'shift','a');
  assert.equal(r.swim,null);
  assert.equal(nearbyPort(r),marina);
  interactBoat(r);
  assert.ok(r.boat.aboard);
});

for (const port of ports) test(port.name+' supports continuous entry and exit on both sides of the map seam',()=>{
  for (const lap of [-1,0,1]) {
    const r=landAt(freeWalk(port.x+lap*lapLength),port);
    const heading=r.yaw,x=r.distance,z=r.z;
    const entered=[];
    r.keys.add('s');
    let m=advanceFreeWalk(r,0);
    for(let i=0;i<4/dt;i++) {
      const old=m;
      m=advanceFreeWalk(r,dt);
      assert.ok(Math.hypot(m.x-old.x,m.y-old.y,m.z-old.z)<.16,'no teleport into water');
      if (m.water) entered.push(m.water.weight);
    }
    assert.ok(entered.some(n=>n>0 && n<1));
    assert.ok(r.swim && !r.swim.crossing);
    assert.equal(r.boat.moored,port);
    assert.equal(nearbyPort(r),undefined);
    near(r.yaw,heading);
    hold(r,4.85,'w');
    assert.equal(r.swim,null);
    assert.ok(onFootpath(r.distance,r.z));
    near(r.distance,x,.1);
    near(r.z,z,.4);
    assert.equal(nearbyPort(r),port);
    assert.equal(waterLabel(r),port.name);
  }
});

test('the private beach follows a sand shelf from deep water to wading and walking, and back',()=>{
  const r=cove(true);
  r.keys.add('w');
  const weights=[];
  let highest=-Infinity,shallow=false;
  for(let i=0;i<10/dt;i++) {
    const m=advanceFreeWalk(r,dt);
    if (!r.swim) break;
    const w=m.water;
    assert.ok(w.depth<=w.limit && w.depth>=0);
    if (w.weight<.25 && w.drop<0) shallow=true;
    assert.equal(m.footfall,false);
    weights.push(w.weight);
    highest=Math.max(w.drop,highest);
  }
  assert.equal(r.swim,null);
  assert.ok(shallow && highest>.26);
  assert.ok(weights.includes(1) && weights.includes(0));
  near(r.elevation,.38);
  assert.equal(r.boat.moored,island);
  hold(r,4.5,'s');
  near(r.motion.water.weight,1);
  assert.equal(r.motion.footfall,false);
  assert.ok(beachDistance(r.distance,r.z)>2);
});

test('swimming has acceleration, coast, fast strokes and equal diagonal displacement',()=>{
  const r=cove(),fast=cove(),diagonal=cove();
  const z=r.z;
  hold(r,.05,'s');
  assert.ok(r.motion.speed>0 && r.motion.speed<1);
  hold(r,1.95,'s');
  hold(diagonal,2,'s','d');
  hold(fast,2,'shift','s');
  near(r.motion.speed,1.56,.005);
  near(diagonal.motion.water.metres,r.motion.water.metres,.001);
  assert.ok(fast.z<r.z-1);
  assert.ok(fast.motion.water.stroke>r.motion.water.stroke);
  const before=r.z;
  hold(r,3);
  assert.ok(r.z<before && r.z>before-.5);
  near(r.motion.speed,0);
  near(r.motion.water.metres,z-r.z);
  const phase=r.motion.water.stroke;
  hold(r,1);
  assert.ok(r.motion.water.stroke>phase && !r.motion.footfall);
});

test('a dive holds trim, respects the bottom, surfaces with Space and restores air',()=>{
  const r=cove();
  hold(r,1.6,'c');
  const {depth}=r.swim;
  assert.ok(depth>2 && depth<3);
  hold(r,1);
  near(r.swim.depth,depth,.35);
  assert.ok(r.swim.air<breathSeconds);
  hold(r,3,'c');
  near(r.swim.depth,r.motion.water.limit);
  assert.ok(r.elevation>bayFloor(r.distance,r.z));
  assert.match(swimLabel(r),/deep/);
  hold(r,3,' ');
  near(r.swim.depth,0);
  hold(r,4);
  near(r.swim.air,breathSeconds);
  assert.ok(!r.swim.rising);
});

test('low air always completes an ascent, including with Dive held continuously',()=>{
  for(const fps of [15,30,60,120]) {
    const r=cove();
    Object.assign(r,{distance:90,z:109});
    r.keys.add('c');
    let deepest=0,lowest=breathSeconds;
    for(let i=0;i<fps*32;i++) {
      const {water:w}=advanceFreeWalk(r,1/fps);
      deepest=Math.max(deepest,w.depth);
      lowest=Math.min(lowest,w.air);
    }
    near(deepest,6);
    assert.ok(lowest>0 && lowest<6);
    near(r.swim.depth,0);
    near(r.swim.air,breathSeconds);
    hold(r,.1);
    hold(r,1,'c');
    assert.ok(r.swim.depth>1);
  }
});

test('clamber over the launch rocks, stop at solid objects and turn at the open sea limit',()=>{
  const r=cove();
  Object.assign(r,{z:launchIsland.z,distance:launchIsland.x+16,yaw:Math.PI});
  hold(r,6,'w');
  const d=rockDistance(r.distance,r.z);
  assert.ok(d<0 && d> -1 && r.elevation>.2 && !r.swim);
  hold(r,4,'s');
  assert.ok(r.swim && r.motion.water.weight===1);
  const dock=landAt(freeWalk(),marina,true);
  dock.yaw=Math.PI;
  hold(dock,6,'w');
  assert.equal(dock.swim,null);
  assert.ok(dock.distance>=-3.25);
  Object.assign(r,{z:seaLimit-1,distance:95,yaw:Math.PI/2});
  hold(r,3,'w');
  near(r.z,seaLimit,.03);
  assert.match(swimLabel(r),/limit/);
  hold(r,2,'s');
  assert.ok(r.z<seaLimit-2);
});

test('swimmer, seabed and shore distances agree across repeated laps',()=>{
  const r=cove();
  Object.assign(r,{distance:midX+lapLength/2-.7,z:105,yaw:0});
  hold(r,2,'w');
  assert.ok(r.distance>midX+lapLength/2);
  const f=walkFrame(r.distance-lapLength,r.z,r.elevation);
  near(r.motion.x,f.x);
  near(r.motion.y,pavementY+f.y);
  for (const x of [0,95,island.x-6,launchIsland.x,midX+lapLength/2]) for (const z of [51,73,81,96,115]) {
    near(bayFloor(x,z),bayFloor(x+lapLength,z));
    near(rockDistance(x,z),rockDistance(x-lapLength,z));
  }
});

test('there is no water shortcut through a solid wall or across the launch pad',()=>{
  const r=landAt(freeWalk(),island);
  Object.assign(r,{distance:island.x-6.2,z:island.z-4.5});
  hold(r,15,'w');
  assert.equal(r.swim,null);
  assert.ok(r.z<island.z+7);
  const p=landAt(freeWalk(),launchIsland);
  hold(p,15,'w');
  assert.equal(p.swim,null);
  assert.ok(p.z<launchIsland.z);
});

test('leave and reboard an anchored boat at any heading, including around the seam',()=>{
  for(let i=0;i<12;i++) {
    const r=landAt(freeWalk(),marina);
    interactBoat(r);
    assert.equal(canLeaveBoat(r),false);
    assert.equal(swimFromBoat(r),false);
    const b=r.boat,heading=i*Math.PI/6;
    const x=midX+lapLength/2+.36,z=87;
    Object.assign(b,{x,z,heading,slip:null,speed:0});
    advanceFreeWalk(r,dt);
    assert.ok(canLeaveBoat(r));
    assert.ok(swimFromBoat(r));
    hold(r,1);
    assert.ok(!b.aboard && !b.moored);
    assert.ok(hullClearance(b,r.distance,r.z)>.5);
    assert.ok(canReboard(r));
    // The initial shot must be clear. Looking directly away from the
    // hull should retract the camera before the gunwale crosses it.
    near(waterfrontView(r).back,swimView.boom*Math.cos(r.pitch));
    r.yaw=-b.heading;
    assert.ok(waterfrontView(r).back<1.1);
    hold(r,1.3,'c');
    assert.equal(canReboard(r),false);
    interactBoat(r);
    assert.ok(!b.aboard);
    hold(r,1.8,' ');
    hold(r,1.3,'w');
    assert.ok(!canReboard(r));
    hold(r,2.5,'s');
    assert.ok(hullClearance(b,r.distance,r.z)>=.51);
    assert.ok(canReboard(r));
    near(b.x,x);near(b.z,z);
    interactBoat(r);
    assert.ok(b.aboard && !r.swim && !b.slip);
    near(b.heading,heading);
    sailTo(r,marina);
    assert.ok(b.route);
    assert.ok(!canLeaveBoat(r));
  }
});

test('crawl alternates above-water wrists and flutter kicks without corrupting the walking skeleton',async()=>{
  const [body,clip]=await Promise.all([load('resident'),load('walk')]);
  const rig=createWalker(body.scene,clip.animations[0]);
  const floor=new Group(),actor=new Group();
  floor.add(actor);
  actor.add(rig.scene);
  const sample=createPlanetPose(rig,floor,actor);
  const at=name=>actor.worldToLocal(rig.scene.getObjectByName(name).getWorldPosition(new Vector3()));
  const normal=freeWalk();
  const base=advanceFreeWalk(normal,0);
  sample(base);
  const hand=at('LeftHand'),foot=at('RightFoot');
  const r=cove();
  for (let i=0;i<65;i++) {
    sample(advanceFreeWalk(r,1/30));
    assert.ok(at('LeftLeg').x>at('RightLeg').x+.19);
    assert.ok(at('head_end').y+r.elevation>.18);
  }
  r.yaw=Math.PI;
  r.keys.add('w');
  let left=0,right=0,flutter=false;
  for (let i=0;i<90;i++) {
    const m=advanceFreeWalk(r,1/30);
    sample(m);
    if(i<15) continue;
    const a=at('LeftHand').y+r.elevation,b=at('RightHand').y+r.elevation;
    if(a>.05 && b<0) left++;
    if(b>.05 && a<0) right++;
    if(Math.abs(at('LeftFoot').y-at('RightFoot').y)>.1) flutter=true;
    assert.ok(at('head_end').y+r.elevation>.09);
    assert.ok(at('LeftFoot').z<-.67);
    assert.ok(at('LeftArm').distanceTo(at('LeftForeArm'))<.28);
  }
  assert.ok(left>8 && right>8 && flutter);
  r.keys.add('c');
  for(let i=0;i<54;i++) sample(advanceFreeWalk(r,1/30));
  assert.ok(r.swim.depth>1);
  assert.ok(at('Head').y<at('Hips').y);
  sample(base);
  near(hand.distanceTo(at('LeftHand')),0,.01);
  near(foot.distanceTo(at('RightFoot')),0,.01);
  rig.dispose();
});

test('sand, eelgrass and shoals update in both seas and stay planted between tile crossings',()=>{
  const bay=createBayWater(),habitat=createHabitat(bay);
  const r=cove(true);
  r.underwater=true;
  for(const z of [66.5,-46.3]) {
    r.z=z;
    advanceFreeWalk(r,dt);
    const shifted=bay.update(r,1);
    assert.ok(shifted);
    habitat.update(r,shifted);
    assert.ok(habitat.roots.count>12);
    assert.ok(habitat.fish.count>0);
    for(const mesh of [habitat.roots,habitat.fish]) {
      assert.ok(mesh.count<=mesh.instanceMatrix.count);
      assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
    }
    const p=bay.bed.geometry.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    const matrices=habitat.roots.instanceMatrix.array.slice();
    const previous=habitat.roots.position.x;
    r.distance+=.012;
    advanceFreeWalk(r,dt);
    assert.equal(bay.update(r,.5),false);
    habitat.update(r,false);
    assert.deepEqual(habitat.roots.instanceMatrix.array,matrices);
    near(habitat.roots.position.x,previous-.012);
  }
  r.underwater=false;
  habitat.update(r,bay.update(r,0));
  assert.ok(!habitat.fish.visible && !bay.ceiling.visible);
  habitat.dispose();bay.dispose();
});

test('surface splashes and underwater wash follow stroke changes, ambient volume and mute',()=>{
  const levels=[],sounds=[];
  const update=swimSound({
    currentTime:0,
    createBuffer(n,frames) {
      const data=Array.from({length:n},()=>new Float32Array(frames));
      return {getChannelData:i=>data[i]};
    },
    createGain() {
      const gain={setTargetAtTime(value){this.value=value;}};
      levels.push(gain);
      return {gain,connect(){}};
    },
    createBufferSource:()=>({playbackRate:{},start(){sounds.push(this);},connect(){}}),
  });
  const w={stroke:0,effort:1,drop:-1.42,depth:0};
  update(w,.5);
  assert.ok(sounds[0].loop && levels[0].value>0);
  near(levels[1].value,0);
  const first=sounds.length;
  update({...w,stroke:.55},.5);
  assert.equal(sounds.length,first+1);
  update({...w,stroke:.67,depth:2},.5);
  assert.ok(levels[1].value>0);
  const wet=levels[1].value;
  update({...w,depth:2},.25);
  near(levels[1].value,wet/2);
  for(const sound of sounds) {
    const data=sound.buffer.getChannelData(0);
    assert.ok(data.every(Number.isFinite) && data.some(n=>Math.abs(n)>.001));
  }
  update(null,0);
  for (const gain of levels) near(gain.value,0);
});
