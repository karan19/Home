import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {PerspectiveCamera,Vector3} from 'three';
import {players} from '../src/config/foosball.js';
import {quarterReplays,quarterGoals,quarterKicks,quarterShirt} from '../src/components/stadium/quarter.js';
import {replayById,replayFor,nextReplay} from '../src/components/stadium/replays.js';
import {stadiumBallAt,stadiumPlayerAt} from '../src/components/stadium/stadiumMotion.js';
import {runnerView} from '../src/components/stadium/runnerCamera.js';
import {tableMotion} from '../src/components/loft/tableMotion.js';

test('Netherlands match has four goals, ten kicks, two angles on each save and the winning score',()=>{
  assert.deepEqual(quarterGoals.map(r=>r.goal.after),['1–0','2–0','2–1','2–2']);
  assert.equal(quarterKicks.length,10);
  assert.equal(quarterKicks.at(-1).goal.after,'4–3');
  assert.equal(quarterReplays.length,20);
  for(const r of quarterReplays){
    assert.equal(replayById(r.id),r);
    assert.equal(replayFor(r.goal),r);
    assert.equal(quarterShirt(players[r.eyeIndex],r.goal.minute),r.number);
    if(r.audio)assert.ok(existsSync('public'+r.audio));
    assert.ok(nextReplay(r).goal.quarter);
    const {goal:g}=r;
    const p=stadiumBallAt(g,g.goalTime+.14,new Vector3());
    if(g.scored)assert.ok(Math.abs(p.x)>52.5 && Math.abs(p.z)<3.66,r.id);
    if(g.result==='WIDE')assert.ok(Math.abs(p.z)>3.66);
    if(g.result==='SAVE'||g.result==='POST')assert.ok(Math.abs(p.x)<52.5);
  }
});
test('all 22 players and the ball stay finite in both table and stadium space',()=>{
  const p=new Vector3();
  for(const {goal:g} of quarterReplays){
    for(let t=-.1;t<g.end;t+=.07){
      for(const sample of [stadiumBallAt,tableMotion.ballAt])assert.ok(Number.isFinite(sample(g,t,p).length()));
      for(const sample of [stadiumPlayerAt,tableMotion.playerAt]){
        players.forEach((_,i)=>assert.ok(Number.isFinite(sample(g,i,t,p).length()),g.id));
      }
    }
  }
});
test('Netherlands POV keeps the finish on screen on portrait and landscape displays',()=>{
  const camera=new PerspectiveCamera(), b=new Vector3();
  for(const {goal:g,strike,id} of quarterReplays){
    for(const aspect of [.48,1,1.78]){
      camera.aspect=aspect;
      camera.updateProjectionMatrix();
      for(let t=strike;t<g.goalTime+.025;t+=.02){
        runnerView(camera,g,t,{yaw:0,pitch:0});
        camera.updateMatrixWorld();
        stadiumBallAt(g,t,b).project(camera);
        assert.ok(Math.max(Math.abs(b.x),Math.abs(b.y),Math.abs(b.z))<1,id+' '+aspect+' '+t+' '+b.toArray());
      }
    }
  }
});

import {makeDrivers} from '../src/components/stadium/playerDrivers.js';
import {createMotion} from '../src/components/stadium/athleteMotion.js';
test('quarter-final finish contact at both scales',()=>{
  for(const motion of [tableMotion,undefined]){
    const squad=makeDrivers(),animate=createMotion(motion);
    const shadows={setMatrixAt(){},instanceMatrix:{}};
    for(const {goal:g,strike,eyeIndex,id} of quarterReplays.slice(0,16)){
      for(let frame=15;frame>=0;frame--)animate(squad,shadows,g,strike-frame/60);
      const rig=squad.rigs[eyeIndex], p=new Vector3();
      const b=(motion?.ballAt??stadiumBallAt)(g,strike,new Vector3());
      const gap=g.header?p.set(0,.132,.11).applyMatrix4(rig.head.matrixWorld).distanceTo(b):
        Math.min(...rig.limbs.map(l=>p.set(0,-.022,.175).applyMatrix4(l.foot.matrixWorld).distanceTo(b)));
      assert.ok(gap<(motion ? .195 : .153),id+" contact gap "+gap);
    }
  }
});
