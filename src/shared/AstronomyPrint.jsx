import React, { useLayoutEffect } from 'react';
import { useTexture } from '@react-three/drei';
import { SRGBColorSpace } from 'three';

// These small photographic studies come from the orbital maps. Loading a
// room does not require the full terrain or the flight scene.
export default function AstronomyPrint({name,size,...props}) {
  const texture=useTexture('/surfaces/'+name+'.webp');
  useLayoutEffect(()=>{
    texture.colorSpace=SRGBColorSpace;
    texture.anisotropy=4;
    texture.needsUpdate=true;
  },[texture]);
  return <mesh {...props} receiveShadow>
    <planeGeometry args={size}/>
    <meshStandardMaterial map={texture} roughness={.76}/>
  </mesh>;
}
