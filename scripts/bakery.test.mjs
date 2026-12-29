import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { Box3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bakery, displayLayout } from '../src/cafe/bakery.js';

const glb = readFileSync(new URL('../public/models/simready/bakery.glb',import.meta.url));
const end = 20+glb.readUInt32LE(12);
const doc = JSON.parse(glb.subarray(20,end));

test('six textured bakery models share one self-contained GLB under 1 MB', async () => {
  assert.ok(glb.length < 1e6);
  assert.equal(doc.nodes.length,6);
  assert.deepEqual(doc.nodes.map(n=>n.name).sort(),bakery.map(b=>b.id).sort());
  for (const {mesh} of doc.nodes) {
    const {material} = doc.meshes[mesh].primitives[0];
    const {pbrMetallicRoughness:pbr,normalTexture} = doc.materials[material];
    for (const {index} of [pbr.baseColorTexture,pbr.metallicRoughnessTexture,normalTexture]) {
      const image = doc.images[doc.textures[index].extensions.EXT_texture_webp.source];
      const {byteOffset,byteLength} = doc.bufferViews[image.bufferView];
      const start = end+8+byteOffset;
      assert.ok(start+byteLength<=glb.length);
      const {format,width,height} = await sharp(glb.subarray(start,start+byteLength)).metadata();
      assert.equal(format,'webp');
      assert.ok(Math.max(width,height) <= (index===pbr.baseColorTexture.index ? 512 : 256));
    }
  }
});

test('pastries sit on their own trays without intersecting in both case sizes', async () => {
  // Load the real vertex data without relying on a browser image decoder.
  const data = structuredClone(doc);
  delete data.images;
  delete data.textures;
  delete data.materials;
  for (const mesh of data.meshes) delete mesh.primitives[0].material;
  const bytes = Buffer.from(glb);
  bytes.fill(32,20,end);
  bytes.write(JSON.stringify(data),20);
  const {scene} = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  let triangles = 0;
  for (const compact of [false,true]) {
    const {trays,trayDepth,trayWidth,height} = displayLayout(compact);
    const placed = [];
    for (const tray of trays) {
      const mesh = scene.getObjectByName(tray.id);
      const ceiling = trays.find(t=>t.y>tray.y)?.y ?? height;
      for (const [x,y,z,sx,sy,sz,,yaw] of tray.items) {
        mesh.position.set(x,y,z);
        mesh.scale.set(sx,sy,sz);
        mesh.rotation.y = yaw;
        const box = new Box3().setFromObject(mesh,true);
        assert.ok(Math.abs(box.min.y-tray.y)<1e-5, tray.id+' touches its tray');
        assert.ok(box.max.y < ceiling-.08, tray.id+' clears the shelf above');
        assert.ok(box.min.x>=tray.x-trayWidth/2 && box.max.x<=tray.x+trayWidth/2);
        assert.ok(box.min.z>=-trayDepth/2 && box.max.z<=trayDepth/2);
        assert.ok(!placed.some(other=>box.intersectsBox(other)), tray.id+' has space');
        placed.push(box);
        triangles += mesh.geometry.index.count/3;
      }
    }
    assert.equal(placed.length,compact ? 6 : 18);
  }
  assert.ok(triangles<60000,'all servings stay within the detail budget');
});
