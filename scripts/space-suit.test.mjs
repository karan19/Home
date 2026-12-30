import test from 'node:test';
import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { Group, Vector3 } from 'three';
import { load } from './street-test-rig.mjs';
import { createWalker, stride } from '../src/street/walker.js';
import { createPlanetPose } from '../src/street/planetMotion.js';
import { equipSuit } from '../src/street/spaceSuit.js';

test('the light flight rig preserves all joints, bind matrices and boot contacts for the entire gait',async()=>{
  const [body,flight,clip]=await Promise.all(['resident','flight-rig','walk'].map(load));
  const file=new URL('../public/models/lofi-resident-v4/flight-rig.glb',import.meta.url);
  assert.ok((await stat(file)).size<150*1024);
  const rigs=[body,flight].map(model=>createWalker(model.scene,clip.animations[0]));
  const [original,compact]=rigs.map(r=>r.scene.getObjectByProperty('isSkinnedMesh',true).skeleton);
  assert.equal(compact.bones.length,24);
  assert.deepEqual(compact.boneInverses,original.boneInverses);
  const remove=equipSuit(rigs[1],{eva:true});
  assert.equal(rigs[1].scene.getObjectByName('Kestrel visor').skeleton,compact);
  for(let n=0;n<=36;n++) {
    for(const r of rigs) r.pose({distance:stride*n/36,t:n/36,speed:n?1.6:0,glance:.3});
    assert.equal(rigs[0].scene.position.y,rigs[1].scene.position.y);
    for(const [i,b] of original.bones.entries()) {
      assert.equal(compact.bones[i].name,b.name);
      assert.deepEqual(compact.bones[i].matrixWorld.elements,b.matrixWorld.elements);
    }
  }
  remove();
  for(const r of rigs) r.dispose();
});

test('the pressure suit follows the walking rig on a tilted surface and leaves the resident intact',async()=>{
  const [body,clip]=await Promise.all([load('resident'),load('walk')]);
  const rig=createWalker(body.scene,clip.animations[0]);
  const world=new Group(), floor=new Group(), actor=new Group();
  world.position.set(-250,100,550);
  world.rotation.set(1.6,.14,-2);
  world.add(floor);
  floor.add(actor);
  actor.add(rig.scene);
  const pose=createPlanetPose(rig,floor,actor);
  const resident=rig.scene.getObjectByProperty('isSkinnedMesh',true);
  const remove=equipSuit(rig);
  const suit=rig.scene.getObjectByName('Kestrel pressure suit');
  const visor=rig.scene.getObjectByName('Kestrel visor');
  assert.equal(resident.visible,false);
  assert.equal(suit.skeleton,resident.skeleton);
  assert.equal(visor.skeleton,resident.skeleton);
  const soles=[], p=new Vector3();
  const position=suit.geometry.attributes.position;
  const visorCenter=Math.floor(visor.geometry.attributes.position.count/2);
  for(let i=0;i<position.count;i++) if(position.getY(i)<.035) soles.push(i);
  for(let i=0;i<=24;i++) {
    const t=i/24;
    pose({manual:true,x:0,y:0,z:0,latitude:0,angle:0,heading:1.5,
      speed:i ? 1.65 : 0,gait:t*stride,t});
    world.updateMatrixWorld(true);
    let bottom=Infinity;
    for(const j of soles) {
      suit.getVertexPosition(j,p).applyMatrix4(suit.matrixWorld);
      bottom=Math.min(bottom,floor.worldToLocal(p).y);
    }
    assert.ok(Math.abs(bottom)<.015,'boot height '+bottom);
    visor.getVertexPosition(visorCenter,p).applyMatrix4(visor.matrixWorld);
    actor.worldToLocal(p);
    assert.ok(p.y>1.47 && p.y<1.76 && p.z>.08);
  }
  remove();
  assert.ok(resident.visible && !suit.parent && !visor.parent);
  assert.equal(body.scene.getObjectByProperty('isSkinnedMesh',true).visible,true);
  rig.dispose();
});
