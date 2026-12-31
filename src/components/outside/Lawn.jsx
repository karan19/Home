import React, { memo, useEffect, useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import { DoubleSide, LinearSRGBColorSpace, RepeatWrapping, TextureLoader } from 'three';
import { lawnGeometry, pathGrass } from './lawnGeometry';

const paths = ['/woodland/grass.jpg','/woodland/dirt_normal.jpg'];

export default memo(function Lawn({ position, size, night=false }) {
  const [x,,z] = position, [width,height,depth] = size;
  const [grass,soil] = useLoader(TextureLoader,paths);
  // Use the grass as linear intensity under the lawn colours. This pair is
  // cached separately from the sRGB ground cover under the tree trunks.
  for (const map of [grass,soil]) {
    map.wrapS = map.wrapT = RepeatWrapping;
    map.anisotropy = 4;
  }
  const ground = useMemo(()=>lawnGeometry(x,z,width,depth,height,night),[x,z,width,depth,height,night]);
  useEffect(()=>()=>ground.dispose(),[ground]);
  return <mesh name="Lawn" geometry={ground} position={position} receiveShadow>
    <meshStandardMaterial map={grass} map-colorSpace={LinearSRGBColorSpace} map-needsUpdate
      normalMap={soil} normalScale={[.5,.5]} vertexColors roughness={.94}/>
  </mesh>;
});

export const PathGrass = memo(function PathGrass({ level }) {
  const blades = useMemo(pathGrass,[]);
  useEffect(()=>()=>blades.dispose(),[blades]);
  return <mesh name="Grass along front walk" position-y={level} geometry={blades} receiveShadow raycast={()=>null}>
    <meshStandardMaterial vertexColors side={DoubleSide} roughness={.98}/>
  </mesh>;
});
