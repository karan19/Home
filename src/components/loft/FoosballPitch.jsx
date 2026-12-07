import { footballGeometry } from '../../utils/footballGeometry';
import { players, rods } from '../../config/foosball';
import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';

const WIDTH = 1.48, DEPTH = .79, HEIGHT = .9171;
const BALL_X = .008, BALL_Z = .043, RADIUS = .018;

function pitchTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * 1000;
  canvas.height = DEPTH * 1000;
  const ctx = canvas.getContext('2d');
  // Draw in table metres, with +Z toward the near touchline.
  ctx.setTransform(1000, 0, 0, 1000, canvas.width / 2, canvas.height / 2);
  const x = .704, z = .36;
  ctx.fillStyle = '#27744c';
  ctx.fillRect(-WIDTH / 2, -DEPTH / 2, WIDTH, DEPTH);
  ctx.fillStyle = '#328357';
  for (let i = 0; i < 12; i += 2) ctx.fillRect(-x + i * x / 6, -DEPTH / 2, x / 6, DEPTH);

  ctx.strokeStyle = ctx.fillStyle = '#f4efda';
  ctx.lineWidth = .005;
  ctx.lineJoin = 'round';
  const spot = cx => {
    ctx.beginPath();
    ctx.arc(cx, 0, .007, 0, 2 * Math.PI);
    ctx.fill();
  };
  ctx.strokeRect(-x, -z, 2 * x, 2 * z);
  ctx.beginPath();
  ctx.moveTo(0, -z);
  ctx.lineTo(0, z);
  ctx.moveTo(.115, 0);
  ctx.arc(0, 0, .115, 0, 2 * Math.PI);
  ctx.stroke();
  spot(0);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.strokeRect(-x, -.225, .205, .45);
    ctx.strokeRect(-x, -.12, .073, .24);
    spot(-x + .137);
    const angle = Math.acos((.205 - .137) / .115);
    ctx.beginPath();
    ctx.arc(-x + .137, 0, .115, -angle, angle);
    ctx.stroke();
    for (const end of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(-x, end * z, .026, end < 0 ? 0 : -Math.PI / 2, end < 0 ? Math.PI / 2 : 0);
      ctx.stroke();
    }
    ctx.restore();
    // Narrow contact shade where the pitch meets the cabinet.
    ctx.save();
    const edgeX = side * WIDTH / 2, edgeZ = side * DEPTH / 2;
    for (const shade of [
      ctx.createLinearGradient(edgeX, 0, edgeX - side * .044, 0),
      ctx.createLinearGradient(0, edgeZ, 0, edgeZ - side * .044),
    ]) {
      shade.addColorStop(0, 'rgba(5,28,18,.55)');
      shade.addColorStop(.35, 'rgba(5,28,18,.19)');
      shade.addColorStop(1, 'rgba(5,28,18,0)');
      ctx.fillStyle = shade;
      ctx.fillRect(-WIDTH / 2, -DEPTH / 2, WIDTH, DEPTH);
    }
    ctx.restore();
  }
  // The overhead light is unshadowed. Paint the tiny contact shadows at
  // pitch resolution so moving the camera doesn't cause shadow-map shimmer.
  for (const { x } of rods) {
    const strip = ctx.createLinearGradient(x - .029, 0, x + .029, 0);
    strip.addColorStop(0, 'rgba(3,17,13,0)');
    strip.addColorStop(.5, 'rgba(3,17,13,.19)');
    strip.addColorStop(1, 'rgba(3,17,13,0)');
    ctx.fillStyle = strip;
    ctx.fillRect(x - .029, -DEPTH / 2, .058, DEPTH);
  }
  for (const { x, z } of players) {
    const shade = ctx.createRadialGradient(x, z, .008, x, z, .053);
    shade.addColorStop(0, 'rgba(3,17,13,.74)');
    shade.addColorStop(1, 'rgba(3,17,13,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(x - .054, z - .054, .108, .108);
  }
  const shadow = ctx.createRadialGradient(BALL_X, BALL_Z, 0, BALL_X, BALL_Z, .028);
  shadow.addColorStop(0, 'rgba(4,21,14,.72)');
  shadow.addColorStop(1, 'rgba(4,21,14,0)');
  ctx.fillStyle = shadow;
  ctx.fillRect(BALL_X - .03, BALL_Z - .03, .06, .06);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export default function FoosballPitch() {
  const turf = useMemo(pitchTexture, []);
  const ball = useMemo(() => footballGeometry(RADIUS), []);
  useEffect(() => () => { turf.dispose(); ball.dispose(); }, [turf, ball]);
  return <group position-y={HEIGHT} name="Foosball_Pitch">
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[WIDTH, DEPTH]} />
      <meshStandardMaterial map={turf} roughness={.92} />
    </mesh>
    <mesh name="Match_Ball" position={[BALL_X, RADIUS, BALL_Z]} geometry={ball} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={.56} />
    </mesh>
  </group>;
}
