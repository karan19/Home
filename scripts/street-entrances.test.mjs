import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Object3D, Vector3 } from 'three';
import { streetTrips } from '../src/street/activities.js';
import { addresses } from '../src/street/addresses.js';
import { entryPose, joinWalk, nearEntrance } from '../src/street/entryWalk.js';
import { advanceFreeWalk, freeWalk } from '../src/street/freeWalk.js';
import { lapLength } from '../src/street/planet.js';
import { places, road } from '../src/street/plan.js';
import { openFronts, shopfronts, streetLens } from '../src/street/shopfronts.js';
import { landAt, ports } from '../src/street/waterfront.js';

test('the exteriors keep the activity aisle, headroom and every approach clear',()=>{
  const unit=new Box3(new Vector3(-.5,-.5,-.5),new Vector3(.5,.5,.5));
  const opening=new Box3(new Vector3(-.78,0,-1.05),new Vector3(.78,2.18,1.6));
  const part=new Object3D(), box=new Box3();
  for(const [id,shop] of Object.entries(shopfronts)) {
    const [x,z]=places[id].door;
    assert.deepEqual([shop.position[0],shop.position[2]],[x,z]);
    assert.equal(shop.yaw,z<road.near?0:Math.PI);
    let pieces=0;
    function check(x,y,z,w,h,d,c,ry=0,rx=0,rz=0) {
      assert.ok([x,y,z,w,h,d,ry,rx,rz].every(Number.isFinite));
      assert.ok(w>0 && h>0 && d>0);
      part.position.set(x,y,z);
      part.scale.set(w,h,d);
      part.rotation.set(rx,ry,rz,'YXZ');
      part.updateMatrix();
      box.copy(unit).applyMatrix4(part.matrix);
      assert.ok(!opening.intersectsBox(box),id+' entrance blocked at '+[x,y,z]);
      pieces++;
    }
    const tube=(x,y,z,r,h,c,...angles)=>check(x,y,z,2*r,h,2*r,c,...angles);
    shop.build({box:check,glow:check,tube,rod:tube});
    for(const [x,y,z,w,h,,color,yaw] of shop.panes) check(x,y,z,w,h,.01,color,yaw);
    assert.ok(pieces>100 && pieces<490);
    assert.equal(openFronts(true,id,null),id);
    assert.equal(openFronts(true,'street',id),id);
    assert.equal(openFronts(false,id,null),'all');
    for(const ratio of [.45,.88,1.3,1.9]) {
      let previous=Infinity;
      for(let metres=0;metres<=4;metres+=.1) {
        const lens=streetLens(id,ratio,56,metres);
        assert.ok(lens<=previous && lens>=56 && lens<=102);
        previous=lens;
      }
      assert.equal(streetLens(id,ratio,56,4),56);
    }
  }
  for(const view of ['home','planet','street']) assert.equal(openFronts(true,view,null),null);
});

test('entrance actions are on the correct curb and never compete with a boat or a shuttle',()=>{
  const walk=freeWalk();
  assert.equal(nearEntrance(walk),null);
  for(const port of ports) {
    const run=landAt(freeWalk(),port);
    assert.equal(nearEntrance(run),null);
  }
  for(const [id,x] of Object.entries(addresses)) {
    if(id==='home') continue;
    const walk=freeWalk(x);
    const south=id!=='cafe';
    walk.z=south?9.15:18.84;
    walk.yaw=(south?1:-1)*Math.PI/2;
    walk.keys.add('w');
    for(let i=0;i<440;i++) {
      const crossing=walk.z>road.near && walk.z<road.far;
      if(crossing || i===0) assert.equal(nearEntrance(walk),null);
      advanceFreeWalk(walk,1/60);
    }
    assert.equal(nearEntrance(walk),id);
    walk.boat.aboard=true;
    assert.equal(nearEntrance(walk),null);
    walk.boat.aboard=false;
    walk.distance+=1.2;
    assert.equal(nearEntrance(walk),null);
  }
});

test('entering from either side joins the authored walk before the door, even on another lap',()=>{
  for(const [id,trip] of Object.entries(streetTrips)) {
    for(const lap of [-3,0,2]) for(const dx of [-1.04,0,1.04]) {
      for(const z of id==='cafe'?[8.32,9.18,9.91]:[18.1,18.82,19.68]) {
        const walk=freeWalk(addresses[id]+dx+lap*lapLength);
        walk.z=z;
        const before=structuredClone(walk);
        assert.equal(nearEntrance(walk),id);
        const entry=joinWalk(trip,walk);
        assert.ok(entry.time<trip.enter && trip.enter-entry.time<3);
        let pose=entryPose(trip,entry.time,entry);
        assert.ok(Math.abs(pose.x-addresses[id]-dx)<1e-7);
        assert.ok(Math.abs(pose.z-z)<1e-7);
        for(let t=entry.time;t<trip.enter+.05;t+=1/60) {
          const p=entryPose(trip,t,entry);
          assert.ok(Math.hypot(p.x-pose.x,p.z-pose.z)<.06);
          pose=p;
        }
        for(const t of [trip.enter,trip.arrival,trip.duration]) {
          assert.deepEqual(entryPose(trip,t,entry),trip.sample(t));
        }
        assert.deepEqual(entry.walk,before);
      }
    }
  }
});
