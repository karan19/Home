import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three-stdlib';
import sharp from 'sharp';
import { streetModels, modelUrl } from '../src/shared/streetModels.js';

// Use the same decoder as drei's useGLTF, including its exponential filter.
const decoder = typeof MeshoptDecoder === 'function' ? MeshoptDecoder() : MeshoptDecoder;
function glb(path) {
  const bytes = readFileSync('public/models/' + path + '.glb');
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const end = 20 + bytes.readUInt32LE(12);
  const model = JSON.parse(bytes.toString('utf8', 20, end));
  const buffer = ({byteOffset=0,byteLength}) => bytes.subarray(end+8+byteOffset,end+8+byteOffset+byteLength);
  const image = i => buffer(model.bufferViews[model.images[i].bufferView]);
  return { model, buffer, image, length: bytes.length };
}

for (const [file, name] of streetModels) test(name + ' retains its geometry, material assignments and full texture resolution', async () => {
  const original = glb(file), packed = glb('stream/' + name);
  const a = original.model, b = packed.model;
  assert.equal(modelUrl(file), '/models/stream/' + name + '.glb');
  assert.ok(packed.length < original.length);
  for (const key of ['scenes','nodes','meshes','materials','samplers']) assert.deepEqual(a[key], b[key]);
  assert.equal(a.images.length, b.images.length);
  assert.equal(a.textures.length, b.textures.length);
  for (const [i, texture] of a.textures.entries()) {
    const source = texture.source ?? texture.extensions.EXT_texture_webp.source;
    assert.equal(b.textures[i].extensions.EXT_texture_webp.source, source);
    assert.equal(b.textures[i].sampler, texture.sampler);
  }
  for (let i = 0; i < b.images.length; i++) {
    const before = await sharp(original.image(i)).metadata();
    const after = await sharp(packed.image(i)).metadata();
    assert.equal(after.format, 'webp');
    assert.deepEqual([after.width, after.height], [before.width,before.height]);
  }
  await decoder.ready;
  function attribute(id) {
    const attr = b.accessors[id], view = b.bufferViews[attr.bufferView];
    const ext = view.extensions.EXT_meshopt_compression;
    const data = new Uint8Array(view.byteLength);
    assert.equal(data.length, ext.count * ext.byteStride);
    decoder.decodeGltfBuffer(data, ext.count, ext.byteStride, packed.buffer(ext), ext.mode, ext.filter);
    return new ({5126:Float32Array,5125:Uint32Array,5123:Uint16Array})[attr.componentType](data.buffer);
  }
  for (const mesh of b.meshes) for (const {indices,attributes} of mesh.primitives) {
    const index = attribute(indices);
    assert.equal(index.length, a.accessors[indices].count);
    const position = b.accessors[attributes.POSITION];
    assert.ok(index.every(i => i < position.count));
    for (const id of Object.values(attributes)) {
      assert.equal(b.accessors[id].count, position.count);
      const stream = attribute(id);
      assert.ok(stream.every(Number.isFinite));
      if (id !== attributes.POSITION) continue;
      const originalBounds = a.accessors[id];
      for (let j = 0; j < 3; j++) {
        let lo = Infinity, hi = -Infinity;
        for (let i=j; i<stream.length; i+=3) {
          lo = Math.min(lo,stream[i]);
          hi = Math.max(hi,stream[i]);
        }
        const eps = Math.max(hi-lo,1)*1e-5;
        assert.ok(Math.abs(lo - originalBounds.min[j]) < eps && Math.abs(hi - originalBounds.max[j]) < eps);
      }
    }
  }
});
