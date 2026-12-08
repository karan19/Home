import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture } from 'three';
import { players } from '../../config/foosball.js';
import { makeSquads } from './athleteKit.js';
import { createMotion } from './athleteMotion.js';

function contactMap() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');
  const fade=ctx.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0,'rgba(0,15,10,.74)');
  fade.addColorStop(.42,'rgba(0,18,12,.42)');
  fade.addColorStop(1,'rgba(0,22,17,0)');
  ctx.fillStyle=fade;
  ctx.fillRect(0,0,64,64);
  return new CanvasTexture(canvas);
}

export default function Athletes({playback, motion}) {
  const squads=useMemo(makeSquads,[]);
  const contacts=useMemo(contactMap,[]);
  const animate=useMemo(()=>createMotion(motion),[motion]);
  const shadows=useRef();
  useEffect(()=>()=>{squads.dispose();contacts.dispose();},[squads,contacts]);
  useFrame(()=>{
    const {goal,seconds}=playback.current;
    if (goal && seconds!=null) animate(squads,shadows.current,goal,seconds);
  });
  return <group name="Footballers">
    <primitive object={squads.mesh}/>
    <instancedMesh ref={shadows} args={[undefined,undefined,players.length*3]} frustumCulled={false}>
      <planeGeometry args={[1,1]} onUpdate={geometry=>{if(!geometry.userData.flat){geometry.rotateX(-Math.PI/2);geometry.userData.flat=true;}}}/>
      <meshBasicMaterial map={contacts} transparent depthWrite={false} toneMapped={false}/>
    </instancedMesh>
  </group>;
}
