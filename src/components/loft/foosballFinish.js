import * as THREE from 'three';
import { players } from '../../config/foosball.js';

export function kit({ side, keeper }) {
  if (keeper) return side === 1 ? '#23ac69' : '#ff943d';
  return side === 1 ? '#69c6fc' : '#152e60';
}

function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// A figure keeps its slot on the original rod when a substitute comes on.
// Only substitutions preceding one of the six goals are needed here.
const substitutions = {
  ARG: { 11: [64, 8], 26: [98, 4], 7: [102, 5], 9: [102, 22], 20: [116, 6] },
  FRA: { 11: [41, 12], 9: [41, 26], 22: [71, 25], 7: [71, 20], 14: [96, 13], 4: [113, 24] },
};

export function shirtAt({ team, number }, minute) {
  const sub = substitutions[team][number];
  return sub && minute >= sub[0] ? sub[1] : number;
}

// Reuse one texture across replays. Each cell covers both chest and back.
export function jerseyAtlas(quarter=false,shirt=shirtAt) {
  return paint(1024, 512, ctx => drawShirts(ctx, 0,quarter,shirt));
}

function drawShirts(ctx, minute,quarter,shirt) {
  players.forEach((player, index) => {
    const argentina = player.side === 1;
    const ink = player.keeper ? '#172238' : argentina ? '#0a2039' : '#ffdd91';
    ctx.save();
    ctx.translate((index % 8) * 128, Math.floor(index / 8) * 128);
    ctx.fillStyle = quarter && player.keeper?(argentina?'#c82034':'#96ed24'):
      quarter && !argentina?'#fa6911':kit(player);
    ctx.fillRect(0, 0, 128, 128);
    if (argentina && !player.keeper) {
      ctx.fillStyle = '#fffdf7';
      for (const x of [6, 54, 102]) ctx.fillRect(x, 0, 20, 128);
    }
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(64, -5, 26, 0, Math.PI);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = '900 78px Arial, sans-serif';
    ctx.fillText(String(shirt(player, minute)), 64, 95, 95);
    ctx.fillRect(0, 116, 128, 4);
    ctx.restore();
  });
}

export function matchPlate(quarter=false) {
  return paint(1536, 164, ctx => {
    ctx.fillStyle = '#10252c';
    ctx.fillRect(0, 0, 1536, 164);
    ctx.strokeStyle = '#d4b47e';
    ctx.lineWidth = 5;
    ctx.strokeRect(5, 5, 1526, 154);
    ctx.fillStyle = '#83d4ff';
    ctx.fillRect(50, 43, 119, 78);
    ctx.fillStyle = 'white';
    ctx.fillRect(50, 69, 119, 26);
    ctx.fillStyle = '#e9ac3d';
    ctx.beginPath(); ctx.arc(110, 82, 10, 0, Math.PI * 2); ctx.fill();
    ['#2354a1', 'white', '#ee4746'].forEach((color, i) => {
      ctx.fillStyle = color;
      if(quarter)ctx.fillRect(1366,43+(2-i)*26,120,26);
      else ctx.fillRect(1366 + i * 40, 43, 40, 78);
    });
    ctx.fillStyle = '#fff4d6';
    ctx.font = 'bold 86px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ARG', 292, 113);
    ctx.fillText(quarter?'NED':'FRA', 1244, 113);
    ctx.fillStyle = '#ecc990';
    ctx.font = 'bold 60px Georgia, serif';
    ctx.fillText(quarter?'LUSAIL   •   QUARTER-FINAL   •   2022':'LUSAIL   •   FINAL   •   2022', 768, 104, 680);
  });
}
