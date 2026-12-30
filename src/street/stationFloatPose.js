import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import { solveLimb } from '../components/character/residentIK.js';
import { glideSpeed, verticalSpeed } from './stationFloat.js';

const { clamp, smoothstep } = MathUtils;

// Apply over a fresh neutral resident. The parent supplies heading and
// translation, so the same body pose works anywhere on the rotating station.
export function createStationFloatPose({scene}) {
  const bone = name => scene.getObjectByName(name);
  const head = bone('Head'), neck = bone('neck');
  const sides = ['Left','Right'].map((side,i)=>({
    sign:i ? -1 : 1, arm:bone(side+'Arm'), elbow:bone(side+'ForeArm'), hand:bone(side+'Hand'),
    thigh:bone(side+'UpLeg'), shin:bone(side+'Leg'), foot:bone(side+'Foot'),
  }));
  const turn = new Quaternion(), body = new Quaternion(), rotation = new Euler();
  const axis = new Vector3(), target = new Vector3(), pole = new Vector3();
  const centre = new Vector3(0,1.02,0);

  function flex(joint,angle) {
    joint.getWorldQuaternion(turn).invert().multiply(body);
    joint.rotateOnAxis(axis.set(1,0,0).applyQuaternion(turn),angle);
  }

  return ({speed,vy,time,bank,height,eva}) => {
    const glide = smoothstep(speed,0,glideSpeed), vertical = clamp(vy/verticalSpeed,-1,1);
    const drift = Math.sin(.73*time), reach = Math.sin(.51*time+.9);
    // In open space keep a relaxed, asymmetric tuck between pushes.
    // The knees and shoulders settle into alignment under sustained thrust.
    const rest = eva ? 1-glide : 0;
    const tilt = .07+.65*glide-.095*vertical+.018*drift+rest*(.17+.046*reach);
    const roll = -.13*bank*glide+.023*reach+rest*(.115+.048*drift);

    // Pitch about the centre of mass instead of swinging from the feet.
    turn.setFromEuler(rotation.set(tilt,0,roll,'ZXY'));
    scene.position.add(centre).sub(target.copy(centre).applyQuaternion(turn));
    scene.quaternion.premultiply(turn);
    scene.getWorldQuaternion(body);
    neck.rotateX(-.39*tilt);
    head.rotateX(-.46*tilt-.12*vertical);
    head.rotateZ(-.55*roll);

    const tuck = .065*smoothstep(eva?1:height,0,.5)+(.11+.05*Math.max(0,-vertical))*glide;
    for (const {sign,thigh,shin,foot,arm,elbow,hand} of sides) {
      // The legs hang in a relaxed tuck. Tiny, independent changes in
      // flexion let one boot trail without implying a walking cycle.
      const offset = -sign*(.085+.04*drift+rest*.18);
      flex(thigh,-.44-.12*glide-tuck-offset-.24*rest);
      flex(shin,.76+.17*glide+.45*tuck+.55*offset+.25*rest);
      flex(foot,-.24-.105*glide);

      // Let the shoulders follow the body while the wrists reach into
      // the glide. Keep the elbows outboard and slightly below the hands.
      const lead = sign*(.64+.32*reach);
      target.set(sign*(.34-.045*glide-.025*lead+.07*rest),1.08+.15*glide+.22*vertical+.095*lead+.1*rest,
        .235+.16*glide+.11*lead);
      pole.set(sign*.58,.81,-.015);
      scene.parent?.localToWorld(target);
      scene.parent?.localToWorld(pole);
      solveLimb(arm,elbow,hand,target,pole);
    }
    scene.updateMatrixWorld(true);
  };
}
