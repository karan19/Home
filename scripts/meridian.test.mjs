import test from 'node:test';
import assert from 'node:assert/strict';
import { DoubleSide, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { stationGeometry } from '../src/street/stationGeometry.js';
import { approachPoint, canDock, deckEye, deckRotation, dock, homeCenter, moon, portHeight, station } from '../src/street/spaceMap.js';
import { createFlight, flightBase, flightCamera } from '../src/street/shuttleFlight.js';
import { arrive } from '../src/street/spaceFlight.js';
import { observationGeometry } from '../src/street/observationGeometry.js';
import { apparentRadius } from '../src/street/missionScale.js';
import { moveEVA } from '../src/street/evaCollision.js';
import { galleryPanels, globes, exhibitKmPerMetre } from '../src/street/meridianGallery.js';
import sharp from 'sharp';

const {habitat,fixed,coupler,jaws,bridge,deck}=stationGeometry();

test('the arrivals globes use one scale and all eight framed studies face the aisle',async()=>{
  const [earth,luna]=globes;
  assert.equal(exhibitKmPerMetre/100,100);
  assert.equal(earth.radius*2*exhibitKmPerMetre,12756);
  assert.ok(Math.abs(luna.radius*2*exhibitKmPerMetre-3474.8)<1e-6);
  const panels=galleryPanels();
  const {position,uv}=panels.attributes;
  assert.equal(panels.index.count,48);
  const cells=new Set();
  for(let i=0;i<position.count;i+=4) {
    const a=new Vector3().fromBufferAttribute(position,i);
    const b=new Vector3().fromBufferAttribute(position,i+1);
    const c=new Vector3().fromBufferAttribute(position,i+2);
    assert.ok(b.sub(a).cross(c.sub(a)).x*a.x<0);
    const cell=k=>4*Math.floor(2*uv.getY(k))+Math.floor(4*uv.getX(k));
    for(let j=1;j<=3;j++) assert.equal(cell(i),cell(i+j));
    cells.add(cell(i));
  }
  assert.equal(cells.size,8);
  panels.dispose();
  const file=await sharp('public/surfaces/gallery.webp').metadata();
  assert.deepEqual([file.width,file.height],[3072,768]);
});

test('the rotor and fixed dock fit their suit collision envelopes, including the forward cupola',()=>{
  for (const geometry of [habitat,fixed,coupler,jaws,bridge]) {
    const {position,finishTint,uv}=geometry.attributes;
    assert.equal(finishTint.count,position.count);
    assert.equal(uv.count,position.count);
    for(const attr of [position,finishTint,uv]) assert.ok(attr.array.every(Number.isFinite));
    for(let i=0;i<position.count;i++) {
      const suit={x:-position.getX(i),height:position.getY(i)+portHeight-.91,z:station.z-dock.z-position.getZ(i)};
      assert.equal(moveEVA(suit,0,0,.001),0,'unprotected vertex '+i);
    }
  }
});

test('the compact lift and berth clear both observation windows',()=>{
  const material=new MeshBasicMaterial({side:DoubleSide});
  const obstacles=[fixed,coupler,jaws,bridge,deck].map(geometry=>{
    const mesh=new Mesh(geometry,material);
    mesh.rotation.y=Math.PI;
    mesh.position.copy(station);
    mesh.updateMatrixWorld();
    return mesh;
  });
  const {room,glass}=observationGeometry();
  const inside=new Mesh(room,material);
  inside.position.set(0,-1.65,0).applyQuaternion(deckRotation).add(deckEye);
  inside.quaternion.copy(deckRotation);
  inside.updateMatrixWorld();
  obstacles.push(inside);
  for(const target of [moon,homeCenter]) {
    const center=target.clone().sub(deckEye), range=center.length();
    const right=new Vector3().crossVectors(center,new Vector3(0,1,0)).normalize();
    const up=new Vector3().crossVectors(right,center).normalize();
    const radius=apparentRadius(target===moon?'moon':'earth',range)*1.06;
    for(let i=-1;i<16;i++) {
      const a=i*Math.PI/8;
      const edge=i<0 ? center.clone() : center.clone()
        .addScaledVector(right,Math.cos(a)*radius).addScaledVector(up,Math.sin(a)*radius);
      const ray=new Raycaster(deckEye,edge.normalize(),.05,range);
      assert.equal(ray.intersectObjects(obstacles,false).length,0,'clear limb at angle '+a);
    }
  }
  room.dispose();
  glass.dispose();
  material.dispose();
});

test('approach frames a full rotation at docking range on wide and narrow screens',()=>{
  const f=createFlight(),camera=new PerspectiveCamera();
  arrive(f,'station');
  assert.ok(canDock(f));
  const base=flightBase(f,new Matrix4());
  const screen=v=>v.clone().applyMatrix4(base).project(camera);
  let radius=0,thickness=0;
  const p=habitat.attributes.position;
  for(let i=0;i<p.count;i++) {
    radius=Math.max(radius,Math.hypot(p.getX(i),p.getY(i)));
    thickness=Math.max(thickness,Math.abs(p.getZ(i)));
  }
  assert.ok(radius>32 && radius<33 && thickness>7);
  for(const aspect of [.37,.4,.55,.72,.83,.89,1,16/9]) {
    flightCamera(f,camera,aspect);
    const centre=screen(station);
    const ship=screen(approachPoint.clone().add(new Vector3(0,1.62,0)));
    assert.ok(centre.y-ship.y>.15,'shuttle obscures the docking collar');
    for(let i=0;i<64;i++) for(const z of [-thickness,thickness]) {
      const a=i*Math.PI/32;
      const p=screen(station.clone().add(new Vector3(radius*Math.cos(a),radius*Math.sin(a),z)));
      assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<.84,'clipped ring at aspect '+aspect);
    }
  }
});
