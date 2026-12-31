import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, PerspectiveCamera, Vector3 } from 'three';
import { freeWalk, advanceFreeWalk } from '../src/street/freeWalk.js';
import { advanceExperiment, epochs, newExperiment, predict, startTraining, testCount, testRobot } from '../src/street/labVision.js';
import { labSite, labPier, pathStart, shore } from '../src/street/piers.js';
import { board, bridgeEnd, bridgeHeight, desk, drone, labFloor, labFrame, labFlights, labLevels, labX, robot, steps } from '../src/street/labPlan.js';
import { advanceLab, flightTime, labInput, leaveDesk, nearLabAction, startLab } from '../src/street/labWork.js';
import { armState, baseZ, forearm, shoulder, surveyPose, tool, upperArm } from '../src/street/labKinematics.js';
import { labCamera } from '../src/street/labCamera.js';
import { labInterior } from '../src/street/labSound.js';
import { labBridge, labStructure } from '../src/street/labStructure.js';
import { lapLength } from '../src/street/planet.js';
import { furnitureFrame, walkFrame } from '../src/street/streetScale.js';
import { walkingHeight, landAt, nearbyPort, openWater } from '../src/street/waterfront.js';
import { load } from './street-test-rig.mjs';
import { createWalker } from '../src/street/walker.js';
import { createPlanetPose } from '../src/street/planetMotion.js';
import { createDeskPose, chairOffset } from '../src/street/officeActivity.js';

const [deck,upper,roof]=labLevels;
const start=room=>startLab(freeWalk(),room);
const near=(actual,want,tol=.0001)=>assert.ok(Math.abs(actual-want)<=tol,actual+' expected within '+tol+' of '+want);
const wait=(r,seconds)=>{for(let i=0;i<Math.round(seconds*60);i++) advanceFreeWalk(r,1/60);};
const place=(r,x,z,y)=>Object.assign(r,{distance:labSite.x+x,z:labSite.z+z,elevation:y});
function walk(r,axis,target,fast=false,dt=1/60) {
  target+=axis==='z'?labSite.z:r.distance-labX(r.distance);
  const s=Math.sign(target-r[axis]);
  r.yaw=axis==='z'?s*Math.PI/2:s===1?0:Math.PI;
  r.keys.add('w');
  if(fast)r.keys.add('shift');
  const levels=new Set();
  for(let i=0;i<3000 && (target-r[axis])*s>.001;i++){
    const v=r[axis];
    advanceFreeWalk(r,dt);
    assert.ok(!r.swim,'walk must stay dry');
    assert.notEqual(v,r[axis],'stuck at '+labX(r.distance)+', '+(r.z-labSite.z)+' aiming at '+target);
    if(r.motion.stairs) levels.add(r.elevation);
  }
  r.keys.clear();
  near(r[axis],target,2.6*dt);
  return levels;
}

test('the AI lab spans open water on piles and joins the same curved sidewalk',()=>{
  assert.ok(bridgeEnd>shore(labSite.x)+4);
  let last=0;
  for(let z=pathStart;z<=bridgeEnd+.3;z+=.043){
    const y=walkingHeight(labSite.x,z,last);
    assert.ok(y!=null);
    near(y,last,.021);
    last=y;
  }
  near(last,deck);
  const shapes=[];
  const tools=Object.fromEntries(['box','pad','metal','rod','tube','glow'].map(kind=>[kind,(...args)=>shapes.push(args)]));
  labStructure(tools);
  assert.ok(shapes.some(([x,y,z,w,h])=>y< -2 && w>.18 && h>5));
  assert.ok(shapes.some(([x,y,z,w,h,d])=>Math.abs(x-labFlights[0].x)<.1 && Math.abs(y+h/2-deck-.183)<.001));
  const bridge=labBridge(true);
  bridge.build(tools);
  for(const args of shapes) assert.ok(args.every(v=>typeof v==='string'||Number.isFinite(v)));
  for(const z of [pathStart,38,bridgeEnd]) {
    const y=labFloor(labSite.x,z),p=walkFrame(labSite.x,z,y);
    const v=new Vector3(0,y,0).applyMatrix4(bridge.transform(0,z)).applyMatrix4(furnitureFrame(labSite.x,labSite.z));
    near(v.y,p.y,.02);
    near(v.z,p.z,.02);
  }
  assert.ok(!openWater(labSite.x,labSite.z));
});

