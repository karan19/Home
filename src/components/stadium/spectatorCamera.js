import { MathUtils, Vector3 } from 'three';
import { stadiumBallAt } from './stadiumBall.js';

const sample = new Vector3();
const weights = [1, 2, 3, 4, 3, 2, 1];

// A seated spectator can turn their head but never travels with the ball.
// Look ahead into the pass, smoothing both sides of a quick change of direction.
export function seatView(camera, goal, seconds, tier) {
  const upper = tier === 1;
  const counter = goal.minute === 36;
  const penalty = goal.touches.length === 5;
  const x = (counter ? 13 : 32) * goal.side;
  camera.position.set(x, upper ? 20 : 9.4, upper ? 57 : 45);
  let yaw = 0, pitch = 0;
  for (let n = 0; n < weights.length; n++) {
    stadiumBallAt(goal,seconds + (n-2)*.135,sample);
    // Hold the spot and both posts in frame. A pure ball-follow camera
    // would whip across the entire goalmouth during a sub-second penalty.
    if (penalty) {
      sample.x = .35 * sample.x + .65 * 46.6 * goal.side;
      sample.z *= .35;
    }
    const dx = sample.x-x, dz = camera.position.z-sample.z;
    // A little headroom keeps the far stand visible over the action.
    yaw += Math.atan2(dx,dz)*weights[n]/16;
    pitch += Math.atan2(camera.position.y-1.55,Math.hypot(dx,dz))*weights[n]/16;
  }
  const fov = MathUtils.clamp((upper ? 38 : 27) * Math.max(1, 1.08/camera.aspect), 25, 67);
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  camera.rotation.set(-pitch, -yaw, 0, 'YXZ');
}
