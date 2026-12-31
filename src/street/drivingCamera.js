import { MathUtils, Vector3 } from 'three';
import { coastView } from './coastalWalk.js';

const {clamp,degToRad,lerp,smoothstep}=MathUtils;
const {cos,sin}=Math;
const up=new Vector3(),east=new Vector3(),south=new Vector3(),front=new Vector3();
const focus=new Vector3(),view=new Vector3(),from=new Vector3(),eye=new Vector3();

export function resetCarView(d) {
  Object.assign(d,{chaseYaw:d.car.yaw,orbit:0,look:0,range:6.35,tilt:.255,zoom:1,dragging:false});
}

export function lookAroundCar(d,dx,dy) {
  d.dragging=true;
  d.orbit+=dx*.006;
  d.orbit=d.cockpit?clamp(d.orbit,-1.14,1.14):Math.atan2(sin(d.orbit),cos(d.orbit));
  d.tilt=clamp(d.tilt+dy*.004,d.cockpit?-.075:.057,d.cockpit?.66:1.16);
}

// Work entirely in the road's tangent frame. Interpolating absolute world
// coordinates here would send the camera flying backwards at every wrap.
export function drivingCamera(run,camera,aspect,reduced=false) {
  const d=run.drive,m=run.motion,{car}=d;
  const speed=Math.abs(d.speed)/car.spec.limit;
  const back=run.keys.has('c');
  const cabin=d.cockpit && !back;
  const yaw=(cabin || back || reduced ? car.yaw : d.chaseYaw)+(back?Math.PI:d.orbit);
  east.set(cos(m.angle),sin(m.angle),0);
  up.set(-east.y*cos(m.latitude),east.x*cos(m.latitude),sin(m.latitude));
  south.crossVectors(east,up);
  front.copy(east).multiplyScalar(cos(car.yaw)).addScaledVector(south,sin(car.yaw));
  view.copy(east).multiplyScalar(cos(yaw)).addScaledVector(south,sin(yaw));
  const base=eye.set(m.x,m.y,m.z);
  const narrow=smoothstep(1/aspect,.85,2.1);
  if (cabin) {
    const [left,,seat]=car.spec.seat;
    const height=(car.model==='carrera'?1.042:.976)-.009*narrow;
    camera.position.copy(base).addScaledVector(up,height)
      .addScaledVector(east,sin(car.yaw)*left).addScaledVector(south,-cos(car.yaw)*left)
      .addScaledVector(front,seat+.116+.023*narrow);
    const pitch=(car.model==='carrera'?.114:.073)+.014*narrow+d.tilt-.255+m.trim*.58;
    focus.copy(camera.position).addScaledVector(view,1).addScaledVector(up,-Math.tan(pitch));
    // Clip behind the steering wheel, just beyond the resident's face.
    camera.near=.157;
    const vfov=2*Math.atan(Math.tan(degToRad(45))/aspect)*180/Math.PI;
    camera.fov=Math.min(79,clamp(vfov,62,76)/(d.zoom??1));
  } else {
    const tilt=back?.26:d.tilt;
    const range=d.range*(1+narrow*.19)+(reduced?0:speed*.64-d.impact*.145);
    const reach=range*cos(tilt);
    const aim=.94;
    // A steep, short boom clears the house when turning in the drive.
    const clear=coastView({...run,yaw},tilt,reach,aim);
    const pull=clamp(reach-clear,0,reach);
    camera.position.copy(base).addScaledVector(view,-Math.max(.65,reach-pull))
      .addScaledVector(up,aim+range*sin(tilt)+pull*.51);
    focus.copy(base).addScaledVector(up,aim+.15).addScaledVector(view,1.98+speed*1.12);
    camera.near=.085;
    camera.fov=54+9*narrow+(reduced?0:speed*9);
    if (d.progress<1 && !reduced) {
      const outside=d.stage==='entering'?d.view:{yaw:car.yaw+d.door.side*1.05,pitch:.29,boom:4.25};
      const {left,ahead}=d.approach;
      const pitch=clamp(outside.pitch,.1,.9);
      from.copy(base).addScaledVector(front,ahead).addScaledVector(up,1.24)
        .addScaledVector(east,sin(car.yaw)*left).addScaledVector(south,-cos(car.yaw)*left);
      const mix=1-smoothstep(d.progress,0,.94);
      focus.lerp(from,mix);
      from.addScaledVector(east,-outside.boom*cos(pitch)*cos(outside.yaw))
        .addScaledVector(south,-outside.boom*cos(pitch)*sin(outside.yaw)).addScaledVector(up,outside.boom*sin(pitch));
      camera.position.lerp(from,mix);
      camera.fov=lerp(camera.fov,aspect<1?70:56,mix);
    }
  }
  camera.up.copy(up);
  camera.lookAt(focus);
  if(!reduced && !cabin) camera.rotateZ(-d.slip*.055);
  camera.aspect=aspect;
  if(camera.view?.enabled) camera.clearViewOffset();
  else camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  run.firstPerson=cabin;
  run.underwater=false;
  if(run.bearing?.textContent) run.bearing.textContent='';
}
