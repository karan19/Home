import { MathUtils, Vector3 } from 'three';

const smooth = MathUtils.smoothstep;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const waist = new Vector3(-.04, .83, -.08);
const rightElbow = new Vector3(-.205, 1.047, -.007);
const leftElbow = new Vector3(.157, 1.04, -.13);

// The existing Meshy residents are static. Rotate the sleeve and hand together
// with a soft transition at the cuff/elbow. Keep the head rigid and the feet fixed.
export function poseHoodie(geometry, pose) {
  const { position, normal } = geometry.attributes;
  const p = new Vector3(), n = new Vector3();
  function turn(joint, axis, angle) {
    if (!angle) return;
    p.sub(joint).applyAxisAngle(axis, angle).add(joint);
    n.applyAxisAngle(axis, angle);
  }
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i);
    const { x, y, z } = p;
    // The kitchen resident's torso is already turned toward the right hand.
    // Weight along the two forearms, clear of the hoodie and trouser seams.
    const arm = smooth(y, .85, .905) * (1 - smooth(y, 1.09, 1.19));
    const right = arm * smooth(z, .048, .149) * (1 - smooth(x, .035, .15));
    const left = arm * smooth(x, .123, .198) * smooth(z, -.125, .028);
    if (pose === 'passing') {
      // Relax the hands away from the hob and out to the sides for balance.
      turn(rightElbow, Y, -.58 * right);
      turn(rightElbow, X, .59 * right);
      turn(leftElbow, Y, .32 * left);
      turn(leftElbow, X, .42 * left);
    } else if (pose === 'feeding') {
      // Lift the food with the right forearm. The head, neck and hood remain
      // exactly as authored, with the resting hand clear of the front glass.
      turn(rightElbow, X, -.82 * right);
      turn(leftElbow, X, .27 * left);
    } else if (pose === 'foosball') {
      turn(rightElbow, Y, -.34 * right);
      turn(rightElbow, X, -.13 * right);
      turn(leftElbow, X, -.18 * left);
      turn(waist, X, .125 * smooth(y, .78, .98));
    } else if (pose === 'sketching') {
      turn(rightElbow, X, -.615 * right);
      turn(leftElbow, X, -.485 * left);
      turn(waist, X, .28 * smooth(y, .77, .99));
    } else if (pose === 'phone') {
      turn(rightElbow, X, -.82 * right);
      turn(leftElbow, Y, -.55 * left);
      turn(leftElbow, X, -.83 * left);
    }
    position.setXYZ(i, p.x, p.y, p.z);
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  position.needsUpdate = normal.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}
