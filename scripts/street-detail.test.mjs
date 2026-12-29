import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  Group, Mesh, OrthographicCamera, PerspectiveCamera, Raycaster, SphereGeometry, Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createStreetDetail } from '../src/street/detailLevels.js';
import { countStreetTriangles } from '../src/street/streetExport.js';

function camera(zoom) {
  const lens = new OrthographicCamera(-640,640,360,-360,.1,240);
  lens.zoom = zoom;
  lens.updateProjectionMatrix();
  return lens;
}

function prop(geometry) {
  const mesh = new Mesh(geometry);
  mesh.isFittedProp = true;
  return mesh;
}

test('distance detail shares one private index, preserving GLB counts and precise picking', () => {
  const full = new SphereGeometry(.5,64,64), originalCount = full.index.count;
  const a = prop(full), b = prop(full), other = new Mesh(full);
  const root = new Group().add(a,b,other);
  b.scale.setScalar(8);
  let jobs = 0, wakes = 0, stopped = 0;
  const worker = { postMessage() { jobs++; }, terminate() { stopped++; } };
  const levels = createStreetDetail(() => worker, () => wakes++);
  levels.refresh(root);
  levels.update(camera(20),720);
  assert.equal(a.geometry,full);
  assert.equal(jobs,1);
  // One triangle at the pole cannot be hit by a centre-screen ray.
  worker.onmessage({data:full.index.array.slice(0,3)});
  levels.update(camera(20),720);
  const low = a.geometry;
  assert.notEqual(low,full);
  assert.equal(low.attributes.position,full.attributes.position);
  assert.equal(low.index.count,3);
  assert.equal(b.geometry,full);
  assert.equal(other.geometry,full);
  assert.equal(countStreetTriangles(root),3 * originalCount / 3);
  const ray = new Raycaster(new Vector3(.01,.01,3), new Vector3(0,0,-1));
  assert.ok(ray.intersectObject(a).some(hit => hit.object === a));
  assert.equal(a.geometry,low);
  levels.update(camera(80),720);
  assert.equal(a.geometry,low);
  levels.update(camera(100),720);
  assert.equal(a.geometry,full);
  levels.update(camera(80),720);
  assert.equal(a.geometry,full);
  levels.update(camera(8),720);
  assert.equal(a.geometry,b.geometry);
  const home = new PerspectiveCamera();
  levels.update(home,720);
  assert.equal(a.geometry,full);
  home.position.z = 22;
  levels.update(home,720);
  assert.equal(a.geometry,low);
  assert.equal(b.geometry,full);
  home.position.z = 3;
  levels.update(home,720);
  assert.equal(a.geometry,full);
  levels.update(camera(8),720);
  root.remove(a);
  levels.refresh(root);
  assert.equal(a.geometry,full);
  assert.equal(jobs,1);
  let releases = 0;
  low.addEventListener('dispose', () => { releases++; });
  levels.dispose();
  assert.equal(releases,1);
  assert.equal(b.geometry,full);
  assert.equal(b.raycast,Mesh.prototype.raycast);
  assert.equal(full.index.count,originalCount);
  assert.equal(wakes,1);
  assert.equal(stopped,1);
});

test('unsupported workers, partial props and morphs retain the source model', () => {
  const shape = new SphereGeometry(.5,64,64);
  const morph = prop(shape.clone()), partial = prop(shape.clone()), plain = prop(shape);
  morph.geometry.morphAttributes.position = [shape.attributes.position];
  partial.geometry.setDrawRange(0,9);
  let attempts = 0;
  const levels = createStreetDetail(() => { attempts++; throw Error('unavailable'); }, assert.fail);
  const root = new Group().add(morph,partial);
  levels.refresh(root);
  assert.equal(attempts,0);
  root.add(plain);
  levels.refresh(root);
  levels.update(camera(20),720);
  assert.equal(attempts,1);
  assert.equal(plain.geometry,shape);
  levels.dispose();
});

test('the worker simplifies a real textured office chair without detaching source data', async t => {
  const glb = readFileSync(new URL('../public/models/studio/chair.glb', import.meta.url));
  const end = 20 + glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20,end));
  delete json.images;
  delete json.materials;
  delete json.textures;
  delete json.meshes[0].primitives[0].material;
  glb.fill(32,20,end);
  glb.write(JSON.stringify(json),20);
  const { scene } = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
  const model = scene.getObjectByProperty('isMesh',true);
  model.isFittedProp = true;
  const full = model.geometry;
  let response;
  globalThis.self = { postMessage(data) { response = data; } };
  t.after(() => { delete globalThis.self; });
  await import('../src/street/detail.worker.js');
  let task;
  const worker = { terminate() {}, postMessage(data) { task = self.onmessage({data:structuredClone(data)}); } };
  const levels = createStreetDetail(() => worker, () => {});
  levels.refresh(scene);
  await task;
  worker.onmessage({data:response});
  levels.update(camera(20),720);
  const reduced = model.geometry;
  assert.ok(reduced.index.count <= full.index.count / 3);
  assert.ok(reduced.index.array.every(index => index < full.attributes.position.count));
  assert.equal(reduced.attributes.uv,full.attributes.uv);
  levels.update(camera(260),720);
  assert.equal(model.geometry,full);
  assert.ok(full.index.array.byteLength > 0);
  levels.dispose();
});
