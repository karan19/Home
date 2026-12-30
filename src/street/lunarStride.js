import { MathUtils } from 'three';
import { lunarGravity } from './lunarWalk.js';

export const lunarPace=1.38, lunarRun=2.38;

export function createLunarStride() {
  return {
    weight:0,side:1,steps:0,speed:lunarPace,stance:.29,flight:.69,
    elapsed:0,contact:0,air:0,lift:0,vx:0,vz:0,
  };
}

// Each step starts with one boot planted. Shift shortens the push-off
// and increases the vertical impulse, so the next contact is farther away.
function plant(s,speed) {
  s.speed=MathUtils.clamp(speed,lunarPace,lunarRun);
  const run=MathUtils.inverseLerp(lunarPace,lunarRun,s.speed);
  s.stance=MathUtils.lerp(.29,.21,run);
  s.flight=MathUtils.lerp(.69,.79,run);
}

// Coasting ends at the next footfall. Releasing a movement key on the
// ground, or meeting a solid obstacle, must not start another bound.
export function coastTime(s,dt) {
  return s.air ? Math.min(dt,Math.max(0,s.stance+s.flight-s.elapsed)) : 0;
}

export function advanceLunarStride(s,dt,speed,vx,vz) {
  const moving=speed>.01 && !!(vx || vz);
  if (!s.air && !moving) {
    s.weight=Math.max(0,s.weight-dt/.19);
    if (!s.weight) s.elapsed=s.contact=0;
    return false;
  }
  if (!s.weight) plant(s,speed);
  if (moving) {
    s.vx=vx;
    s.vz=vz;
  }
  s.weight=Math.min(1,s.weight+dt/.18);
  s.elapsed+=dt;
  const period=s.stance+s.flight;
  const strike=s.elapsed>=period-1e-9;
  if (strike) {
    s.steps++;
    s.side=-s.side;
    s.elapsed=moving ? Math.max(0,s.elapsed-period) : 0;
    if (moving) plant(s,speed);
  }
  s.contact=Math.min(1,s.elapsed/s.stance);
  const t=Math.max(0,s.elapsed-s.stance);
  s.air=t/s.flight;
  // y(t) = v*t - g*t²/2 with v chosen to return to the ground at T.
  s.lift=.5*lunarGravity*t*(s.flight-t);
  return strike;
}

export function fadeStrideForJump(s,dt) {
  s.weight=Math.max(0,s.weight-dt/.16);
  if (!s.weight) s.elapsed=s.air=s.contact=s.lift=0;
}
