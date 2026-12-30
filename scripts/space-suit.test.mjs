import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { load } from './street-test-rig.mjs';
import { createWalker, stride } from '../src/street/walker.js';
import { createPlanetPose } from '../src/street/planetMotion.js';
import { equipSuit } from '../src/street/spaceSuit.js';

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
