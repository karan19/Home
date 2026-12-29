import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, Raycaster, Vector3 } from 'three';
import { OUTSIDE } from '../src/config/outsideCoordinates.js';
import { lawnGeometry, pathGrass, steppingStones } from '../src/components/outside/lawnGeometry.js';
import { crossings, pavementY, road } from '../src/street/plan.js';
import { parkingLines } from '../src/street/parkedCars.js';
import { asphaltGeometry, paintGeometry, sidewalkSlabs, tactileStrip } from '../src/street/roadGeometry.js';

const mid = (road.near+road.far)/2;
const near = (actual,expected) => assert.ok(Math.abs(actual-expected)<1e-5,actual+' vs '+expected);

function heightAt(mesh,x,z) {
  const ray = new Raycaster(new Vector3(x,1,z),new Vector3(0,-1,0));
  return ray.intersectObject(mesh,false)[0]?.point.y;
}

test('asphalt ramps meet the sidewalks at both crossings and the tires at the parking bays',()=>{
  const asphalt = new Mesh(asphaltGeometry());
  const paint = new Mesh(paintGeometry());
  for (const x of crossings) {
    for (let i=0; i<9; i++) {
      const z=road.near+.5+i*.75;
      near(heightAt(asphalt,x,z),0);
      near(heightAt(paint,x,z),.0155);
    }
    for (const sign of [-1,1]) {
      near(heightAt(asphalt,x+sign*1.5,mid),0);
      near(heightAt(asphalt,x+sign*1.855,mid),-.0525);
      near(heightAt(asphalt,x+sign*2.21,mid),-.105);
    }
  }
  parkingLines((x,y,z,w,h,d)=>{
    assert.ok(z-d/2>road.near && z+d/2<road.far);
    near(heightAt(asphalt,x,z),-.105);
    near(heightAt(paint,x,z),y+h/2);
  });
});

test('slabs keep their edges at the curb and reuse a small material palette',()=>{
  const slabs=sidewalkSlabs();
  assert.equal(slabs.length,8*(road.right-road.left));
  assert.ok(new Set(slabs.map(item=>JSON.stringify(item[6]))).size<=6);
  for(const [x,y,z,w,h,d] of slabs) {
    assert.ok(x-w/2>=road.left && x+w/2<=road.right);
    assert.ok(z+d/2<=road.near+1e-6 || z-d/2>=road.far-1e-6);
    assert.ok(y+h/2>=0 && y+h/2<.016);
  }
  const tactile=tactileStrip();
  tactile.computeBoundingBox();
  near(tactile.boundingBox.max.y-.002,.016);
});

test('garden lawn meets the original level and the grass tufts leave the stepping stones clear',()=>{
  const {position:[x,y,z], size:[w,h,d]}=OUTSIDE.yard;
  const garden=lawnGeometry(x,z,w,d,h);
  garden.computeBoundingBox();
  near(garden.boundingBox.max.y+y,pavementY);
  const blades=pathGrass();
  const {position}=blades.attributes;
  assert.deepEqual(position.array,pathGrass().attributes.position.array);
  assert.ok(position.count/3<15000);
  for(let i=0; i<position.count; i+=3) {
    const bx=position.getX(i), bz=position.getZ(i);
    assert.ok(position.getY(i)<0 && position.getY(i+2)>0);
    assert.ok(steppingStones.every(([sx,sz])=>Math.abs(bx-sx)>.53 || Math.abs(bz-sz)>.22));
  }
});

test('street and garden grass share the same texture scale in metres',()=>{
  const samples = [[0,0,121,82,0],[.6,-.6,17.2,17.2,.1]];
  for(const [x,z,w,d,h] of samples) {
    const {position,uv,normal,color} = lawnGeometry(x,z,w,d,h).attributes;
    assert.equal(position.count,uv.count);
    assert.ok(color.array.every(tone=>Number.isFinite(tone)&&tone>0));
    for(let i=0;i<position.count;i++) {
      if(normal.getY(i)<.5) continue;
      const px=x+position.getX(i), pz=z+position.getZ(i);
      near(uv.getX(i),(.93*px+.37*pz)/5.6);
      near(uv.getY(i),(.37*px-.93*pz)/5.6);
    }
  }
});
