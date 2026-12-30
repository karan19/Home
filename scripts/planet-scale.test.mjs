import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, Raycaster, Vector3 } from 'three';
import { addresses } from '../src/street/addresses.js';
import { places, pavementY } from '../src/street/plan.js';
import { lapLength, midX, midZ } from '../src/street/planet.js';
import { planetRoadGeometry } from '../src/street/planetRoad.js';
import { cameraHeight, furnitureFrame, horizon, streetArc, streetSurface, walkFrame, walkView } from '../src/street/streetScale.js';
import { freeWalk } from '../src/street/freeWalk.js';

const {concrete,asphalt}=planetRoadGeometry(true);
const sidewalk=new Mesh(concrete), road=new Mesh(asphalt);
const close=(actual,expected,epsilon=1e-7)=>
  assert.ok(Math.abs(actual-expected)<epsilon,`${actual} vs ${expected}`);

test('the walking horizon reaches ten times the tallest building height',()=>{
  const tallest=Math.max(...Object.values(places).map(({size})=>size[1]))-pavementY;
  close(horizon,10*tallest,.1);
  for (const sign of [-1,1]) {
    const at=s=>streetArc(midX+sign*s);
    close(at(0).y,0);
    close(at(.0001).angle,0);
    close(at(30).y,-.265,.001);
    close(at(50).y,-.735,.001);
  }
});

test('the pavement horizon falls about 96 m from the default camera on the curved block',()=>{
  const {z}=freeWalk();
  const back=walkView.boom*Math.cos(walkView.pitch);
  const eye=new Vector3(-back,cameraHeight,0).applyMatrix4(furnitureFrame(0,z));
  function visible(x) {
    const toPoint=streetSurface(x,z).sub(eye);
    const ray=new Raycaster(eye,toPoint.clone().normalize(),0,toPoint.length()-.1);
    return ray.intersectObject(sidewalk,false).length===0;
  }
  assert.ok(visible(95-back));
  assert.ok(!visible(98-back));
});

test('walking either way returns to the same curved sidewalk outside every entrance',()=>{
  for (const [id,{door:[,z]}] of Object.entries(places)) {
    const x=addresses[id];
    const at=z<midZ ? 8 : 20;
    const anchor=streetArc(x,at);
    for (const lap of [-2,-1,1,2]) {
      const f=walkFrame(x+lap*lapLength,at);
      for (const k of ['x','y','z','angle','latitude']) close(f[k],anchor[k]);
    }
  }
});

test('both sides of the lap boundary show the same scenery in the walking camera frame',()=>{
  const axis=new Vector3(0,0,1);
  function local(at,dx,z) {
    const f=streetArc(at);
    return streetSurface(at+dx,z).sub(new Vector3(f.x,f.y,midZ)).applyAxisAngle(axis,-f.angle);
  }
  for (const dx of [-120,-60,-1,0,1,60,120]) for (const dz of [-32,-14,-5,0,5,14,32]) {
    const a=local(midX-lapLength/2,dx,midZ+dz);
    const b=local(midX+lapLength/2,dx,midZ+dz);
    close(a.distanceTo(b),0);
  }
});

test('asphalt and both sidewalks continue through each end of the visible arc',()=>{
  for (const side of [-1,1]) for (const dx of [-120,-.001,.001,120]) {
    for (const dz of [-4.82,0,4.82]) {
      const frame=furnitureFrame(midX+side*lapLength/2+dx,midZ+dz);
      const down=new Vector3(0,-1,0).transformDirection(frame);
      const eye=new Vector3(0,1,0).applyMatrix4(frame);
      const ray=new Raycaster(eye,down,0,2);
      const [hit]=ray.intersectObject(dz ? sidewalk : road,false);
      assert.ok(hit);
      close(hit.distance,dz ? 1 : 1.105,.001);
    }
  }
});
