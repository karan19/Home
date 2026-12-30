import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { load } from './street-test-rig.mjs';
import { createWalker } from '../src/street/walker.js';
import { createPlanetPose } from '../src/street/planetMotion.js';
import { equipSuit } from '../src/street/spaceSuit.js';
import { lunarGravity } from '../src/street/lunarWalk.js';
import { advanceLunarStride, createLunarStride, lunarPace, lunarRun } from '../src/street/lunarStride.js';
import { createLunarStridePose } from '../src/street/lunarStridePose.js';

test('the suited lunar stride plants the last tread, clears the surface and loops across both boots',async t=>{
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
  const sample = createPlanetPose(rig,floor,actor), pose = createLunarStridePose(rig);
  const suit = rig.scene.getObjectByName('Kestrel pressure suit');
  const vertices = suit.geometry.attributes.position, soles = [];
  for (let i=0;i<vertices.count;i++) if (vertices.getY(i)<.035) soles.push(i);
  const vertex = i => actor.worldToLocal(suit.getVertexPosition(i,new Vector3()).applyMatrix4(suit.matrixWorld));
  const joint = name => actor.worldToLocal(rig.scene.getObjectByName(name).getWorldPosition(new Vector3()));
  const joints = () => ['Hips','Head','LeftFoot','RightFoot','LeftLeg','RightLeg','LeftHand','RightHand'].map(joint);
  const matches = before => before.forEach((p,i)=>assert.ok(p.distanceTo(joints()[i])<.0001));

  function frame(stride,groundNormal) {
    sample({manual:true,x:0,y:stride.lift,z:0,latitude:.34,angle:.9,heading:1.5,speed:0,gait:0,t:0});
    pose(stride,groundNormal);
  }
  frame(createLunarStride());
  const idle = joints();
  for (const speed of [lunarPace,lunarRun]) {
    const stride = createLunarStride();
    advanceLunarStride(stride,0,speed,0,speed);
    const {stance,flight} = stride;
    const reach = stance*speed/2;
    for (const side of [1,-1]) {
      const start = {...stride,weight:1,side};
      frame(start);
      const foot = joint(side===1?'LeftFoot':'RightFoot');
      assert.ok(Math.abs(foot.x-side*.105)<.001 && Math.abs(foot.z-reach)<.001);
      assert.ok(side*(joint('RightHand').z-joint('LeftHand').z)>.3);
      // Find a vertex on the final tread, then follow that same lug as
      // the heel rolls up. It stays put even on the tilted parent frame.
      const toe = soles.find(i=>{
        const p = vertex(i);
        return p.x*side>0 && Math.abs(p.y)<.001 && Math.abs(p.z-reach-.155)<.001;
      });
      assert.ok(toe!==undefined);
      const print = vertex(toe), hips = joint('Hips');
      // Tilt the contact plane independently of the walker's heading.
      const slope=new Vector3(-.07,1,.11).normalize();
      const groundNormal=slope.clone().applyQuaternion(actor.quaternion);
      for (const contact of [0,.5,.9,1]) {
        frame({...start,contact},groundNormal);
        assert.ok(Math.abs(vertex(toe).dot(slope))<.002,'toe lost contact on the slope');
      }
      for (let i=0;i<=20;i++) {
        const contact = i/20;
        frame({...start,contact});
        const lug = vertex(toe);
        lug.z += contact*stance*speed;
        assert.ok(lug.distanceTo(print)<.001,'the boot slides at '+contact);
        if (i===10) assert.ok(joint('Hips').y<hips.y-.035);
      }
      for (let i=1;i<=30;i++) {
        const air = i/30;
        const lift = .5*lunarGravity*flight**2*air*(1-air);
        frame({...start,contact:1,air,lift});
        const bottom = Math.min(...soles.map(i=>vertex(i).y));
        assert.ok(bottom>-.002,'boot clearance '+bottom);
        if (i===15) assert.ok(bottom>.02 && joint('Hips').y<idle[0].y);
      }
      const beforeStrike = joints();
      frame({...start,side:-side});
      matches(beforeStrike);
    }
    frame({...stride,weight:.5,contact:.5});
    frame(createLunarStride());
    matches(idle);
  }
});
