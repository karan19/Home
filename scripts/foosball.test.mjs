import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { players, rods, gripCenter, rodHeight } from '../src/config/foosball.js';
import { tableParts } from '../src/components/loft/foosballParts.js';
import { shirtAt } from '../src/components/loft/foosballFinish.js';
import { Vector3 } from 'three';
import { ballAt, playerAt, goals, goalPicker, foldTime, PITCH_Y, BALL_RADIUS, START, replayBlend, shaftScale } from '../src/components/loft/goalReplay.js';

test('the final uses both starting XIs in four rows per side', () => {
  for (const [team, numbers] of Object.entries({
    ARG: [3, 7, 9, 10, 11, 13, 19, 20, 23, 24, 26],
    FRA: [1, 4, 5, 7, 8, 9, 10, 11, 14, 18, 22],
  })) {
    const squad = players.filter(p => p.team === team);
    assert.deepEqual(squad.map(p => p.number).sort((a,b) => a - b), numbers);
    assert.deepEqual(squad.filter(p => p.keeper).map(p => p.number), [team === 'ARG' ? 23 : 1]);
    assert.deepEqual(rods.filter(r => r.side === squad[0].side).map(r => r.numbers.length)
      .sort(), [1, 2, 3, 5]);
  }
});

test('players clear each other and the rails, and the resident can reach both grips', () => {
  for (const player of players) {
    assert.ok(Math.abs(player.x) + .025 < .74 && Math.abs(player.z) + .04 < .395);
    for (const other of players) if (other !== player) {
      assert.ok(Math.hypot(player.x - other.x, player.z - other.z) > .08);
    }
  }
  for (const x of [-.244, .132]) assert.ok(rods.some(r => r.x === x && r.side === -1));
  assert.ok(gripCenter > .535 && gripCenter < .753);
  assert.ok(Math.abs(rodHeight + .025 - 1.015) < 1e-6);
});

test('the shared head stays lightweight and every jersey uses its own atlas cell', () => {
  const asset = readFileSync('public/models/loft-foosball/wooden-player.glb');
  const gltf = JSON.parse(asset.subarray(20, 20 + asset.readUInt32LE(12)));
  assert.ok(gltf.accessors[gltf.meshes[0].primitives[0].indices].count / 3 < 3000);
  const { shirts, figures } = tableParts();
  for (const geometry of [shirts, figures]) {
    const { skinIndex, skinWeight } = geometry.attributes;
    const seen = new Set();
    for (let i = 0; i < skinIndex.count; i++) {
      seen.add(skinIndex.getX(i));
      assert.equal(skinWeight.getX(i), 1);
    }
    assert.equal(seen.size, players.length);
  }
  const { uv } = shirts.attributes;
  for (let i = 0; i < uv.count; i++) {
    const cell = Math.floor(uv.getX(i) * 8) + Math.floor((1 - uv.getY(i)) * 4) * 8;
    assert.equal(cell, Math.floor(i * players.length / uv.count));
    assert.equal(cell, shirts.attributes.skinIndex.getX(i));
  }
});

test('a shuffled round shows each goal once and never repeats across rounds', () => {
  for (const random of [() => 0, () => .99999, Math.random]) {
    const pick = goalPicker(random);
    let previous;
    for (let round = 0; round < 30; round++) {
      const seen = new Set();
      for (let i = 0; i < goals.length; i++) {
        const current = pick();
        assert.notEqual(previous, current);
        seen.add(current);
        previous = current;
      }
      assert.deepEqual(seen, new Set(goals));
    }
  }
});

test('six match goals with the correct clock, score and shirts after substitutions', () => {
  const sequences = [
    [23, '0–0', '1–0', [10]],
    [36, '1–0', '2–0', [26, 20, 10, 10, 9, 20, 11]],
    [80, '2–0', '2–1', [10]],
    [81, '2–1', '2–2', [20, 14, 10, 26, 10]],
    [108, '2–2', '3–2', [22, 10, 24, 22, 10]],
    [118, '3–2', '3–3', [10]],
  ];
  assert.equal(goals.length, sequences.length);
  goals.forEach((goal, i) => {
    const { minute, clock, goalTime, side, before, after } = goal;
    assert.equal(Math.ceil((clock + goalTime) / 60), minute);
    const team = side === 1 ? 'ARG' : 'FRA';
    const shirts = goal.touches.filter(t => t[1]).map(([, number]) => shirtAt({ team, number }, minute));
    assert.deepEqual([minute, before, after, shirts], sequences[i]);
    for (const sign of [1, -1]) {
      const squad = players.filter(p => p.side === sign).map(p => shirtAt(p, minute));
      assert.equal(new Set(squad).size, 11);
    }
  });
});

