import { MathUtils } from 'three';
import { OUTSIDE } from '../../config/outsideCoordinates.js';

export const PAPER_SIZE = [.21, .297];
export const DELIVERY_SECONDS = 11;
const approach = 8;
const clearance = PAPER_SIZE[1] / 2 + .06;
const inside = -OUTSIDE.mailbox.depth / 2;
const speed = (clearance - inside) / (DELIVERY_SECONDS - approach);

// Local to the slot: +Z points out toward the street. Finish tumbling before
// the leading edge reaches the door, then glide straight into the box.
export function sampleMailFlight(paper, seconds) {
  paper.visible = seconds >= 0 && seconds < DELIVERY_SECONDS;
  if (!paper.visible) return;
  if (seconds < approach) {
    const remaining = approach - seconds;
    const t = seconds / approach;
    const settle = 1 - MathUtils.smoothstep(t, .45, 1);
    const turn = 2 * Math.PI * (1 - (1 - t) ** 2);
    const height = 2.92 * (1 - MathUtils.smoothstep(t, 0, 1));
    paper.position.set(
      -6.1 * (1 - t) ** 2,
      height + .15 * Math.sin(2 * seconds) * settle,
      clearance + speed * remaining + .049 * remaining ** 2,
    );
    paper.rotation.set(
      turn * .75,
      turn,
      turn,
    );
  } else {
    paper.position.set(0, 0, clearance - speed * (seconds - approach));
    paper.rotation.set(-Math.PI / 2, 0, 0);
  }
}
