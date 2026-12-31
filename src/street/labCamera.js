import { MathUtils, Vector3 } from 'three';
import { labSite } from './piers.js';
import { board, desk, drone, labX, robot } from './labPlan.js';
import { surveyPose } from './labKinematics.js';
import { flightTime } from './labWork.js';

const {smoothstep,lerp}=MathUtils;
const offset=new Vector3(),ahead=new Vector3(),aim=new Vector3(),eye=new Vector3();
const {sin,abs}=Math;

export function labCamera(run,camera,focus,up,right,forward,aspect) {
  if(!run.manual || run.swim || run.boat.aboard || run.drive) return;
  const {motion:m,yaw,pitch,boom}=run,seat=run.lab?.seat;
  const span=aspect*Math.tan(MathUtils.degToRad(aspect<1?35:28));
  if(run.lab?.boardMix>0) {
    const reading=smoothstep(run.lab.boardMix,0,1);
    ahead.crossVectors(right,up);
    aim.set(m.x,m.y,m.z).addScaledVector(right,board.x-labX(run.distance))
      .addScaledVector(ahead,board.z-.137+labSite.z-run.z).addScaledVector(up,1.536);
    eye.copy(aim).addScaledVector(ahead,-MathUtils.clamp(2.08/span,2.54,6.38));
    camera.position.lerp(eye,reading);
    focus.lerp(aim,reading);
    if(reading>.13)run.firstPerson=true;
    return;
  }
  if(run.lab?.watch && run.lab.flight!=null) {
    const t=run.lab.flight,plane=surveyPose(t);
    const follow=smoothstep(t,.01,1.45)-smoothstep(t,flightTime-1.45,flightTime);
    ahead.crossVectors(right,up);
    offset.set(m.x,m.y,m.z);
    aim.copy(offset).addScaledVector(right,drone.x-labX(run.distance)+plane.x)
      .addScaledVector(ahead,drone.z+labSite.z-run.z+plane.z).addScaledVector(up,.335+plane.y);
    if(!run.firstPerson) {
      // Pull up over the nearby pergola before the aircraft leaves the pad.
      eye.copy(offset).addScaledVector(right,1.56).addScaledVector(up,4.07).addScaledVector(ahead,-1.77);
      camera.position.lerp(eye,follow);
    }
    focus.lerp(aim,follow);
    return;
  }
  if(!seat) {
    // See the upper storey from the middle of the bridge. Ease back into
    // free look before crossing the canopy. Pitch, zoom and yaw still work.
    const d=labSite.z-run.z;
    if(run.eye || d<7.5 || d>29) return;
    const show=(1-smoothstep(abs(labX(run.distance)),1.62,2.6))*smoothstep(d,7.5,14.6)*
      (1-smoothstep(d,22,29))*smoothstep(sin(yaw),.72,.995)*smoothstep(pitch,0,.165)*
      (1-smoothstep(pitch,.35,.85))*smoothstep(boom,1.4,3.85);
    if(!show) return;
    offset.set(m.x,m.y,m.z);
    const back=boom+4.23+Math.max(0,Math.min(9,10/aspect-7.4));
    const elevation=3.73+(pitch-.185)*back;
    camera.position.lerp(eye.copy(offset).addScaledVector(forward,-back).addScaledVector(up,elevation),show);
    focus.lerp(aim.copy(offset).addScaledVector(forward,11.4).addScaledVector(up,2.94-(pitch-.185)*8),show);
    return;
  }
  const blend=smoothstep(seat.time,.015,1.85);
  if(!blend) return;
  camera.near=.042;
  const close=seat.view,sort=seat.sort;
  if(blend>.55) run.firstPerson=close>.71 && sort<.09;
  const portrait=1-smoothstep(aspect,.55,1.32);
  const easeIn=smoothstep(seat.time,1.5,3.05);
  // Fit both monitor bezels in a portrait canvas. Use the same horizontal
  // field of view for the full bench including the emergency stop.
  const reach=lerp(-1.46-.83*portrait,Math.min(-.15,1.065-.744/span),close);
  const benchRange=Math.max(2.36,.63+1.414/span);
  ahead.crossVectors(right,up);
  offset.set(m.x,m.y,m.z);
  eye.copy(offset)
    .addScaledVector(right,lerp((-1.29+.12*easeIn)*(1-close),robot.x+.71,sort))
    .addScaledVector(up,lerp(lerp(1.9,1.39,close)+.12*(1-easeIn),2.15+.22*portrait,sort))
    .addScaledVector(ahead,lerp(reach-.24*(1-easeIn),robot.z-desk.z-benchRange,sort));
  aim.copy(offset)
    .addScaledVector(right,lerp(.08*(1-close),robot.x,sort))
    .addScaledVector(up,lerp(1+portrait*.05,1.24,sort))
    .addScaledVector(ahead,lerp(lerp(.74,1.05,close),robot.z-desk.z-.07,sort));
  camera.position.lerp(eye,blend);
  focus.lerp(aim,blend);
}
