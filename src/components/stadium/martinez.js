import {MathUtils} from 'three';
import {players} from '../../config/foosball.js';

// StatsBomb Open Data match 3869685, shot 959edead-09fb-40b0-b6a3-72e73bd30d5a.
// https://github.com/statsbomb/open-data/blob/master/data/events/3869685.json
// Konaté's pass, right-foot half volley, left-foot save and Otamendi's
// next pass anchor the timeline. Flight arcs and intermediate runs are estimates.
const pass=.6, strike=pass+3.286, save=strike+.212606, end=save+3.168;
export const lastSave={
  minute:123,clock:122*60+40.49,side:-1,scorer:11,before:'3–3',after:'3–3',
  goalTime:save,end,diveStart:strike-.08,diveDirection:1,keeperView:true,
  scored:false,result:'SAVE',
  touches:[[pass,4,62.7,42.7],[strike,11,103.7,45.1],[save,0,109.7,44.1],
    [save+1.49,0,103,45],[end,0,97.5,45.8]],
};
// Pitch metres in attacking coordinates, including the bounce before the volley.
export const blockFlight=[
  [0,1.7,.132,2.16,0],[pass,2.3625,.132,2.295,7.45],
  [strike-.58,33.7,.132,4.04,.4],[strike,38.2375,.36,4.335,.052],
  [save,43.4875,.5,3.485,2.36],[save+1.49,37.625,.132,4.25,.74],
  [save+2.27,35.1,.132,4.58,.24],[save+2.72,33.9,.132,4.75,.08],
  [end,32.8125,.132,4.93,0]
];

// Starting XI slots map to late substitutes via shirtAt. Each row gives
// the start, the shot freeze frame and the run after the rebound.
const routes={
  FRA4:[61.4,42.5,66,44,69,44], FRA10:[76,28,103.2,36.1,111,37],
  FRA9:[74,35,94.5,38.9,100,40], FRA7:[71,65,89.7,60.5,99,57],
  FRA1:[18,39,20,39,21,39], FRA18:[55,27,61,30,63,30],
  FRA22:[57,19,68,21,74,24], FRA14:[64,32,78,34,81,35],
  FRA8:[63,49,75,47,78,45], FRA5:[58,60,72,62,75,61],
  ARG20:[81,40,102.3,41.2,108,43], ARG13:[79,31,101.9,36.7,109,38],
  ARG19:[83,43,95,43.8,97.95,45.65], ARG3:[75,56,93.5,52.9,99,50],
  ARG26:[74,19,93,24,99,29], ARG11:[68,24,80,29,85,31],
  ARG7:[70,38,84,42,89,43], ARG24:[66,48,82,48,85,48],
  ARG9:[58,34,62,38,60,37], ARG10:[58,51,66,53,68,54]
};
export const blockTracks=players.map(p=>{
  const key=p.team+p.number;
  if(key==='ARG23')return [[0,116,40],[2,115.7,40.6],[2.85,114.8,41.4],
    [3.48,113.45,42.75],[strike,111.15,43.5],[save,110.5,43.36],
    [save+.45,109.74,42.82],[end,109.6,42.7]];
  if(key==='FRA11')return [[0,77,49],[pass,79,48],[2.9,95,46],
    [strike,103.08,45.29],[save+.35,106.55,46.4],[end,108,48]];
  const [x,z,u,v,a,b]=routes[key];
  return [[0,x,z],[pass,x+.85,z],[strike,u,v],[end,a,b]];
});

const {smoothstep:s,lerp,clamp}=MathUtils;
// Fan out from a running stride into a split block, then sit back and
// draw the leg in. The keeper faces +X, his left boot extends toward -Z.
export function splitBlock(rig,t){
  const d=t-save, spread=s(d,-.34,0), land=s(d,.03,.41), recover=s(d,.52,1.6);
  const {root,trunk,limbs}=rig;
  const blend=s(d,-.46,-.12);
  if(!blend)return;
  root.rotation.set(0,Math.PI/2,0);
  root.position.y=lerp(root.position.y,.84-.25*spread-.36*land+.23*recover,blend);
  trunk.rotation.set(lerp(trunk.rotation.x,.2-.37*spread+.51*recover,blend),0,-.21*spread+.18*recover);
  for(const {sign,thigh,shin,foot,arm,forearm} of limbs){
    const left=sign===1;
    const bend=left?.96-.87*spread+1.14*recover:1.12+.96*spread-.45*recover;
    thigh.rotation.set(lerp(thigh.rotation.x,left?-.55-.88*spread-.24*land+.22*recover:-.63-.8*spread-.85*land+.57*recover,blend),
      sign*(left?.82:.54)*spread,sign*.24*(1-spread),'YXZ');
    shin.rotation.set(lerp(shin.rotation.x,bend,blend),0,0);
    foot.rotation.set(lerp(foot.rotation.x,left?-.05+.43*land:-.44+.55*land,blend),0,0);
    arm.rotation.set(lerp(arm.rotation.x,-.52+.32*spread,blend),0,
      lerp(arm.rotation.z,sign*(.44+1.26*spread-1.18*land),blend),'ZXY');
    forearm.rotation.set(lerp(forearm.rotation.x,-.65+.52*spread-.52*recover,blend),0,0);
  }
}

export function blockView(camera,t,eye,ball,look){
  const d=t-save, rush=s(d,-1.55,-.4), drop=s(d,-.35,.06);
  const land=s(d,.04,.43), up=s(d,.52,1.6);
  camera.position.set(eye.x+.14-.19*drop,1.67-.13*rush-.36*drop-.44*land+.37*up,
    eye.z+.12*drop);
  const dx=Math.max(.4,ball.x-camera.position.x), dz=ball.z-camera.position.z;
  // Anticipate the block instead of whipping the camera as the ball
  // reverses direction within a single frame.
  const track=s(d,-.24,-.012)*(1-s(d,.01,.24));
  const pitch=Math.atan2(ball.y-camera.position.y,Math.hypot(dx,dz));
  camera.rotation.set(lerp(-.08+.53*pitch,-.41,track)-look.pitch,
    -Math.PI/2-lerp(Math.atan2(dz,dx)*.82,-.58,track)-look.yaw,
    -.15*drop+.13*up,'YXZ');
  const fov=lerp(clamp(76/camera.aspect,62,94),96,s(d,-.65,-.06)*(1-s(d,.12,.84)));
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
}
