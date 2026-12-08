import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Object3D, Triangle, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BALL_RADIUS, JUGGLER, PASS_SECONDS } from '../src/config/soccerJuggle.js';
import { COOKING_RESIDENT } from '../src/config/cookingResident.js';
import { BACK } from '../src/config/footprint.js';
import { OUTSIDE } from '../src/config/outsideCoordinates.js';
import { IMPACT_SECONDS, rigPasser, samplePass } from '../src/components/character/juggleMotion.js';

async function loadPlayer() {
  // Omit texture decoding in Node, retaining the resident's original geometry.
  const bytes = readFileSync('public' + JUGGLER.model);
  const length = bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.subarray(20, 20 + length));
  doc.materials = [{}];
  delete doc.images;
  delete doc.textures;
  bytes.write(JSON.stringify(doc).padEnd(length), 20, length);
  return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '');
}

test('both ground passes roll without slipping and rebound from the rear wall', () => {
  const ball = new Object3D();
  const lawn = OUTSIDE.yard.position[1] + OUTSIDE.yard.size[1] / 2;
  assert.equal(JUGGLER.heading, 0);
  const at = time => {
    samplePass(time, ball);
    return ball.position.clone();
  };
  for (const start of [0, PASS_SECONDS]) {
    const hit = start + IMPACT_SECONDS;
    const impact = at(hit);
    assert.ok(Math.abs(JUGGLER.position[2] + impact.z + BALL_RADIUS - BACK) < 1e-8);
    const inbound = impact.z - at(hit - .01).z;
    const outbound = impact.z - at(hit + .01).z;
    assert.ok(inbound > outbound && outbound > 0);
    assert.ok(Math.abs(at(start).x - at(start + PASS_SECONDS).x) > .15, 'return must change feet');

    // Split exactly at the bounce so no spin sample straddles a direction change.
    for (const [from, to] of [[start, hit], [hit, start + PASS_SECONDS]]) {
      let previous = at(from);
      const rotation = ball.quaternion.clone();
      for (let i = 1; i <= 100; i++) {
        const t = from + (to - from) * i / 100;
        const point = at(t);
        assert.ok(Math.abs(JUGGLER.position[1] + point.y - BALL_RADIUS - lawn) < 1e-8);
        assert.ok(from === start ? point.z > previous.z : point.z < previous.z);
        assert.ok(point.z <= impact.z + 1e-8);
        const spin = rotation.angleTo(ball.quaternion);
        assert.ok(Math.abs(spin * BALL_RADIUS - point.distanceTo(previous)) < 1e-5, 'ball slipped at ' + t);
        rotation.copy(ball.quaternion);
        assert.ok(at(t + 2 * PASS_SECONDS).distanceTo(point) < 1e-8, 'pass loop drifted');
        previous = point;
      }
    }
  }
});

// The two feet have different resting angles. Locate contact in the original
// mesh's ankle-to-toe coordinates, independent of the animated skeleton.
function checkInsidePass(kicking, original, vertices, contact) {
  const side = kicking === 0 ? -1 : 1;
  const ankle = side < 0 ? new Vector3(-.20, 0, -.09) : new Vector3(.10, 0, -.16);
  const axis = (side < 0 ? new Vector3(-.02, 0, .18) : new Vector3(.10, 0, .16)).normalize();
  const medial = new Vector3(-side * axis.z, 0, side * axis.x);
  const offset = contact.clone().sub(ankle);
  const along = offset.dot(axis);
  assert.ok(along > .03 && along < .136, 'contact must be on the midfoot, measured ' + along);
  assert.ok(offset.dot(medial) > .008, 'contact must be on the inside of the foot');

  const heel = new Vector3(), toes = new Vector3(), point = new Vector3();
  let heels = 0, tips = 0;
  for (let i = 0; i < original.count; i++) {
    if (original.getX(i) * side <= 0 || original.getY(i) > .065) continue;
    const depth = point.fromBufferAttribute(original, i).sub(ankle).dot(axis);
    if (depth < -.02) { heel.add(vertices[i]); heels++; }
    if (depth > .15) { toes.add(vertices[i]); tips++; }
  }
  const direction = toes.divideScalar(tips).sub(heel.divideScalar(heels)).normalize();
  assert.ok(side * direction.x > .77, 'foot must open outward before contact');
}

