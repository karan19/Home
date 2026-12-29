// Run with node scripts/bake-street-surfaces.mjs. Bake the aggregate and paint
// once, so phones and laptops only sample mipmaps when the street opens.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../public/street/',import.meta.url));
await mkdir(dir,{recursive:true});
let seed = 7319;
const random = () => ((seed = Math.imul(seed,1664525)+1013904223) >>> 0)/4294967296;
const fade = t => t*t*(3-2*t);
const mix = (a,b,t) => a+t*(b-a);

// Periodic noise at several scales keeps the patch edges continuous.
function noise(cols,rows) {
  const values = Float32Array.from({length:cols*rows},()=>random()*2-1);
  return (u,v) => {
    const x=u*cols, y=v*rows, i=Math.floor(x), j=Math.floor(y);
    const a=i%cols, b=(i+1)%cols, top=(j%rows)*cols, bottom=((j+1)%rows)*cols;
    const t=fade(x-i);
    return mix(mix(values[top+a],values[top+b],t),
      mix(values[bottom+a],values[bottom+b],t),fade(y-j));
  };
}

function save(name, pixels, width, height) {
  return sharp(pixels,{raw:{width,height,channels:3}}).jpeg({quality:91}).toFile(dir+name+'.jpg');
}

async function asphalt() {
  const width=2048, height=1024;
  const pixels=new Uint8ClampedArray(width*height*3);
  const heights=new Float32Array(width*height);
  const weather=noise(7,5), dust=noise(26,15), grit=noise(104,52), chips=noise(700,350);
  const streaks=noise(6,195), wander=noise(5,3), seam=noise(82,2);
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
    const u=x/width, v=y/height;
    const waviness=wander(u,v);
    const lane=Math.abs(v-.5)*7;
    const track=(Math.abs(lane-1.75)-.77+waviness*.078)/.29;
    const wear=Math.exp(-track*track);
    const edge=Math.exp((lane-3.5)*3.35);
    const line=Math.abs((v-.5)*7-.09-.016*waviness-.01*seam(u,v));
    const joint=Math.max(0,1-line/.023);
    const stone=chips(u,v);
    const grain=stone*17+(random()+random()-1)*29+(random()>.975 ? 35 : 0);
    const shade=83 + 8*weather(u,v)+7*dust(u,v)+7*grit(u,v)
      + (3+5*wear)*streaks(u,v)-10*wear-17*edge-17*joint+grain;
    const warm=weather(u+.3,v)*2+edge*7;
    const i=y*width+x;
    pixels[3*i]=shade-8+warm;
    pixels[3*i+1]=shade;
    pixels[3*i+2]=shade+9-warm;
    heights[i]=(.72*stone+.57*random())*(1-.26*wear)-.85*joint;
  }
  await save('asphalt',pixels,width,height);
  // Tangent-space normals follow the same stones as the colour texture.
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
    const i=y*width+x;
    const dx=heights[y*width+(x+width-1)%width]-heights[y*width+(x+1)%width];
    const dy=heights[((y+1)%height)*width+x]-heights[((y+height-1)%height)*width+x];
    const scale=127/Math.hypot(dx,dy,1.4);
    pixels[3*i]=128+dx*scale;
    pixels[3*i+1]=128+dy*scale;
    pixels[3*i+2]=128+1.4*scale;
  }
  await sharp(pixels,{raw:{width,height,channels:3}}).resize(1024,512)
    .jpeg({quality:88,chromaSubsampling:'4:4:4'}).toFile(dir+'asphalt-normal.jpg');
}

async function paint() {
  const size=512, pixels=new Uint8ClampedArray(size*size*3);
  const thin=noise(14,16), flake=noise(68,74), grain=noise(221,213);
  for(let i=0; i<size*size; i++) {
    const u=i%size/size, v=Math.floor(i/size)/size;
    const wear=thin(u,v)*.44+flake(u,v)*.57+grain(u,v)*.54+random()*.62;
    const c=245-19*wear-127*fade(Math.min(1,Math.max(0,(wear-.83)*2.9)));
    pixels.fill(c,3*i,3*i+3);
  }
  await save('paint',pixels,size,size);
}

// A cast iron cover with an inset rim, diagonal ribs and two lifting slots.
async function iron() {
  const size=256, pixels=new Uint8ClampedArray(size*size*3);
  for(let i=0; i<size*size; i++) {
    const x=i%size-size/2, y=Math.floor(i/size)-size/2;
    const r=Math.hypot(x,y);
    const ridges=Math.max(Math.sin((x+y)*.49),Math.sin((x-y)*.49));
    let c=r>123 ? 40 : r>120 ? 104 : r>111 ? 68 : r>106 ? 25 : r>103 ? 110 : r>96 ? 82 : r>93 ? 50 : ridges>.65 ? 90 : 57;
    if (Math.hypot(Math.abs(x)-72,Math.max(0,Math.abs(y)-8))<5) c=24;
    const tone=c+22*(random()-.5);
    pixels.set([tone+6,tone+3,tone],3*i);
  }
  await save('iron',pixels,size,size);
}

async function concrete() {
  const size=512, pixels=new Uint8ClampedArray(size*size*3);
  const dust=noise(5,6), sand=noise(39,35), grain=noise(175,168);
  for(let i=0; i<size*size; i++) {
    const u=i%size/size, v=Math.floor(i/size)/size;
    const border=Math.min(u,v,1-u,1-v);
    const c=222+8*dust(u,v)+7*sand(u,v)+11*grain(u,v)+29*(random()-.5)
      - (random()>.988 ? 61 : 0) - 28*Math.exp(-border*43);
    pixels.fill(c,3*i,3*i+3);
  }
  await save('concrete',pixels,size,size);
}

await asphalt();
await paint();
await concrete();
await iron();
