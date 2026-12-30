import { MathUtils, Quaternion, Vector3 } from 'three';
import { solveLimb } from '../components/character/residentIK.js';
import { lunarGravity } from './lunarWalk.js';
import { lunarPace, lunarRun } from './lunarStride.js';

const { clamp, lerp, smoothstep } = MathUtils;
const x = new Vector3(1,0,0), y = new Vector3(0,1,0), z = new Vector3(0,0,1);
const toe = .155, bootYaw = .23; // Kestrel tread pivot and resting toe-out

// Ease out of a planted boot's rearward velocity over the first 28 cm
// of travel. Reversing this curve prepares the opposite foot to land.
function sweep(distance) {
  return distance*Math.max(0,1-distance/.28)**2;
}

// Sample after the resident's standing pose. The floor supplies the ballistic
// height. Only flexion, weight transfer and boot clearance belong here.
export function createLunarStridePose({scene}) {
  const bone = name => scene.getObjectByName(name);
  const spine = bone('Spine02'), head = bone('Head');
  const limbs = ['Left','Right'].map((side,i)=>({
    sign:i ? -1 : 1, arm:bone(side+'Arm'), elbow:bone(side+'ForeArm'),
    thigh:bone(side+'UpLeg'), shin:bone(side+'Leg'), foot:bone(side+'Foot'),
    ankle:new Vector3(), knee:new Vector3(), rotation:new Quaternion(),
  }));
  const frame = new Quaternion(), q = new Quaternion(), tilt = new Quaternion();
  const axis = new Vector3(), target = new Vector3(), pole = new Vector3();
  const slope=new Quaternion(), level=new Quaternion();

  function rotate(joint,direction,angle) {
    joint.getWorldQuaternion(q).invert().multiply(frame);
    joint.rotateOnAxis(axis.copy(direction).applyQuaternion(q),angle);
  }

  return (stride,groundNormal=y) => {
    if (!stride?.weight) return;
    const {weight,side,contact,air,speed,stance} = stride;
    const actor = scene.parent;
    // Resolve the ground tilt in the astronaut's own heading, then let
    // the ankles relax away from the slope as the boots leave the dust.
    axis.copy(groundNormal);
    if (actor) axis.applyQuaternion(q.copy(actor.quaternion).invert());
    const glide=Math.sin(Math.PI*air)**2;
    slope.setFromUnitVectors(y,axis).slerp(level,glide);
    if (actor) actor.getWorldQuaternion(frame);
    else frame.identity();
    for (const {foot,shin,ankle,knee,rotation} of limbs) {
      foot.getWorldPosition(ankle);
      actor?.worldToLocal(ankle);
      shin.getWorldPosition(knee);
      foot.getWorldQuaternion(rotation);
      rotation.premultiply(q.copy(frame).invert());
    }

    const run = clamp(MathUtils.inverseLerp(lunarPace,lunarRun,speed),0,1);
    const flight = stride.flight ?? lerp(.69,.79,run);
    const reach = .5*stance*speed;
    // Keep enough flex in the supporting knee for the downhill boot to
    // reach the surface without the IK solver locking the leg straight.
    const slopeDip=Math.min(.08,Math.abs(axis.x)*.105+Math.abs(axis.z)*reach)*(1-glide);
    const push = smoothstep(contact,.48,1);
    const settle = smoothstep(air,.32,.9);
    const bend = Math.sin(Math.PI*contact);
    // Match the vertical speed of the flight arc at strike and release.
    const spring = .5*lunarGravity*flight*stance/Math.PI;
    const dip = .053 + .014*run + spring*bend - .036*(push-settle);
    scene.position.y -= (dip+slopeDip)*weight;
    scene.position.x += side*.018*bend*bend*weight;

    const phase = (stance*contact+flight*air)/(stance+flight);
    const swing = side*Math.cos(Math.PI*(phase+.15+.1*(smoothstep(contact,0,1)-smoothstep(air,0,1))));
    const lean = (.075+.06*run+.06*bend*bend)*weight;
    spine.rotateX(lean);
    spine.rotateY(.1*swing*weight);
    head.rotateX(-.72*lean);
    head.rotateY(-.085*swing*weight);

    for (const {sign,arm,elbow,thigh,shin,foot,ankle,knee,rotation} of limbs) {
      rotate(arm,x,(.04+(.38+.1*run)*sign*swing)*weight);
      rotate(arm,z,sign*(.21+.075*glide)*weight);
      rotate(elbow,x,-(.33+.18*run)*weight);

      // As the support foot rolls onto the last tread, keep that tread
      // fixed in the world. Its ankle then folds back into the trailing pose.
      const trail = .105+.032*run, tuck = .135+.04*run;
      let forward, height, pitch;
      if (sign===side) {
        const roll = (.21+.06*run)*smoothstep(contact,.6,1);
        const release = smoothstep(air,0,1);
        const dz = toe*(1-Math.cos(roll)) + ankle.y*Math.sin(roll);
        const dy = toe*Math.sin(roll) + ankle.y*(Math.cos(roll)-1);
        forward = lerp(reach*(1-2*contact)+dz,-reach+.024,release) - sweep(speed*flight*air);
        height = lerp(dy,trail,release);
        pitch = lerp(roll,.52,release);
      } else {
        // The other knee comes through while the supporting leg compresses.
        // Reach a little past the next print, then sweep back into contact.
        const recover = smoothstep(contact,0,1);
        forward = lerp(lerp(-reach+.024,.018,recover),reach,smoothstep(air,0,.82))
          + sweep(speed*flight*(1-air));
        height = lerp(trail,tuck,recover)*(1-smoothstep(air,.38,1));
        pitch = lerp(.52,.26,recover)*(1-smoothstep(air,.22,.88));
      }

      target.set(sign*.105,ankle.y+height,forward).applyQuaternion(slope).lerp(ankle,1-weight);
      actor?.localToWorld(target);
      pole.set(sign*.17,.48,.74);
      actor?.localToWorld(pole);
      pole.lerp(knee,1-weight);
      solveLimb(thigh,shin,foot,target,pole);
      // The idle suit angles its boots outward. Turn the tread straight
      // along the travel axis independently of knee bend and terrain tilt.
      tilt.setFromAxisAngle(x,pitch*weight).multiply(q.setFromAxisAngle(y,-sign*bootYaw*weight));
      tilt.premultiply(q.copy(level).slerp(slope,weight));
      foot.quaternion.copy(shin.getWorldQuaternion(q).invert()).multiply(frame).multiply(tilt).multiply(rotation);
    }
    scene.updateMatrixWorld(true);
  };
}