test('hold W from the street, sit down and walk back out at any longitude',()=>{
  for(const laps of [-2,0,1]){
    const r=start('street');
    r.distance+=laps*lapLength;
    r.keys.add('w');
    wait(r,27);
    assert.equal(nearLabAction(r),'desk');
    near(r.z,labSite.z+desk.z,.09);
    assert.equal(labInput(r,'e'),true);
    assert.equal(r.keys.size,0);
    wait(r,4.1);
    near(r.distance,labSite.x+laps*lapLength);
    near(r.z,labSite.z+desk.z);
    near(r.motion.heading,0);
    assert.ok(r.motion.deskTime>3);
    assert.equal(labInput(r,'v'),true);
    assert.ok(r.lab.seat.close);
    labInput(r,'w');
    wait(r,.6);
    near(r.z,labSite.z+desk.z);
    leaveDesk(r);
    wait(r,2.1);
    assert.equal(r.lab.seat,null);
    walk(r,'z',pathStart-1-labSite.z,true);
    near(r.elevation,0);
  }
});

test('the approach to the keyboard stays clear of chair, workstation and walls',()=>{
  const r=start('desk');
  let checked=0;
  for(let i=-14;i<=14;i++) for(let k=-19;k<=12;k++){
    place(r,i*.1,k*.1,deck);
    if(labFloor(r.distance,r.z,deck)==null || nearLabAction(r)!=='desk') continue;
    r.motion=undefined;
    r.lab=undefined;
    labInput(r,'e');
    for(let frame=0;frame<140;frame++){
      const m=advanceLab(r,.025,frame*.025);
      r.motion=m;
      assert.equal(labFloor(r.distance,r.z,deck),deck,'clipped from '+i+', '+k);
      if(m.deskTime>0) break;
    }
    near(labX(r.distance),0);
    near(r.z,labSite.z+desk.z);
    checked++;
  }
  assert.ok(checked>750);
  const a=start('desk');
  labInput(a,'e');
  wait(a,.34);
  leaveDesk(a);
  wait(a,.06);
  assert.ok(!a.lab.seat);
  assert.equal(a.elevation,deck);
});

test('both flights can be climbed and descended, with a clear return to the rear boat landing',()=>{
  for(const fast of [false,true]){
    const r=start('street');
    const travel=(axis,target)=>walk(r,axis,target,fast,fast?1/23:1/60);
    travel('z',-3.6);
    travel('distance',labFlights[0].x);
    assert.ok(travel('z',4).size>=steps);
    near(r.elevation,upper);
    travel('distance',labFlights[1].x);
    assert.ok(travel('z',-4.06).size>=steps);
    near(r.elevation,roof);
    travel('distance',-1.3);
    travel('z',drone.z);
    travel('distance',drone.x+1.13);
    assert.equal(nearLabAction(r),'drone');
    labInput(r,'e');
    assert.equal(nearLabAction(r),'flying');
    travel('distance',-1.3);
    assert.equal(r.lab.watch,null);
    travel('z',-4);
    travel('distance',labFlights[1].x);
    travel('z',4);
    near(r.elevation,upper);
    travel('distance',labFlights[0].x);
    travel('z',-3.63);
    near(r.elevation,deck);
    travel('distance',1.736);
    travel('z',3.315);
    travel('distance',0);
    travel('z',labPier.z-labSite.z+labPier.berthZ);
    near(r.elevation,.38);
    const docked=landAt(freeWalk(),labPier);
    assert.equal(nearbyPort(docked),labPier);
    walk(docked,'z',3.45);
    near(docked.elevation,deck);
  }
});

