import { MathUtils, Quaternion, Vector3 } from 'three';
import { solveLimb } from '../components/character/residentIK.js';
import { stepAt } from './walker.js';

const { clamp, smoothstep } = MathUtils;

// Layer over the freshly sampled walking rig. The floor follows the ballistic
// arc, so only the landing compression displaces the body within this frame.
export function createLunarPose({ scene }) {
  const bone = name => scene.getObjectByName(name);
  const spine = bone('Spine02'), head = bone('Head');
  const limbs = ['Left','Right'].map((side,i) => ({
    sign: i ? -1 : 1, arm: bone(side+'Arm'), elbow: bone(side+'ForeArm'),
    thigh: bone(side+'UpLeg'), shin: bone(side+'Leg'), foot: bone(side+'Foot'),
    ankle: new Vector3(), knee: new Vector3(), rotation: new Quaternion(),
  }));
  const frame = new Quaternion(), q = new Quaternion();
  const axis = new Vector3(), pole = new Vector3();

  // Rotate in the astronaut's heading frame regardless of the local bone
  // roll, the slope, or which side of the Moon the astronaut is on.
  function rotate(joint, pitch, spread=0) {
    joint.getWorldQuaternion(q).invert().multiply(frame);
    joint.rotateOnAxis(axis.set(1,0,0).applyQuaternion(q),pitch);
    if (spread) {
      joint.getWorldQuaternion(q).invert().multiply(frame);
      joint.rotateOnAxis(axis.set(0,0,1).applyQuaternion(q),spread);
    }
  }

  return ({jump, height, landing=0, gait=0}) => {
    const air = jump ? smoothstep(jump.time,0,.58)*smoothstep(height,0,.78) : 0;
    const dip = jump ? 0 : smoothstep(landing,0,.19)*(1-smoothstep(landing,.19,.26));
    if (!air && !dip) return;
    const actor = scene.parent ?? scene;
    actor.getWorldQuaternion(frame);
    const rise = jump ? clamp(jump.velocity/2.4,-1,1) : 0;
    const lead = stepAt(gait)%2 ? -1 : 1;
    if (dip) {
      for (const {foot, shin, ankle, knee, rotation} of limbs) {
        shin.getWorldPosition(knee);
        foot.getWorldPosition(ankle);
        foot.getWorldQuaternion(rotation);
      }
      scene.position.y -= .075*dip;
      scene.position.z -= .04*dip;
    }
    rotate(spine,.18*dip + .055*air);
    rotate(head,-.12*dip - .04*air);
    for (const {sign, arm, elbow, thigh, shin, foot, ankle, knee, rotation} of limbs) {
      // Lead with one knee and the opposite arm. Open the arms on descent
      // as the boots reach for the surface.
      const side = sign*lead;
      rotate(arm,(-.12 + .28*side - .1*rise)*air - .29*dip,
        sign*((.57 - .17*rise)*air + .29*dip));
      rotate(elbow,-.34*air - .23*dip);
      if (air) {
        const lift = (.37 + .19*side + .1*rise)*air;
        const bend = (.64 + .08*side + .1*rise)*air;
        rotate(thigh,-lift);
        rotate(shin,bend);
        rotate(foot,lift - bend + (.15 - .08*side)*air);
      } else {
        // Keep each boot at its sampled contact point while the hips drop.
        actor.localToWorld(pole.set(sign*.24,.46,.56));
        pole.lerp(knee,1-dip);
        solveLimb(thigh,shin,foot,ankle,pole);
        foot.quaternion.copy(shin.getWorldQuaternion(q).invert().multiply(rotation));
      }
    }
    scene.updateMatrixWorld(true);
  };
}
