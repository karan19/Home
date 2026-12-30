// Reproject the six charts of NASA VTAD's Saturn glTF onto one spherical
// grid. Work offline, with the model cached in artifacts/saturn. The planet
// needs only a single cloud map and the original radial opacity samples.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { BufferAttribute, BufferGeometry, DoubleSide, Ray } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import sharp from 'sharp';
const model=await readFile('artifacts/saturn/Saturn_1_120536.glb');
const end=20+model.readUInt32LE(12);
const doc=JSON.parse(model.toString('utf8',20,end));
function buffer(index) {
  const {byteOffset=0,byteLength}=doc.bufferViews[index];
  return model.subarray(end+8+byteOffset,end+8+byteOffset+byteLength);
}
function attribute(id,size) {
  const acc=doc.accessors[id],view=buffer(acc.bufferView);
  const ArrayType=acc.componentType===5126 ? Float32Array : Uint16Array;
  assert.ok(!doc.bufferViews[acc.bufferView].byteStride);
  return new BufferAttribute(new ArrayType(view.buffer,view.byteOffset+(acc.byteOffset||0),acc.count*size),size);
}
const mesh=doc.meshes[0].primitives[0];
const geo=new BufferGeometry();
geo.setAttribute('position',attribute(mesh.attributes.POSITION,3));
geo.setAttribute('uv',attribute(mesh.attributes.TEXCOORD_0,2));
geo.setIndex(attribute(mesh.indices,1));
const bvh=new MeshBVH(geo);
const input=buffer(doc.images[0].bufferView);
const ring=buffer(doc.images[1].bufferView);
const {width,height}=await sharp(input).metadata();
const source=await sharp(input).removeAlpha().raw().toBuffer();
const ray=new Ray(), w=3072,h=w/2, pixels=Buffer.alloc(w*h*3);
for(let j=0;j<h;j++) {
  const lat=Math.PI*(.5-(j+.5)/h);
  const y=Math.sin(lat)*54364/60268,r=Math.cos(lat);
  for(let i=0;i<w;i++) {
    const lon=2*Math.PI*((i+.5)/w-.5);
    ray.direction.set(r*Math.sin(lon),y,r*Math.cos(lon)).normalize();
    const hit=bvh.raycastFirst(ray,DoubleSide);
    assert.ok(hit?.uv,'Missing UV at '+i+','+j);
    const x=Math.max(0,Math.min(width-1.001,hit.uv.x*width-.5));
    const v=Math.max(0,Math.min(height-1.001,hit.uv.y*height-.5));
    const left=Math.floor(x),top=Math.floor(v),a=x-left,b=v-top;
    for(let k=0;k<3;k++) {
      const q=(top*width+left)*3+k, next=q+width*3;
      pixels[3*(j*w+i)+k]=Math.round((1-b)*((1-a)*source[q]+a*source[q+3])+
        b*((1-a)*source[next]+a*source[next+3]));
    }
  }
}
const out=await sharp(pixels,{raw:{width:w,height:h,channels:3}}).webp({quality:94}).toBuffer();
await writeFile('public/surfaces/saturn.webp',out);
await writeFile('public/surfaces/saturn-rings.png',ring);
console.log('Saturn cloud map and optical profile, '+(out.length+ring.length)+' bytes');
geo.dispose();
