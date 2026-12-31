import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import { solveLimb } from '../components/character/residentIK.js';
import { createGrip, knuckleRoll } from './grip.js';

const {lerp,smoothstep}=MathUtils;

// Use the same skinned resident as free walk. All contact targets start in
// the car's local frame, including when a wheel is on a raised crossing.
export function driverPose(scene,actor) {
  const bone=name=>scene.getObjectByName(name);
  const hips=bone('Hips'),spine=bone('Spine02'),chest=bone('Spine01'),head=bone('Head');
  const grip=createGrip(scene);
  const limbs=['Left','Right'].map(side=>({
    arm:['Arm','ForeArm','Hand'].map(id=>bone(side+id)),
    leg:['UpLeg','Leg','Foot'].map(id=>bone(side+id)),
  }));
  const a=new Vector3(),b=new Vector3(),q=new Quaternion(),base=new Quaternion(),rot=new Quaternion();
  const euler=new Euler(),ankle=new Quaternion(),right=new Vector3(1,0,0);
  const at=(p,x,y,z)=>actor.localToWorld(p.set(x,y,z));
  function orient(joint,x,y,z,weight,roll=0) {
    rot.setFromEuler(euler.set(x,y,z,'ZXY'));
    if(roll) rot.multiply(q.setFromAxisAngle(a.set(0,1,0),roll));
    joint.parent.getWorldQuaternion(q).invert().multiply(base).multiply(rot);
    joint.quaternion.slerp(q,weight);
  }
  return (drive,keys)=>{
    if(!drive) { grip(0); return; }
    const {car,approach,door,seat,progress,steer}=drive;
    const [sx,sy,sz]=car.spec.seat;
    const [wx,wy,wz]=car.spec.wheel;
    const turn=steer*.89,reach=smoothstep(seat,.25,.99);
    const bend=Math.sin(seat*Math.PI);
    const step=smoothstep(progress,0,.31);
    const standX=lerp(approach.left,door.left,step);
    const standZ=lerp(approach.ahead,door.ahead,step);
    const x=lerp(standX,sx,seat),z=lerp(standZ,sz,seat);
    const y=lerp(.958,sy,smoothstep(seat,0,.74));
    actor.getWorldQuaternion(base);
    for(const leg of limbs) leg.neutral=leg.leg[2].getWorldQuaternion(leg.neutral??new Quaternion());
    hips.position.copy(hips.parent.worldToLocal(at(a,x,y,z)));
    hips.rotateY(-door.side*.68*(1-seat));
    spine.rotateX(.14*seat+.54*bend);
    chest.rotateZ(.14*bend*door.side);
    head.rotateX(-.105*seat+.32*bend);
    head.rotateY((keys.has('c')?-.92:steer*.27)*seat);
    hips.updateWorldMatrix(false,true);
    grip(reach);
    for(const [i,{leg,arm}] of limbs.entries()) {
      const s=i?-1:1;
      const pedal=i?(drive.braking?.042:drive.gas*.063):0;
      const foot=smoothstep(seat,i?.04:.16,i?.79:1);
      const fx=lerp(standX+s*.14,sx+s*.119,foot);
      const fz=lerp(standZ,sz+.606+pedal,foot);
      const fy=lerp(.134,sy-.064,foot)+.19*Math.sin(foot*Math.PI);
      solveLimb(...leg,at(a,fx,fy,fz),at(b,x+s*.24,y+.18,z+.7));
      ankle.setFromAxisAngle(a.copy(right).applyQuaternion(base),-.64*foot);
      leg[2].quaternion.copy(leg[2].parent.getWorldQuaternion(q).invert().multiply(ankle).multiply(limbs[i].neutral));
      const dx=.159*s*Math.cos(turn),dy=.159*s*Math.sin(turn);
      const hx=lerp(x+s*.248,wx+dx,reach);
      const hy=lerp(y-.087,wy+.022+dy,reach)+bend*.16;
      const hz=lerp(z+.14,wz-.081,reach);
      solveLimb(...arm,at(a,hx,hy,hz),at(b,x+s*.452,y+.022,z-.065),.97);
      orient(arm[2],Math.PI/2,s*Math.PI/2,turn,reach,s*knuckleRoll);
    }
    scene.updateMatrixWorld(true);
  };
}
