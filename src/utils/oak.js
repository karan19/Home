import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

// Four metre tile with staggered end joints. Bake the grain once so distant
// planks filter down to a smooth colour through the normal mip chain.
export function oakTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  let seed = 41;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let row = 0; row < 16; row++) {
    const offset = Math.floor(random()*512);
    for (let board = 0; board < 2; board++) {
      const tint = 230 + Math.floor(random()*24);
      const knot = random()*512, bend = 4 + random()*7;
      for (const wrap of [-1024, 0]) {
        ctx.save();
        ctx.translate(offset + board*512 + wrap, row*64);
        ctx.fillStyle = `rgb(${tint},${tint-2},${tint-5})`;
        ctx.fillRect(0,0,512,64);
        ctx.beginPath(); ctx.rect(0,0,512,64); ctx.clip();
        for (let y = -10; y < 76; y++) {
          ctx.strokeStyle = random() < .5 ? '#6c3d1712' : '#ffffff45';
          ctx.lineWidth = random()*1.6;
          ctx.beginPath();
          for (let x = 0; x <= 512; x += 4) {
            const wave = Math.sin(x/71 + y*.04)*2 + bend*Math.exp(-(((x-knot)/48)**2))*Math.sin(y*.06);
            ctx.lineTo(x, y + wave + random()*.85);
          }
          ctx.stroke();
        }
        ctx.strokeStyle = '#61412b65';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(0,0,512,64);
        ctx.restore();
      }
    }
  }
  const map = new CanvasTexture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// Match the extruded landing's local XY to each box's XZ in world metres.
export function floorUV(geometry) {
  const { position, uv, normal } = geometry.attributes;
  const landing = geometry.type === 'ExtrudeGeometry';
  for (let i=0; i<uv.count; i++) {
    const top = landing ? normal.getZ(i) : normal.getY(i);
    if (top < .9) uv.setXY(i, .5, .55);
    else uv.setXY(i, position.getX(i)/4, (landing ? -position.getY(i) : position.getZ(i))/4);
  }
  uv.needsUpdate = true;
}
