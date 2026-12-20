import { MathUtils, Vector3 } from 'three';
import { keeperView } from './lloris.js';
import { replayFor } from './replays.js';
import { stadiumPlayerAt, stadiumBallAt } from './stadiumMotion.js';


const {smoothstep,lerp}=MathUtils;
const eye=new Vector3(),ball=new Vector3();

// Integral of a gradually accelerating stride rate, for the slight head bob.
const stride=t=>9.4*t+1.45*Math.max(0,t-1)**2/4-1.45*Math.max(0,t-5)**2/4;

// WorldCupFinal 02:54.63–03:07.83. Look across the pitch for the square
// pass, glance down for first-time contact, then follow the finish into the net.
// Keep gaze independent of the animation rig's rapidly turning hips.
export function runnerView(camera,goal,time,look){
  const near=goal.keeperView?.045:.32;
  if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix()}
  const t=Math.max(0,time);
  stadiumPlayerAt(goal,replayFor(goal).eyeIndex,t,eye);
  stadiumBallAt(goal,t,ball);
  if(goal.keeperView)return keeperView(camera,t,eye,ball,look);
  if(goal.minute!==36) return finishView(camera,goal,time,look);
  const strike=goal.touches.at(-4)[0];
  const dip=smoothstep(t,strike-.58,strike-.025)*(1-smoothstep(t,strike+.015,strike+.39));
  const sprint=smoothstep(t,0,4)*(1-smoothstep(t,10,11));
  const phase=stride(t);
  const plant=smoothstep(t,strike-.16,strike)*(1-smoothstep(t,strike,strike+.24));
  const sway=.026*sprint*Math.sin(phase);
  const gaze=Math.atan2(ball.z-eye.z,ball.x-eye.x);
  const ahead=Math.atan2(-eye.z,52.5-eye.x);
  const scan=(.22+.28*smoothstep(t,4,7)-.5*smoothstep(t,7,9))*Math.min(1,camera.aspect*1.48);
  // Avoid whipping the lens as the ball passes within half a metre.
  const contact=smoothstep(t,strike-.22,strike-.04)*(1-smoothstep(t,strike+.05,strike+.25));
  const heading=lerp(lerp(gaze,ahead,scan+.43*smoothstep(t,8.72,9.4)*(1-smoothstep(t,10,10.6))),.94,contact);
  const dive=smoothstep(time,-2.1,0);
  const yaw=lerp(1.48,heading,dive)+look.yaw;
  const pitch=lerp(.58,.075+.075*smoothstep(t,8.4,9.5)+.41*dip-.055*smoothstep(t,10,10.55),dive)+look.pitch;
  camera.position.set(
    lerp(-17,eye.x+.12*Math.cos(heading)-sway*Math.sin(heading),dive),
    lerp(14,1.61+.018*sprint*Math.sin(phase*2)-.083*dip-.031*plant,dive),
    lerp(-33,eye.z+.12*Math.sin(heading)+sway*Math.cos(heading),dive)
  );
  camera.rotation.set(-pitch,-Math.PI/2-yaw,.008*sprint*Math.sin(phase)+.024*dip+.018*plant,'YXZ');
  const baseFov=MathUtils.clamp(MathUtils.radToDeg(2*Math.atan(1.19/camera.aspect)),78,95);
  const fov=lerp(baseFov,106,smoothstep(t,7.7,9.4)*(1-smoothstep(t,9.95,11.15)));
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
}

// Work in the attacking team's frame to avoid discontinuities at +/- pi.
// Bias the gaze forward near a touch so the ball cannot whip behind the eye.
function finishView(camera,goal,time,look){
  const {side,minute}=goal;
  const t=Math.max(0,time), dt=t-replayFor(goal).strike;
  const volley=minute===81, rebound=minute===108;
  const dip=smoothstep(dt,-.64,-.04)*(1-smoothstep(dt,.02,.46));
  const header=volley?smoothstep(t,3.42,3.85)*(1-smoothstep(t,3.95,4.42)):0;
  const pass=rebound?smoothstep(t,.3,.83)*(1-smoothstep(t,.98,1.38)):0;
  const approach=smoothstep(time,goal.kick?-.65:-2.1,0);
  const dx=side*(ball.x-eye.x), dz=side*(ball.z-eye.z);
  const goalAngle=Math.atan2(-side*eye.z,Math.max(.6,52.5-side*eye.x));
  const aim=Math.atan2(dz,Math.max(goal.kick?3:.8,dx));
  let heading=lerp(goalAngle,aim,.28+.57*smoothstep(dt,.02,.55));
  if(volley){
    // Watch the one-two, then open up toward the far post.
    heading=lerp(lerp(2.06,1.62,smoothstep(t,1.4,3.7)),heading,smoothstep(t,4.95,6.35));
  }
  if(rebound){
    const glance=-.93-.86*smoothstep(t,.95,1.82)+2.94*smoothstep(t,1.84,3.02);
    heading=lerp(glance,heading,smoothstep(t,3.82,4.55));
  }
  const yaw=heading+(side<0?Math.PI:0);
  const phase=stride(t), effort=(volley||rebound?1:.5)*smoothstep(t,0,1)*(1-smoothstep(dt,-.18,.65));
  const sway=.026*effort*Math.sin(phase);
  const back=lerp(goal.kick?1.6:7,-.12+.55*header,approach);
  const pitch=.105+(volley?.36:.53)*dip-.245*header+.51*pass+.08*(1-smoothstep(dt,-.25,0));
  camera.position.set(eye.x-back*Math.cos(yaw)-sway*Math.sin(yaw),
    lerp(goal.kick?2.45:6.5,1.61+.02*effort*Math.sin(2*phase)-.09*dip+.12*header,approach),
    eye.z-back*Math.sin(yaw)+sway*Math.cos(yaw));
  camera.rotation.set(-lerp(.43,pitch,approach)-look.pitch,-Math.PI/2-yaw-look.yaw,
    .008*effort*Math.sin(phase)+(volley?-.09:.02)*dip,'YXZ');
  const fov=lerp(MathUtils.clamp(92/camera.aspect,72,99),104,Math.max(dip,pass,header));
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
}
