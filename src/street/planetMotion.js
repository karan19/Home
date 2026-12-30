import { MathUtils, Quaternion, Vector3 } from 'three';
import { solveLimb } from '../components/character/residentIK.js';
import { lapLength, roadFrame, wrap } from './planet.js';
import { walkFrame } from './streetScale.js';
import { pavementY } from './plan.js';
import { stepAt, stride } from './walker.js';
import { createSwimPose } from './swimPose.js';
import { stairPose } from './walkStairs.js';

// Fit whole gait cycles to the circuit so a seek, lap or direction change
// can always recover the same foot phase from a street coordinate.
const cycles = Math.round(lapLength / stride);
const gaitScale = cycles * stride / lapLength;
const pace = 1.39, lane = 9.18, turnTime = 1.52;
const { smoothstep, clamp } = MathUtils;
const ramp = turn => Math.max(0,4*Math.abs(turn-.5)-1);
// Integrate the speed curve through each quarter of braking / takeoff.
// This keeps the end points of the short steps fixed even at 8x speed.
const offset = u => pace * turnTime/4 * u**6 * (1-5*u/7);

export function advancePlanetWalk(run, delta, street=false) {
  const last = run.motion;
  const dt = last && !run.paused && !run.seek ? Math.min(delta,.1) * run.rate : 0;
  const target = run.direction < 0 ? 0 : 1;
  const scrub = last && last.distance !== run.distance;
  const start = last && !scrub ? last.turn : target;
  // Brake to a standstill, pivot, then accelerate facing the other way.
  const turn = start + clamp(target - start, -dt/turnTime, dt/turnTime);
  const path = start > 0 && start < 1 ? last.path : Math.sign(target-start);
  const u = ramp(turn);
  const remainder = Math.max(0,dt - Math.abs(turn-start)*turnTime);
  const travel = path * (offset(u)-offset(ramp(start))) + remainder*pace*(target ? 1 : -1);
  run.distance += travel;
  run.seek = false;

  const direction = turn < .5 ? -1 : 1;
  const gait = wrap(direction * run.distance) * gaitScale;
  const step = stepAt(gait) % (2 * cycles);
  const frame = street ? walkFrame(run.distance,lane) : roadFrame(run.distance,lane);
  run.motion = {
    ...frame, y:frame.y + pavementY, turn, direction, path, street,
    heading: Math.PI * (smoothstep(turn,.25,.75) - .5),
    t: (last?.t ?? 0) + (scrub ? Math.abs(last.distance-run.distance)/pace : dt),
    distance:run.distance, speed:pace*u**5*(6-5*u), gait, step,
    footfall: !!travel && direction === last.direction && step !== last.step, activityTime:null,
  };
  return run.motion;
}

