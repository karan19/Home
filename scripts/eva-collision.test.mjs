import test from 'node:test';
import assert from 'node:assert/strict';
import { evaCameraLimit, maxEVAReach, moveEVA } from '../src/street/evaCollision.js';
import { shipHit } from '../src/street/stationWalk.js';

const suit=(x,height,z)=>({area:'eva',x,height,z,yaw:0,heading:0});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);

test('take off across the walkable berth, stop on the deck and clear the shuttle',()=>{
  const w=suit(-3.6,0,3.2);
  close(moveEVA(w,0,-5,0),0);
  for (let x=-7;x<=7;x+=.5) for (let z=-7.5;z<=10;z+=.5) {
    if (Math.abs(x)-z>13.32 || shipHit(x,null,z,.36)) continue;
    close(moveEVA(suit(x,0,z),0,.6,0),.6);
  }
  close(moveEVA(w,0,6,0),6);
  close(moveEVA(w,7,0,0),7);
  close(moveEVA(w,0,-7,0),6);
  moveEVA(w,-10,0,0);
  assert.ok(w.x>1.8 && w.x<2.1);
  assert.equal(w.area,'eva');
  assert.equal(w.yaw,0);
});

test('negative elevation is free off the platform and stops under it',()=>{
  const w=suit(-11,5,-9);
  close(moveEVA(w,0,-15,0),15);
  close(moveEVA(w,11,0,9),Math.hypot(11,9));
  moveEVA(w,0,25,0);
  assert.ok(w.height< -3.6 && w.height> -3.8);
  const below=suit(0,-8,0);
  moveEVA(below,0,0,4);
  close(below.height,-8);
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

test('long strides stop on both promenades, the spoke sweep, mast, lift and tilted lounge',()=>{
  for (const [x,y,z,step,lo,hi] of [
    [40,0,0,60,26,28],[30,0,0,60,19,21],[15,0,0,60,26,28],
    [0,0,55,-50,45,46],[3,23,55,-50,42,43],[0,55,55,-50,31,36],
  ]) {
    const w=suit(x,y,z);
    moveEVA(w,0,0,step);
    assert.ok(w.z>lo && w.z<hi,`x=${x} y=${y} z=${w.z}`);
  }
  const w=suit(20,0,19);
  close(moveEVA(w,0,0,5),5);
  moveEVA(w,-6,0,8);
  close(w.x,14);
  assert.ok(w.z<27);
});

test('125 metre boundary follows the station centre and permits a tangential glide',()=>{
  const w=suit(-51,0,29);
  moveEVA(w,-200,0,0);
  close(w.x,-maxEVAReach);
  close(moveEVA(w,-2,0,0),0);
  moveEVA(w,0,45,0);
  close(Math.hypot(w.x,w.height,w.z-29),125);
  assert.ok(w.height>40);
});

test('chase camera sweeps the height of the eyes and retracts along steep sightlines',()=>{
  const w=suit(-11,5,-9);
  close(evaCameraLimit(w,6,.12,6.1,6.6),6);
  for (const [height,pitch] of [[1,-1.55],[-6,1.55]]) {
    const near=suit(-6,height,0);
    const back=6*Math.cos(pitch);
    const distance=evaCameraLimit(near,back,pitch,height+1.1,height+1.6)/Math.cos(pitch);
    assert.ok(distance>1.5 && distance<2.6,`distance=${distance}`);
  }
});
