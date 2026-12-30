// The pressure suit supplies the entire visible mesh. Keep the exact
// skeleton, bind matrices and shoe samples the walker needs for grounding.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { Vector3 } from 'three';
import { load } from './street-test-rig.mjs';

const dir=new URL('../public/models/lofi-resident-v4/',import.meta.url);
const original=await readFile(new URL('resident.glb',dir));
const end=20+original.readUInt32LE(12);
const source=JSON.parse(original.toString('utf8',20,end));
const {scene,scenes,nodes,skins,meshes}=source;
assert.ok(meshes.length===1 && meshes[0].primitives.length===1 && skins.length===1);
const binds=source.accessors[skins[0].inverseBindMatrices];
const view=source.bufferViews[binds.bufferView];
assert.ok(binds.type==='MAT4' && binds.componentType===5126 && !view.byteStride);
const offset=end+8+(view.byteOffset||0)+(binds.byteOffset||0);
const matrices=original.subarray(offset,offset+binds.count*64);
const body=await load('resident');
const shoe=body.scene.getObjectByProperty('isSkinnedMesh',true);
const {attributes:{position,skinWeight,skinIndex},index}=shoe.geometry;
const point=new Vector3(), low=new Vector3(Infinity,Infinity,Infinity),high=low.clone().negate();
const remap=new Int32Array(position.count).fill(-1);
const positions=[],joints=[],weights=[],triangles=[];
for (let i=0;i<position.count;i++) {
  // Keep a 2 mm margin above the grounding threshold in walker.js.
  if (shoe.getVertexPosition(i,point).applyMatrix4(shoe.matrixWorld).y>=.067) continue;
  remap[i]=positions.length/3;
  point.fromBufferAttribute(position,i);
  low.min(point);
  high.max(point);
  positions.push(point.x,point.y,point.z);
  for (let j=0;j<4;j++) {
    joints.push(skinIndex.getComponent(i,j));
    weights.push(skinWeight.getComponent(i,j));
  }
}
for (let i=0;i<index.count;i+=3) {
  const a=remap[index.getX(i)],b=remap[index.getX(i+1)],c=remap[index.getX(i+2)];
  if (a>=0 && b>=0 && c>=0) triangles.push(a,b,c);
}
const count=positions.length/3;
assert.ok(count && count<65535 && triangles.length && skins[0].joints.length<256);
const bufferViews=[],accessors=[],chunks=[];
let byteLength=0;
const align=n=>Math.ceil(n/4)*4;
function add(type,componentType,count,data,target) {
  const bufferView=bufferViews.length;
  bufferViews.push({buffer:0,byteOffset:byteLength,byteLength:data.byteLength,target});
  accessors.push({type,componentType,count,bufferView});
  chunks.push(Buffer.from(data.buffer,data.byteOffset,data.byteLength),Buffer.alloc(align(data.byteLength)-data.byteLength));
  byteLength+=align(data.byteLength);
  return bufferView;
}
const attributes={
  POSITION:add('VEC3',5126,count,new Float32Array(positions),34962),
  JOINTS_0:add('VEC4',5121,count,new Uint8Array(joints),34962),
  WEIGHTS_0:add('VEC4',5126,count,new Float32Array(weights),34962),
};
Object.assign(accessors[attributes.POSITION],{min:low.toArray(),max:high.toArray()});
const indices=add('SCALAR',5123,triangles.length,new Uint16Array(triangles),34963);
skins[0].inverseBindMatrices=add('MAT4',5126,binds.count,matrices);
const gltf={asset:{version:'2.0',generator:'Home flight rig'},scene,scenes,nodes,skins,
  meshes:[{name:meshes[0].name,primitives:[{attributes,indices,mode:4}]}],
  accessors,bufferViews,buffers:[{byteLength}]};
const json=Buffer.from(JSON.stringify(gltf));
const header=Buffer.alloc(20);
header.write('glTF');
header.writeUInt32LE(2,4);
header.writeUInt32LE(28+align(json.length)+byteLength,8);
header.writeUInt32LE(align(json.length),12);
header.write('JSON',16);
const binary=Buffer.alloc(8);
binary.writeUInt32LE(byteLength);
binary.write('BIN\0',4);
const file=Buffer.concat([header,json,Buffer.alloc(align(json.length)-json.length,32),binary,...chunks]);
await writeFile(new URL('flight-rig.glb',dir),file);
console.log(binds.count+' joints, '+count+' contact samples. '+original.length+' → '+file.length+' bytes.');
