import {
  Bone, Euler, Float32BufferAttribute, InterpolateSmooth, MathUtils, Quaternion,
  Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3, VectorKeyframeTrack,
} from 'three';
import { BALL_RADIUS, PASS_SECONDS, WALL_CONTACT_Z } from '../../config/soccerJuggle.js';
import { poseHoodie } from './hoodiePoses.js';
import { solveLimb } from './residentIK.js';

const cycle = 2 * PASS_SECONDS;
const centerX = -.05;
const strikeZ = .36;
const reach = .28;
const stanceZ = -.09;
const smooth = MathUtils.smoothstep;

// Seconds either side of contact, ankle advance, lift and toe pitch. Keep
// velocity through the strike, then ease the foot down for the next step.
function createSwing(contactAdvance) {
  return new VectorKeyframeTrack('swing', [-.32, -.20, -.10, 0, .11, .23, .34], [
    0, 0, 0,
    -.115, .082, .04,
    .048, .064, -.09,
    contactAdvance, .065, -.10,
    .422, .133, -.12,
    .202, .085, -.07,
    0, 0, 0,
  ], InterpolateSmooth).createInterpolant();
}

// Both legs use the same timing half a cycle apart. The authored left foot
// already points outwards. These offsets put the inside arch of each foot
// against the ball at its equator, with the toes slightly raised.
function legMotion(body, hip, knee, ankle, side) {
  const right = side < 0;
  const stanceYaw = right ? .04 : -.28;
  const strikeYaw = right ? -1.34 : .90;
  const strikeX = centerX + side * (reach - (right ? .05 : .07));
  const motion = createSwing(strikeZ - stanceZ - (right ? .1502 : .1504));
  const target = new Vector3(), pole = new Vector3(), rotation = new Euler();
  const foot = new Quaternion(), twist = new Quaternion();
  const thighAxis = knee.position.clone().normalize();
  const shinAxis = ankle.position.clone().normalize();

  return time => {
    const dt = time > cycle / 2 ? time - cycle : time;
    const [advance, lift, pitch] = motion.evaluate(dt);
    const kicking = smooth(dt, -.32, -.10) * (1 - smooth(dt, .12, .34));
    // Bring the support foot in under the hips, plant, then step back out
    // toward the returning ball. Only change a foot's position off the turf.
    const step = smooth(time, .65, .92) - smooth(time, PASS_SECONDS + .36, PASS_SECONDS + .62);
    const x = centerX + side * (.21 - .16 * step);
    const height = .056 * Math.sin(Math.PI * step);
    // Step up beside the ball and sweep the kicking leg toward the pass.
    const sweep = .048 * Math.sin(Math.PI * MathUtils.clamp(dt / .26, -.5, .5));
    target.set(MathUtils.lerp(x, strikeX - side * sweep, kicking),
      .09 + Math.max(0, lift) + height, stanceZ + .135 * step + advance);
    pole.set(target.x + side * (.07 + .55 * kicking), .43, .68 - .32 * kicking);
    hip.quaternion.identity();
    knee.quaternion.identity();
    solveLimb(hip, knee, ankle, body.localToWorld(target), body.localToWorld(pole));
    // Open from the hip. Twist around the long axes without moving the
    // solved knee or ankle, then hold the foot square through contact.
    const opening = (strikeYaw - stanceYaw) * kicking;
    twist.setFromAxisAngle(thighAxis, -.56 * opening);
    hip.quaternion.multiply(twist);
    knee.quaternion.premultiply(twist.invert());
    knee.quaternion.multiply(twist.setFromAxisAngle(shinAxis, -.82 * opening));
    rotation.set(pitch, MathUtils.lerp(stanceYaw, strikeYaw, kicking), 0, 'YXZ');
    foot.setFromEuler(rotation);
    ankle.quaternion.multiplyQuaternions(hip.quaternion, knee.quaternion).invert().multiply(foot);
  };
}

