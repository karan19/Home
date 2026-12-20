import {MathUtils,Vector3,Quaternion} from 'three';
import {players} from '../../config/foosball.js';

// StatsBomb Open Data, 3869685, shot 867b8791-49c0-4d98-a976-c0b4cfc1cb5a.
// WorldCupFinal ~514.5–522.7 s, reverse angle at 531.4–532.6.
// Coordinates are attacking 120 x 80. The rebound and off-ball runs are
// reconstructed. Slots remain the starting XI even after substitutions.
const strike=5.138, save=strike+.660113;
export const stoppage={
  minute:97,clock:96*60+32.088,side:1,scorer:10,before:'2–2',after:'2–2',
  goalTime:save,end:save+2.35,diveStart:save-.28,diveDirection:-1,
  scored:false,result:'SAVE',keeperView:true,
  touches:[
    [0,9,95.4,8.1,.006],[1.304,7,89.5,31,0],[2.209,7,89.5,31,.005],
    [2.953,10,92,54.7,0],[3.43,10,92.9,51.9,.002],[4.18,10,94.4,47.4,.002],
    [4.77,10,95.4,43.4,0],[strike,10,96.2,40.9,.016],
    [save,0,117.6,39.3,0],[save+.19,0,120,39,0],[save+.85,0,127,38,0]
  ]
};
const paths={
  ARG9:[[0,95.1,7.5],[1.4,96,10],[strike,102.1,16.3],[7,104,19]],
  ARG7:[[0,88,31],[1.304,88.9,30.7],[2.209,89.2,30.4],[strike,93.1,37.7],[7,94,40]],
  ARG10:[[0,89,61],[2.953,91.7,55.3],[3.43,92.6,52.5],[4.18,94.1,48],
    [4.77,95.1,44],[strike,95.66,41.28],[5.6,97.4,39.2],[6.6,98.6,37.8],[8,99,37]],
  FRA1:[[0,116,34],[1.6,117,38],[3,116.7,42.4],[4.5,117.1,41.1],
    [strike,117.6,39.9],[save-.28,118,39.93],[save,118.33,39.52],[save+.55,118.65,38.25],[8,118.7,38.2]]
};
// Start, shot freeze-frame, and follow-through.
const routes={
  FRA9:[88,17,90.5,27.9,91,31],FRA22:[99,54,101.2,47.1,103,46],
  FRA8:[95,37,98.9,41.6,98.2,40.7],FRA18:[103,34,100.7,39.5,101.7,40],
  FRA14:[96,32,100.8,36.5,101,38],FRA7:[93,12,93.4,22,94,23],
  FRA4:[102,21,105.4,33,106.5,35],FRA5:[104,26,103.4,29.5,105,32],
  FRA10:[66,51,72,48,73,48],FRA11:[80,59,88,52,89,51],
  ARG24:[92,47,101.1,52.2,103,51],ARG20:[101,28,102.7,35.9,105.4,36],
  ARG11:[100,20,103.6,26.7,108,31],ARG23:[21,37,23,39,23,39],
  ARG19:[72,19,77,22,78,23],ARG13:[61,37,66,38,67,38],
  ARG3:[83,10,88,15,90,16],ARG26:[79,65,85,61,87,61]
};
export const saveTracks=players.map(p=>{
  const key=p.team+p.number;
  if(paths[key])return paths[key];
  const [x,z,u,v,a,b]=routes[key];
  return [[0,x,z],[strike,u,v],[7.15,a,b]];
});

const {smoothstep:s,lerp}=MathUtils;
const down=new Vector3(0,-1,0),aim=new Vector3(),q=new Quaternion();
const windowAt=(d,a,b,c,e)=>s(d,a,b)*(1-s(d,c,e));

// High parry with the top hand. The normal low-dive recovery takes over
// after impact. Local +X is the keeper's left.
export function highSave(rig,t){
  const {root,trunk,limbs}=rig,d=t-save;
  const lift=windowAt(d,-.34,.015,.055,.51);
  const rise=windowAt(d,-.39,-.02,.06,.44);
  root.position.y=lerp(root.position.y,1.25,lift);
  root.rotation.x=lerp(root.rotation.x,-.69-.65*s(d,0,.39),rise);
  trunk.rotation.x*=1-rise;
  trunk.rotation.z*=1-rise;
  trunk.rotation.y*=1-rise;
  for(const limb of limbs){
    const left=limb.sign>0;
    const reach=windowAt(d,-.37,-.025,.055,.41);
    if(!reach)continue;
    if(left){
      aim.set(50.4,2.12,-.595).sub(root.position)
        .applyQuaternion(q.copy(root.quaternion).invert()).divideScalar(rig.scale)
        .sub(limb.arm.position).normalize();
    }else aim.set(-.46,.13,.45).normalize();
    q.setFromUnitVectors(down,aim);
    limb.arm.quaternion.slerp(q,reach);
    limb.forearm.rotation.x*=1-reach;
  }
}

export function keeperView(camera,t,eye,ball,look){
  const d=t-save;
  const set=windowAt(d,-1.65,-.85,-.36,-.08);
  const leap=windowAt(d,-.33,0,.04,.49);
  const fall=s(d,.06,.53);
  const up=s(d,.69,1.74);
  camera.position.set(eye.x-.18,1.64-.19*set+.14*leap-1.22*fall+.51*up,
    eye.z-.42*leap-.62*fall+.19*up);
  // Keep the shot in sight, then glance up as it clears the bar. Stop
  // tracking before it passes overhead to avoid a 180-degree camera spin.
  const dx=Math.max(.9,camera.position.x-ball.x);
  const pan=Math.atan2(ball.z-camera.position.z,dx)*(1-s(d,-.04,.15));
  const pitch=-.09+.12*s(d,-.72,-.22)+.56*windowAt(d,-.21,.055,.12,.52)-.05*fall;
  const roll=-.36*s(d,-.27,.06)-.32*fall+.59*up;
  camera.rotation.set(pitch-look.pitch,Math.PI/2+pan-look.yaw,roll,'YXZ');
  const fov=lerp(MathUtils.clamp(78/camera.aspect,64,93),98,windowAt(d,-.63,-.03,.16,.77));
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
}
