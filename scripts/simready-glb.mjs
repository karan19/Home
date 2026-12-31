// Static prop importer for CodePawl's SimReady GLBs. Keep the visible PBR surfaces
// in metres, drop physics, and batch the parts using each material into one draw.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { Box3, Matrix3, Vector2, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

globalThis.ProgressEvent ??= class {};
await MeshoptSimplifier.ready;
MeshoptSimplifier.useExperimentalFeatures = true;

async function readSource(file, yaw, roll) {
  const bytes = readFileSync(file), end = 20 + bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.subarray(20,end)), binary = bytes.subarray(end+8);
  const {materials,textures,images} = doc;
  // GLTFLoader handles the meshopt, quantization, pivots and instancing. Node
  // doesn't have a DOM image decoder, so process the embedded WebP separately.
  doc.materials = materials.map((_,i)=>({name:String(i)}));
  delete doc.textures;
  delete doc.images;
  doc.buffers[0].uri = 'data:application/octet-stream;base64,'+binary.toString('base64');
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(JSON.stringify(doc),'');
  scene.rotation.set(0,yaw,roll);
  scene.updateMatrixWorld(true);
  function imageBytes(index) {
    const image = images[textures[index].extensions.EXT_texture_webp.source];
    const {byteOffset=0,byteLength} = doc.bufferViews[image.bufferView];
    return binary.subarray(byteOffset,byteOffset+byteLength);
  }
  return {scene,materials,imageBytes};
}

function simplify(meshes, target, error, normalWeight) {
  const count = meshes.reduce((sum,m)=>sum+m.geometry.attributes.position.count,0);
  const indices = new Uint32Array(meshes.reduce((sum,m)=>sum+m.geometry.index.count,0));
  const p = new Float32Array(count*3), n = new Float32Array(count*3), u = new Float32Array(count*2);
  const v = new Vector3(), t = new Vector2();
  let base = 0, cursor = 0;
  for (const {geometry,matrixWorld} of meshes) {
    const {position,normal,uv} = geometry.attributes;
    const normalMatrix = new Matrix3().getNormalMatrix(matrixWorld);
    for (let i=0; i<position.count; i++) {
      v.fromBufferAttribute(position,i).applyMatrix4(matrixWorld).toArray(p,(base+i)*3);
      v.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix).toArray(n,(base+i)*3);
      if (uv) t.fromBufferAttribute(uv,i).toArray(u,(base+i)*2);
    }
    for (const id of geometry.index.array) indices[cursor++] = base+id;
    base += position.count;
  }
  const [reduced] = MeshoptSimplifier.simplifyWithAttributes(
    indices,p,3,n,3,[normalWeight,normalWeight,normalWeight],null,Math.min(target*3,indices.length),error);
  const used = [...new Set(reduced)];
  assert(used.length>0 && used.length<65536,'Check mesh simplification for '+meshes[0].name);
  const remap = new Map(used.map((v,i)=>[v,i]));
  function pack(data,size) {
    const out = new Float32Array(used.length*size);
    used.forEach((id,i)=>out.set(data.subarray(id*size,(id+1)*size),i*size));
    return out;
  }
  return {position:pack(p,3), normal:pack(n,3), uv:pack(u,2),
    index:Uint16Array.from(reduced,i=>remap.get(i))};
}

