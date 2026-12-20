import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { buildTableTier } from '../src/components/loft/tableBowl.js';
import { makeSupporters } from '../src/components/loft/tableSupporters.js';
import { frameTable, DECK_LIFT, goals, PITCH_Y, replayBlend, shaftScale, START, stadiumStage } from '../src/components/loft/goalReplay.js';

const tiers = [0, 1].map(buildTableTier);
const deck = PITCH_Y + DECK_LIFT;

test('two tiers surround the pitch, leaving the goals and all four touchline corners clear', () => {
  for (const {seats, shell} of tiers) {
    assert.ok(seats.length > 1000);
    assert.ok(shell.attributes.position.array.every(Number.isFinite));
    assert.ok(seats.every(({x,z}) => Math.abs(x) > .74 || Math.abs(z) > .395));
    assert.ok(seats.every(({x,z}) => Math.abs(z) > .115 || Math.abs(x) > .85));
    assert.ok(seats.some(p => p.x > .86) && seats.some(p => p.x < -.86));
    assert.ok(seats.some(p => p.z > .43) && seats.some(p => p.z < -.43));
    const fans = makeSupporters(seats);
    assert.equal(fans.object.count, seats.length);
    assert.ok(fans.object.instanceMatrix.array.every(Number.isFinite));
    fans.update(3.5, 1, -1);
    assert.equal(fans.object.material.uniforms.excitement.value, 1);
    assert.equal(fans.object.material.uniforms.side.value, -1);
    fans.dispose();
  }
});

test('the table rises after rod retraction and folds up in reverse for every goal', () => {
  for (const goal of goals) {
    for (let time=START; time<goal.end; time+=.01) {
      const blend = replayBlend(goal, time);
      const [lift, lower, upper, score] = ['lift','lower','upper','scoreboard'].map(stage => stadiumStage(blend, stage));
      assert.ok(lift >= lower && lower >= upper && upper >= score);
      if (lower > 0) assert.ok(PITCH_Y + lift * DECK_LIFT > 1.096);
      if (lift > 0) assert.equal(shaftScale(goal, time), 0);
      if (time >= 0 && time <= goal.goalTime + 1.8) assert.equal(score, 1);
    }
    assert.equal(stadiumStage(replayBlend(goal, goal.end),'lift'),0);
  }
});

test('the elevated pitch and stadium fit the camera below the ceiling on portrait and landscape screens', () => {
  const origin = new Vector3(.45, 6, -.23);
  const controls = {target:new Vector3(), update(){}};
  const point = new Vector3();
  for (const aspect of [.43,.75,1,1.3,1.54,16/9,2.16]) {
    const camera = new PerspectiveCamera(50, aspect, .1, 1000);
    frameTable(camera, controls, origin, true);
    camera.updateMatrixWorld();
    assert.ok(camera.position.y < 8.9);
    for (const {shell, seats} of tiers) {
      const position = shell.attributes.position;
      for (let i=0; i<position.count; i++) {
        point.fromBufferAttribute(position, i).add(origin);
        point.y += deck;
        point.project(camera);
        assert.ok(Math.abs(point.x) < .96 && Math.abs(point.y) < .83);
      }
      for (const {x,y,z} of seats) {
        if (z <= .36 || Math.abs(x) > .704) continue;
        const sightline = (camera.position.y-origin.y-deck) * (z-.36)/(camera.position.z-origin.z-.36);
        assert.ok(sightline > y+.05, 'spectator obscures the near sideline');
      }
    }
    frameTable(camera, controls, origin);
    assert.equal(camera.zoom, 1);
  }
});

test('the match lens keeps both goal lines and the score visible',()=>{
  const controls={target:new Vector3(),update(){}};
  for(const aspect of [.43,.75,1,1.54,16/9,2.16]){
    const camera=new PerspectiveCamera(50,aspect,.1,1000);
    frameTable(camera,controls,new Vector3(),true,true);
    camera.updateMatrixWorld();
    for(const x of [-.735,.735])for(const z of [-.36,.36]){
      const p=new Vector3(x,deck,z).project(camera);
      assert.ok(Math.abs(p.x)<.97 && Math.abs(p.y)<.94);
    }
    const score=new Vector3(.46,deck+.38,-.72).project(camera);
    assert.ok(Math.abs(score.x)<.97 && score.y<.96);
  }
});
