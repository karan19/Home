import {Bone,Group} from 'three';
import {players} from '../../config/foosball.js';

// Lightweight pitch-space targets for the stride and contact solver.
// Only the imported GLB skins are drawn.
export function makeDrivers(){
  const mesh=new Group();
  function joint(parent,x=0,y=0,z=0){
    const bone=new Bone();
    bone.position.set(x,y,z);
    parent.add(bone);
    return bone;
  }
  const rigs=players.map((p,i)=>{
    const root=joint(mesh),trunk=joint(root),head=joint(trunk,0,.604,.022);
    const limbs=[-1,1].map(sign=>{
      const arm=joint(trunk,.196*sign,.48,0),forearm=joint(arm,0,-.313,0);
      const thigh=joint(root,.097*sign,0,0),shin=joint(thigh,0,-.445,0),foot=joint(shin,0,-.439,0);
      return {sign,arm,forearm,thigh,shin,foot};
    });
    return {root,trunk,head,limbs,scale:p.keeper?1.055:.968+(i*7%12)*.005};
  });
  return {mesh,rigs};
}
