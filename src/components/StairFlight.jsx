import React, { useMemo, useEffect } from 'react';
import { stairJoinery } from './homeJoinery.js';

export default function StairFlight({upper=false,treadMaterial,riserMaterial=treadMaterial}) {
  const geometry=useMemo(()=>stairJoinery(upper),[upper]);
  useEffect(()=>()=>Object.values(geometry).forEach(g=>g.dispose()),[geometry]);
  return <>
    <mesh name="Treads" geometry={geometry.treads} material={treadMaterial} castShadow receiveShadow/>
    <mesh name="Risers" geometry={geometry.risers} material={riserMaterial} castShadow receiveShadow/>
    <mesh name="Brass nosings and post shoes" geometry={geometry.inlays} receiveShadow>
      <meshStandardMaterial color="#bd9763" metalness={.56} roughness={.328}/>
    </mesh>
    {geometry.rail && <mesh name="Lower outside rail" geometry={geometry.rail} castShadow receiveShadow>
      <meshStandardMaterial color="#3e4742" metalness={.41} roughness={.433}/>
    </mesh>}
  </>;
}
