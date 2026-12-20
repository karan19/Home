// node scripts/bake-football-mocap.mjs 02_03.bvh 10_01.bvh
// CMU Graphics Lab, BVH conversion by Bruce Hahne (cgspeed).
// Bake only the needed windows and convert the angled bind pose into local
// rotations for the neutral, vertically hanging limbs in playerDrivers.
import {readFileSync,writeFileSync} from 'node:fs';
import {BVHLoader} from 'three/addons/loaders/BVHLoader.js';
import {AnimationMixer,Quaternion,Vector3,Matrix4} from 'three';

const down=new Vector3(0,-1,0), up=new Vector3(0,1,0);
function bake(path,start,stop,yaw){
  const {clip,skeleton:{bones}}=new BVHLoader().parse(readFileSync(path,'utf8'));
  const mixer=new AnimationMixer(bones[0]);
  mixer.clipAction(clip).play();
  const pos=name=>bones.find(b=>b.name===name).getWorldPosition(new Vector3()).applyAxisAngle(up,yaw);
  const dir=(a,b)=>pos(b).sub(pos(a)).normalize();
  const frames=[];
  for(let i=start;i<=stop;i+=2){
    mixer.setTime(i/120);
    const y=dir('Hips','Neck');
    const z=dir('RightArm','LeftArm').cross(y).normalize();
    const x=y.clone().cross(z);
    const trunk=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z));
    const row=[...trunk.toArray()];
    for(const side of ['Right','Left']){
      const upper=dir(side+'Arm',side+'ForeArm'), lower=dir(side+'ForeArm',side+'Hand');
      const arm=new Quaternion().setFromUnitVectors(down,upper);
      const elbow=new Quaternion().setFromUnitVectors(down,lower.applyQuaternion(arm.clone().invert()));
      const thigh=new Quaternion().setFromUnitVectors(down,dir(side+'UpLeg',side+'Leg'));
      const shin=new Quaternion().setFromUnitVectors(down,dir(side+'Leg',side+'Foot').applyQuaternion(thigh.clone().invert()));
      const toe=dir(side+'Foot',side+'ToeBase');
      const boot=new Quaternion().setFromUnitVectors(new Vector3(0,0,1),toe);
      const ankle=thigh.clone().multiply(shin).invert().multiply(boot);
      row.push(...trunk.clone().invert().multiply(arm).toArray(),...elbow.toArray(),
        ...thigh.toArray(),...shin.toArray(),...ankle.toArray());
    }
    frames.push(row.map(x=>Math.round(x*10000)));
  }
  return frames;
}
const run=bake(process.argv[2],52,150,0);
const kick=bake(process.argv[3],550,650,.48);
// Close the stride seam over its final five samples.
for(let i=1;i<=5;i++){
  const row=run[run.length-6+i];
  for(let j=0;j<row.length;j+=4){
    const a=new Quaternion().fromArray(row,j).normalize();
    const b=new Quaternion().fromArray(run[0],j).normalize();
    row.splice(j,4,...a.slerp(b,i/5).toArray().map(v=>Math.round(v*10000)));
  }
}
writeFileSync('src/components/stadium/fieldCapture.json',JSON.stringify({run,kick})+'\n');
