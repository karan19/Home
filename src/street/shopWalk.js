import { cafeCenter, cafePots, officeCenter, pavementY, places, shopRugs } from './plan.js';
import { gymPiers, shopfronts } from './shopfronts.js';
import { blocked, solid } from './walkBounds.js';
import { gymSupport, platforms, tracks } from './gymPlan.js';
import { chairSize, pods, whiteboard } from '../studio/officePlan.js';

// Work in the shopfront frame. +Z points onto the street at all three
// addresses. Keep the entry lane, the gaps at the sides of furniture
// and the open gym bays independent of the guided activity paths.
function plan(id,fixtures) {
  const {opening,position}=shopfronts[id];
  const [width,height,depth]=places[id].size;
  const interior=[solid(0,.08-depth,width,.16,height)];
  const exterior=[solid(0,-depth/2,width+.24,depth+.24,.34,height-.09)];
  for (const s of [-1,1]) {
    // The café and studio have their own permanent west wall. All the
    // other side windows belong to the removable Shopfront group.
    const side=s<0 && id!=='gym' ? interior : exterior;
    side.push(solid(s*(width/2-.09),-depth/2,.18,depth,height));
    if (id!=='gym') exterior.push(solid(s*(width+opening)/4,-.062,(width-opening)/2,.18,height));
    if (id==='cafe') exterior.push(solid(s*1.08,-.41,.13,1.04,2.39),
      solid(s*3.415,.66,4.58,1.36,.54,2.4));
    if (id==='office') exterior.push(solid(s*1.26,.123,.19,.52,2.86),solid(s*7.89,.234,.35,.58,3));
  }
  if (id==='gym') {
    for(const [x,,z,w,,d] of gymPiers) exterior.push(solid(x,z,w+.044,d+.038,height));
    for(const s of [-1,1]) {
      for(const x of [1.574,5.917]) exterior.push(solid(s*x,-.042,.094,.191,2.5));
      exterior.push(solid(s*6.477,-.091,.13,.13,3),solid(s*3.821,-.042,4.7,.23,.743,2.3));
    }
  } else exterior.push(solid(0,.018,opening,.22,height-2.37,2.37));
  if (id==='office') {
    exterior.push(solid(-5.011,.22,3.84,.45,2.82),solid(5.717,.32,3.46,.474,.375),
      solid(0,1.005,3.96,1.36,.204,2.73));
    for(const s of [-1,1]) exterior.push(solid(s*1.908,.114,1.089,.123,2.383));
  }
  const origin=id==='cafe'?cafeCenter:id==='office'?officeCenter:position;
  const sign=id==='cafe' ? 1 : -1;
  const u=sign*(origin[0]-position[0]), v=sign*(origin[2]-position[2]);
  fixtures((x,z,...size)=>interior.push(solid(x+u,z+v,...size)),interior);
  const rugs=(shopRugs[id]??[]).map(([x,y,z,w,d])=>solid(x+u,z+v,w,d,y));
  return {id,width,depth,rugs,boxes:[...interior,...exterior],interior,sign,z:position[2],lift:position[1]-pavementY};
}

const cafe=plan('cafe',(put,boxes)=>{
  for(const [x,z] of cafePots) boxes.push(solid(x,z,.556,.556,.498));
  for(const x of [-4.23,-2.08,2.08,4.23]) {
    boxes.push(solid(x,1.38,.74,.74,.76));
    for(const s of [-1,1]) boxes.push(solid(x+s*.65,1.38+s*.045,.44,.45,.89));
  }
  // Service counter, window bar and shelves.
  put(-.25,-3.12,8.04,.72,1.48);
  put(-.28,-1.41,6.62,1.08,1.35);
  put(-4.82,-1.22,.67,4.4,1.027);
  put(-4.56,-2.97,.43,.53,.36);
  put(6.13,-.64,.2,5.79,1.34);
  for(const z of [-1.81,-.74,.33]) put(-4.39,z,.47,.47,.73);
  put(-4.69,4.45,.33,1,1.8);
  put(-4.54,2.94,.63,1.41,1.2);
  put(-4.51,1.73,.43,.39,1.2);
  put(-4.52,1.16,.493,.503,1.78);
  put(-3.606,4.46,1.042,.943,.39);
  put(-3.12,2.63,.92,2.16,.86);
  put(-.82,2.28,.92,.91,.91);
  put(-1.97,2.65,.96,.96,.52);
  // Dining room, booth seats and individual chairs.
  put(5.56,-.58,.72,4.92,1.14);
  for(const z of [-2.11,-.56,.99]) put(4.79,z,.79,.79,.751);
  put(5.55,2.56,.42,.42,1.72);
  put(2.36,3.09,2.84,1.09,.79);
  for(const i of [-1,1]) for(const j of [-1,1]) put(2.36+.64*i,3.09+.794*j,.46,.49,.91);
});