test('walk from the upper landing to the whiteboard, advance all pages and return',()=>{
  const r=place(start(),labFlights[0].x,4,upper);
  walk(r,'distance',.026);
  walk(r,'z',-1.173);
  walk(r,'distance',-1.24);
  assert.equal(nearLabAction(r),'board');
  for(const page of [1,2,0]) {labInput(r,'e');assert.equal(r.lab.page,page);}
  walk(r,'distance',.029);
  walk(r,'z',3.74);
  near(r.elevation,upper);
  for(const room of ['street','roof','desk','robot','meeting',null]){
    const spawn=start(room);
    assert.notEqual(walkingHeight(spawn.distance,spawn.z,spawn.elevation),null);
  }
});

test('walls, handrails and windows stop the walker on every floor, with no accidental swimming',()=>{
  for(const [x,z,y,yaw] of [[3,4.1,deck,Math.PI/2],[-6.03,4.3,upper,Math.PI/2],
    [-.31,-4.05,roof,-Math.PI/2],[9,0,deck,0],[0,-12,bridgeHeight(labSite.z-12),0]]){
    const r=place(start(),x,z,y);
    r.yaw=yaw;r.keys.add('w');r.keys.add('shift');
    wait(r,4);
    assert.ok(!r.swim);
    assert.equal(r.elevation,y);
    const limit=z===-12?1.42:x===9?9.78:5.14;
    assert.ok((yaw?Math.abs(r.z-labSite.z):Math.abs(labX(r.distance)))<limit);
  }
});

test('on the curved deck the resident sits with both wrists over the keys and feet down',async t=>{
  const [body,clip]=await Promise.all([load('resident'),load('walk')]);
  const rig=createWalker(body.scene,clip.animations[0]);
  t.after(()=>rig.dispose());
  const root=new Group(),floor=new Group(),actor=new Group();
  root.add(floor);floor.add(actor);actor.add(rig.scene);
  const sample=createPlanetPose(rig,floor,actor);
  const work=createDeskPose(rig.scene,actor);
  const skin=rig.scene.getObjectByProperty('isSkinnedMesh',true);
  const {skinIndex,skinWeight,position}=skin.geometry.attributes;
  const local=p=>actor.worldToLocal(p);
  const bone=name=>local(rig.scene.getObjectByName(name).getWorldPosition(new Vector3()));
  const fingers=['LeftHand','RightHand'].map(name=>{
    const index=skin.skeleton.bones.findIndex(b=>b.name===name),ids=[];
    for(let i=0;i<position.count;i++) for(let k=0;k<4;k++)
      if(skinIndex.getComponent(i,k)===index && skinWeight.getComponent(i,k)>.6) ids.push(i);
    return ids;
  });
  const r=start('desk');
  labInput(r,'e');
  wait(r,5.3);
  const presses=[0,0];
  for(let frame=0;frame<38;frame++){
    const m=advanceFreeWalk(r,1/30);
    sample(m);work(m.deskTime);
    const chair=chairOffset(m.deskTime);
    near(chair.seatZ,-.065);
    assert.ok(bone('LeftLeg').z-bone('Hips').z>.3);
    for(const side of ['LeftFoot','RightFoot']) assert.ok(bone(side).y<.156);
    for(const [hand,ids] of fingers.entries()) {
      const wrist=bone(hand?'RightHand':'LeftHand');
      const tips=ids.map(i=>local(skin.getVertexPosition(i,new Vector3()).applyMatrix4(skin.matrixWorld)))
        .filter(v=>v.z>wrist.z+.145);
      const {min,max}=new Box3().setFromPoints(tips);
      assert.ok(min.x>=-.105 && max.x<=.246 && min.z>.485 && max.z<.713);
      assert.ok(min.y>.833 && max.y<.9 && max.y-min.y<.05);
      if(min.y<.837) presses[hand]++;
    }
  }
  assert.ok(presses.every(n=>n>2));
  const frame=labFrame(r.distance,r.z,r.elevation);
  near(frame.x,r.motion.x);near(frame.z,r.motion.z);
});

