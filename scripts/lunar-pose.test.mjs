import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { load } from './street-test-rig.mjs';
import { createWalker, stride } from '../src/street/walker.js';
import { createPlanetPose } from '../src/street/planetMotion.js';
import { equipSuit } from '../src/street/spaceSuit.js';
import { createLunarPose } from '../src/street/lunarPose.js';

test('lunar arc balances opposite limbs and compresses on the planted boots',async t=>{
  const [body,clip] = await Promise.all([load('resident'),load('walk')]);
  const rig = createWalker(body.scene,clip.animations[0]);
  const world = new Group(), floor = new Group(), actor = new Group();
  world.position.set(300,45,-62);
  world.rotation.set(1.5,.13,-2);
  world.add(floor);
  floor.add(actor);
  actor.add(rig.scene);
  const remove = equipSuit(rig);
  t.after(()=>{ remove(); rig.dispose(); });
  const sample = createPlanetPose(rig,floor,actor), pose = createLunarPose(rig);
  const suit = rig.scene.getObjectByName('Kestrel pressure suit');
  const soles = [], p = new Vector3();
  const vertices = suit.geometry.attributes.position;
  for (let i=0;i<vertices.count;i++) if (vertices.getY(i)<.035) soles.push(i);
  const joint = name => actor.worldToLocal(rig.scene.getObjectByName(name).getWorldPosition(new Vector3()));
  function frame({jump=null,height=0,landing=0,gait=0,speed=0}={}) {
    sample({manual:true,x:0,y:height,z:0,latitude:.34,angle:.9,heading:1.5,speed,gait,t:0});
    const feet = [joint('LeftFoot'),joint('RightFoot')];
    pose({jump,height,landing,gait});
    if (!jump) {
      assert.ok(feet[0].distanceTo(joint('LeftFoot'))<.001);
      assert.ok(feet[1].distanceTo(joint('RightFoot'))<.001);
    }
    let bottom = Infinity;
    for (const i of soles) {
      suit.getVertexPosition(i,p).applyMatrix4(suit.matrixWorld);
      bottom = Math.min(bottom,actor.worldToLocal(p).y);
    }
    assert.ok(bottom+height>-.018 && (jump || bottom<.018),'sole height '+bottom);
    return joint('Hips');
  }

  const idle = frame(), idleHand = joint('LeftHand');
  const peak = {height:1.78,jump:{time:1.48,velocity:0}};
  let peakHand;
  for (let i=0;i<4;i++) {
    assert.ok(frame(peak).distanceTo(idle)<1e-5,'only the floor supplies lift');
    assert.ok(joint('LeftLeg').z>joint('RightLeg').z+.08);
    assert.ok(joint('RightHand').z>joint('LeftHand').z+.2);
    assert.ok(joint('LeftHand').x>idleHand.x+.18);
    peakHand ??= joint('LeftHand');
    assert.ok(joint('LeftHand').distanceTo(peakHand)<1e-5);
  }
  frame({...peak,gait:stride/2});
  assert.ok(joint('RightLeg').z>joint('LeftLeg').z+.08);
  assert.ok(joint('LeftHand').z>joint('RightHand').z+.2);
  for (const speed of [0,1.38]) {
    for (let i=0;i<=60;i++) {
      const time = (2*2.4/1.62)*i/60, velocity = 2.4-1.62*time;
      frame({jump:{time,velocity},height:(2.4+velocity)*time/2,speed:Math.max(0,speed-14*time)});
    }
    for (let i=0;i<=26;i++) {
      const hips = frame({landing:.26-i/100,gait:i*speed/100,speed:Math.min(speed,.14*i)});
      if (!speed && i===7) assert.ok(idle.y-hips.y>.06 && idle.y-hips.y<.1);
    }
  }
  assert.ok(frame().distanceTo(idle)<1e-5);
  assert.ok(joint('LeftHand').distanceTo(idleHand)<1e-5);
});
