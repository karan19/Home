import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { goals } from '../src/components/loft/goalReplay.js';
import { players } from '../src/config/foosball.js';
import { stadiumPlayerAt, stadiumBallAt } from '../src/components/stadium/stadiumMotion.js';
import { seatView } from '../src/components/stadium/spectatorCamera.js';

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
