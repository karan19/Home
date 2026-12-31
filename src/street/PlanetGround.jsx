import React, { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { LinearSRGBColorSpace, RepeatWrapping, TextureLoader, Vector4 } from 'three';
import { landscapeGeometry, walkTerrainRanges } from './planetTerrain';
import PlanetRoad from './PlanetRoad.jsx';
import { rippleMap, seaShader } from './sea';
import { wrappedX } from './addresses';
import { streetFrame } from './planet';
import { furnitureFrame } from './streetScale';
import { labSite, nearestX } from './piers';
import { pavementY } from './plan';

const paths = ['/woodland/grass.jpg','/woodland/dirt_normal.jpg'];

export default memo(function PlanetGround({street,daylight,run}) {
  const [grass,soil] = useLoader(TextureLoader, paths);
  for (const map of [grass,soil]) {
    map.wrapS = map.wrapT = RepeatWrapping;
    map.anisotropy = 4;
  }
  const ground = useMemo(()=>landscapeGeometry(street),[street]);
  const ranges=useMemo(()=>street ? walkTerrainRanges(ground) : null,[street,ground]);
  const waves=useMemo(rippleMap,[]);
  const clock=useRef({value:0}), dark=useRef({value:0});
  const swimmer=useMemo(()=>({value:new Vector4(0,0,0,0)}),[]);
  const lab=useMemo(()=>({value:streetFrame(labSite.x,labSite.z),x:null}),[]);
  const shader=useMemo(()=>seaShader(clock.current,dark.current,swimmer,lab),[swimmer,lab]);
  useFrame((_,dt)=>{
    clock.current.value+=Math.min(dt,.08);
    dark.current.value=1-daylight;
    const x=street ? nearestX(labSite.x,wrappedX(run?.distance??0)) : labSite.x;
    if(lab.x!==x || lab.street!==street) {
      lab.street=street;
      lab.x=x;
      lab.value.copy((street?furnitureFrame:streetFrame)(x,labSite.z));
      lab.value.elements[13]+=pavementY;
      lab.value.invert();
    }
    const m=run?.motion;
    if (m?.water) swimmer.value.set(m.x,m.y,m.z,1);
    else swimmer.value.w=0;
  });
  useEffect(()=>()=>waves.dispose(),[waves]);
  useEffect(()=>()=>ground.dispose(),[ground]);
  return <>
    <mesh key={ground.uuid} name="Coast and meadows" geometry={ground} receiveShadow {...ranges}>
      <meshStandardMaterial attach="material-0" map={grass} map-colorSpace={LinearSRGBColorSpace}
        normalMap={soil} normalScale={[.43,.43]} vertexColors roughness={.95}/>
      <meshStandardMaterial attach="material-1" userData={{ownReflection:true}} normalMap={waves} onBeforeCompile={shader} transparent={!!run?.manual}
        roughness={.27} vertexColors/>
    </mesh>
    <PlanetRoad street={street}/>
  </>;
});
