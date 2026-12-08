import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { AnimationMixer, Triangle, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BALL_RADIUS, JUGGLER, JUGGLE_SECONDS } from '../src/config/soccerJuggle.js';
import { BACK } from '../src/config/footprint.js';
import { OUTSIDE } from '../src/config/outsideCoordinates.js';
import { prepareJuggleClip, sampleJuggle } from '../src/components/character/juggleMotion.js';

async function loadPlayer() {
  // Omit texture decoding in Node while retaining the original skin and animation.
  const bytes = readFileSync('public' + JUGGLER.model);
  const length = bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.subarray(20, 20 + length));
  doc.materials = [{}];
  delete doc.images;
  delete doc.textures;
  bytes.write(JSON.stringify(doc).padEnd(length), 20, length);
  return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '');
}

test('each juggling arc clears the animated mesh and lands on the alternating shoe', async () => {
  const { scene, animations } = await loadPlayer();
  const clip = prepareJuggleClip(animations.find(a => a.name === 'SoccerJuggle'));
  assert.ok(Math.abs(clip.duration - JUGGLE_SECONDS) < .00001);
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(clip).play();
  const body = scene.getObjectByName('CompanionBody');
  const indices = body.geometry.index.array;
  const vertices = Array.from({ length: body.geometry.attributes.position.count }, () => new Vector3());
  const ball = new Vector3(), nearest = new Vector3(), triangle = new Triangle();
  const samplesPerTouch = 24;
  const rearEdge = OUTSIDE.yard.position[2] - OUTSIDE.yard.size[2] / 2;
  const sin = Math.sin(JUGGLER.heading), cos = Math.cos(JUGGLER.heading);
  const worldZ = p => JUGGLER.position[2] - sin * p.x + cos * p.z;
  assert.ok(JUGGLER.camera[2] < JUGGLER.position[2], 'preview looks from the backyard');
  for (let frame = 0; frame <= 6 * samplesPerTouch; frame++) {
    const seconds = JUGGLE_SECONDS * frame / (6 * samplesPerTouch);
    mixer.setTime(sampleJuggle(seconds, ball));
    scene.updateMatrixWorld(true);
    let floor = Infinity, minZ = worldZ(ball) - BALL_RADIUS, maxZ = worldZ(ball) + BALL_RADIUS;
    for (let i = 0; i < vertices.length; i++) {
      body.getVertexPosition(i, vertices[i]).applyMatrix4(body.matrixWorld);
      floor = Math.min(floor, vertices[i].y);
      const z = worldZ(vertices[i]);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    assert.ok(minZ > rearEdge && maxZ < BACK, 'player and ball must stay on the lawn behind the wall');
    // The source clip lifts both soles up to 7 mm during the weight transfer.
    assert.ok(floor >= .017 && floor < .026, 'planted sole must stay at the authored ground offset');

    // Check the actual skin instead of using the toe bones as shoe surfaces.
    let distanceSq = Infinity;
    for (let i = 0; i < indices.length; i += 3) {
      const a = vertices[indices[i]], b = vertices[indices[i + 1]], c = vertices[indices[i + 2]];
      if (Math.max(a.z, b.z, c.z) < ball.z - BALL_RADIUS - .01) continue;
      triangle.set(a, b, c).closestPointToPoint(ball, nearest);
      distanceSq = Math.min(distanceSq, nearest.distanceToSquared(ball));
    }
    const gap = Math.sqrt(distanceSq) - BALL_RADIUS;
    assert.ok(gap >= -.002, `ball intersects player at ${seconds}s by ${-gap}m`);
    if (frame % samplesPerTouch === 0) {
      const side = frame % (2 * samplesPerTouch) === 0 ? 'Right' : 'Left';
      const toe = scene.getObjectByName(side + 'ToeBase').getWorldPosition(nearest);
      assert.ok(ball.distanceTo(toe) < .21 && gap < .005, `missed ${side} shoe at ${seconds}s, gap ${gap}m`);
    }
  }
});
