import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';

function canvas(width, height, paint) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  paint(image.getContext('2d'));
  const texture = new CanvasTexture(image);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const sides = [-1, 1];
const tau = Math.PI * 2;

// Coordinates on the canvas are pitch metres, with +z towards the camera.
function markings(ctx) {
  ctx.strokeStyle = ctx.fillStyle = '#f1f4df';
  ctx.lineWidth = .12;
  const circle = (x, z, radius, start = 0, end = tau) => {
    ctx.beginPath();
    ctx.arc(x, z, radius, start, end);
    if (radius < .2) ctx.fill();
    else ctx.stroke();
  };
  ctx.strokeRect(-52.5, -34, 105, 68);
  ctx.fillRect(-.06, -34, .12, 68);
  circle(0, 0, 9.15);
  circle(0, 0, .15);
  for (const sign of sides) {
    ctx.save();
    ctx.scale(sign, 1);
    ctx.strokeRect(-52.5, -20.16, 16.5, 40.32);
    ctx.strokeRect(-52.5, -9.16, 5.5, 18.32);
    circle(-41.5, 0, .14);
    const angle = Math.acos(5.5 / 9.15);
    circle(-41.5, 0, 9.15, -angle, angle);
    for (const end of sides) {
      const start = end < 0 ? 0 : -Math.PI / 2;
      circle(-52.5, end * 34, 1, start, start + Math.PI / 2);
      ctx.fillRect(-42.41, end * 34.2, .12, end * .24);
      ctx.fillRect(-52.7, end * 24, -.24, .12);
    }
    ctx.restore();
  }
}

export function makeTurf() {
  // A single mipped map avoids shimmering paint or overlapping line meshes.
  const density = 24;
  return canvas(124 * density, 86 * density, ctx => {
    ctx.setTransform(density, 0, 0, density, ctx.canvas.width / 2, ctx.canvas.height / 2);
    ctx.fillStyle = '#283246';
    ctx.fillRect(-62, -43, 124, 86);
    // Mowing passes meet the edge of each penalty box exactly.
    const cuts = [-52.5, -47, -41.5, -36, -30, -24, -18, -12, -6, 0, 6, 12, 18, 24, 30, 36, 41.5, 47, 52.5];
    for (let i = 1; i < cuts.length; i++) {
      const x = cuts[i-1], width = cuts[i] - x;
      ctx.fillStyle = i % 2 ? '#53933e' : '#438438';
      ctx.fillRect(x, -34, width, 68);
      ctx.fillStyle = 'rgba(15,62,23,.085)';
      ctx.fillRect(x, -34, .09, 68);
    }
    for (let z = -34; z < 34; z += 10) {
      ctx.fillStyle = 'rgba(16,75,43,.054)';
      ctx.fillRect(-52.5, z, 105, 5);
    }
    for (const sign of sides) {
      ctx.fillStyle = '#3c7c3d';
      ctx.fillRect(sign * 52.5, -38, sign * 3.5, 76);
      ctx.fillRect(-56, sign * 34, 112, sign * 4);
    }
    function wash(x, z, width, depth, tint) {
      ctx.save();
      ctx.translate(x, z);
      ctx.scale(width, depth);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, tint);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    for (const sign of sides) {
      wash(30 * sign, 0, 39, 42, 'rgba(174,220,93,.17)');
      wash(sign * 51.25, 0, 2.4, 5, 'rgba(186,160,92,.34)');
      wash(sign * 41.5, 0, .85, .9, 'rgba(175,152,85,.4)');
      for (const end of sides) wash(51 * sign, end * 33, 20, 13, 'rgba(4,48,40,.24)');
      ctx.fillStyle = 'rgba(13,42,33,.38)';
      ctx.fillRect(52.5 * sign, -3.76, sign * 2.2, 7.52);
      ctx.fillRect(54.54 * sign, -3.76, sign * .17, 7.52);
      for (const end of sides) {
        wash(52.5 * sign, end * 3.72, .4, .37, 'rgba(9,22,20,.62)');
        wash(52.5 * sign, end * 34, .22, .25, 'rgba(9,22,20,.62)');
      }
    }
    markings(ctx);

    // Seeded tonal variation for blades and clumps. No image downloads.
    let seed = 1972;
    const random = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const pixels = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
    const rgba = pixels.data;
    for (let j = 0; j < rgba.length; j += 4) {
      const light = (random() + random() - 1) * 19;
      rgba[j] += light * .95;
      rgba[j + 1] += light;
      rgba[j + 2] += light * .64;
    }
    ctx.putImageData(pixels, 0, 0);
  });
}

export function makeAdvertising(quarter=false) {
  const texture = canvas(3072, 128, ctx => {
    const colors = ['#721538', '#172644', '#007e88', '#61112f'];
    const slogans = ['LUSAIL', 'ARGENTINA', quarter?'QUARTER-FINAL':'FINAL   2022', quarter?'NETHERLANDS':'FRANCE'];
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(i * 768, 0);
      ctx.fillStyle = colors[i];
      ctx.fillRect(0, 0, 768, 128);
      ctx.strokeStyle = 'rgba(255,237,200,.34)';
      ctx.lineWidth = 3;
      for (const sign of sides) {
        ctx.save();
        if (sign === 1) { ctx.translate(768,0); ctx.scale(-1,1); }
        for (let x = -68; x <= 132; x += 16) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x + 48, 64);
          ctx.lineTo(x, 128);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.font = '900 77px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = i === 0 ? '#ffdf9c' : '#f3fdff';
      ctx.fillText(slogans[i], 384, 68, 420);
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(0,0,10,.18)';
    for (let i = 0; i < 128; i += 4) ctx.fillRect(0, i, 3072, 1);
    for (let i = 0; i < 3072; i += 192) ctx.fillRect(i, 0, 2, 128);
  });
  texture.wrapS = RepeatWrapping;
  return texture;
}

export function makeNetMap() {
  const texture = canvas(64, 64, ctx => {
    ctx.fillStyle = '#fffef7';
    ctx.fillRect(29, 0, 6, 64);
    ctx.fillRect(0, 29, 64, 6);
    ctx.fillRect(28, 28, 8, 8);
  });
  texture.colorSpace = NoColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}