export function createGlb() {
  const doc = {
    asset:{version:'2.0', copyright:'NVIDIA SimReady, GLB conversions by CodePawl, CC BY 4.0. Simplified and repacked for Street 19. See credits.txt.'},
    scene:0, scenes:[{nodes:[]}], nodes:[], meshes:[], materials:[], textures:[], images:[],
    extensionsUsed:['EXT_texture_webp'], extensionsRequired:['EXT_texture_webp'],
    accessors:[], bufferViews:[], buffers:[{byteLength:0}],
  };
  const chunks = [];
  function view(bytes) {
    const buffer = doc.buffers[0];
    const id = doc.bufferViews.push({buffer:0,byteOffset:buffer.byteLength,byteLength:bytes.length})-1;
    const pad = Buffer.alloc((4-bytes.length%4)%4);
    chunks.push(bytes,pad);
    buffer.byteLength += bytes.length+pad.length;
    return id;
  }
  function accessor(data,size,bounds) {
    const a = {componentType:size===1?5123:5126, count:data.length/size,
      type:size===1?'SCALAR':'VEC'+size, bufferView:view(Buffer.from(data.buffer))};
    if (bounds) {
      a.min = bounds.min.toArray();
      a.max = bounds.max.toArray();
    }
    return doc.accessors.push(a)-1;
  }

  async function add(file,name,{budget,targets,yaw=0,roll=0,error=.015,normalWeight=.01,color=512,maps=256,keep=()=>true,adjust}={}) {
    const {scene,materials,imageBytes} = await readSource(file,yaw,roll);
    const groups = new Map(), textures = new Map();
    scene.traverse(mesh=>{
      if (!mesh.isMesh) return;
      const id = Number(mesh.material.name);
      if (!keep(id,mesh.name)) return;
      if (!groups.has(id)) groups.set(id,[]);
      groups.get(id).push(mesh);
    });
    const bounds = new Box3(), pieces = [];
    const weight = meshes=>Math.sqrt(meshes.reduce((total,m)=>total+m.geometry.index.count,0));
    const total = [...groups.values()].reduce((sum,meshes)=>sum+weight(meshes),0);
    for (const [id,meshes] of groups) {
      const target = targets?.[id] ?? Math.max(48,Math.round(budget*weight(meshes)/total));
      const piece = simplify(meshes,target,error,normalWeight);
      bounds.union(new Box3().setFromArray(piece.position));
      pieces.push({id,...piece});
    }
    const origin = bounds.getCenter(new Vector3());
    origin.y = bounds.min.y;
    async function texture(ref,limit) {
      if (!ref) return;
      if (ref.extensions?.KHR_texture_transform && !doc.extensionsUsed.includes('KHR_texture_transform'))
        doc.extensionsUsed.push('KHR_texture_transform');
      const index = ref.index;
      if (!textures.has(index)) {
        const bytes = imageBytes(index), img = sharp(bytes);
        const {width,height} = await img.metadata();
        const out = Math.max(width,height)<=limit ? bytes :
          await img.resize(limit,limit,{fit:'inside'}).webp({quality:88}).toBuffer();
        const source = doc.images.push({bufferView:view(out),mimeType:'image/webp'})-1;
        textures.set(index,doc.textures.push({extensions:{EXT_texture_webp:{source}}})-1);
      }
      ref.index = textures.get(index);
    }
    const primitives = [], v = new Vector3();
    for (const {id,position,normal,uv,index} of pieces) {
      const m = materials[id], pbr = m.pbrMetallicRoughness;
      // No transmissive render pass for thin decals, plastic and water.
      delete m.extensions;
      delete m.doubleSided;
      adjust?.(id,m,pbr);
      await texture(pbr.baseColorTexture,color);
      await texture(pbr.metallicRoughnessTexture,maps);
      await texture(m.normalTexture,maps);
      for (let i=0; i<position.length; i+=3) v.fromArray(position,i).sub(origin).toArray(position,i);
      const attributes = {POSITION:accessor(position,3,new Box3().setFromArray(position)),NORMAL:accessor(normal,3)};
      if (pbr.baseColorTexture || pbr.metallicRoughnessTexture || m.normalTexture)
        attributes.TEXCOORD_0 = accessor(uv,2);
      primitives.push({attributes,indices:accessor(index,1),material:doc.materials.push(m)-1});
    }
    const mesh = doc.meshes.push({primitives})-1;
    doc.scenes[0].nodes.push(doc.nodes.push({name,mesh})-1);
    return {triangles:pieces.reduce((n,p)=>n+p.index.length/3,0),draws:pieces.length,
      metres:bounds.getSize(new Vector3()).toArray().map(x=>Number(x.toFixed(4)))};
  }
  function finish() {
    const json = Buffer.from(JSON.stringify(doc));
    const padded = Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
    const binary = Buffer.concat(chunks);
    const header = Buffer.alloc(20), binHeader = Buffer.alloc(8);
    header.write('glTF');
    header.writeUInt32LE(2,4);
    header.writeUInt32LE(28+padded.length+binary.length,8);
    header.writeUInt32LE(padded.length,12);
    header.write('JSON',16);
    binHeader.writeUInt32LE(binary.length);
    binHeader.write('BIN',4);
    return Buffer.concat([header,padded,binHeader,binary]);
  }
  return {add,finish};
}
