import { CanvasTexture, SRGBColorSpace } from 'three';

function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Each supporter occupies one cell. The left half of the atlas favours
// sky blue and white, the right half favours the tricolour.
export function crowdTexture(random,quarter=false) {
  return paint(1024, 1024, ctx => {
    const pick = array => array[Math.floor(random() * array.length)];
    const oval = (x, y, rx, ry, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
      ctx.fill();
    };
    function stroke(color, width, ...path) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.moveTo(...path[0]);
      for (const point of path.slice(1)) ctx.lineTo(...point);
      ctx.stroke();
    }
    for (let cell = 0; cell < 64; cell++) {
      ctx.save();
      ctx.translate((cell % 8) * 128 + 64, Math.floor(cell / 8) * 128);
      const blue = cell % 8 < 4;
      const team = blue ? ['#79ccf6', '#eff9ff', '#76bcec'] : quarter?['#ff6715','#ff9131','#ff5806']:['#23408e', '#f0f3f9', '#ce344b'];
      const skin = pick(['#cc8b67', '#a5674d', '#e9b591', '#7b4535', '#edc299', '#d49966']);
      const hair = pick(['#191728', '#1c1725', '#362627', '#856546', '#473633']);
      const shirt = random() < .66 ? pick(team) : pick(['#242d41', '#11192d', '#b99b68', '#48516c', '#7d334b', '#e1e6ed']);
      const cheering = random() < .3;
      const scarf = cheering && random() < .45;
      const faceX = random() * 8 - 4;
      // Partially hidden legs, neck, and bent or raised arms.
      stroke('#191c31', 15, [-12, 119], [-12, 99], [12, 99], [12, 119]);
      stroke(skin, 12, [0, 45], [0, 60]);
      for (const sign of [-1, 1]) {
        const reach = cheering && (scarf || random() < .78);
        const hand = reach ? [sign * 39, 13] : [sign * 17, 90];
        const elbow = reach ? [sign * 32, 42] : [sign * 27, 81];
        stroke(skin, 8, [sign * 16, 60], elbow, hand);
        stroke(shirt, 13, [sign * 15, 60], [sign * 22, reach ? 53 : 70]);
        oval(...hand, 4.8, 5, skin);
      }
      const jersey = ctx.createLinearGradient(0, 53, 0, 102);
      jersey.addColorStop(0, shirt);
      jersey.addColorStop(1, '#222638');
      ctx.fillStyle = jersey;
      ctx.fillRect(-19, 57, 38, 42);
      oval(0, 57, 19, 6, shirt);
      if (blue && random() < .52) {
        for (const x of [-10, 0, 10]) stroke('#c0e6fb', 4, [x, 57], [x, 81]);
      }
      oval(faceX, 39, 10.5, 12, skin);
      oval(faceX - 1, 31, 11, 6, hair);
      oval(faceX + 9, 37, 2, 6, hair);
      stroke('#895a48', 1.6, [faceX - 3, 45], [faceX + 3, 45]);
      if (random() < .18) stroke(pick(team), 6, [-10, 33], [13, 33]);
      if (scarf) {
        stroke(team[0], 10, [-48, 15], [48, 15]);
        for (let i = -4; i <= 4; i += 2) stroke(team[1], 6, [i * 10, 12], [i * 10, 18]);
      }
      ctx.restore();
    }
  });
}

export function fasciaTexture() {
  return paint(1536, 128, ctx => {
    const gradient = ctx.createLinearGradient(0, 0, 1536, 0);
    gradient.addColorStop(0, '#390e2d');
    gradient.addColorStop(.45, '#a71e4d');
    gradient.addColorStop(1, '#390e2d');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1536, 128);
    for (let x = 0; x <= 1536; x += 48) {
      if (x > 444 && x < 1092) continue;
      ctx.save();
      ctx.translate(x, 64);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = x % 96 ? '#d74565' : '#f6b771';
      ctx.lineWidth = 4;
      ctx.strokeRect(-24, -24, 48, 48);
      ctx.fillStyle = '#be3859';
      ctx.fillRect(-9, -9, 18, 18);
      ctx.restore();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 72px Arial, sans-serif';
    ctx.fillStyle = '#ffebc3';
    ctx.fillText('L U S A I L    2 0 2 2', 768, 68, 568);
    ctx.fillStyle = '#f2b577';
    ctx.fillRect(0, 0, 1536, 4);
    ctx.fillRect(0, 124, 1536, 4);
  });
}

export function lightTexture() {
  return paint(256, 128, ctx => {
    ctx.scale(2, 1);
    const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 63);
    glow.addColorStop(0, '#f5fdff');
    glow.addColorStop(.1, '#c2e7ff95');
    glow.addColorStop(.4, '#80c5ff36');
    glow.addColorStop(1, '#80c5ff00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);
  });
}
