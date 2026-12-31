import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Group, Mesh, MeshStandardMaterial, ShaderLib, SkinnedMesh, Vector3, Vector4 } from 'three';
import { OUTSIDE, driveway, lampPost } from '../src/config/outsideCoordinates.js';
import { lanternGeometry } from '../src/shared/lanternGeometry.js';
import { freeWalk, advanceFreeWalk } from '../src/street/freeWalk.js';
import { homeFloor } from '../src/street/homeWalk.js';
import { lanternArc, postContact } from '../src/street/lanternLight.js';
import { lanternShadow, shadowSource } from '../src/street/lanternShadow.js';
import { pavementY } from '../src/street/plan.js';
import { streetMaterials } from '../src/street/localLights.js';
import { lapLength, midX, midZ, streetFrame } from '../src/street/planet.js';
import { planetRoadGeometry } from '../src/street/planetRoad.js';
import { approaches, furnitureFrame } from '../src/street/streetScale.js';
import { lamps, lantern } from '../src/street/streetFurniture.js';

const near=(a,b,err=1e-6)=>assert.ok(Math.abs(a-b)<err,`${a} vs ${b}`);

test('the smaller street and garden lanterns fit the original SimReady bulb at 1:1 scale',()=>{
  const file=readFileSync(new URL('../public/models/simready/bulb.glb',import.meta.url));
  const doc=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
  const bounds=new Box3();
  for(const piece of doc.meshes[0].primitives) {
    const {min,max}=doc.accessors[piece.attributes.POSITION];
    const part=new Box3(new Vector3(...min),new Vector3(...max));
    bounds.union(part);
    if(doc.materials[piece.material].alphaMode==='BLEND') {
      near(part.getCenter(new Vector3()).y,lampPost.glassCenter,.0001);
    }
  }
  near(bounds.max.y,.0481,.0002);
  near(bounds.max.x-bounds.min.x,.0231,.0002);
  for (const garden of [false,true]) {
    const {metal,glass}=lanternGeometry(garden);
    const scale=garden ? lampPost.gardenScale : 1;
    let triangles=0;
    for (const g of [metal,glass]) {
      g.computeBoundingBox();
      triangles+=g.index.count/3;
      for(const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite));
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++) if(p.getY(i)*scale<1.85) {
        assert.ok(Math.hypot(p.getX(i),p.getZ(i))<=lampPost.foot+1e-6);
      }
    }
    near(metal.boundingBox.min.y,0);
    near(metal.boundingBox.max.y,lampPost.height);
    assert.ok(metal.boundingBox.max.x<=.18);
    assert.ok(metal.boundingBox.max.y<=3.5);
    const bulb=bounds.clone().translate(new Vector3(0,lampPost.bulbY*scale-lampPost.glassCenter,0));
    const pane=glass.boundingBox.clone();
    pane.max.multiplyScalar(scale);
    pane.min.multiplyScalar(scale);
    assert.ok(pane.containsBox(bulb));
    assert.ok(triangles<4500);
  }
});

test('the analytical light sources meet every bulb on the globe and both street approaches',()=>{
  for (const street of [false,true]) {
    const frame=street ? furnitureFrame : streetFrame;
    const {x:r,y:radial,z:lateral,w:power}=lanternArc(street,true);
    assert.ok(power>0);
    assert.equal(lanternArc(street,false).w,0);
    for(const [x,z] of street ? approaches(lamps) : lamps) {
      const n=Math.round((x-lantern.offset)/lantern.interval);
      const angle=(lantern.offset+n*lantern.interval-midX)/r;
      const source=new Vector3(midX+radial*Math.sin(angle),radial*Math.cos(angle)-r,
        midZ+(n%2 ? lateral : -lateral));
      const bulb=new Vector3(0,lantern.bulbY,0).applyMatrix4(frame(x,z));
      near(bulb.distanceTo(source),0);
    }
    const {position,postOffset}=planetRoadGeometry(street).concrete.attributes;
    assert.equal(position.count,postOffset.count);
    assert.ok(postOffset.array.every(Number.isFinite));
  }
});

