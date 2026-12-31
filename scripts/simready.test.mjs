import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { Box3, Vector3 } from 'three';

const root = new URL('../public/models/simready/', import.meta.url);
const {models} = JSON.parse(readFileSync(new URL('catalog.json', root)));
const ids = ['fridge','toaster','hood','coffee-table','cooler','keyboard','mouse','monitor',
  'meeting-chair','desk-chair','notebook','lockers','towel','towel-stack','thermos','bulb'];

test('the full prop catalog fits the street budget before instancing', () => {
  assert.deepEqual(Object.keys(models).sort(), [...ids].sort());
  const total = key => Object.values(models).reduce((n, model) => n + model[key], 0);
  assert.ok(total('bytes') < 3e6);
  assert.ok(total('triangles') < 80000);
  assert.ok(total('draws') <= 80);
});

for (const id of ids) test(`${id} is a self-contained model matching the catalog`, async () => {
  const model = models[id];
  const file = readFileSync(new URL(id+'.glb', root));
  const end = 20 + file.readUInt32LE(12);
  assert.equal(file.toString('ascii',0,4), 'glTF');
  assert.equal(file.readUInt32LE(4), 2);
  assert.equal(file.readUInt32LE(8), file.length);
  assert.equal(file.length, model.bytes);
  assert.equal(file.toString('ascii',16,20), 'JSON');
  assert.equal(file.toString('ascii',end+4,end+8), 'BIN\0');
  const doc = JSON.parse(file.subarray(20,end));
  const bin = file.subarray(end+8);
  assert.equal(file.readUInt32LE(end), bin.length);
  assert.deepEqual(doc.buffers, [{byteLength:bin.length}]);
  assert.deepEqual(doc.scenes[doc.scene].nodes,[0]);
  assert.deepEqual(doc.nodes,[{name:id,mesh:0}]);
  function view(i) {
    const {buffer,byteOffset=0,byteLength} = doc.bufferViews[i];
    assert.ok(buffer===0 && byteOffset>=0 && byteLength>0 && byteOffset+byteLength<=bin.length);
    return bin.subarray(byteOffset,byteOffset+byteLength);
  }
  function data(i, components) {
    const a = doc.accessors[i], bytes = view(a.bufferView);
    const Type = components===1 ? Uint16Array : Float32Array;
    assert.equal(a.componentType, components===1 ? 5123 : 5126);
    assert.equal(a.type, components===1 ? 'SCALAR' : 'VEC'+components);
    assert.equal(bytes.length, a.count*components*Type.BYTES_PER_ELEMENT);
    return new Type(bytes.buffer,bytes.byteOffset,a.count*components);
  }

  const {primitives} = doc.meshes[0];
  const bounds = new Box3(), top = new Box3(), vertex = new Vector3();
  let triangles = 0;
  let taps = 0;
  for (const {attributes,indices,material,mode=4} of primitives) {
    assert.equal(mode,4);
    const pos = data(attributes.POSITION,3), index = data(indices,1);
    assert.ok(index.length>0 && index.length%3===0 && index.every(i=>i<pos.length/3));
    triangles += index.length/3;
    const part = new Box3().setFromArray(pos);
    const accessor = doc.accessors[attributes.POSITION];
    assert.deepEqual(part.min.toArray(),accessor.min);
    assert.deepEqual(part.max.toArray(),accessor.max);
    bounds.union(part);
    assert.equal(data(attributes.NORMAL,3).length,pos.length);
    const {name,normalTexture,pbrMetallicRoughness:pbr} = doc.materials[material];
    if (id==='cooler' && /__plastic__(red|blue)_a$/.test(name)) {
      assert.ok(part.min.z>0 && part.min.y>1 && part.max.y<1.1,'cooler taps face forward at dispensing height');
      taps++;
    }
    for (const ref of [normalTexture,pbr.baseColorTexture,pbr.metallicRoughnessTexture].filter(Boolean)) {
      assert.equal(data(attributes.TEXCOORD_0,2).length,2*pos.length/3);
      assert.ok(doc.images[doc.textures[ref.index].extensions.EXT_texture_webp.source]);
    }
    for (let i=0; i<pos.length; i+=3)
      if (pos[i+1] > model.metres[1]*.95) top.expandByPoint(vertex.fromArray(pos,i));
  }
  assert.equal(primitives.length,model.draws);
  assert.equal(triangles,model.triangles);
  assert.ok(bounds.min.y===0 && Math.abs(bounds.min.x+bounds.max.x)<1e-5 && Math.abs(bounds.min.z+bounds.max.z)<1e-5);
  bounds.getSize(new Vector3()).toArray().forEach((m,i)=>assert.ok(m>0 && m<3 && Math.abs(m-model.metres[i])<.0001));
  if (id.endsWith('-chair')) assert.ok(top.max.z<0,'chair back leaves the +Z side open');
  if (id==='coffee-table') assert.ok(top.min.x<-.55 && top.max.x>.55 && top.min.z<-.28 && top.max.z>.28,'full tabletop faces up');
  if (id==='cooler') assert.equal(taps,2);
  if (id==='towel') assert.ok(bounds.max.y<.025,'folded towel lies flat');
  if (id==='towel-stack') assert.ok(bounds.max.y>.12 && bounds.max.y<.18,'stack fits the gym bench');

  assert.ok(doc.images.length>0);
  for (const image of doc.images) {
    assert.equal(image.uri,undefined);
    assert.equal(image.mimeType,'image/webp');
    const texture = sharp(view(image.bufferView),{limitInputPixels:512**2});
    const {format,width,height} = await texture.metadata();
    assert.equal(format,'webp');
    assert.ok(Math.max(width,height)<=512);
    await texture.raw().toBuffer();
  }
});
