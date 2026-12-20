// Derive the training kit from our Meshy resident without altering its skeleton or source texture.
import fs from 'node:fs';
import sharp from 'sharp';
import {MeshoptSimplifier} from 'meshoptimizer';
await MeshoptSimplifier.ready;
const teams=['argentina','france','argentina-keeper','keeper','netherlands','netherlands-keeper','argentina-red-keeper'];
for(const team of teams.filter(team=>!process.argv[2] || process.argv.slice(2).includes(team))){
const dutch=team.startsWith('netherlands');
const keeper=team.includes('keeper'),arg=team.startsWith('argentina');
const file=fs.readFileSync('public/models/lofi-resident-v4/resident.glb');
const len=file.readUInt32LE(12);
const doc=JSON.parse(file.subarray(20,20+len));
const bin=file.subarray(28+len);
const view=doc.bufferViews[doc.images[doc.textures[0].source].bufferView];
const {data,info}=await sharp(bin.subarray(view.byteOffset,view.byteOffset+view.byteLength))
  .removeAlpha().raw().toBuffer({resolveWithObject:true});
const {width:w,height:h}=info;
const prim=doc.meshes[0].primitives[0];
const attribute=name=>{
  const a=doc.accessors[name==='indices'?prim.indices:prim.attributes[name]], v=doc.bufferViews[a.bufferView];
  const read=a.componentType===5126?'readFloatLE':a.componentType===5123?'readUInt16LE':'readUInt32LE';
  const size=a.componentType===5123?2:4;
  return (i,k=0)=>bin[read](v.byteOffset+(a.byteOffset||0)+i*(v.byteStride||size)+k*size);
};
const point=attribute('POSITION'),uv=attribute('TEXCOORD_0'),index=attribute('indices');
const painted=new Uint8Array(w*h);
const navy=[17,34,68],white=[250,251,254],blue=[102,194,249],gold=[252,207,108];
const field=dutch?[255,102,5]:arg?white:navy,ink=arg||keeper||dutch?[14,25,37]:gold;
const uniform=keeper?(dutch?[158,245,30]:team==='argentina-red-keeper'?[214,27,53]:arg?[34,191,113]:[255,227,14]):field;
function kit(n,x,y,z){
  const a=Math.abs(x),i=n*3;
  const r=data[i],g=data[i+1],b=data[i+2],l=(r+g+b)/3;
  let color,shade=.6+l/560;
  if(y>1.51)return;
  if(a>.31 && y<.94){
    if(!keeper)return;
    color=y>.902?navy:y>.89?uniform:(Math.abs(z-.08)<.017?blue:white);
    shade=.45+l/225;
  }else if(y<.89 && a<.259){
    if(y<.116 && l>110){
      color=z>.05 && Math.abs((z+y*.5)*52%1)<.29?navy:white;
    }else{
      shade=.66+l/160;
      color=uniform;
      if(y>.437 && y<.641)color=[185,127,94];
      if(y>.624 && y<.65)color=uniform;
      if(y>.401 && y<.433 && (arg?y% .012<.006:y>.424))color=ink;
      if(y>.65 && a>.18 && a<.212 && (a-.18)%.011<.006)color=ink;
      if(y>.646 && y<.655)color=ink;
    }
  }else if(l>139 && r-b<52){
    color=uniform;
    shade=.31+l/338;
    if(arg&&!keeper && Math.cos(x*42)>0 && (z>0||y<.972||y>1.355||a>.151))color=blue;
    if(a>.115 && y>1.444-.53*(a-.11) && Math.abs(z+.022)<.056 && Math.cos((z+.022)*171)>0)color=ink;
    if(a>.25 && y>1.07-.46*(a-.27) && y<1.092-.46*(a-.27))color=ink;
    if(y<1.04 && a<.18)shade*=.9+.07*Math.cos(96*(y-.4*a));
    if(a<.093 && y>1.42+.53*a && y<1.444+.53*a)color=ink;
    if(!keeper && a>.19 && y<1.215-.20*(a-.23)){
      color=y>1.198-.20*(a-.23)?ink:[185,127,94];
    }
    if(z>0 && x>.075 && x<.126 && y>1.28+Math.abs(x-.1)*.45 && y<1.34)
      color=dutch?ink:arg?(Math.abs(x-.1)<.009?white:blue):gold;
    if(z>0 && x>.075 && x<.126 && y>1.345 && y<1.356 && Math.abs(x-.10)>.007)color=gold;
  }else return;
  for(let j=0;j<3;j++)data[i+j]=Math.min(255,color[j]*shade);
}
// Rasterize in UV space so the details stay attached through skin deformation.
const cross=(a,b,x,y)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);
for(let k=0;k<doc.accessors[prim.indices].count;k+=3){
  const a=index(k),b=index(k+1),c=index(k+2);
  const [A,B,C]=[a,b,c].map(i=>[uv(i)*w,uv(i,1)*h]);
  const det=cross(A,B,...C);
  if(!det)continue;
  const xmax=Math.min(w,Math.ceil(Math.max(A[0],B[0],C[0]))),ymax=Math.min(h,Math.ceil(Math.max(A[1],B[1],C[1])));
  for(let y=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1])));y<ymax;y++)
    for(let x=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0])));x<xmax;x++){
      const u=cross(B,C,x+.5,y+.5)/det,v=cross(C,A,x+.5,y+.5)/det,s=1-u-v,n=y*w+x;
      if(u<0||v<0||s<0||painted[n])continue;
      painted[n]=1;
      const coord=j=>u*point(a,j)+v*point(b,j)+s*point(c,j);
      kit(n,coord(0),coord(1),coord(2));
    }
}
// Pad chart borders to avoid light seams in smaller mip levels.
for(let pass=1;pass<=6;pass++){
  for(let n=w;n<w*h-w;n++){
    if(painted[n])continue;
    for(const q of [n-1,n+1,n-w,n+w])if(painted[q] && painted[q]<=pass){
      data.copy(data,n*3,q*3,q*3+3);painted[n]=pass+1;break;
    }
  }
}
// Taper the training trousers and add padding to the gloves.
const positions=doc.accessors[prim.attributes.POSITION];
const buffer=doc.bufferViews[positions.bufferView];
for(let i=0;i<positions.count;i++){
  const x=point(i),y=point(i,1),z=point(i,2),a=Math.abs(x);
  const offset=buffer.byteOffset+i*buffer.byteStride;
  const taper=Math.min(1,Math.max(0,(.87-y)/.38),Math.max(0,(y-.11)/.13));
  if(!keeper && a>.215 && y>1.04 && y<1.23){
    const sleeve=.25*Math.min(1,(y-1.04)/.045,(1.23-y)/.06,(a-.215)/.05);
    bin.writeFloatLE(x-(x-Math.sign(x)*(.28+(1.123-y)*.36))*sleeve,offset);
    bin.writeFloatLE(z-(z+.034)*sleeve,offset+8);
  }
  if(a<.25 && taper){
    const slim=taper*(.63+.37*Math.min(1,Math.max(0,(.66-y)/.04)));
    bin.writeFloatLE(x-(x-Math.sign(x)*(.17-.083*y))*.33*slim,offset);
    bin.writeFloatLE(z*(1-.24*taper),offset+8);
  }
  if(keeper && a>.31 && y<.93){
    const pad=Math.min(1,(.93-y)/.06);
    bin.writeFloatLE(x+(x-Math.sign(x)*(.395+(.90-y)*.17))*.33*pad,offset);
    bin.writeFloatLE(z+(z-.06)*.26*pad,offset+8);
  }
}
positions.max[0]=.5;positions.min[0]=-.5;
// Preserve skin weights, UV seams and the joint hierarchy while cutting
// vertex work for 22 independently animated instances.
const indices=Uint32Array.from({length:doc.accessors[prim.indices].count},(_,i)=>index(i));
const coords=Float32Array.from({length:positions.count*3},(_,i)=>point(Math.floor(i/3),i%3));
const [simplified]=MeshoptSimplifier.simplify(indices,coords,3,keeper?51000:30000,.006);
const [remap,count]=MeshoptSimplifier.compactMesh(simplified);
const packed=Buffer.alloc(count*buffer.byteStride);
for(let i=0;i<positions.count;i++){
  if(remap[i]===0xffffffff)continue;
  const start=buffer.byteOffset+i*buffer.byteStride;
  bin.copy(packed,remap[i]*buffer.byteStride,start,start+buffer.byteStride);
}
for(const id of Object.values(prim.attributes))doc.accessors[id].count=count;
const elements=doc.accessors[prim.indices];
elements.count=simplified.length;
const elementView=doc.bufferViews[elements.bufferView];
const packedElements=Buffer.from(new Uint16Array(simplified).buffer);
console.log(team,count,'vertices',simplified.length/3,'triangles');
const jpeg=await sharp(data,{raw:info}).resize(1536).jpeg({quality:91}).toBuffer();
const pad=(b,fill=0)=>Buffer.concat([b,Buffer.alloc((4-b.length%4)%4,fill)]);
const chunks=[];
let offset=0;
for(const v of doc.bufferViews){
  const bytes=v===buffer?packed:v===elementView?packedElements:v===view?jpeg:bin.subarray(v.byteOffset,v.byteOffset+v.byteLength);
  const chunk=pad(bytes);
  v.byteOffset=offset;v.byteLength=bytes.length;offset+=chunk.length;chunks.push(chunk);
}
doc.buffers[0].byteLength=offset;
doc.materials[0].name=team;
const json=pad(Buffer.from(JSON.stringify(doc)),32);
const header=Buffer.from(file.subarray(0,20)),binHeader=Buffer.from(file.subarray(20+len,28+len));
header.writeUInt32LE(28+json.length+offset,8);header.writeUInt32LE(json.length,12);
binHeader.writeUInt32LE(offset,0);
fs.writeFileSync(`public/models/${team}.glb`,Buffer.concat([header,json,binHeader,...chunks]));
}
