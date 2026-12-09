import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { shootout, advanceKick } from '../src/components/loft/shootout.js';
import { goals, replayBlend, ballAt, playerAt } from '../src/components/loft/goalReplay.js';
import { players } from '../src/config/foosball.js';

test('shootout runs in order without folding or changing the six goal rotation', () => {
  assert.equal(goals.length, 6);
  assert.equal(advanceKick({ goal: goals[0], seconds: 100 }), false);
  const state = { goal: shootout[0] };
  assert.deepEqual(shootout.map(k => k.after), ['0–1','1–1','1–1','2–1','2–1','3–1','3–2','4–2']);
  for (const kick of shootout) {
    assert.equal(state.goal, kick);
    assert.equal(kick.team, kick.kick % 2 ? -1 : 1);
    state.seconds = kick.end - 1.36;
    assert.equal(advanceKick(state), false);
    state.seconds += .02;
    assert.equal(advanceKick(state), kick.kick < 8);
    if (kick.kick < 8) assert.equal(replayBlend(state.goal, state.seconds), 1);
  }
});

test('every kick has a run-up and only scored penalties reach the net', () => {
  for (const kick of shootout) {
    const i = players.findIndex(p => p.number === kick.scorer && p.side === kick.team);
    const strike = kick.touches[1][0];
    const at = t => ballAt(kick, t, new Vector3());
    assert.ok(playerAt(kick,i,strike,new Vector3()).distanceTo(at(strike)) < .05);
    const hit = at(kick.goalTime);
    const finish = at(kick.goalTime + .265);
    if (kick.result === 'SAVE') assert.ok(finish.x < hit.x && hit.x < .704);
    else if (kick.result === 'WIDE') assert.ok(Math.abs(hit.z) > .115);
    else assert.ok(finish.x > .711 && Math.abs(hit.z) < .092);
  }
});
