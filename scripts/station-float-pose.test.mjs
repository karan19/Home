import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Vector3 } from 'three';
import { load } from './street-test-rig.mjs';
import { createWalker } from '../src/street/walker.js';
import { createPlanetPose } from '../src/street/planetMotion.js';
import { createStationFloatPose } from '../src/street/stationFloatPose.js';

test('station glide turns about the torso, reaches into motion and stays inside the cabin clearance',async t=>{
  const [body,clip] = await Promise.all([load('resident'),load('walk')]);
  const rig = createWalker(body.scene,clip.animations[0]);
  t.after(()=>rig.dispose());
  const world = new Group(), floor = new Group(), actor = new Group();
  world.position.set(300,45,-62);
  world.rotation.set(1.5,.13,-2);
  world.add(floor);
  floor.add(actor);
  actor.add(rig.scene);
  const sample = createPlanetPose(rig,floor,actor), float = createStationFloatPose(rig);
  const mesh = rig.scene.getObjectByProperty('isSkinnedMesh',true);
  const joint = name => actor.worldToLocal(rig.scene.getObjectByName(name).getWorldPosition(new Vector3()));
  const toActor = new Matrix4(), p = new Vector3();
  function frame(speed,vy,bank,time,height) {
    sample({manual:true,x:0,y:height,z:0,latitude:.3,angle:.9,heading:1.5,speed:0,gait:0,t:time});
    float({speed,vy,bank,time,height});
    // Sample the real eye line. This asset's head bone is in centimetres.
    const eyes = actor.worldToLocal(rig.scene.getObjectByName('Head').localToWorld(new Vector3(.1,13.52,8.54)));
    return {eyes,hand:joint('LeftHand'),foot:joint('RightFoot')};
  }

  const idle = frame(0,0,0,0,.5);
  assert.ok(Math.abs(idle.eyes.y-1.63)<.02);
  const glide = frame(1.85,0,0,0,.5);
  assert.ok(Math.abs(glide.eyes.y-1.51)<.02 && Math.abs(glide.eyes.z-.41)<.02);
  assert.ok(glide.hand.z>idle.hand.z+.12 && glide.foot.z<idle.foot.z-.18);
  const torso = joint('neck').sub(joint('Hips'));
  const degrees = Math.atan2(torso.z,torso.y)*180/Math.PI;
  assert.ok(degrees>35 && degrees<50);
  assert.ok(frame(1.85,1.1,0,0,.5).hand.y>glide.hand.y+.15);
  assert.ok(frame(1.85,-1.1,0,0,.5).hand.y<glide.hand.y-.15);

  // Include fingertips, hair and the trailing heel in the collision envelope.
  for (const speed of [0,1.2,1.85]) for (const vy of [-1.1,0,1.1]) {
    for (const bank of [-1,1]) for (const [time,height] of [[2.2,0],[6.6,1.8]]) {
      frame(speed,vy,bank,time,height);
      toActor.copy(actor.matrixWorld).invert().multiply(mesh.matrixWorld);
      let radiusSq = 0, low = Infinity, high = -Infinity;
      for (let i=0;i<mesh.geometry.attributes.position.count;i++) {
        mesh.getVertexPosition(i,p).applyMatrix4(toActor);
        low = Math.min(low,p.y);
        high = Math.max(high,p.y);
        radiusSq = Math.max(radiusSq,p.x*p.x+p.z*p.z);
      }
      assert.ok(low>=0 && high<=1.8 && radiusSq<=.75**2);
    }
  }
  const repeat = frame(1.85,0,0,0,.5);
  for (const name of ['eyes','hand','foot']) assert.ok(repeat[name].distanceTo(glide[name])<1e-5);
});
