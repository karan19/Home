import assert from 'node:assert/strict';
import test from 'node:test';
import { statSync } from 'node:fs';
import sharp from 'sharp';
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Raycaster, ShaderLib, Texture, Vector3 } from 'three';
import { contactCasters } from '../src/components/contactCasters.js';
import { roomLighting } from '../src/components/roomLighting.js';
import { displayScale, walkingPixelLimit } from '../src/street/displayScale.js';
import { streetMaterials } from '../src/street/localLights.js';
import { finishKind } from '../src/street/surfaceFinish.js';
import { basaltGeometry, nearbyStones, stoneField, stoneTypes } from '../src/street/lunarStones.js';
import { elevationBytes } from '../src/street/lunarGeometry.js';
import { lunarGeometry } from './lunar-fixture.mjs';
import { ladderHinge, ladderHit, moonRadius } from '../src/street/spaceMap.js';
import { boardingLadder, kestrelGeometry, ladderFold, ladderRotation } from '../src/street/spaceplaneGeometry.js';
import {shipHit} from '../src/street/stationWalk.js';
import { heavyBag } from '../src/components/upper-floor/fitness/heavyBag.js';
import { FITNESS } from '../src/config/upperFloorCoordinates.js';
import { drawPalms, bladeGeometry } from '../src/street/islandFoliage.js';
import { houseSite } from '../src/street/islandLayout.js';
import { stairJoinery, wallTrim } from '../src/components/homeJoinery.js';
import { STAIRCASE, STAIR_TREADS } from '../src/config/staircase.js';
import { LOFT } from '../src/config/loft.js';
import { pillowGeometry, shadeGeometry, curtainGeometry, runnerGeometry } from '../src/street/textiles.js';

test('contacts stay local to their own room and floor, including instanced furniture',()=>{
  const root=new Group(), room=new Group();
  root.position.set(37,6,-8);
  root.rotation.set(1.44,.37,-.5);
  root.add(room);
  const shape=new BoxGeometry(.48,1,.5);
  const chairs=new InstancedMesh(shape,new MeshStandardMaterial(),4);
  chairs.castShadow=true;
  chairs.position.set(1,0,.75);
  for(const [i,p] of [[0,[0,.5,0]],[1,[-1,.5,.75]],[2,[0,3.5,0]],[3,[-8,.5,0]]]) {
    chairs.setMatrixAt(i,new Matrix4().makeTranslation(...p));
  }
  room.add(chairs);
  const hidden=new Mesh(shape);
  hidden.visible=false;
  hidden.castShadow=true;
  hidden.position.y=.5;
  room.add(hidden);
  const floor={x:0,y:0,z:0,width:6,depth:4};
  const placements=contactCasters(root,floor).get(shape);
  assert.equal(placements.length,2);
  const p=new Vector3().setFromMatrixPosition(placements[1]);
  assert.ok(p.distanceTo(new Vector3(0,.5,1.5))<1e-6);
  assert.equal(contactCasters(root,{...floor,y:3}).get(shape).length,1);
  room.visible=false;
  assert.equal(contactCasters(root,floor).size,0);
});

test('stationary retina detail returns after motion without overriding manual low quality',()=>{
  const options={width:870,height:985,native:2,automatic:true,quality:{dpr:1.5}};
  assert.equal(displayScale(options),2);
  assert.equal(displayScale({...options,moving:true}),1.5);
  assert.equal(displayScale({...options,quality:{dpr:1},automatic:false}),1);
  assert.equal(displayScale({...options,quality:{dpr:1}}),2);
  for(const [moving,flight,max] of [[true,false,2700000],[false,false,4400000],[false,true,3200000]]) {
    const width=1600,height=1152;
    const dpr=displayScale({...options,moving,flight,width,height});
    assert.ok(dpr>=1 && dpr<=2 && dpr*dpr*width*height<=max);
  }
});

