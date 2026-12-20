import {stadiumBallAt} from '../stadium/stadiumBall.js';
import { MathUtils, Vector3 } from 'three';
import { players } from '../../config/foosball.js';
import { tableZoom, ballAt, playerAt, PITCH_Y, BALL_RADIUS } from './goalReplay.js';

// Halfway between the real pitch scale and the original oversized figures.
// Keep table coordinates fixed while scaling the rigs and their contact offsets.
export const FIGURE_SCALE = (.061 + 1.408 / 105) / 2;
export const MATCH_RADIUS = .006;
export const NET_DEPTH = 1.86 * FIGURE_SCALE;
export const GOAL_HALF = .086;
const radius = MATCH_RADIUS / FIGURE_SCALE;
const touchBall = new Vector3(), touchPlayer = new Vector3();

// The table goal is wider relative to its pitch. Expand the central
// lane while keeping both touchlines fixed, independently of ball motion.
function tableWidth(z){
  const distance=Math.abs(z);
  const scaled=distance<3.66?distance*GOAL_HALF/3.66:
    GOAL_HALF+(distance-3.66)*(.36-GOAL_HALF)/(34-3.66);
  return Math.sign(z)*scaled;
}

function miniatureBall(goal, t, out) {
  if(goal.quarter){
    stadiumBallAt(goal,t,out);
    out.z=tableWidth(out.z);
    out.x=Math.sign(out.x)*(Math.min(52.5,Math.abs(out.x))*.704/52.5+Math.max(0,Math.abs(out.x)-52.5)*FIGURE_SCALE);
    out.y=Math.max(radius,out.y);
    out.x/=FIGURE_SCALE;
    out.z/=FIGURE_SCALE;
    return out;
  }
  ballAt(goal,t,out);
  out.y += MATCH_RADIUS - PITCH_Y - BALL_RADIUS;
  if (goal.minute===81) {
    // The recorded loft was fitted to the wooden figures.
    for (const [index,height] of [[3,1.86],[6,.79]]) {
      const [time,,,,,lift]=goal.touches[index];
      const weight=1-MathUtils.smoothstep(Math.abs(t-time),0,.55);
      out.y+=weight*(height*FIGURE_SCALE-MATCH_RADIUS-lift);
    }
  }
  if(Math.abs(out.x)>.704){
    out.x=Math.sign(out.x)*(.704+(Math.abs(out.x)-.704)*(NET_DEPTH-MATCH_RADIUS)/(.704*9.8/60));
  }
  if(goal.kick && goal.result!=='WIDE')out.z*=goal.result==='SAVE' ? .61 : .91;
  return out.divideScalar(FIGURE_SCALE);
}

function miniaturePlayer(goal,index,t,out){
  playerAt(goal,index,t,out);
  if(goal.quarter){
    out.z=tableWidth(out.z*34/.36);
  }
  const sideline=.36-.52*FIGURE_SCALE;
  out.z=MathUtils.clamp(out.z,-sideline,sideline);
  out.y=0;
  out.divideScalar(FIGURE_SCALE);
  const player=players[index];
  if(player.side!==(goal.team??goal.side)){
    if(goal.kick && player.keeper && !goal.quarter)out.z*=.61;
    return out;
  }
  // Blend the last step toward the ball without shrinking the run or moving
  // a player's route between passes. Headers need much less horizontal reach.
  for(const touch of goal.touches){
    const [time,number]=touch;
    if(number!==player.number || Math.abs(t-time)>=.42)continue;
    playerAt(goal,index,time,touchPlayer);
    if(goal.quarter)touchPlayer.z=tableWidth(touchPlayer.z*34/.36);
    miniatureBall(goal,time,touchBall);
    touchPlayer.y=touchBall.y=0;
    touchBall.sub(touchPlayer.divideScalar(FIGURE_SCALE));
    const reach=(goal.minute===81 && time===3.904)||(goal.header && goal.touches.at(-4)===touch) ? .19 : .63;
    const weight=1-MathUtils.smoothstep(Math.abs(t-time),.04,.42);
    out.addScaledVector(touchBall,weight*(1-reach/touchBall.length()));
  }
  return out;
}

export const tableMotion = { playerAt: miniaturePlayer, ballAt: miniatureBall, paceScale: FIGURE_SCALE*105/1.408, ballRadius: radius };

// Aim just ahead of the ball and smooth changes of possession. Limit the pan
// near the goal so the kicker, goalkeeper and ball stay in the same shot.
const sample = new Vector3();
const weights = [1, 2, 3, 4, 3, 2, 1];
export function frameCloseUp(camera, target, origin, goal, time) {
  let x = 0, z = 0;
  for (let i = 0; i < weights.length; i++) {
    miniatureBall(goal, time + (i - 2) * .085, sample).multiplyScalar(FIGURE_SCALE);
    x += sample.x * weights[i] / 16;
    z += sample.z * weights[i] / 16;
  }
  if (goal.touches.length === 5) x = goal.side * .626;
  target.set(MathUtils.clamp(x, -.675, .675), PITCH_Y + .012, z * .94);
  const framing = Math.max(.58, .47 / camera.aspect);
  // Respect OrbitControls' minimum distance while zooming the follow lens.
  const distance = Math.max(.77, framing);
  tableZoom(camera,distance/framing);
  // Lift the sightline above the near rail when a pass hugs the touchline.
  const rise = Math.min(1.7, distance * (.63 + .25 * MathUtils.smoothstep(target.z, .05, .24)));
  target.add(origin);
  camera.position.set(target.x, target.y + rise, target.z + Math.sqrt(distance ** 2 - rise ** 2));
  camera.lookAt(target);
}
