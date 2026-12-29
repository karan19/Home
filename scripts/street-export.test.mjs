import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  MeshPhysicalMaterial, PlaneGeometry, PointLight, ShaderMaterial, Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { countStreetTriangles, exportStreetGlb } from '../src/street/streetExport.js';
import { exportObjectAsGlb } from '../src/utils/exportGlb.js';

// Exercise the real exporter, including its download path, without a browser.
function downloads(t) {
  const names = [];
  globalThis.FileReader = class {
    async readAsArrayBuffer(blob) {
      this.result = await blob.arrayBuffer();
      this.onloadend();
    }
  };
  globalThis.document = {
    body: { appendChild() {} },
    createElement(tag) {
      assert.equal(tag, 'a');
      return { style: {}, click() { names.push(this.download); }, remove() {} };
    },
  };
  t.after(() => { delete globalThis.document; delete globalThis.FileReader; });
  return names;
}

test('street totals include hidden cutaway layers, visible faces and active instances only', async () => {
  assert.equal(countStreetTriangles(null), 0);
  await assert.rejects(exportStreetGlb(null), /No scene object/);
  const root = new Group(), layer = new Group(), roof = new Group();
  roof.name = 'Roof';
  roof.add(new Mesh(new BoxGeometry()));
  const edge = new Mesh(new PlaneGeometry().toNonIndexed());
  edge.name = 'Roof_Edge_Lighting';
  layer.add(edge);
  layer.userData.exportAlways = true;
  const skipped = new Group(), hidden = new Group();
  skipped.userData.skipExport = true;
  skipped.add(new Mesh(new BoxGeometry()));
  hidden.add(new Mesh(new BoxGeometry()));
  hidden.visible = false;
  const video = new Mesh(new BoxGeometry());
  video.material.map = { isVideoTexture: true };
  const hitTarget = new Mesh(new BoxGeometry());
  hitTarget.material.transparent = true;
  hitTarget.material.opacity = 0;
  const instances = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial(), 8);
  instances.count = 3;
  const panel = new Mesh(new BoxGeometry(), Array.from({ length: 6 }, () => new MeshStandardMaterial()));
  panel.material[1].visible = false;
  root.add(roof, layer, skipped, hidden, video, hitTarget, new Mesh(new BoxGeometry(), new ShaderMaterial()), instances, panel);
  assert.equal(countStreetTriangles(root), 12 + 2 + 36 + 10);
  roof.visible = layer.visible = false;
  assert.equal(countStreetTriangles(root), 12 + 2 + 36 + 10);
});

test('GLB round trip keeps transforms, instance colours and draw ranges without touching the scene', async t => {
  const names = downloads(t);
  const root = new Group(), roof = new Group(), light = new PointLight();
  root.position.set(3, 1, -9);
  root.rotation.y = Math.PI / 2;
  roof.name = 'Roof';
  roof.visible = false;
  roof.add(new Mesh(new BoxGeometry()));
  const surface = new MeshStandardMaterial({ color: new Color(.5, 1, 1) });
  const boxes = new InstancedMesh(new BoxGeometry(), surface, 3);
  boxes.name = 'Pavement';
  boxes.count = 2;
  boxes.position.z = 7;
  boxes.setMatrixAt(0, new Matrix4().makeScale(2, 3, 4).setPosition(6, 0, 2));
  boxes.setMatrixAt(1, new Matrix4().makeTranslation(-4, 0, 2));
  boxes.setColorAt(0, new Color(1, 0, 0));
  boxes.setColorAt(1, new Color(0, 1, 0));
  const printed = new Mesh(new PlaneGeometry().toNonIndexed());
  printed.geometry.setDrawRange(3, 3);
  Object.freeze(printed.geometry.attributes);
  Object.freeze(printed.geometry);
  root.add(boxes, roof, printed, light, new Mesh(new PlaneGeometry(), new ShaderMaterial()));
  const bytes = await exportStreetGlb(root);
  assert.deepEqual(names, ['street-19.glb']);
  assert.equal(boxes.parent, root);
  assert.equal(boxes.children.length, 0);
  assert.equal(roof.visible, false);
  assert.equal(printed.geometry.index, null);
  assert.ok(root.matrix.equals(new Matrix4()));
  assert.deepEqual(surface.color.toArray(), [.5, 1, 1]);
  const { scene } = await new GLTFLoader().parseAsync(bytes, '');
  assert.ok(scene.getObjectByName('Roof'));
  assert.equal(scene.getObjectByProperty('isLight', true), undefined);
  assert.equal(countStreetTriangles(scene), 37);
  const [first, second] = scene.getObjectByName('Pavement').children;
  assert.ok(first.getWorldPosition(new Vector3()).distanceTo(new Vector3(12, 1, -15)) < 1e-5);
  assert.deepEqual(first.scale.toArray(), [2, 3, 4]);
  assert.deepEqual(first.material.color.toArray(), [.5, 0, 0]);
  assert.deepEqual(second.material.color.toArray(), [0, 1, 0]);
  await exportObjectAsGlb(new Mesh(new BoxGeometry()));
  assert.equal(names.at(-1), 'modern-house-cutaway.glb');
});

test('the street export restores the original car windows and full geometry', async t => {
  downloads(t);
  const proxy = new MeshStandardMaterial({ transparent:true });
  proxy.fullDetail = new MeshPhysicalMaterial({ transmission:1 });
  const simplified = new PlaneGeometry();
  simplified.fullDetail = new PlaneGeometry(1,1,4,4);
  const mesh = new Mesh(simplified,proxy);
  const root = new Group().add(mesh);
  const { scene } = await new GLTFLoader().parseAsync(await exportStreetGlb(root),'');
  assert.equal(scene.getObjectByProperty('isMesh',true).material.transmission,1);
  assert.equal(countStreetTriangles(scene),32);
  assert.equal(mesh.geometry,simplified);
  assert.equal(mesh.material,proxy);
});

test('the actual street resident keeps the current pose and valid skin joints', async t => {
  downloads(t);
  // Keep the full rig and vertex weights. Node has no image decoder.
  const glb = readFileSync(new URL('../public/models/lofi-resident-v4/resident.glb', import.meta.url));
  const end = 20 + glb.readUInt32LE(12);
  const doc = JSON.parse(glb.subarray(20, end));
  delete doc.images;
  delete doc.textures;
  delete doc.materials;
  for (const mesh of doc.meshes) for (const p of mesh.primitives) delete p.material;
  glb.fill(32, 20, end);
  glb.write(JSON.stringify(doc), 20);
  const loader = new GLTFLoader();
  const { scene } = await loader.parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), '');
  const live = scene.getObjectByProperty('isSkinnedMesh', true);
  const head = scene.getObjectByName('Head');
  head.rotateY(.4);
  const { scene: saved } = await loader.parseAsync(await exportStreetGlb(scene), '');
  const exported = saved.getObjectByProperty('isSkinnedMesh', true);
  assert.equal(exported.skeleton.bones.length, live.skeleton.bones.length);
  assert.ok(exported.skeleton.bones.every(bone => bone?.isBone));
  assert.ok(saved.getObjectByName('Head').quaternion.angleTo(head.quaternion) < .0001);
  assert.ok(live.skeleton.bones.includes(head));
  assert.equal(countStreetTriangles(saved), countStreetTriangles(scene));
});
