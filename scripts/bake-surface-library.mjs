// Offline packing only. Never pull imagery at runtime. The source list and
// redistribution credits live in public/surfaces/credits.txt.
import { mkdir,readFile,writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { FloatType } from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const textures='artifacts/habitat-maps/', nasa='artifacts/lunar-lro/', out='public/surfaces/';
await mkdir(out,{recursive:true});
const pack=(pixels,width,height)=>sharp(pixels,{raw:{width,height,channels:4}});
const byte=v=>Math.min(255,Math.max(0,Math.round(v)));
const raw=(file,size,mono)=> {
  const img=sharp(file).resize(size,size,{fit:'fill'});
  return (mono?img.greyscale():img.toColourspace('srgb')).raw().toBuffer();
};

async function surface(name,size) {
  const path=code=>textures+name+'_'+code+'_1k.jpg';
  const [color,normal,rough]=await Promise.all([raw(path('diff'),size,true),
    raw(path('nor_gl'),size,false),raw(path('rough'),size,true)]);
  // Carry variation around the material's existing finish instead of
  // multiplying two base colours. R/G are tangent-space normal XY,
  // B is relative reflectance, A is perceptual roughness.
  const average=color.reduce((a,b)=>a+b,0)/color.length;
  const variance=color.reduce((a,b)=>a+(b-average)**2,0)/color.length;
  const gain=Math.min(5,27/Math.max(1,Math.sqrt(variance)));
  const data=Buffer.alloc(size*size*4);
  for(let i=0;i<color.length;i++) {
    data[4*i]=normal[3*i];
    data[4*i+1]=normal[3*i+1];
    data[4*i+2]=byte(128+gain*(color[i]-average));
    data[4*i+3]=Math.max(32,rough[i]);
  }
  return data;
}

// Gutter pixels wrap around the tile. This prevents the neighbouring
// materials bleeding into floors and walls at oblique viewing angles.
const grid=512, inner=grid-16;
const names=['wood_table_001','white_plaster_02','blue_metal_plate','rough_linen',
  'wood_floor_deck','concrete_floor_02','sand_01','moon_04'];
const width=grid*4, height=grid*2, sheet=Buffer.alloc(width*height*4);
for(const [id,name] of names.entries()) {
  const data=await surface(name,inner);
  for(let y=0;y<grid;y++) for(let x=0;x<grid;x++) {
    const i=(x+inner-8)%inner+inner*((y+inner-8)%inner);
    const j=x+grid*(id%4)+width*(y+grid*Math.floor(id/4));
    sheet.writeUInt32LE(data.readUInt32LE(i*4),j*4);
  }
}
await pack(sheet,width,height).webp({quality:93,alphaQuality:72,smartSubsample:true}).toFile(out+'materials.webp');
for(const [name,dest] of [['moon_dusted_03','dust'],['moon_04','basalt']]) {
  await pack(await surface(name,1024),1024,1024).webp({quality:95,alphaQuality:65,smartSubsample:true})
    .toFile(out+dest+'.webp');
}
// Store the useful range of the sky probe as square-root encoded
// linear radiance. Avoid reprojecting a full floating-point HDR sky in
// the browser or recompiling every standard shader after the image arrives.
const hdr=await readFile(textures+'suburban_garden_1k.hdr');
const probe=new HDRLoader().setDataType(FloatType).parse(
  hdr.buffer.slice(hdr.byteOffset,hdr.byteOffset+hdr.byteLength));
const rgb=Buffer.alloc(probe.width*probe.height*3);
for(let i=0;i<rgb.length;i++) rgb[i]=byte(255*Math.sqrt(probe.data[4*Math.floor(i/3)+i%3]/8));
await sharp(rgb,{raw:{width:probe.width,height:probe.height,channels:3}})
  .webp({quality:91,smartSubsample:true}).toFile(out+'garden.webp');

// The distant Earth occupies a small fraction of the frame. A two-kilopixel
// world map is sufficient even in the observation deck's zoomed view.
const earth='artifacts/earth-orbit/';
await sharp(earth+'blue-marble.jpg').resize(2048,1024)
  .webp({quality:90,smartSubsample:true}).toFile(out+'earth.webp');
await sharp(earth+'night.jpg').resize(2048,1024).greyscale()
  .webp({quality:91}).toFile(out+'lights.webp');

// NASA WAC sRGB mosaic and the matching LOLA cylindrical height field.
// Both have the 0-degree meridian through the middle, north at the top.
await sharp(nasa+'lroc_color_16bit_srgb_4k.tif').toColourspace('srgb')
  .webp({quality:89,smartSubsample:true}).toFile(out+'lroc.webp');
async function dem(w,h) {
  const data=await sharp(nasa+'ldem_16_uint.tif').resize(w,h,{fit:'fill'})
    .toColourspace('grey16').raw({depth:'ushort'}).toBuffer();
  return new Uint16Array(data.buffer,data.byteOffset,w*h);
}
const w=2048,h=1024, source=await dem(w,h);
const slopes=Buffer.alloc(w*h*3);
const get=(x,y)=>(source[(x+w)%w+w*Math.min(h-1,Math.max(0,y))]-20000)*.5;
const spacing=2*Math.PI*1737400/w;
for(let y=0;y<h;y++) {
  const c=Math.max(.12,Math.sin(Math.PI*(y+.5)/h));
  for(let x=0;x<w;x++) {
    const index=(x+y*w)*3, z=get(x,y);
    const dx=(get(x-1,y)-get(x+1,y))/(2*spacing*c);
    const dy=(get(x,y+1)-get(x,y-1))/(2*spacing);
    const bowl=(get(x-3,y)+get(x+3,y)+get(x,y-3)+get(x,y+3))*.25-z;
    slopes[index]=byte(128+dx*430);
    slopes[index+1]=byte(128+dy*430);
    slopes[index+2]=byte(182-.11*bowl);
  }
}
await sharp(slopes,{raw:{width:w,height:h,channels:3}}).webp({quality:96,smartSubsample:true}).toFile(out+'lola.webp');
const cols=384,rows=192, relief=await dem(cols,rows);
const heights=Buffer.alloc(cols*rows*2);
for(let i=0;i<relief.length;i++) heights.writeInt16LE(relief[i]-20000,i*2);
await writeFile(out+'lola.bin',heights);