test('the surface finish retains existing detail maps and room lighting and restores shared materials',()=>{
  const map=new Texture(), material=new MeshStandardMaterial({map});
  const node=new Mesh(new BoxGeometry(),material);
  const frame={value:new Matrix4().makeRotationX(.4)};
  const compile=material.onBeforeCompile=shader=>roomLighting(shader,frame);
  const key=material.customProgramCacheKey;
  assert.equal(finishKind(material),'mapped');
  material.normalMap=new Texture();
  assert.equal(finishKind(material),null);
  material.normalMap=null;
  const surfaces=streetMaterials(8);
  surfaces.update(node);
  surfaces.update(node);
  assert.equal(map.anisotropy,8);
  const shader={...ShaderLib.standard,uniforms:{}};
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.worldToRoom,frame);
  assert.match(shader.fragmentShader,/roomPoint/);
  assert.match(shader.fragmentShader,/dot\(lamp.color,lamp.color\)/);
  assert.ok(shader.uniforms.finishSheet);
  assert.equal(shader.fragmentShader.split('uniform sampler2D finishSheet').length,2);
  surfaces.dispose();
  assert.equal(map.anisotropy,1);
  assert.equal(material.onBeforeCompile,compile);
  assert.equal(material.customProgramCacheKey,key);
});

test('offline surface maps retain their expected resolution and height grid size',async()=>{
  const root='public/surfaces/';
  for(const [name,size] of Object.entries({
    lroc:[4096,2048],lola:[2048,1024],earth:[2048,1024],lights:[2048,1024],
    'home-orbit':[448,576],'lunar-orbit':[448,576],'lunar-studies':[1536,768],
    basalt:[1024,1024],dust:[1024,1024],garden:[1024,512],materials:[2048,1024],
  })) {
    const {width,height}=await sharp(root+name+'.webp').metadata();
    assert.deepEqual([width,height],size,name);
  }
  assert.equal(statSync(root+'lola.bin').size,elevationBytes);
});

function triangles(mesh) {
  for (const a of Object.values(mesh.attributes)) assert.ok(a.array.every(Number.isFinite));
  const n=(mesh.index?.count ?? mesh.attributes.position.count)/3;
  assert.ok(Number.isInteger(n) && n>0);
  return n;
}

test('airframe and engines fit the walk and EVA collision model',()=>{
  const {body,glass,light,core,legs}=kestrelGeometry();
  assert.equal(body.attributes.plateSize.count,body.attributes.position.count);
  assert.ok(body.attributes.plateSize.array.some(value=>value>1));
  let count=0;
  for(const mesh of [body,glass,light,core]) {
    count+=triangles(mesh);
    const p=mesh.attributes.position;
    for(let i=0;i<p.count;i++) assert.ok(shipHit(p.getX(i),p.getY(i),p.getZ(i),.1));
  }
  for(const leg of legs) count+=triangles(leg.geometry);
  assert.ok(count<20000);
});

test('the starboard ladder stays within the boarding zone and folds clear of the apron',()=>{
  const geometry=boardingLadder(), position=geometry.attributes.position;
  assert.ok(triangles(geometry)<1400);
  const p=new Vector3(),base=new Vector3(...ladderHinge),axis=new Vector3(0,0,1);
  assert.equal(ladderFold(0),0);
  assert.equal(ladderFold(3.1),1);
  for(let step=0;step<=32;step++) {
    const altitude=step*.1;
    for(let i=0;i<position.count;i++) {
      p.fromBufferAttribute(position,i).applyAxisAngle(axis,ladderRotation*ladderFold(altitude)).add(base);
      assert.ok(p.y+altitude>=0);
      if(!step) assert.ok(ladderHit(p.x,p.z,.01) || shipHit(p.x,p.y,p.z,.1));
    }
  }
  geometry.dispose();
});

test('pleats, piping, stitching and chain links fit within a room budget',()=>{
  const {shell,metal}=heavyBag(FITNESS.punchingBag);
  assert.ok([shell,metal,pillowGeometry(),shadeGeometry()].reduce((n,g)=>n+triangles(g),0)<18000);
});