test('keyboard and button actions label, train, test, stand up, resume and retrain',()=>{
  const r=start('desk');
  labInput(r,'e');
  const {job}=r.lab;
  labInput(r,'1');labInput(r,'e');
  assert.equal(job.phase,'label');
  labInput(r,'backspace');
  assert.equal(job.labels.length,0);
  for(const sample of job.examples) labInput(r,String(1+sample.kind));
  labInput(r,'e');
  wait(r,2);
  assert.ok(job.epoch>0 && job.epoch<epochs);
  wait(r,3);
  assert.equal(job.epoch,epochs);
  assert.equal(job.hits,testCount);
  assert.equal(job.phase,'ready');
  assert.ok(job.curve.at(-1)<job.curve[0]*.11);
  labInput(r,'e');
  wait(r,1.4);
  assert.equal(job.sorted,0);
  assert.equal(job.phase,'test');
  labInput(r,'v');
  assert.equal(r.lab.seat.watchDesk,true);
  labInput(r,'r');
  assert.equal(r.lab.job,job);
  leaveDesk(r);wait(r,12.4);
  assert.equal(r.lab.seat,null);
  assert.equal(job.phase,'done');
  assert.equal(job.correct,4);
  labInput(r,'e');wait(r,4);labInput(r,'r');
  assert.notEqual(r.lab.job,job);
  assert.equal(r.lab.job.labels.length,0);
  assert.equal(r.lab.job.round,1);
});

test('the image model learns pixel weights from labels, including deliberately wrong ones',()=>{
  for(const round of [0,1,2,3]) for(const mistakes of [0,1,4]) {
    const job=newExperiment(round);
    job.labels=job.examples.map((sample,i)=>sample.kind^Number(i<mistakes));
    for(const sample of job.examples) delete sample.kind;
    startTraining(job);
    advanceExperiment(job,6);
    if(mistakes===1) assert.ok(job.hits>0 && job.hits<testCount);
    else assert.equal(job.hits,mistakes?0:testCount);
    for(const t of job.tests) assert.ok(!job.examples.some(x=>x.image.every((v,i)=>v===t.image[i])));
    testRobot(job);
    for(const t of job.trials) assert.equal(t.bin,predict(job.model,t.image).bin);
    advanceExperiment(job,16);
    if(mistakes!==1) assert.equal(job.correct,mistakes?0:4);
  }
});

test('the vacuum cup meets every part and reaches the fourth slot of either bin',()=>{
  for(const bin of [0,1]){
    const job={phase:'test',trials:Array.from({length:4},()=>({bin}))};
    for(let i=0;i<400;i++){
      job.progress=i*.01;
      const p=armState(job);
      const d=upperArm*Math.cos(p.a)+forearm*Math.cos(p.b);
      assert.ok(p.reach<upperArm+forearm);
      near(d*Math.sin(p.yaw),p.x);
      near(baseZ+d*Math.cos(p.yaw),p.z);
      near(shoulder+upperArm*Math.sin(p.a)+forearm*Math.sin(p.b)-tool,p.y);
      if(p.grip) {
        const part=p.parts.at(-1);
        near(part.x,p.x);near(part.y,p.y);near(part.z,p.z);
      }
    }
    const parts=armState({...job,phase:'done'}).parts;
    assert.equal(parts.length,4);
    assert.ok(parts.every(p=>Math.sign(p.x)===(bin?-1:1)));
    assert.equal(new Set(parts.map(p=>[p.x,p.z].join(','))).size,4);
  }
});

