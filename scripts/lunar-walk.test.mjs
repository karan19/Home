import test from 'node:test';
import assert from 'node:assert/strict';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { lunarGeometry } from './lunar-fixture.mjs';
import { initMoonWalk, lunarRadiusAt, moveMoonWalk } from '../src/street/lunarWalk.js';
import { landingSite, moon, moonRadius, moonRotation, siteRotation } from '../src/street/spaceMap.js';

const {geometry}=lunarGeometry(moonRadius);
const near=(value,target,tolerance=1e-6)=>assert.ok(Math.abs(value-target)<tolerance,value+' vs '+target);
const position=walk=>new Vector3().setFromMatrixPosition(walk.frame);

test('astronaut starts alongside the parked shuttle on the level landing circle',()=>{
  const walk=initMoonWalk({});
  const local=position(walk).sub(landingSite).applyQuaternion(siteRotation.clone().invert());
  near(local.x,-3.6);
  near(local.y,0);
  near(local.z,3.2);
  near(walk.bearing,Math.atan2(3.6,-3.2));
  assert.ok(walk.canBoard);
  const before=walk.frame.clone();
  assert.equal(moveMoonWalk(walk,0,0,geometry),0);
  assert.ok(walk.frame.equals(before));
  moveMoonWalk(walk,0,.1);
  assert.ok(Number.isFinite(walk.frame.determinant()));
});

test('the boarding ladder, hull, wings and landing lights block steps and allow a slide along the free axis',()=>{
  const w=initMoonWalk({});
  moveMoonWalk(w,5,0,geometry);
  assert.ok(w.x< -2.48 && w.x> -2.58);
  assert.ok(w.canBoard);
  const x=w.x;
  moveMoonWalk(w,1,1,geometry);
  assert.ok(w.x< -1.88 && w.x>=x && w.z>4);
  const nose=initMoonWalk({});
  moveMoonWalk(nose,0,1.45,geometry);
  moveMoonWalk(nose,5,0,geometry);
  assert.ok(nose.x< -1.88 && nose.x> -2.06);
  const wing=initMoonWalk({});
  moveMoonWalk(wing,0,-12,geometry);
  assert.ok(wing.z>1.2 && wing.z<1.38);
  const light=initMoonWalk({});
  moveMoonWalk(light,-.5,.9,geometry);
  const p=5.8/Math.sqrt(2);
  assert.ok(Math.hypot(light.x+p,light.z-p)>=.42);
});

test('surface sampling agrees with all mesh vertices, including the poles and longitude seam',()=>{
  const v=new Vector3(), coords=geometry.attributes.position;
  for (let i=0;i<coords.count;i++) {
    v.fromBufferAttribute(coords,i);
    near(lunarRadiusAt(geometry,v),v.length());
  }
});

test('a walk across the far side follows the rendered triangles and returns to the same ship',()=>{
  const walk=initMoonWalk({}), start=walk.frame.clone();
  const mesh=new Mesh(geometry,new MeshBasicMaterial({side:DoubleSide}));
  const ray=new Raycaster(), inverse=moonRotation.clone().invert();
  const previous=new Vector3().setFromMatrixColumn(walk.frame,2);
  for (let i=0;i<3000;i++) {
    near(moveMoonWalk(walk,0,.1,geometry),.1);
    near(walk.frame.determinant(),1);
    const forward=new Vector3().setFromMatrixColumn(walk.frame,2);
    assert.ok(forward.angleTo(previous)<.01);
    previous.copy(forward);
    if (i%50===0) {
      const feet=position(walk).sub(moon).applyQuaternion(inverse);
      ray.ray.direction.copy(feet).normalize();
      near(feet.length(),ray.intersectObject(mesh)[0].distance);
    }
    if (i===2550) {
      assert.ok(walk.range>250);
      assert.ok(!walk.canBoard);
    }
  }
  for (let i=0;i<3000;i++) moveMoonWalk(walk,0,-.1,geometry);
  assert.ok(walk.canBoard);
  walk.frame.elements.forEach((v,i)=>near(v,start.elements[i]));
  mesh.material.dispose();
});
