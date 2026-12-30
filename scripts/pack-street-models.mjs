// Bake local delivery copies. No external requests or edits to the library.
// Run with node scripts/pack-street-models.mjs from the repository root.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

import { streetModels as assets } from '../src/shared/streetModels.js';
const out='public/models/stream';
const align=n=>Math.ceil(n/4)*4;
const sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
const uint=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b;};
const meshopt='EXT_meshopt_compression',webp='EXT_texture_webp';

async function pack(path,name) {
  const original=await readFile('public/models/'+path+'.glb');
  const end=20+original.readUInt32LE(12);
  const bin=original.subarray(end+8);
  const model=JSON.parse(original.toString('utf8',20,end));
  // The inputs are indexed, static triangle meshes with no skins,
  // animations, sparse streams, morphs or shared attribute accessors.
  assert.ok(!model.animations && !model.skins && model.buffers.length===1);
  const src=model.bufferViews;
  const chunks=[],views=model.bufferViews=[];
  let cursor=0,fallback=0;
  function push(data) {
    const byteOffset=cursor;
    chunks.push(data,Buffer.alloc(align(data.length)-data.length));
    cursor+=align(data.length);
    return {buffer:0,byteOffset,byteLength:data.length};
  }
  function source(id) {
    const v=src[id];
    return bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);
  }
  const done=new Set();
  function unpack(id) {
    assert.ok(!done.has(id));
    done.add(id);
    const attr=model.accessors[id],view=src[attr.bufferView];
    const n=sizes[attr.type],T=({5126:Float32Array,5125:Uint32Array,5123:Uint16Array})[attr.componentType];
    assert.ok(!attr.sparse && n && T);
    const stride=view.byteStride?view.byteStride/T.BYTES_PER_ELEMENT:n;
    const data=source(attr.bufferView),offset=(attr.byteOffset||0)/T.BYTES_PER_ELEMENT;
    const raw=new T(data.buffer,data.byteOffset,data.length/T.BYTES_PER_ELEMENT);
    const contiguous=new T(attr.count*n);
    for(let i=0;i<attr.count;i++) for(let k=0;k<n;k++) contiguous[n*i+k]=raw[offset+i*stride+k];
    return contiguous;
  }
  let deviation=0;
  function encode(id,semantic,values) {
    const attr=model.accessors[id],indices=semantic==='indices',n=sizes[attr.type];
    const mode=indices?'TRIANGLES':'ATTRIBUTES';
    const filter=indices?'NONE':'EXPONENTIAL';
    const count=values.length/n,stride=n*values.BYTES_PER_ELEMENT;
    const bits=semantic==='POSITION'?20:semantic.startsWith('TEXCOORD')?19:14;
    const quantized=indices?new Uint8Array(values.buffer):
      MeshoptEncoder.encodeFilterExp(values,count,stride,bits,'SharedComponent');
    const stream=MeshoptEncoder.encodeGltfBuffer(quantized,count,stride,mode);
    const dest=new Uint8Array(count*stride);
    MeshoptDecoder.decodeGltfBuffer(dest,count,stride,stream,mode,filter);
    const decoded=new values.constructor(dest.buffer);
    if(indices) {
      // The triangle codec can rotate corners, but never reverse winding.
      for(let i=0;i<values.length;i+=3) {
        let same=false;
        for(let k=0;k<3;k++) if(values[i]===decoded[i+k] &&
          values[i+1]===decoded[i+(k+1)%3] && values[i+2]===decoded[i+(k+2)%3]) same=true;
        assert.ok(same);
      }
    } else {
      const min=Array(n).fill(Infinity),max=Array(n).fill(-Infinity);
      let err=0;
      for(let i=0;i<values.length;i++) {
        min[i%n]=Math.min(min[i%n],decoded[i]);
        max[i%n]=Math.max(max[i%n],decoded[i]);
        err=Math.max(err,Math.abs(decoded[i]-values[i]));
      }
      if(semantic==='POSITION') {
        const relative=err/Math.max(...max.map((v,k)=>v-min[k]));
        deviation=Math.max(deviation,relative);
        assert.ok(relative<1e-5);
      } else assert.ok(err<.0004);
      if(attr.min || semantic==='POSITION') Object.assign(attr,{min,max});
    }
    const compressed={...push(stream),byteStride:stride,count,mode,filter};
    attr.bufferView=views.length;
    attr.byteOffset=0;
    attr.count=count;
    views.push({buffer:1,byteOffset:fallback,byteLength:dest.length,
      target:indices?34963:34962,...(indices?{}:{byteStride:stride}),extensions:{[meshopt]:compressed}});
    fallback+=align(dest.length);
  }
  const sharedIndices=new Map();
  for(const mesh of model.meshes) for(const prim of mesh.primitives) {
    assert.ok(!prim.targets && (prim.mode??4)===4);
    // Some meshes reuse their triangle layout with different vertices.
    // Reuse the same permutation for all the corresponding attributes.
    if(!sharedIndices.has(prim.indices)) {
      const indices=Uint32Array.from(unpack(prim.indices));
      const order=MeshoptEncoder.reorderMesh(indices,true,true);
      sharedIndices.set(prim.indices,order);
      const small=order[1]<65536;
      model.accessors[prim.indices].componentType=small?5123:5125;
      encode(prim.indices,'indices',small?Uint16Array.from(indices):indices);
    }
    const [remap,count]=sharedIndices.get(prim.indices);
    for(const [semantic,id] of Object.entries(prim.attributes)) {
      const attr=model.accessors[id],size=sizes[attr.type],before=unpack(id);
      const data=new Float32Array(count*size);
      for(let i=0;i<attr.count;i++) {
        if(remap[i]==null || remap[i]===0xffffffff) continue;
        for(let k=0;k<size;k++) data[remap[i]*size+k]=before[i*size+k];
      }
      encode(id,semantic,data);
    }
  }
  assert.equal(done.size,model.accessors.length);
  // Preserve all maps, including the separate normals and occlusion maps,
  // at their original dimensions. Already-compressed WebP stays bit-exact.
  const normals=new Set(model.materials.map(m=>model.textures[m.normalTexture?.index]?.source));
  for(const [i,image] of model.images.entries()) {
    const bytes=source(image.bufferView);
    const data=image.mimeType==='image/webp'?bytes:
      await sharp(bytes).webp({quality:normals.has(i)?96:91,effort:5,smartSubsample:true}).toBuffer();
    image.bufferView=views.push(push(data))-1;
    image.mimeType='image/webp';
  }
  for(const t of model.textures) if(t.source!=null) {
    t.extensions={...t.extensions,[webp]:{source:t.source}};
    delete t.source;
  }
  for(const key of ['extensionsUsed','extensionsRequired']) {
    model[key]=[...new Set([...(model[key]||[]),meshopt,webp])];
  }
  model.buffers=[{byteLength:cursor},{byteLength:fallback,extensions:{[meshopt]:{fallback:true}}}];
  const json=Buffer.from(JSON.stringify(model));
  const header=Buffer.concat([json,Buffer.alloc(align(json.length)-json.length,32)]);
  const result=Buffer.concat([Buffer.from('glTF'),uint(2),uint(28+header.length+cursor),
    uint(header.length),Buffer.from('JSON'),header,uint(cursor),Buffer.from('BIN\0'),...chunks]);
  assert.ok(result.length<original.length);
  await writeFile(out+'/'+name+'.glb',result);
  console.log(name,original.length,'->',result.length,'bytes, peak coordinate error',deviation.toPrecision(2));
}
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,mkdir(out,{recursive:true})]);
for(const [path,name] of assets) {
  if(process.argv.length===2 || process.argv.slice(2).includes(name)) await pack(path,name);
}
