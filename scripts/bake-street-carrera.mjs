// Rebuild the parked 911 from Home's original geometry and local WebP textures.
// Run from the repository root with node scripts/bake-street-carrera.mjs.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { Matrix4, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { deinterleaveGeometry, mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const source = (file, revision = 'd2ce6b7') =>
  execFileSync('git', ['show', revision+':public/Car/'+file], { maxBuffer: 25e6 });
const original = JSON.parse(source('scene.gltf'));
original.buffers[0].uri = 'data:application/octet-stream;base64,'+source('scene.bin').toString('base64');
original.materials = original.materials.map(({name}) => ({name}));
delete original.images;
delete original.textures;
globalThis.ProgressEvent ??= class {};
const {scene} = await new GLTFLoader().parseAsync(JSON.stringify(original), '');
scene.updateMatrixWorld(true);
await MeshoptSimplifier.ready;
MeshoptSimplifier.useExperimentalFeatures = true;

// Triangle budget, linear albedo, metalness, roughness, optional texture.
// Omit the duplicate clearcoat shell and the floating baked shadow quad.
const surfaces = {
  full_black: [1400,[.005,.006,.007],0,.64],
  plastic: [5500,[.012,.014,.016],.12,.45],
  silver: [5500,[.36,.38,.4],.7,.27],
  paint: [13800,[1,1,1],.36,.24],
  license: [14,[1,1,1],.12,.35,'license_baseColor'],
  logo: [4,[1,1,1],.3,.32,'logo_baseColor'],
  rubber: [3000,[.009,.01,.011],0,.83,'rubber_normal'],
  'Material.001': [1100,[.82,.17,.018],.18,.37],
  window: [1500,[.02,.035,.047],.48,.09],
  tex_shiny: [2000,[1,1,1],.27,.21,'tex_shiny_baseColor'],
  glass: [850,[.48,.61,.68],.1,.1],
  lights: [1200,[.74,.78,.81],.6,.2],
};
// The source poses both front wheels at -20 degrees. Undo the steering
// about each hub, aligning tires, brake discs and calipers on one axle.
function straightenAxle({position,normal}) {
  const turn = new Matrix4().makeRotationY(20*Math.PI/180);
  const v = new Vector3();
  for (let i=0; i<position.count; i++) {
    v.fromBufferAttribute(position,i);
    const left = v.x < 0;
    v.x -= left ? -.763895 : .725305;
    v.z -= left ? 1.236931 : 1.310727;
    v.applyMatrix4(turn);
    position.setXYZ(i,v.x-.015285+(left?-.75:.75),v.y,v.z+1.273829);
    v.fromBufferAttribute(normal,i).transformDirection(turn);
    normal.setXYZ(i,v.x,v.y,v.z);
  }
}

const parts = new Map();
scene.traverse(mesh => {
  if (!mesh.isMesh) return;
  const name = mesh.material.name;
  if (name === 'coat' || name === 'Material') return;
  const g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  for (const attr of Object.keys(g.attributes)) {
    if (attr !== 'position' && attr !== 'normal' && !(attr === 'uv' && surfaces[name][4])) g.deleteAttribute(attr);
  }
  deinterleaveGeometry(g);
  if (mesh.parent.name==='Cylinder001') straightenAxle(g.attributes);
  if (!parts.has(name)) parts.set(name, []);
  parts.get(name).push(g);
});

const gltf = {
  asset: { version:'2.0', copyright:'Porsche 911 Carrera 4S by Karol Miklas, CC BY-SA 4.0. Simplified and re-painted. See license.txt.' },
  scene:0, scenes:[{nodes:[]}], nodes:[], meshes:[], materials:[], textures:[], images:[],
  extensionsUsed:['EXT_texture_webp'], extensionsRequired:['EXT_texture_webp'],
  accessors:[], bufferViews:[], buffers:[{byteLength:0}],
};
const chunks = [];
function view(bytes) {
  const buffer = gltf.buffers[0];
  gltf.bufferViews.push({buffer:0, byteOffset:buffer.byteLength, byteLength:bytes.length});
  const padding = Buffer.alloc((4-bytes.length%4)%4);
  chunks.push(bytes,padding);
  buffer.byteLength += bytes.length+padding.length;
  return gltf.bufferViews.length-1;
}
function accessor(data,size) {
  const a = {bufferView:view(Buffer.from(data.buffer)), componentType:size===1?5123:5126,
    type:[null,'SCALAR','VEC2','VEC3'][size], count:data.length/size};
  if (size === 3) {
    a.min = [Infinity,Infinity,Infinity];
    a.max = [-Infinity,-Infinity,-Infinity];
    data.forEach((v,i) => {
      a.min[i%3] = Math.min(a.min[i%3],v);
      a.max[i%3] = Math.max(a.max[i%3],v);
    });
  }
  return gltf.accessors.push(a)-1;
}

for (const [name,geometries] of parts) {
  const [budget,rgb,metallicFactor,roughnessFactor,texture] = surfaces[name];
  const g = mergeVertices(mergeGeometries(geometries), 1e-6);
  const { position, normal } = g.attributes;
  const [reduced] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(g.index.array),position.array,3,normal.array,3,[.015,.015,.015],
    null,Math.min(budget*3,g.index.count),.008);
  const used = [...new Set(reduced)];
  assert(used.length<65536);
  const remap = new Map(used.map((v,i) => [v,i]));
  function pack({array,itemSize}) {
    const out = new Float32Array(used.length*itemSize);
    used.forEach((id,i) => out.set(array.subarray(id*itemSize,(id+1)*itemSize), i*itemSize));
    return accessor(out,itemSize);
  }
  const attributes = { POSITION:pack(position), NORMAL:pack(normal) };
  const indices = accessor(Uint16Array.from(reduced,i=>remap.get(i)),1);
  const pbr = { baseColorFactor:[...rgb,name==='glass' ? .2 : 1], metallicFactor, roughnessFactor };
  const material = {name,pbrMetallicRoughness:pbr};
  if (name === 'glass') material.alphaMode = 'BLEND';
  if (texture) {
    attributes.TEXCOORD_0 = pack(g.attributes.uv);
    const bufferView = view(source('textures/'+texture+'.webp','efae139'));
    const image = gltf.images.push({mimeType:'image/webp',bufferView})-1;
    const index = gltf.textures.push({extensions:{EXT_texture_webp:{source:image}}})-1;
    if (name==='rubber') material.normalTexture = {index,scale:.68};
    else {
      pbr.baseColorTexture = {index};
      material.alphaMode = 'MASK';
      material.alphaCutoff = .35;
    }
  }
  const id = gltf.materials.push(material)-1;
  gltf.meshes.push({primitives:[{attributes,indices,material:id}]});
  gltf.nodes.push({mesh:id,name});
  gltf.scenes[0].nodes.push(id);
  console.log(name,g.index.count/3,'→',reduced.length/3);
}

const json = Buffer.from(JSON.stringify(gltf));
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
mkdirSync('public/Car/carrera',{recursive:true});
writeFileSync('public/Car/carrera/scene.glb',Buffer.concat([header,padded,binHeader,binary]));