test('walking stops at the circular shoe on either curb even after wrapping',()=>{
  for (const [x,z] of lamps) {
    const run=freeWalk(x+lapLength);
    run.z=z<midZ?9.18:18.82;
    run.keys.add(z<midZ?'d':'a');
    for(let i=0;i<45;i++) advanceFreeWalk(run,1/60);
    const gap=Math.abs(z-run.z)-lampPost.foot;
    assert.ok(gap>=.32-1e-6 && gap<.32+1.65/60);
    near(run.motion.speed,0);
  }
  for(const [x,z] of OUTSIDE.yard.lamps) {
    assert.equal(homeFloor(x,z),null);
    assert.ok(Math.abs(x-driveway.x)>driveway.width/2+lampPost.foot*lampPost.gardenScale ||
      Math.abs(z-driveway.z)>driveway.depth/2+lampPost.foot*lampPost.gardenScale);
  }
});

test('only outdoor receivers use lantern lighting, and changing time updates existing shader uniforms',()=>{
  const root=new Group(), block=new Group();
  block.userData.lanternReceiver=true;
  block.userData.lanternPaving=true;
  const sidewalk=new MeshStandardMaterial({onBeforeCompile:postContact});
  const indoor=new MeshStandardMaterial();
  root.add(block.add(new Mesh(undefined,sidewalk)),new Mesh(undefined,indoor));
  const light=streetMaterials();
  light.update(root);
  const compile=material=>{
    const shader={...ShaderLib.standard,uniforms:{}};
    material.onBeforeCompile(shader);
    return shader;
  };
  const shader=compile(sidewalk);
  assert.match(shader.vertexShader,/attribute vec2 postOffset/);
  assert.match(shader.fragmentShader,/#define LANTERN_SHADOW/);
  assert.equal(shader.uniforms.shadowBulb.value.w,0);
  assert.match(shader.fragmentShader,/directLight.color=.*lanternArc/);
  assert.doesNotMatch(compile(indoor).fragmentShader,/lanternArc/);
  light.setLanterns(true,true);
  assert.ok(shader.uniforms.lanternArc.value.equals(lanternArc(true,true)));
  light.setLanterns(false,false);
  assert.equal(shader.uniforms.lanternArc.value.w,0);
  light.dispose();
  assert.equal(sidewalk.onBeforeCompile,postContact);
});

test('a single night shadow follows the live rig through a reload and clears away from the lamps',()=>{
  const shadow=lanternShadow(), actor=new Group();
  const shader={uniforms:{},fragmentShader:''};
  shadow.install(shader);
  const {shadowBulb,bulbView,residentMask}=shader.uniforms;
  const [x,z]=lamps[0];
  const frame=furnitureFrame(x,z);
  actor.position.set(1.4,0,0).applyMatrix4(frame);
  actor.position.y+=pavementY;
  actor.quaternion.setFromRotationMatrix(frame);
  const bulb=new Vector3(0,lantern.bulbY,0).applyMatrix4(frame);
  bulb.y+=pavementY;
  let target, draws=0;
  const original={};
  const gl={
    getRenderTarget:()=>original, setRenderTarget:value=>{target=value;},
    render(scene,camera) {
      draws++;
      assert.equal(target.texture,residentMask.value);
      assert.equal(scene.children.length,1);
      assert.equal(scene.children[0].sourceMesh,actor.children[0]);
      near(camera.position.distanceTo(bulb),0);
      const projected=actor.position.clone().applyMatrix4(bulbView.value);
      for(const v of projected.toArray()) assert.ok(Math.abs(v)<1);
    },
  };
  shadow.bind(actor);
  shadow.render(gl,true,true);
  assert.equal(draws,0);
  for(let i=0;i<2;i++) {
    actor.clear().add(new SkinnedMesh());
    shadow.bind(actor);
    shadow.render(gl,true,true);
    assert.equal(target,original);
    near(shadowBulb.value.w,1);
  }
  shadow.render(gl,true,false);
  near(shadowBulb.value.w,0);
  actor.position.set(0,0,midZ);
  shadow.render(gl,true,true);
  near(shadowBulb.value.w,0);
  assert.equal(draws,2);
  shadow.dispose();
});

test('the walking shadow fades before the closest street lamp changes',()=>{
  for(const street of [true,false]) {
    const frame=street ? furnitureFrame : streetFrame;
    const out=new Vector4();
    for(const [x,z] of street ? approaches(lamps) : lamps) {
      const feet=new Vector3().applyMatrix4(frame(x,z));
      feet.y+=pavementY;
      assert.ok(shadowSource(feet,street,out));
      near(out.w,1);
      const middle=new Vector3().applyMatrix4(frame(x+lantern.interval/2,midZ));
      middle.y+=pavementY;
      assert.equal(shadowSource(middle,street,out),false);
      near(out.w,0);
    }
  }
});
