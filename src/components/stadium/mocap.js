import {MathUtils,Quaternion} from 'three';
import field from './fieldCapture.json' with {type:'json'};
import keeper from './keeperCapture.json' with {type:'json'};

const {lerp,smoothstep,clamp}=MathUtils;
const decode=frames=>frames.map(row=>Array.from({length:11},(_,j)=>
  new Quaternion().fromArray(row,j*4).normalize()));
const run=decode(field.run),kick=decode(field.kick);
const sample=new Quaternion();

function apply(bone,frames,frame,joint,weight,mirror){
  if(weight<=0)return;
  const i=Math.min(Math.floor(frame),frames.length-2);
  sample.slerpQuaternions(frames[i][joint],frames[i+1][joint],frame-i);
  if(mirror){sample.y*=-1;sample.z*=-1}
  bone.quaternion.slerp(sample,weight);
}

// Retain pitch-space root motion and planted boots. Blend back to the
// ball constraint around impact, including volleys above the source kick.
export function fieldPose(rig,state,speed,action,shot,since,sign,cheer){
  const running=smoothstep(speed,1.3,3.9)*(1-action)*(1-cheer);
  const striking=shot?action:0;
  if(!running && !striking)return;
  const cycle=state.phase*(run.length-1);
  const frame=clamp(25+since*60,0,kick.length-1);
  const mirror=sign===1;
  apply(rig.trunk,run,cycle,0,running,false);
  apply(rig.trunk,kick,frame,0,striking,mirror);
  for(let j=0;j<2;j++){
    const limb=rig.limbs[j],offset=1+5*j;
    const source=mirror?6-5*j:offset;
    apply(limb.arm,run,cycle,offset,running,false);
    apply(limb.forearm,run,cycle,offset+1,running,false);
    apply(limb.arm,kick,frame,source,striking,mirror);
    apply(limb.forearm,kick,frame,source+1,striking,mirror);
    const swing=running*state.feet[j].free;
    const drive=limb.sign===sign ? striking*smoothstep(Math.abs(since),.025,.155) : 0;
    apply(limb.thigh,run,cycle,offset+2,swing,false);
    apply(limb.shin,run,cycle,offset+3,swing,false);
    apply(limb.foot,run,cycle,offset+4,swing,false);
    apply(limb.thigh,kick,frame,source+2,drive,mirror);
    apply(limb.shin,kick,frame,source+3,drive,mirror);
    apply(limb.foot,kick,frame,source+4,drive,mirror);
  }
}

// WorldCupFinal 168.6s + frames 24–82 at 50 fps. Rear view through the
// net. Use measured roll and bilateral flexion, retaining depth from IK.
export function keeperPose(rig,elapsed,lowSide,direction,duration){
  const f=clamp(13+elapsed*16/duration,0,keeper.length-1);
  const i=Math.min(Math.floor(f),keeper.length-2);
  const at=k=>lerp(keeper[i][k],keeper[i+1][k],f-i);
  const weight=smoothstep(elapsed,-.41,-.18)*(1-smoothstep(elapsed,duration*.62,duration));
  if(!weight)return;
  const tilt=at(0);
  rig.root.rotation.x=lerp(rig.root.rotation.x,direction*tilt,
    weight*smoothstep(elapsed,.105,.19));
  for(const limb of rig.limbs){
    const leading=limb.sign===lowSide;
    // Bend around the knee while keeping an anchored ankle under the hips.
    const change=(at(leading?2:1)-limb.shin.rotation.x)*weight*.54*smoothstep(elapsed,.11,.23);
    limb.thigh.rotation.x-=change*.5;
    limb.shin.rotation.x+=change;
    limb.foot.rotation.x-=change*.5;
    const spread=Math.PI-at(leading?3:4);
    limb.arm.rotation.z=lerp(limb.arm.rotation.z,limb.sign*spread,
      weight*(1-smoothstep(elapsed,0,.23)));
  }
}
