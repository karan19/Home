import { MathUtils, Quaternion, Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { players } from '../../config/foosball.js';

export const keeperIndex=players.findIndex(p=>p.keeper && p.team==='FRA');

// Retarget the replay's pitch-space rotations to the Meshy skeleton. Its
// bind pose has abducted arms, angled shins and a centimetre-scale armature.
export function createPlayer(scene,rig,keeper=false){
  const model=clone(scene);
  const scale=1.115*rig.scale/1.055;
  model.scale.multiplyScalar(scale);
  model.updateMatrixWorld(true);
  const joint=name=>model.getObjectByName(name);
  const world=bone=>bone.getWorldPosition(new Vector3());
  const hip=joint('Hips');
  const origin=world(hip);
  const pivot=world(joint('LeftUpLeg')).add(world(joint('RightUpLeg'))).multiplyScalar(.5);
  const links=[];
  const down=new Vector3(0,-1,0);
  function link(name,driver,next){
    const bone=joint(name);
    const bind=bone.getWorldQuaternion(new Quaternion());
    if(next)bind.premultiply(new Quaternion().setFromUnitVectors(
      world(joint(next)).sub(world(bone)).normalize(),down));
    const inverse=bone.parent.getWorldQuaternion(new Quaternion()).invert();
    // A corrected parent limb changes the local basis for its child.
    const previous=links.find(entry=>entry.bone===bone.parent);
    if(previous)inverse.copy(previous.bind).invert();
    links.push({bone,driver,bind,inverse});
  }
  link('Hips',rig.root);
  link('Spine02',rig.trunk);
  link('Head',rig.head);
  for(const {sign,arm,forearm,thigh,shin,foot} of rig.limbs){
    const side=sign>0?'Left':'Right';
    link(side+'Arm',arm,side+'ForeArm');
    link(side+'ForeArm',forearm,side+'Hand');
    link(side+'Hand',null);
    // The fingers follow the forearm's bind correction.
    links.at(-1).bind.premultiply(new Quaternion().setFromUnitVectors(
      world(joint(side+'Hand')).sub(world(joint(side+'ForeArm'))).normalize(),down));
    link(side+'UpLeg',thigh,side+'Leg');
    link(side+'Leg',shin,side+'Foot');
    link(side+'Foot',foot);
  }
  let skin;
  model.traverse(o=>{if(o.isSkinnedMesh){skin=o;o.frustumCulled=false}});
  const offset=origin.clone().sub(pivot);
  const arms=['Right','Left'].map(side=>[joint(side+'ForeArm'),joint(side+'Hand')]);
  const from=new Vector3(),to=new Vector3(),parent=new Quaternion(),rotation=new Quaternion(),correction=new Quaternion();
  function update(){
    model.position.copy(offset).applyQuaternion(rig.root.quaternion).add(rig.root.position).sub(origin);
    for(const {bone,driver,bind,inverse} of links){
      bone.quaternion.copy(inverse);
      if(driver)bone.quaternion.multiply(driver.quaternion);
      bone.quaternion.multiply(bind);
    }
    model.position.y-=.018*rig.scale/1.055;
    if(!keeper)return;
    model.position.y+=.085*MathUtils.smoothstep(Math.abs(rig.root.rotation.x),.65,1.45);
    // Cushion the landing with the lower arm. Limit its downward angle
    // using the distance from the elbow to the fingertips.
    if(Math.abs(rig.root.rotation.x)<.15)return;
    const [elbow,wrist]=arms[rig.root.rotation.x*Math.sin(rig.root.rotation.y)>0?0:1];
    elbow.getWorldPosition(from);
    if(model.parent)model.parent.worldToLocal(from);
    const height=from.y;
    if(height<.54){
      wrist.getWorldPosition(to);
      if(model.parent)model.parent.worldToLocal(to);
      to.sub(from).normalize();
      const limit=Math.min(1,(.131-height)/.48);
      if(to.y<limit){
        from.copy(to);
        to.y=0;
        to.setLength(Math.sqrt(1-limit*limit));
        to.y=limit;
        correction.setFromUnitVectors(from,to);
        elbow.parent.getWorldQuaternion(parent);
        if(model.parent)parent.premultiply(model.parent.getWorldQuaternion(rotation).invert());
        correction.multiply(parent).premultiply(parent.invert());
        elbow.quaternion.premultiply(correction);
      }
    }

  }
  return {model,skin,update,dispose:()=>skin.skeleton.dispose()};
}