const office=plan('office',put=>{
  // Glazed meeting room. The gap at the right corner is its door.
  put(-5.45,-.46,4.91,.08,3.1);
  put(-3,-3.34,.09,3.6,3.1);
  put(-5.45,-2.74,1.27,2.93,.79);
  put(-5.45,-5.02,3.08,.35,.66);
  const {x,z,yaw,width,depth,height}=whiteboard;
  const c=Math.abs(Math.cos(yaw)),sine=Math.abs(Math.sin(yaw));
  put(-5.45+x,-2.79+z,width*c+depth*sine,depth*c+width*sine,height,.031);
  // Only the ceramic pots block a walker. Leaves can overhang the aisle.
  put(-7.33,-4.69,.36,.46,.32);
  put(-.55,-4.78,.20,.25,.17);
  for(const s of [-1,1]) for(const z of [-.91,.02,.95]) put(-5.45+s*.97,-2.79+z,.59,.55,.87);
  // Workstations, chairs, server rack and robotics bench.
  const [cw,ch,cd]=chairSize;
  put(.37,-1.74,5.53,1.77,1.36);
  for(const s of [-1,1]) {
    put(-1.49,-1.74+s*1.34,cw,cd,ch,.038);
    put(.37+s*.17,-1.74+s*1.49,cw,cd,ch,.038);
    put(s>0?1.78:2.23,s>0?.16:-3.08,cw,cd,ch,.038);
  }
  put(-.04,3.77,2.91,.84,1.6);
  put(1.85,3.7,.79,.94,2.07);
  const [pw,ph,pd]=pods.size;
  for(const x of pods.xs) put(x,pods.z+.025,pw,pd+.05,ph);
  put(5.71,-1.49,1.84,1.54,1.04);
  // Coffee bar, lounge, reception wall and desk.
  put(-7.42,1.56,.84,3.59,1.65);
  put(-7.67,4.8,.3,1,1.8);
  put(-6.58,4.63,1.07,.74,.36);
  put(-3.77,1.91,2.61,1,.86);
  for(const s of [-1,1]) put(-3.71+s*1.57,3.78,.92,.92,.92);
  put(-3.69,3.26,1.17,1.17,.53);
  put(-5.56,1.89,.56,.48,1.88);
  put(5.41,1.13,4.42,.17,2.58);
  put(5.41,3.24,3.43,.86,1.47);
  put(5.41,2.22,.62,.69,1.2);
  for (const [x,z] of [[-1.78,1.74],[3.53,1.77],[7.43,-2.74],[3.53,-4.46],[-2.25,-4.4]]) put(x,z,.41,.41,1.53);
});

const gym=plan('gym',put=>{
  for(const s of [-1,1]) {
    put(s*.965,-8.45,.48,.48,1.24);
    put(s*5.95,-.54,.54,.54,1.24);
  }
  for(const x of platforms) {
    put(x,-6.77,2.13,.39,1.49);
    for(const s of [-1,1]) put(x+s*.57,-7.31,.11,1.09,2.26);
    put(x,-6.38,.51,1.44,.52);
  }
  put(-3.72,-3.36,3.44,.73,1.04);
  for(const x of [-4.66,-2.78]) put(x,-1.64,.49,1.44,.52);
  for(const x of tracks) {
    put(x,-7.16,.97,.74,1.52);
    for (const s of [-1,1]) put(x+s*.413,-6.72,.08,1.02,1.15);
  }
  put(5.19,-2.88,.76,1.57,.81);
  put(5.21,-1.47,.58,.27,.72);
  put(5.65,-8.36,1.08,.7,2.1);
  put(5.97,-5.49,.4,.35,1.6);
});

export const shops={cafe,office,gym};

// Undefined means outside the shop plot. Null is actual geometry and
// must not fall through to the grass directly under the room.
export function shopFloor(shop,x,z) {
  const {id,boxes,width,depth,lift}=shop;
  if (Math.abs(x)>width/2+1 || z< -depth-.5 || z>(id==='cafe'?2.21:.93)) return;
  if (blocked(boxes,x,0,z)) return null;
  if (Math.abs(x)>width/2 || z< -depth) return;
  if (z>0) {
    if (id==='cafe') return z<=.36 && Math.abs(x)<1.3?lift:.015;
    const onStep=id==='gym' ? z<=.52 && Math.abs(x)<=1.3 : z<=.62 && Math.abs(x)<=1.11;
    return onStep ? lift : z<=.5 ? .005 : 0;
  }
  if (id==='gym') return lift+gymSupport(x,z);
  for(const [left,,near,right,height,far] of shop.rugs) {
    if (x>=left && x<=right && z>=near && z<=far) return lift+height;
  }
  return lift;
}