// Local joint centres measured on the standing hoodie resident. Keep the
// face and hood on one rigid bone, and only skin a private geometry copy.
export function rigPasser(source) {
  const geometry = source.geometry.clone();
  poseHoodie(geometry, 'passing');
  const body = new SkinnedMesh(geometry, source.material.clone());
  const bones = [];
  function joint(parent, x, y, z) {
    const bone = new Bone();
    parent.worldToLocal(bone.position.set(x, y, z));
    parent.add(bone);
    bones.push(bone);
    return bone;
  }
  const pelvis = joint(body, -.04, .79, -.08);
  const trunk = joint(pelvis, -.04, .87, -.08);
  const rightHip = joint(pelvis, -.135, .79, -.055);
  const rightKnee = joint(rightHip, -.17, .415, -.08);
  const rightAnkle = joint(rightKnee, -.20, .09, -.09);
  const leftHip = joint(pelvis, .05, .79, -.105);
  const leftKnee = joint(leftHip, .07, .415, -.146);
  const leftAnkle = joint(leftKnee, .10, .09, -.16);

  const { position } = geometry.attributes;
  const indices = new Uint16BufferAttribute(new Uint16Array(position.count * 4), 4);
  const weights = new Float32BufferAttribute(new Float32Array(position.count * 4), 4);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i);
    if (y >= .60) {
      const torso = smooth(y, .83, .96);
      const legs = 1 - smooth(y, .60, .83);
      const left = legs * smooth(x, -.055, -.025);
      indices.setXYZW(i, 0, 1, 2, 5);
      weights.setXYZW(i, 1 - legs - torso, torso, legs - left, left);
    } else {
      const thigh = x < -.04 ? 2 : 5;
      const shin = 1 - smooth(y, .35, .48);
      const foot = 1 - smooth(y, .075, .145);
      indices.setXYZW(i, thigh, thigh + 1, thigh + 2, 0);
      weights.setXYZW(i, 1 - shin, shin - foot, foot, 0);
    }
  }
  geometry.setAttribute('skinIndex', indices);
  geometry.setAttribute('skinWeight', weights);
  body.updateMatrixWorld(true);
  body.bind(new Skeleton(bones));
  body.frustumCulled = false;

  const right = legMotion(body, rightHip, rightKnee, rightAnkle, -1);
  const left = legMotion(body, leftHip, leftKnee, leftAnkle, 1);
  function pose(time) {
    const phase = time * Math.PI / PASS_SECONDS;
    // Shift over the foot that just landed, then spring across to the
    // other side as the ball returns. The feet stay locked during transfer.
    const shift = -.75 * Math.cos(phase - .28) - .45 * Math.sin(3 * phase - 1);
    pelvis.position.set(centerX + .135 * shift, .747 + .012 * Math.cos(phase * 4),
      -.075 + .033 * Math.cos(phase * 2));
    trunk.rotation.set(.16 + .035 * Math.cos(phase * 2), -.14 * Math.cos(phase), -.07 * shift);
    right(time);
    left((time + PASS_SECONDS) % cycle);
    return pelvis.position;
  }
  pose(0);
  return { body, pose };
}

export const IMPACT_SECONDS = .53;
const grassDrag = .65; // m/s²
const depth = WALL_CONTACT_Z - strikeZ;
const distance = Math.hypot(depth, reach);
// The return pass retraces the same two segments in reverse. Compose the
// rotations about their different rolling axes, including across the loop.
const outAxis = new Vector3(depth, 0, -reach).normalize();
const backAxis = new Vector3(-depth, 0, -reach).normalize();
const atWall = new Quaternion().setFromAxisAngle(outAxis, distance / BALL_RADIUS);

export function samplePass(seconds, ball) {
  const time = seconds % cycle;
  const t = time % PASS_SECONDS;
  const returning = t >= IMPACT_SECONDS;
  const duration = returning ? PASS_SECONDS - IMPACT_SECONDS : IMPACT_SECONDS;
  const elapsed = returning ? t - IMPACT_SECONDS : t;
  const travel = elapsed / duration + .5 * grassDrag * elapsed * (duration - elapsed) / distance;
  const side = time < PASS_SECONDS ? -1 : 1;
  const fromWall = returning ? travel : 1 - travel;
  const lane = returning ? -side : side;
  ball.position.set(centerX + lane * reach * fromWall, BALL_RADIUS, WALL_CONTACT_Z - depth * fromWall);
  if (lane < 0) ball.quaternion.setFromAxisAngle(outAxis, (1 - fromWall) * distance / BALL_RADIUS);
  else ball.quaternion.setFromAxisAngle(backAxis, fromWall * distance / BALL_RADIUS).multiply(atWall);
  return time;
}
