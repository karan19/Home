import {
  Color, CylinderGeometry, Group, InstancedMesh, MathUtils, Matrix4,
  MeshStandardMaterial, Quaternion, Vector3,
} from 'three';
import { solveLimb } from '../components/character/residentIK.js';
import { gymEntrance } from './plan.js';
import { createGrip, knuckleRoll } from './grip.js';

const [entranceX, floor, entranceZ] = gymEntrance;
const start = 3.25, period = 2.95, reps = 3;
const end = start + period * reps;
const duration = end + start;
export const station = {
  position: [entranceX + 3.72, floor, entranceZ + 2.77],
  heading: 0, duration,
  stage(t) {
    if (t < start) return 'Picking up the dumbbells';
    if (t < end) return 'Dumbbell curls · ' + (1 + Math.floor((t - start) / period)) + ' of ' + reps;
    if (t < duration - 1.3) return 'Returning the dumbbells';
    return 'Catching a breath';
  },
  view: { angle: 1.08, slope: .47, width: 2.8, height: 1, dz: .16 },
};

// The two centre slots on the top shelf of OpenGym's three-tier rack.
function dumbbell(geometry, material) {
  const weight = new InstancedMesh(geometry, material, 7);
  weight.castShadow = weight.receiveShadow = true;
  let index = 0;
  function part(x, radius, length, color) {
    const pose = new Matrix4().makeRotationZ(Math.PI / 2);
    pose.scale(new Vector3(radius, length, radius)).setPosition(x,0,0);
    weight.setMatrixAt(index, pose);
    weight.setColorAt(index++, new Color(color));
  }
  part(0, .018, .284, '#ced8d6');
  for (const sign of [-1, 1]) {
    part(sign * .12, .08, .114, '#182123');
    part(sign * .18, .041, .012, '#ec622d');
    part(sign * .188, .014, .006, '#9da7a5');
  }
  return weight;
}

export function createActivity(scene) {
  const group = new Group();
  group.name = 'Gym 19 · dumbbell pair';
  const geometry = new CylinderGeometry(1, 1, 1, 16);
  const material = new MeshStandardMaterial({ roughness: .62, metalness: .15 });
  const origin = new Vector3(...station.position);
  const bone = name => scene.getObjectByName(name);
  const hips = bone('Hips'), waist = bone('Spine02'), chest = bone('Spine01'), head = bone('Head');
  const grip = createGrip(scene);
  const sides = [1, -1].map(sign => {
    const side = sign === 1 ? 'Left' : 'Right';
    const weight = dumbbell(geometry, material);
    const slot = new Vector3(sign * .2035, 1.012, .67).add(origin);
    weight.position.copy(slot);
    group.add(weight);
    const hand = bone(side + 'Hand');
    // V4 has a rigid hand, and its bones use centimetres. Extend the IK
    // endpoint into the middle of the palm instead of targeting the wrist.
    const palm = { getWorldPosition: out => hand.localToWorld(out.set(0, 10, 0)) };
    return {
      sign, weight, slot, palm, hand,
      straight:new Quaternion().setFromAxisAngle(new Vector3(0,1,0),sign * knuckleRoll),
      arm: bone(side+'Arm'), forearm: bone(side+'ForeArm'),
      thigh: bone(side+'UpLeg'), shin: bone(side+'Leg'), foot: bone(side+'Foot'),
      ankle: new Vector3(), rotation: new Quaternion(),
    };
  });
  const pole = new Vector3(), target = new Vector3(), rotation = new Quaternion();

  function hinge(amount) {
    // Flex the knees and send the hips back, keeping both soles planted.
    for (const leg of sides) {
      leg.foot.getWorldPosition(leg.ankle);
      leg.foot.getWorldQuaternion(leg.rotation);
    }
    hips.position.y -= 4.1 * amount;
    hips.position.z -= 1.7 * amount;
    hips.rotateX(.48 * amount);
    waist.rotateX(.245 * amount);
    chest.rotateX(.12 * amount);
    for (const leg of sides) {
      pole.set(leg.sign * .19, .5, .56).add(origin);
      solveLimb(leg.thigh, leg.shin, leg.foot, leg.ankle, pole);
      leg.foot.quaternion.copy(leg.shin.getWorldQuaternion(rotation).invert()).multiply(leg.rotation);
    }
  }

  function pose(t) {
    if (t == null) {
      grip(0);
      for (const { weight, slot } of sides) weight.position.copy(slot);
      return;
    }
    // Run the pickup path in reverse at the end. Lift clear of the rack
    // before separating the weights or lowering them toward the thighs.
    const phase = Math.min(t, duration - t);
    grip(MathUtils.smoothstep(phase,1.36,1.63));
    const reach = MathUtils.smoothstep(phase, .08, 1.47);
    const lift = MathUtils.smoothstep(phase, 1.67, 2.1);
    const stand = MathUtils.smoothstep(phase, 2, 3.2);
    const lean = reach * (1 - stand);
    if (lean > 0) hinge(lean);
    const cycle = Math.max(0, Math.min(end - start, t - start)) % period;
    const effort = MathUtils.smoothstep(cycle, .06, 1.1) - MathUtils.smoothstep(cycle, 1.33, 2.85);
    chest.rotateX(-.045 * effort);
    head.rotateX(.19 * lean + .08 * stand - .1 * effort);
    head.rotateY(.31 * MathUtils.smoothstep(t, duration - 1.15, duration));
    for (const { sign, arm, forearm, hand, palm, weight, slot, straight } of sides) {
      const beat = cycle - (sign === 1 ? .055 : 0);
      const curl = MathUtils.smoothstep(beat, .06, 1.1) - MathUtils.smoothstep(beat, 1.33, 2.85);
      const angle = .53 + 1.87 * curl;
      // The working weight traces a forearm-length arc around the elbow.
      target.set(sign * (.29 - curl * .033),
        1.14 - .352 * Math.cos(angle), .045 + .352 * Math.sin(angle));
      target.add(origin).lerp(slot, 1 - stand);
      target.y += .16 * lift * (1 - stand);
      // Reach over the lip of the rack, then settle down onto the handles.
      if (reach < 1) {
        target.lerp(pole.set(sign * .22, .76, .04).add(origin), 1 - reach);
        target.y += .7 * reach * (1 - reach);
      }
      pole.set(sign * .29, 1.06, -.095).add(origin);
      hand.quaternion.slerp(straight, reach);
      solveLimb(arm, forearm, palm, target, pole, MathUtils.smoothstep(phase, .08, .59));
      if (phase >= 1.56) palm.getWorldPosition(weight.position);
      else weight.position.copy(slot);
    }
  }
  return { group, pose, dispose() {
    for (const { weight } of sides) weight.dispose();
    geometry.dispose();
    material.dispose();
  } };
}
