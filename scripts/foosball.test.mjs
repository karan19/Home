import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { players, rods, gripCenter, rodHeight } from '../src/config/foosball.js';
import { tableParts } from '../src/components/loft/foosballParts.js';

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
  const { shirts } = tableParts();
  const { uv } = shirts.attributes;
  for (let i = 0; i < uv.count; i++) {
    const cell = Math.floor(uv.getX(i) * 8) + Math.floor((1 - uv.getY(i)) * 4) * 8;
    assert.equal(cell, Math.floor(i * players.length / uv.count));
  }
});
