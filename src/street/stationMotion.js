import { MathUtils } from 'three';

const {clamp,smoothstep}=MathUtils;
const tau=2*Math.PI;
export const ringRate=tau/12, sockets=16;
// Centre line of the twelve habitat modules in metres. The classroom
// diagram and the vehicle share one physical radius and angular velocity.
export const habitatRadius=26;
export const spinAcceleration=radius=>radius*ringRate**2;
export const syncTime=2.75, contactTime=4.45, brakeTime=1.5, berthTime=6.45;

// Use the same simulation clock as the flight controller. Hover and
// spacewalk still have a moving sky, while a paused approach holds still.
export function spinStation(f,dt) {
  if (f.paused || f.zone!=='space') return;
  const turn=ringRate*dt*(f.mode==='transfer' ? f.rate : 1);
  f.stationAngle=(f.stationAngle+turn)%tau;
  if (f.mode!=='docked' && !f.bridge) f.portAngle=(f.portAngle+turn)%tau;
}

export function capturePort(f,route,t) {
  // Choose an equivalent tooth on the capture ring. Account for the
  // bearing's braking distance so the cabin ends upright at the hatch.
  if (route.indexAngle==null) {
    const start=f.portAngle-ringRate*t, pitch=tau/sockets;
    route.indexAngle=start-pitch*Math.round((start+ringRate*(contactTime+brakeTime/2))/pitch);
  }
  const index=route.indexAngle;
  if (t<syncTime) {
    const u=t/syncTime;
    // Hermite ramp from zero roll velocity to the port's angular speed.
    f.bank=-(index+ringRate*syncTime)*smoothstep(u,0,1)+ringRate*syncTime*u*u*(1-u);
    f.dockingCue='Matching roll';
  } else if (t<contactTime) {
    f.bank=-(index+ringRate*t);
    // From this point the same indexed tooth is the zero reference for
    // the flight display, the geometry and the braking calculation.
    f.portAngle=-f.bank;
    f.dockingCue='Roll matched';
  } else {
    const u=clamp((t-contactTime)/brakeTime,0,1);
    const contact=index+ringRate*contactTime;
    f.portAngle=contact*(1-smoothstep(u,0,1))+ringRate*brakeTime*u*(1-u)**2;
    // The port faces back down the approach axis, opposite the nose.
    f.bank=-f.portAngle;
    f.dockingCue=t<5.12 ? 'Soft capture' : t<5.58 ? 'Hard lock' : 'Extending bridge';
  }
  f.probe=smoothstep(t,syncTime,contactTime-.36);
  f.latch=smoothstep(t,contactTime+.03,5.12);
  f.bridge=smoothstep(t,5.58,berthTime);
}

export function releasePort(f,t) {
  f.bridge=1-smoothstep(t,0,.9);
  f.latch=1-smoothstep(t,.9,1.19);
  f.probe=1-smoothstep(t,1.19,1.5);
  f.portAngle=0;
  f.dockingCue=t<.9 ? 'Retracting bridge' : 'Releasing clamps';
}
