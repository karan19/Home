import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, Vector3 } from 'three';
import { OUTSIDE } from '../src/config/outsideCoordinates.js';
import { DELIVERY_SECONDS, PAPER_SIZE, sampleMailFlight } from '../src/components/outside/mailFlight.js';

test('the whole sheet passes through the street-facing slot before disappearing', () => {
  const { slotWidth, slotHeight, depth } = OUTSIDE.mailbox;
  const paper = new Object3D();
  const [w, h] = PAPER_SIZE.map(size => size / 2);
  const corners = [[-w, -h], [w, -h], [w, h], [-w, h]];
  let inserted = false;
  for (let i = 0; i < DELIVERY_SECONDS * 120; i++) {
    sampleMailFlight(paper, i / 120);
    assert.ok(paper.visible);
    const points = corners.map(([x, y]) => paper.localToWorld(new Vector3(x, y, 0)));
    if (!points.some(p => p.z <= 0)) continue;
    inserted = true;
    for (const point of points) {
      assert.ok(Math.abs(point.x) < slotWidth / 2 && Math.abs(point.y) < slotHeight / 2);
      assert.ok(point.z > -depth);
    }
    if (i === DELIVERY_SECONDS * 120 - 1) assert.ok(points.every(p => p.z < 0));
  }
  assert.ok(inserted);
  sampleMailFlight(paper, DELIVERY_SECONDS);
  assert.equal(paper.visible, false);
});

test('the approach joins the slide without jumping and resets cleanly', () => {
  const paper = new Object3D();
  sampleMailFlight(paper, 8 - 1e-5);
  const before = paper.clone();
  sampleMailFlight(paper, 8);
  assert.ok(paper.position.distanceTo(before.position) < .00001);
  assert.ok(paper.quaternion.angleTo(before.quaternion) < .00001);
  sampleMailFlight(paper, 599);
  assert.equal(paper.visible, false);
  sampleMailFlight(paper, 0);
  assert.equal(paper.visible, true);
  assert.ok(paper.position.z > 4);
});