test('the survey drone clears the rail and lands on its original pad',()=>{
  const r=start('roof');
  labInput(r,'e');
  for(let k=0;k<flightTime*30;k++){
    const p=surveyPose(k/30);
    if(Math.abs(p.x)>.92 || Math.abs(p.z)>.92) assert.ok(p.y>2.85);
    assert.ok(Number.isFinite(p.roll+p.pitch+p.spin+p.yaw));
    advanceFreeWalk(r,1/30);
  }
  advanceFreeWalk(r,.037);
  assert.equal(nearLabAction(r),'drone');
  const landed=surveyPose(r.lab.flight);
  near(landed.x,0);near(landed.y,0);near(landed.z,0);
  const b=start('robot');
  assert.equal(nearLabAction(b),'pick');
  assert.equal(b.distance,labSite.x+robot.x);
});

test('the close-up fits both monitors, whiteboard and bins across portrait and landscape widths',()=>{
  const r=start('desk'),a=start('meeting');
  labInput(r,'e');labInput(r,'v');
  wait(r,6);wait(a,.1);
  function inShot(run,pos,limits) {
    const origin=new Vector3(run.motion.x,run.motion.y,run.motion.z);
    run.motion={...run.motion,x:0,y:0,z:0};
    const camera=new PerspectiveCamera(),focus=new Vector3();
    const up=new Vector3(0,1,0),across=new Vector3(1,0,0),ahead=new Vector3(0,0,1);
    for(const aspect of [390/844,360/800,1,1.22,16/9]) {
      camera.aspect=aspect;
      camera.fov=aspect<1?70:56;
      labCamera(run,camera,focus,up,across,ahead,aspect);
      camera.lookAt(focus);camera.updateMatrixWorld();camera.updateProjectionMatrix();
      for(const [dx,dy,dz] of limits) {
        const v=new Vector3(...pos).add(new Vector3(dx,dy,dz)).project(camera);
        assert.ok(Math.abs(v.x)<1 && Math.abs(v.y)<1 && v.z>0 && v.z<1,
          'content outside frame with aspect '+aspect+' at '+v.toArray());
      }
    }
    Object.assign(run.motion,{x:origin.x,y:origin.y,z:origin.z});
  }
  const sides=[-1,1];
  inShot(r,[0,1.092,1.065],sides.flatMap(i=>sides.map(j=>[i*.67,j*.21,0])));
  r.lab.seat.sort=1;
  inShot(r,[robot.x,1,robot.z-desk.z],sides.flatMap(i=>sides.map(j=>[i*1.13,.05,j*.48])));
  inShot(a,[board.x-labX(a.distance),1.536,board.z-.136+labSite.z-a.z],
    sides.flatMap(i=>sides.map(j=>[i*1.72,j*.747,0])));
  a.keys.add('s');wait(a,.73);
  assert.equal(a.lab.boardMix,0);
});
test('indoor acoustics follow the building and release on the deck, bridge and roof',()=>{
  assert.equal(labInterior(start()),0);
  assert.equal(labInterior(start('roof')),0);
  assert.equal(labInterior(start('desk')),1);
  assert.equal(labInterior(start('meeting')),1);
  const r=place(start(),0,-5.075,deck);
  assert.ok(labInterior(r)>0 && labInterior(r)<1);
  r.distance+=lapLength;
  assert.ok(labInterior(r)>0 && labInterior(r)<1);
});

test('the part in the scanner matches the image on the monitor even when a label is wrong',()=>{
  const job=newExperiment();
  for(const {angle,kind} of job.examples){
    const [part]=armState(job).parts;
    assert.equal(part.kind,kind);
    assert.equal(part.angle,angle);
    near(part.y-.046,.072);
    job.labels.push(1-kind);
  }
  startTraining(job);
  assert.equal(armState(job).parts[0].kind,job.examples.at(-1).kind);
});
