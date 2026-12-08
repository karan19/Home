import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { stadiumBallAt } from './stadiumBall';

// The moving dark panels keep spin visible from the grandstand.
function panels() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fffef7';
  ctx.fillRect(0,0,512,256);
  for (let row=0; row<3; row++) {
    for (let col=0; col<=6; col++) {
      ctx.fillStyle = '#112947';
      ctx.beginPath();
      for (let j=0; j<5; j++) {
        const a = j*2*Math.PI/5 + row;
        ctx.lineTo((col+(row%2)*.5)*512/6 + Math.cos(a)*22, row*85+43+Math.sin(a)*18);
      }
      ctx.fill();
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

export default function MatchBall({ playback }) {
  const ball = useRef(), shadow = useRef();
  const map = useMemo(panels, []);
  useEffect(()=>()=>map.dispose(),[map]);
  useFrame(() => {
    const {goal,seconds} = playback.current;
    const p = stadiumBallAt(goal,seconds,ball.current.position);
    ball.current.rotation.set(p.z/.12,0,-p.x/.12);
    shadow.current.position.set(p.x, .016, p.z);
    shadow.current.material.opacity = .48/(1+p.y);
    shadow.current.scale.setScalar(1+p.y*.25);
  });
  return <>
    <mesh ref={ball}>
      <sphereGeometry args={[.132,24,16]} />
      <meshStandardMaterial map={map} roughness={.52} emissiveMap={map} emissive="#ffffff" emissiveIntensity={.36} />
    </mesh>
    <mesh ref={shadow} rotation-x={-Math.PI/2}>
      <circleGeometry args={[.14,20]}/>
      <meshBasicMaterial color="#061d1c" transparent depthWrite={false} />
    </mesh>
  </>;
}