test('lunar surface detail stays planted and the opposite hemisphere is excluded from both passes',()=>{
  const {geometry}=lunarGeometry(moonRadius);
  const near=new Vector3(0,0,moonRadius),far=near.clone().negate();
  let cost=0;
  for (const [type,{count,range}] of stoneTypes.entries()) {
    const field=stoneField(geometry,type);
    const matrices=new Float32Array(count*16), colors=new Float32Array(count*3);
    const n=nearbyStones(field,near,matrices,colors);
    assert.ok(n>0 && n<count/3 && colors.every(Number.isFinite));
    cost+=n*triangles(basaltGeometry(type));
    const kept=matrices.slice(0,16*n);
    const k=nearbyStones(field,far,matrices,colors);
    assert.ok(k>0);
    const p=new Vector3();
    for(let i=0;i<k;i++) {
      p.fromArray(matrices,i*16+12);
      assert.ok(p.distanceTo(far)<=range && p.z<0);
    }
    assert.equal(nearbyStones(field,near,matrices,colors),n);
    assert.deepEqual(matrices.slice(0,16*n),kept);
  }
  assert.ok(cost<120000);
});

test('veranda approach stays clear of palm crowns and the new detail stays within budget',()=>{
  const x=houseSite.x, y=.38+1.24+1.18+5.19*Math.sin(.17);
  const z=houseSite.z-6.35*houseSite.scale-5.19*Math.cos(.17);
  let index=0,faces=0;
  drawPalms((a,b,c,color,shade)=>{
    assert.ok(Number.isFinite(a+b+c+shade));
    const d=c-z;
    assert.ok(Math.hypot(a-x,b-y,d)>1);
    assert.ok(d<=0 || d>=8 || Math.abs(a-x)>d*.5 || Math.abs(b-y)>d*.32);
    return index++;
  },(...ids)=>{
    for(const i of ids) assert.ok(i>=0 && i<index);
    faces+=2;
  });
  assert.ok(faces<120000);
  assert.ok(triangles(bladeGeometry())<=80);
  assert.ok(triangles(curtainGeometry())+triangles(runnerGeometry())<12000);
});

test('batching the step edges keeps each measured tread at the same elevation',()=>{
  for(const upper of [false,true]) {
    const pieces=stairJoinery(upper);
    const mesh=new Mesh(pieces.treads);
    const x=upper?LOFT.stairX:STAIRCASE.x;
    for(const step of upper?LOFT.steps:STAIR_TREADS) {
      for(const dx of [-.485,0,.485]) for(const dz of [-.096,0,.096]) {
        // Test the sole contact area, clear of the adjacent step's overhang.
        const ray=new Raycaster(new Vector3(x+dx,step.y+.45,step.z+dz),new Vector3(0,-1,0));
        const hit=ray.intersectObject(mesh)[0];
        assert.ok(hit && Math.abs(hit.point.y-step.y)<1e-5);
      }
    }
    assert.ok(Object.values(pieces).reduce((n,g)=>n+triangles(g),0)<7000);
  }
  for (const g of Object.values(wallTrim())) assert.ok(triangles(g)<1000);
});

test('walking adapts to persistent motion cost without reducing sharp stills or a manual quality choice',()=>{
  const sample=walkingPixelLimit();
  const options={quality:{dpr:1.5},width:865,height:980,native:2,automatic:true,moving:true};
  let motionLimit=Infinity;
  function move(n,fps) {
    for(let i=0;i<n;i++) {
      motionLimit=sample(1/fps,true,displayScale({...options,motionLimit}));
    }
    return displayScale({...options,motionLimit});
  }
  assert.equal(move(130,60),1.5);
  sample(.182,true,1.5);
  assert.equal(move(98,60),1.5,'one hitch must not reduce detail');
  for(let i=0;i<100;i++) sample(1/20,false,1.5);
  assert.equal(move(60,52),1.15);
  assert.equal(move(100,60),1.15);
  assert.equal(displayScale({...options,motionLimit,moving:false}),2);
  assert.equal(displayScale({...options,motionLimit,automatic:false}),1.5);
  assert.equal(move(120,48),1);
  assert.equal(move(120,28),1);
  assert.equal(displayScale({...options,motionLimit,moving:false}),2);
});