test('the resident steps into alternating inside-foot passes with a planted supporting foot', async () => {
  assert.equal(JUGGLER.model, COOKING_RESIDENT.model);
  const { scene } = await loadPlayer();
  const source = scene.children[0];
  const { body, pose } = rigPasser(source);
  assert.notEqual(body.geometry, source.geometry);
  assert.equal(source.geometry.attributes.skinWeight, undefined);
  const indices = body.geometry.index.array;
  const original = source.geometry.attributes.position;
  const vertices = Array.from({ length: original.count }, () => new Vector3());
  const ball = new Object3D(), nearest = new Vector3(), triangle = new Triangle();
  const rearEdge = OUTSIDE.yard.position[2] - OUTSIDE.yard.size[2] / 2;
  const frames = 75;
  const foot = i => original.getX(i) < 0 ? 0 : 1;
  const plants = new Map();
  const head = vertices.findIndex((_, i) => original.getY(i) > 1.5);
  const headAtStrike = [];
  let backswing;
  // Include the 50 ms before and after each strike, including the loop seam.
  for (let frame = -3; frame <= 2 * frames + 3; frame++) {
    const seconds = PASS_SECONDS * (frame + 2 * frames) / frames;
    pose(samplePass(seconds, ball));
    body.updateMatrixWorld(true);
    const strike = Math.round(frame / frames);
    const offset = frame - strike * frames;
    const kicking = strike % 2;
    let floor = Infinity, support = Infinity, toe = -Infinity;
    for (let i = 0; i < vertices.length; i++) {
      const v = body.getVertexPosition(i, vertices[i]);
      floor = Math.min(floor, v.y);
      assert.ok(JUGGLER.position[2] + v.z > rearEdge && JUGGLER.position[2] + v.z < BACK);
      if (original.getY(i) >= .065 || Math.abs(offset) > 3) continue;
      if (foot(i) === kicking) {
        toe = Math.max(toe, v.z);
      } else {
        support = Math.min(support, v.y);
        if (offset === -3) plants.set(i, v.clone());
        assert.ok(v.distanceTo(plants.get(i)) < .002, 'supporting foot slid at ' + seconds);
      }
    }
    assert.ok(Math.abs(floor) < .001, 'one foot must stay grounded at ' + seconds);
    if (Math.abs(offset) <= 3) assert.ok(Math.abs(support) < .001, 'supporting foot lifted');
    if (offset === -3) backswing = toe;
    if (offset === 3) assert.ok(toe - backswing > .12, 'foot must swing through the ball');

    let gap = Infinity, closestFace;
    for (let i = 0; i < indices.length; i += 3) {
      const a = vertices[indices[i]], b = vertices[indices[i + 1]], c = vertices[indices[i + 2]];
      if (Math.min(a.y, b.y, c.y) > 2 * BALL_RADIUS + .01) continue;
      triangle.set(a, b, c).closestPointToPoint(ball.position, nearest);
      const distance = nearest.distanceTo(ball.position) - BALL_RADIUS;
      if (distance < gap) {
        gap = distance;
        closestFace = i;
      }
    }
    assert.ok(gap >= -.001, 'ball intersects resident at ' + seconds);
    if (offset === 0) {
      assert.ok(gap < .002, 'missed the foot by ' + gap);
      assert.equal(foot(indices[closestFace]), kicking, 'expected right, left, right strikes');
      const contact = new Vector3();
      for (let j = 0; j < 3; j++) {
        contact.add(nearest.fromBufferAttribute(original, indices[closestFace + j]));
      }
      checkInsidePass(kicking, original, vertices, contact.divideScalar(3));
      headAtStrike.push(vertices[head].clone());
    }
  }
  assert.ok(headAtStrike[0].distanceTo(headAtStrike[1]) > .03, 'shift weight into each return');
  assert.ok(headAtStrike[0].distanceTo(headAtStrike[2]) < 1e-6, 'resident pose must loop');
});
