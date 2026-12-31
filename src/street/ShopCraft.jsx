import React, { useEffect, useMemo } from 'react';
import { DoubleSide } from 'three';
import { bakeryCanopies, castLetters } from './letteringGeometry.js';

export function Letters({text,position,width,height,spacing,slant,color,night,yaw=0}) {
  const shape=useMemo(()=>castLetters(text,width,height,spacing,slant,color),
    [text,width,height,spacing,slant,color]);
  useEffect(()=>()=>shape.dispose(),[shape]);
  return <mesh name={text+' · raised letters'} position={position} rotation-y={yaw} geometry={shape} castShadow receiveShadow>
    <meshStandardMaterial vertexColors roughness={.31} metalness={.37}
      emissive={color ?? '#ffedc4'} emissiveIntensity={night?.87:.139} userData={{surface:'metal'}}/>
  </mesh>;
}

export function Canopies() {
  const cloth=useMemo(bakeryCanopies,[]);
  useEffect(()=>()=>cloth.dispose(),[cloth]);
  return <mesh name="Striped canvas and bound scallops" geometry={cloth} castShadow receiveShadow>
    <meshStandardMaterial vertexColors roughness={.89} side={DoubleSide} userData={{surface:'linen'}}/>
  </mesh>;
}
