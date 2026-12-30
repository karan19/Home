import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Vector3 } from 'three';
import { load } from './street-test-rig.mjs';
import { createWalker } from '../src/street/walker.js';
import { createPlanetPose } from '../src/street/planetMotion.js';
import { createStationFloatPose } from '../src/street/stationFloatPose.js';
import { equipSuit } from '../src/street/spaceSuit.js';

test('EVA jets stay on the backpack through a glide and detach before the surface suit returns',async t=>{
  const [body,clip]=await Promise.all([load('resident'),load('walk')]);
  const rig=createWalker(body.scene,clip.animations[0]);
  t.after(()=>rig.dispose());
  const world=new Group(), floor=new Group(), actor=new Group();
  world.position.set(100,-320,54);
  world.rotation.set(1.5,.13,-2);
  world.add(floor);
  floor.add(actor);
  actor.add(rig.scene);
  const sample=createPlanetPose(rig,floor,actor), float=createStationFloatPose(rig);
  const resident=rig.scene.getObjectByProperty('isSkinnedMesh',true);
  const remove=equipSuit(rig,{eva:true});
  const suit=rig.scene.getObjectByName('Kestrel pressure suit');
  const visor=rig.scene.getObjectByName('Kestrel visor');
  assert.equal(suit.skeleton,resident.skeleton);
  const visible=[];
  rig.scene.traverseVisible(o=>{ if(o.isMesh) visible.push(o); });
  assert.deepEqual(visible,[suit,visor]);
  const {position,skinIndex}=suit.geometry.attributes;
  const outlets=new Map();
  for(let i=0;i<position.count;i++) {
    if(position.getZ(i)>-.398) continue;
    assert.equal(suit.skeleton.bones[skinIndex.getX(i)].name,'Spine');
    outlets.set(Math.sign(position.getX(i))+(position.getY(i)>1.22?'upper':'lower'),i);
  }
  assert.equal(outlets.size,4);
  const p=new Vector3(), toActor=new Matrix4(), toBind=new Matrix4();
  const chest=suit.skeleton.bones.findIndex(b=>b.name==='Spine');
  const glass=Math.floor(visor.geometry.attributes.position.count/2);
  for(const speed of [0,1.85]) for(const vy of [-1.1,0,1.1]) for(const bank of [-1,1]) {
    const time=bank<0?2.2:6.6, height=bank<0?0:.7;
    sample({manual:true,x:0,y:height,z:0,latitude:.2,angle:.8,heading:1.6,speed:0,gait:0,t:time});
    float({speed,vy,bank,time,height,eva:true});
    toActor.copy(actor.matrixWorld).invert().multiply(suit.matrixWorld);
    let radius=0, high=-Infinity, low=Infinity;
    for(let i=0;i<position.count;i++) {
      suit.getVertexPosition(i,p).applyMatrix4(toActor);
      radius=Math.max(radius,p.x*p.x+p.z*p.z);
      high=Math.max(high,p.y);
      low=Math.min(low,p.y);
    }
    assert.ok(radius<.76**2 && low>0 && high<1.81);
    visor.getVertexPosition(glass,p).applyMatrix4(visor.matrixWorld);
    actor.worldToLocal(p);
    assert.ok(p.y>1.4 && p.y<1.7 && p.z>.1);
    // On a steep dive the top jets can pass forward of the waist.
    // Measure all four mounts relative to the chest instead.
    toBind.multiplyMatrices(suit.skeleton.bones[chest].matrixWorld,suit.skeleton.boneInverses[chest]).invert();
    for(const index of outlets.values()) {
      suit.getVertexPosition(index,p).applyMatrix4(suit.matrixWorld).applyMatrix4(toBind);
      assert.ok(p.distanceTo(new Vector3().fromBufferAttribute(position,index))<.0001);
    }
  }
  remove();
  assert.ok(resident.visible && !suit.parent && !visor.parent);
  const removeSurface=equipSuit(rig);
  const surface=rig.scene.getObjectByName('Kestrel pressure suit');
  surface.geometry.computeBoundingBox();
  assert.ok(surface.geometry.boundingBox.min.z>-.33);
  removeSurface();
});
