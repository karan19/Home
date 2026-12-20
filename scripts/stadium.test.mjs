import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { goals } from '../src/components/loft/goalReplay.js';
import { players } from '../src/config/foosball.js';
import { stadiumPlayerAt, stadiumBallAt } from '../src/components/stadium/stadiumMotion.js';
import { seatView } from '../src/components/stadium/spectatorCamera.js';
import { runnerView } from "../src/components/stadium/runnerCamera.js";

test('stadium boots and headers meet the full-scale ball on every recorded touch', () => {
  const ball = new Vector3(), actor = new Vector3();
  for (const goal of goals) {
    for (const [time, shirt] of goal.touches) {
      if (!shirt) continue;
      const i = players.findIndex(p => p.side === goal.side && p.number === shirt);
      stadiumPlayerAt(goal,i,time,actor);
      stadiumBallAt(goal,time,ball);
      const gap = Math.hypot(actor.x-ball.x, actor.z-ball.z);
      assert.ok(ball.y > 1.5 ? gap < .23 : gap >= .5 && gap <= .7);
    }
    stadiumBallAt(goal,goal.goalTime,ball);
    assert.equal(ball.x,goal.side*52.5);
    assert.ok(Math.abs(ball.z) < 3.55 && ball.y < 2.33);
    for (let t = goal.goalTime; t < goal.end; t += .01) {
      stadiumBallAt(goal,t,ball);
      assert.ok(Math.abs(ball.x) >= 52.5 && Math.abs(ball.x) < 54.5);
      assert.ok(Math.abs(ball.z) < 3.55 && ball.y >= .109);
    }
  }
});

test('both seating levels track all goals without moving the spectator or cropping the ball', () => {
  const p = new Vector3();
  for (const aspect of [.45, 1, 16/9]) for (const tier of [0,1]) for (const goal of goals) {
    const camera = new PerspectiveCamera(30,aspect,.12,320);
    seatView(camera,goal,0,tier);
    const seat = camera.position.clone();
    for (let t = -.85; t < goal.end; t += .04) {
      seatView(camera,goal,t,tier);
      assert.ok(camera.position.equals(seat));
      camera.updateMatrixWorld();
      stadiumBallAt(goal,t,p).project(camera);
      assert.ok(Math.abs(p.x)<.85 && Math.abs(p.y)<.76 && p.z<1);
      if (goal.touches.length===5) for (const z of [-3.72,3.72]) {
        p.set(52.5*goal.side,2.5,z).project(camera);
        assert.ok(Math.abs(p.x)<.95 && Math.abs(p.y)<.76);
      }
    }
  }
});

test('Di María POV keeps the ball in frame through the pass, strike and finish', () => {
  const goal = goals.find(g => g.minute === 36);
  const point = new Vector3();
  for (const aspect of [9/19.5, 1, 16/9, 21/9]) {
    const camera = new PerspectiveCamera(72, aspect, .055, 320);
    for (let frame = 0; frame <= 600; frame++) {
      const t = frame / 50;
      runnerView(camera, goal, t, {yaw:0, pitch:0});
      camera.updateMatrixWorld();
      stadiumBallAt(goal,t,point).project(camera);
      if (t >= 9.5 && t <= 10.3) {
        const bar = new Vector3(52.5,2.44,0).project(camera);
        assert.ok(Math.abs(bar.x)<.95 && Math.abs(bar.y)<.65 && bar.z<1,
          'goal lost at '+t+' on aspect '+aspect);
      }
      assert.ok(Math.abs(point.x)<.85 && Math.abs(point.y)<.8 && point.z<1,
        'ball cropped at '+t+' on aspect '+aspect);
    }
  }
});

import { replays, replayById, nextReplay } from '../src/components/stadium/replays.js';

test('POV follows the active shooter through six goals and the complete shootout', () => {
  assert.equal(replays.length,14);
  assert.equal(replayById('11'),replayById('36'));
  assert.equal(nextReplay(replayById('118')),replayById('pk1'));
  assert.equal(replays.at(-1).goal.after,'4–2');
  for(const {goal,eyeIndex,id,strike} of replays){
    assert.equal(players[eyeIndex].side,goal.team??goal.side);
    assert.equal(players[eyeIndex].number,goal.scorer);
    for(const aspect of [.52,1,1.78]){
      const camera=new PerspectiveCamera(78,aspect,.055,320);
      for(let t=strike;t<=goal.goalTime+.02;t+=.02){
        runnerView(camera,goal,t,{yaw:0,pitch:0});
        camera.updateMatrixWorld();
        const b=stadiumBallAt(goal,t,new Vector3()).project(camera);
        assert.ok(Math.max(Math.abs(b.x),Math.abs(b.y),Math.abs(b.z))<1,id+' '+t);
      }
    }
  }
});

test('only successful shootout attempts enter the goal',()=>{
  for(const {goal,strike} of replays.slice(6)){
    const ball=new Vector3();
    assert.equal(stadiumBallAt(goal,strike,ball).x,41.5);
    stadiumBallAt(goal,goal.goalTime+.1,ball);
    if(goal.result==='WIDE') assert.ok(Math.abs(ball.z)>3.66);
    else if(goal.result==='SAVE') assert.ok(ball.x<52.5);
    else assert.ok(ball.x>52.5 && Math.abs(ball.z)<3.66 && ball.y<2.44);
  }
});
