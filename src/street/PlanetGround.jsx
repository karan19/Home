import React, { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { LinearSRGBColorSpace, RepeatWrapping, TextureLoader } from 'three';
import { landscapeGeometry } from './planetTerrain';
import PlanetRoad from './PlanetRoad.jsx';
import { rippleMap, seaShader } from './sea';

const paths = ['/woodland/grass.jpg','/woodland/dirt_normal.jpg'];

export default memo(function PlanetGround({street,daylight}) {
  const [grass,soil] = useLoader(TextureLoader, paths);
  for (const map of [grass,soil]) {
    map.wrapS = map.wrapT = RepeatWrapping;
    map.anisotropy = 4;
  }
  const ground = useMemo(()=>landscapeGeometry(street),[street]);
  const waves=useMemo(rippleMap,[]);
  const clock=useRef({value:0}), dark=useRef({value:0});
  const shader=useMemo(()=>seaShader(clock.current,dark.current),[]);
  useFrame((_,dt)=>{
    clock.current.value+=Math.min(dt,.08);
    dark.current.value=1-daylight;
  });
  useEffect(()=>()=>waves.dispose(),[waves]);
  useEffect(()=>()=>ground.dispose(),[ground]);
  return <>
    <mesh name="Coast and meadows" geometry={ground} receiveShadow>
      <meshStandardMaterial attach="material-0" map={grass} map-colorSpace={LinearSRGBColorSpace}
        normalMap={soil} normalScale={[.43,.43]} vertexColors roughness={.95}/>
      <meshStandardMaterial attach="material-1" normalMap={waves} onBeforeCompile={shader}
        roughness={.27} vertexColors/>
    </mesh>
    <PlanetRoad street={street}/>
  </>;
});
