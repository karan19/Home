import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, Raycaster, Vector3 } from 'three';
import { addresses } from '../src/street/addresses.js';
import { places, pavementY } from '../src/street/plan.js';
import { buildingLots, foundationDepth, tripMatrix } from '../src/street/buildingLots.js';
import { streetArc, walkingRadius } from '../src/street/streetScale.js';
import { planting } from '../src/street/planting.js';
import { coastAt, depth, lapLength, midX, midZ, pole, radius, roadFrame, surface, surfaceFrame } from '../src/street/planet.js';
import { landscapeGeometry } from '../src/street/planetTerrain.js';

test('all four rigid buildings point out from the globe and meet the sidewalk at their entrances',()=>{
  for (const street of [false,true]) {
    const sample=street ? streetArc : roadFrame;
    const center=new Vector3(midX,street ? -walkingRadius : -radius,midZ);
    const lots=buildingLots(street);
    const normals=[];
    for (const [id,{door:[x,z]}] of Object.entries(places)) {
      const {matrix,up,middle,edge}=lots[id];
      const at=sample(addresses[id],middle);
      const radial=new Vector3(at.x,at.y,at.z).sub(center).normalize();
      assert.ok(up.distanceTo(radial)<1e-8,id);
      assert.ok(Math.abs(matrix.determinant()-1)<1e-8);
      for(const other of normals) assert.ok(other.distanceTo(up)>(street ? .009 : .3));
      normals.push(up);
      const front=sample(addresses[id],edge);
      const world=new Vector3(x,pavementY,edge).applyMatrix4(matrix);
      assert.ok(world.distanceTo(new Vector3(front.x,front.y+pavementY,front.z))<1e-8,id);
      const entrance=new Vector3(x,pavementY,z).applyMatrix4(matrix);
      const feet=new Vector3(addresses[id],pavementY,z).applyMatrix4(tripMatrix(addresses[id],z,street));
      assert.ok(entrance.distanceTo(feet)<1e-8,id);
    }
  }
});

test('the ground meets the foundations without poking through the floors at either scale',()=>{
  for(const street of [false,true]) {
    const ground=new Mesh(landscapeGeometry(street));
    ground.position.y=pavementY;
    ground.updateMatrixWorld();
    for (const [id,lot] of Object.entries(buildingLots(street))) {
      const down=lot.up.clone().negate();
      for(const dx of [-.48,0,.48]) for(const dz of [-.48,0,.48]) {
        const origin=new Vector3(lot.center+dx*lot.width,pavementY+1,lot.middle+dz*lot.length)
          .applyMatrix4(lot.matrix);
        const [hit]=new Raycaster(origin,down,0,1+foundationDepth).intersectObject(ground,false);
        assert.ok(hit && hit.distance>=1,`${id} at ${dx},${dz}`);
      }
    }
    ground.geometry.dispose();
  }
});

test('the globe curves through every address in both directions with no straight section',()=>{
  const center=new Vector3(midX,-radius,midZ);
  for (const at of Object.values(addresses)) for(let x=at-10;x<=at+10;x+=.5) {
    const f=roadFrame(x);
    const change=roadFrame(x+.5).angle-f.angle+.5/radius;
    assert.ok(Math.abs(Math.atan2(Math.sin(change),Math.cos(change)))<1e-10);
    for(const z of [1,8,14,20,27]) {
      const p=surface(x,z);
      assert.ok(Math.abs(p.distanceTo(center)-radius)<1e-4);
      assert.ok(p.distanceTo(surface(x+lapLength,z))<1e-8);
    }
  }
});

test('the equator is parameterized at unit speed across the neighborhood and seam',()=>{
  for(let i=0;i<=2048;i++) {
    const s=midX+lapLength*(i/2048-.5);
    const f=roadFrame(s), next=roadFrame(s+.0001);
    assert.ok(Math.abs((next.x-f.x)*10000-Math.cos(f.angle))<.00001);
    assert.ok(Math.abs((next.y-f.y)*10000-Math.sin(f.angle))<.00001);
    for(const side of [-1,1]) {
      const verge=surface(s,midZ+side*6);
      const p=roadFrame(s,midZ+side*6);
      assert.ok(verge.distanceTo(new Vector3(p.x,p.y,p.z))<1e-9);
      assert.ok(surface(s,midZ+side*pole).distanceTo(new Vector3(midX,-depth,midZ+side*radius))<1e-9);
    }
  }
});

test('coastal land and water face outwards and every tree stands on land',()=>{
  const terrain=landscapeGeometry();
  const {position,normal}=terrain.attributes;
  const c=new Vector3(midX,-depth,midZ), p=new Vector3(), n=new Vector3();
  assert.equal(terrain.groups.length,2);
  assert.equal(terrain.groups.reduce((count,group)=>count+group.count,0),terrain.index.count);
  for(let i=0;i<position.count;i++) {
    p.fromBufferAttribute(position,i).sub(c);
    n.fromBufferAttribute(normal,i);
    assert.ok(n.dot(p)>0);
    assert.ok(Math.abs(n.length()-1)<.00001);
  }
  for(const [x,,z] of planting(true).roots) {
    const frame=surfaceFrame(x,z);
    assert.ok(Math.abs(frame.determinant()-1)<1e-6);
    assert.ok(Math.abs(z-midZ)<coastAt(x,Math.sign(z-midZ))-1);
    assert.ok(p.setFromMatrixPosition(frame).sub(c).dot(n.setFromMatrixColumn(frame,1))>0);
  }
  terrain.dispose();
});
