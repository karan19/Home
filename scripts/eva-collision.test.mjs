import test from 'node:test';
import assert from 'node:assert/strict';
import { evaCameraLimit, maxEVAReach, moveEVA } from '../src/street/evaCollision.js';
import { berthAction } from '../src/street/stationWalk.js';
import { portHeight } from '../src/street/spaceMap.js';

const suit=(x,height,z)=>({area:'eva',x,height,z,yaw:0,heading:0});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);

test('take off across the walkable berth, stop on the deck and clear the shuttle',()=>{
  const w=suit(-3.6,0,3.2);
  close(moveEVA(w,0,-5,0),0);
  let samples=0;
  for (let x=-6.15;x<=-2.4;x+=.25) for (let z=1.76;z<=10.1;z+=.25) {
    if (!berthAction(x,z)) continue;
    samples++;
    close(moveEVA(suit(x,0,z),0,.6,0),.6);
  }
  assert.ok(samples>400);
  close(moveEVA(w,0,6,0),6);
  close(moveEVA(w,7,0,0),7);
  close(moveEVA(w,0,-7,0),7);
  close(moveEVA(w,0,1,0),1);
  moveEVA(w,-10,0,0);
  assert.ok(w.x>1.8 && w.x<2.1);
  assert.equal(w.area,'eva');
  assert.equal(w.yaw,0);
});

test('open space under the fuselage, solid underside beneath the transfer bridge',()=>{
  const w=suit(-11,5,-9);
  close(moveEVA(w,0,-15,0),15);
  close(moveEVA(w,7,0,13),Math.hypot(7,13));
  moveEVA(w,0,25,0);
  assert.ok(w.height< -2.49 && w.height> -2.61);
  const below=suit(0,-8,0);
  moveEVA(below,0,0,4);
  close(below.height,-8);
  close(moveEVA(below,0,6,0),6);
  moveEVA(below,0,5,0);
  assert.ok(below.height<=-.86 && below.height>=-.97);
});

test('full circuit clears the outer wheel, aft side, lounge and underside',()=>{
  const w=suit(-11,5,-9);
  for (const [dx,dy,dz] of [[-40,0,0],[0,0,65],[51,0,0],[0,65,0],[0,0,-65],
    [51,0,0],[0,-125,0],[0,0,65],[-102,0,0],[0,60,0],[0,0,-65],[40,0,0]]) {
    close(moveEVA(w,dx,dy,dz),Math.hypot(dx,dy,dz));
  }
  close(w.x,-11);
  close(w.height,5);
  close(w.z,-9);
});

test('long strides stop on modules, engines, spoke, aft cap, lift, lounge and both locks',()=>{
  for (const [x,y,z,step,lo,hi] of [
    [32,0,0,60,22.4,22.6],[26,0,0,60,21.3,21.5],[15,0,0,60,26.5,26.8],
    [0,0,55,-50,45,46],[-5,-4,0,45,15.1,15.3],[-8.68,-8,0,45,12.6,12.8],
    [-3.6,1,4,50,10.1,10.3],[5,0,3,20,9.7,9.9],
  ]) {
    const w=suit(x,y,z);
    moveEVA(w,0,0,step);
    assert.ok(w.z>lo && w.z<hi,`x=${x} y=${y} z=${w.z}`);
  }
  const w=suit(17,0,19);
  close(moveEVA(w,0,0,5),5);
  moveEVA(w,-6,0,8);
  close(w.x,11);
  assert.ok(w.z<27.1);
  // The former tall elevator is gone. Space above the rim and aft of
  // the spokes is now open.
  close(moveEVA(suit(3,18,55),0,0,-23),23);
  close(moveEVA(suit(34,0,0),0,0,60),60);
  close(moveEVA(suit(0,55,55),0,0,-50),50);
});

test('125 metre boundary follows the station centre and permits a tangential glide',()=>{
  const w=suit(-51,portHeight,29);
  moveEVA(w,-200,0,0);
  close(w.x,-maxEVAReach);
  close(moveEVA(w,-2,0,0),0);
  moveEVA(w,0,45,0);
  close(Math.hypot(w.x,w.height-portHeight,w.z-29),125);
  assert.ok(w.height>40);
});

test('chase camera sweeps the height of the eyes and retracts along steep sightlines',()=>{
  const w=suit(-11,5,-9);
  close(evaCameraLimit(w,6,.12,6.1,6.6),6);
  for (const [height,pitch] of [[1,-1.55],[-4.6,1.55]]) {
    const near=suit(-6,height,4);
    const back=6*Math.cos(pitch);
    const distance=evaCameraLimit(near,back,pitch,height+1.1,height+1.6)/Math.cos(pitch);
    assert.ok(distance>1.5 && distance<2.6,`distance=${distance}`);
  }
});
