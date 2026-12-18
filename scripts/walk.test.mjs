import test from 'node:test';
import assert from 'node:assert/strict';
import { stops, moveWalker, surface } from '../src/utils/walk.js';

test('all room shortcuts start on walkable floors', () => {
  for (const {x,y,z} of stops) assert.equal(surface(x,z,y),y);
});

test('walk both stair flights in both directions via the landing', () => {
  const p = {x:0, y:.1, z:3.62};
  const route = [[-2.75,0],[0,-4.5],[-1.95,0],[0,4.4],[3,0]];
  for (const [dx,dz] of route) moveWalker(p,dx,dz,[]);
  assert.equal(p.y,6);
  assert.ok(Math.abs(p.x + 1.7)<.01);
  for (const [dx,dz] of route.reverse()) moveWalker(p,-dx,-dz,[]);
  assert.equal(p.y,.1);
  assert.ok(Math.abs(p.x)<.01);
});

test('walls, stair voids and furniture block movement while allowing sliding', () => {
  const p = {x:0,y:3,z:1};
  moveWalker(p,-5,0,[]);
  assert.ok(p.x >= -2.01);
  moveWalker(p,5,1,[{min:{x:0,y:3,z:0},max:{x:1,y:4,z:3}}]);
  assert.ok(p.x <= 0 && p.z > 1.99);
  moveWalker(p,0,5,[]);
  assert.ok(p.z <= 3.55);
});

test('walk out through the front door, cross the street and come back',()=>{
  const p={...stops.find(s=>s.name==='Front door')};
  moveWalker(p,0,15.95,[]);
  assert.ok(p.z>19 && p.y<0);
  moveWalker(p,0,-15.95,[]);
  assert.ok(Math.abs(p.z-3.14)<.001);
  assert.equal(p.y,.1);
  moveWalker(p,1,0,[]);
  moveWalker(p,0,4,[]);
  assert.ok(p.z<3.8);
});

test('outdoor walking respects the neighboring houses, cars and yard fence',()=>{
  const p={...stops.find(s=>s.name==='Neighborhood')};
  moveWalker(p,25,0,[]);
  assert.equal(Math.round(p.x),25);
  moveWalker(p,0,5,[],[{position:{x:25,z:13}}]);
  assert.ok(p.z<12);
  moveWalker(p,0,25,[]);
  assert.ok(p.z>19 && p.z<27);
  const yard={x:0,z:-7,y:-.25};
  moveWalker(yard,0,-20,[]);
  assert.ok(yard.z>-10.8);
});

test('arrows turn and tilt without translating, WASD follows the new heading',async()=>{
  const {advanceWalker}=await import('../src/utils/walk.js');
  const p={x:0,z:10.2,y:-.186,yaw:0,pitch:0,keys:new Set(['ArrowRight','ArrowUp']),stickX:0,stickY:0};
  for(let i=0;i<17;i++) advanceWalker(p,.05,[]);
  assert.equal(p.x,0);
  assert.equal(p.z,10.2);
  assert.ok(p.pitch>1 && Math.abs(p.yaw+Math.PI/2)<.01);
  p.keys=new Set(['KeyW','ArrowDown']);
  for(let i=0;i<60;i++) advanceWalker(p,.05,[]);
  assert.ok(p.x>9 && p.pitch===-1.38);
});