export function createPlanetPose(rig, floor, actor) {
  const swim=createSwimPose(rig.scene,actor);
  const feet = ['LeftFoot','RightFoot'].map(name => rig.scene.getObjectByName(name));
  const climb=stairPose(rig,actor,feet);
  const hands = ['LeftHand','RightHand'].map(name => rig.scene.getObjectByName(name));
  const ankle = new Vector3(), target = new Vector3(), pole = new Vector3();
  const axis = new Vector3(0,1,0), up = new Vector3();
  const rotation = new Quaternion(), q = new Quaternion();

  function plant(m) {
    // Anchor the supporting ankle to its heel-strike location. Account
    // for the different arc lengths at pavement and ankle heights.
    const step = stepAt(m.gait);
    const d = m.gait - step * stride / 2;
    const hold = smoothstep(d,-.075,.04) * (1-smoothstep(d,.51,.63))
      * smoothstep(m.speed,.03,.89)*(1-(m.stairs?.weight ?? 0));
    if (!hold) return;
    const side = step % 2;
    actor.worldToLocal(feet[side].getWorldPosition(ankle));
    rig.scene.position.x += ((side ? -.083 : .068) - ankle.x) * hold;
    // Free walking can cross the street at any angle. The actor's local
    // forward direction follows its heading while the floor rolls beneath it.
    if (m.manual || m.street) {
      rig.scene.position.z += (.29-d-ankle.z)*hold;
      return;
    }
    const heel = roadFrame(m.distance + m.direction * (.29 - d/gaitScale),lane,ankle.y);
    target.set(heel.x,heel.y+pavementY,heel.z);
    actor.worldToLocal(target);
    rig.scene.position.z += (target.z - ankle.z) * hold;
  }

  function placeFoot(i, lift) {
    const foot = feet[i], shin = foot.parent;
    target.addScaledVector(up,lift);
    actor.localToWorld(pole.set(i ? -.18 : .18, .46, .55));
    solveLimb(shin.parent,shin,foot,target,pole);
    foot.quaternion.copy(shin.getWorldQuaternion(q).invert().multiply(rotation));
  }

  function pivot(turn) {
    // Turn in four short steps. Leave one foot in place while the other
    // lifts, then aim the knee toward the new direction over that foot.
    const p = (turn-.25)/.5;
    const dip = .024 * Math.sin(Math.PI*p);
    rig.scene.position.y -= dip;
    rig.scene.updateMatrixWorld(true);
    feet.forEach((foot, i) => {
      const first = smoothstep(p,i*.25,i*.25+.25);
      const second = smoothstep(p,i*.25+.5,i*.25+.75);
      const mid = i ? .625 : .375;
      const progress = smoothstep(first*mid + second*(1-mid),0,1);
      const yaw = Math.PI * (progress - smoothstep(p,0,1));
      const lift = .065 * Math.abs(Math.sin(Math.PI*(first+second)));
      actor.worldToLocal(foot.getWorldPosition(target)).applyAxisAngle(axis,yaw);
      target.y += dip;
      actor.localToWorld(target);
      rotation.setFromAxisAngle(up,yaw).multiply(foot.getWorldQuaternion(q));
      placeFoot(i,lift);
    });
  }

  function sample(m) {
    floor.position.set(m.x,m.y,m.z);
    floor.rotation.set(m.latitude,0,m.angle,'ZXY');
    actor.rotation.set(m.trim ?? 0,m.heading,m.bank ?? 0,'YXZ');
    rig.pose({ distance:m.gait, speed:m.speed*(1-(m.water?.weight ?? 0)), t:m.t, glance:0 });
    if (m.water && (m.water.weight>0 || m.water.transfer!=null)) {
      swim(m.water);
      return;
    }
    if (m.pilot) hands.forEach((hand,i)=>{
      const side=i ? -1 : 1;
      actor.localToWorld(target.set(side*.17,1.11,.405));
      actor.localToWorld(pole.set(side*.42,.76,.03));
      solveLimb(hand.parent.parent,hand.parent,hand,target,pole);
      hand.quaternion.copy(hand.parent.getWorldQuaternion(q).invert())
        .multiply(actor.getWorldQuaternion(rotation));
      hand.rotateX(Math.PI/2);
      hand.rotateY(side*1.57);
    });
    plant(m);
    if (m.stairs) climb(m);
    rig.scene.updateMatrixWorld(true);
    up.copy(axis).transformDirection(floor.matrixWorld);
  }

  // Capture both ends of the transfer once. A plain mixer fade would drag
  // both shoes along the sidewalk as the stride blends to standing still.
  let transfer;
  function capture(distance, direction, standing, street) {
    const m = advancePlanetWalk({ distance,direction },0,street);
    sample(standing ? {...m,speed:0} : m);
    return feet.map(foot => ({
      position:foot.getWorldPosition(new Vector3()),
      rotation:foot.getWorldQuaternion(new Quaternion()),
    }));
  }

  return m => {
    if (m.manual) return sample(m);
    const u = ramp(m.turn);
    const stop = m.distance - m.path * offset(u);
    if (u > 0 && u < 1 && (!transfer || transfer.street !== m.street || transfer.direction !== m.direction ||
      Math.abs(transfer.stop-stop) > 1e-6 || transfer.path !== m.path)) {
      const moving = stop + m.path * offset(1);
      const gait = wrap(moving*m.direction)*gaitScale;
      transfer = {
        stop, street:m.street, direction:m.direction, path:m.path, gait, support:stepAt(gait)%2,
        rest:capture(stop,m.direction,true,m.street),
        walk:capture(moving,m.direction,false,m.street),
      };
    }
    sample(u > 0 && u < 1 ? {...m,gait:transfer.gait,speed:.03+.86*u} : m);
    if (u === 0) pivot(m.turn);
    else if (u < 1) {
      const lean = Math.sin(Math.PI*u);
      rig.scene.position.y -= .06 * lean;
      rig.scene.position.z += m.path*m.direction * .05 * lean;
      rig.scene.updateMatrixWorld(true);
      const {rest, walk, support} = transfer;
      for (let i=0; i<2; i++) {
        const t = i === support ? smoothstep(u,0,.5) : smoothstep(u,.5,1);
        target.lerpVectors(rest[i].position,walk[i].position,t);
        rotation.slerpQuaternions(rest[i].rotation,walk[i].rotation,t);
        placeFoot(i,.075*Math.sin(Math.PI*t));
      }
    }
    // The clip bends the toes on push-off. Recheck contact after leg IK.
    if (u < 1) rig.ground();
  };
}