for (const goal of goals) {
  test(goal.minute + '′ replay connects touches and scores in the right pocket', () => {
    const ball = new Vector3(), figure = new Vector3();
    for (const [seconds, number] of goal.touches) {
      if (!number) continue;
      const index = players.findIndex(p => p.side === goal.side && p.number === number);
      playerAt(goal, index, seconds, figure);
      ballAt(goal, seconds, ball);
      assert.ok(Math.hypot(ball.x - figure.x, ball.z - figure.z) < .041, 'missed shirt ' + number);
    }
    assert.ok(Math.abs(ballAt(goal, goal.goalTime, ball).x - .704 * goal.side) < 1e-6);
    assert.ok(ballAt(goal, goal.goalTime + .3, ball).x * goal.side > .74 + BALL_RADIUS);
    assert.ok(Math.abs(ball.z) + BALL_RADIUS < .109);
  });

  test(goal.minute + '′ replay clears rods, keeps figures apart and restores the table', () => {
    const points = players.map(() => new Vector3()), ball = new Vector3();
    for (const t of [START, goal.end]) {
      assert.equal(shaftScale(goal, t), 1);
      assert.equal(replayBlend(goal, t), 0);
    }
    for (let t = START; t < goal.end; t += .01) {
      if (replayBlend(goal, t) > 0) assert.equal(shaftScale(goal, t), 0);
      if (t < 0 || t > goal.goalTime + 1.8) continue;
      assert.equal(replayBlend(goal, t), 1);
      ballAt(goal, t, ball);
      assert.ok(ball.y >= PITCH_Y + BALL_RADIUS - 1e-8);
      for (let i = 0; i < players.length; i++) {
        const p = playerAt(goal, i, t, points[i]);
        assert.ok(Math.abs(p.x) < .71 && Math.abs(p.z) < .36);
        const keeperContact = players[i].keeper && players[i].side !== goal.side &&
          (goal.minute === 80 || goal.minute === 108) && t >= goal.diveStart;
        assert.ok(Math.hypot(ball.x - p.x, ball.z - p.z) > (keeperContact ? .026 : .034));
        for (let j = 0; j < i; j++) assert.ok(points[j].distanceTo(p) > .045);
      }
    }
  });
}

test('all 132 tracked runs cover the entire attack without teleporting', () => {
  for (const goal of goals) {
    assert.equal(goal.runs.length, 22);
    for (const run of goal.runs) {
      assert.equal(run[0][0], 0);
      assert.ok(run.at(-1)[0] >= goal.goalTime + 1);
      for (let i = 1; i < run.length; i++) {
        const [t, x, z] = run[i], [s, u, v] = run[i-1];
        assert.ok(run[i].every(Number.isFinite) && t > s);
        const distance = Math.hypot((x-u)*.704/60, (z-v)*.009);
        assert.ok(distance < .22 * (t-s), 'tracking jump at ' + goal.minute + '′, ' + t);
      }
    }
  }
});

test('the counterattack runner keeps going forward through both broadcast cuts', () => {
  const goal = goals.find(g => g.minute === 36);
  const winger = players.findIndex(p => p.team === 'ARG' && p.number === 11);
  const point = new Vector3();
  let previous = -Infinity;
  for (let t = 3; t < 9.75; t += .05) {
    const { x } = playerAt(goal, winger, t, point);
    assert.ok(x >= previous);
    previous = x;
  }
});

test('extra-time keepers defend the correct ends after tracking IDs switch', () => {
  for (const goal of goals.filter(g => g.minute > 90)) {
    for (const [i, p] of players.entries()) {
      if (!p.keeper) continue;
      const point = playerAt(goal, i, goal.goalTime, new Vector3());
      assert.ok(point.x * p.side < -.3);
    }
  }
});

test('the first handle slides without detaching from the bearing or touching the next grip', () => {
  const parts = tableParts();
  const { handle } = parts;
  handle.computeBoundingBox();
  const { min, max } = handle.boundingBox;
  assert.equal(rods[0].side, 1);
  assert.ok(rods[0].x + max.x < rods[1].x - .025);
  assert.ok(gripCenter + .046 + min.z < .45);
  assert.ok(gripCenter + min.z > .39);
  assert.ok(gripCenter + max.z > .75);
  Object.values(parts).forEach(part => part.dispose());
});

test('switching off at any point reverses the formation without jumping to the goal', () => {
  for (const goal of goals) {
    for (let t=START; t<goal.end; t+=.025) {
      const close = foldTime(goal, t);
      assert.ok(Math.abs(replayBlend(goal,t) - replayBlend(goal,close)) < 1e-8);
      assert.ok(Math.abs(shaftScale(goal,t) - shaftScale(goal,close)) < 1e-8);
      assert.ok(close >= goal.end-1.35 && close <= goal.end);
      assert.ok(replayBlend(goal, close+.05) <= replayBlend(goal, close));
      assert.ok(shaftScale(goal, close+.05) >= shaftScale(goal, close));
    }
  }
});
