import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { RepeatWrapping, TextureLoader } from 'three';
import { reflection } from './surfaceFinish.js';

// Resolve the authored sky in the background. The scene's program
// definitions stay identical before and after this image is available.
export default function StreetReflections({day}) {
  const invalidate=useThree(s=>s.invalidate);
  useEffect(()=>{
    let listening=true;
    const texture=new TextureLoader().load('/surfaces/garden.webp',map=>{
      if(!listening) return;
      map.wrapS=RepeatWrapping;
      reflection.garden.value=map;
      invalidate();
    });
    return ()=>{
      listening=false;
      if(reflection.garden.value===texture) reflection.garden.value=null;
      texture.dispose();
    };
  },[invalidate]);
  useEffect(()=>{
    reflection.skyPower.value=.062+.65*day;
    invalidate();
  },[day,invalidate]);
  return null;
}
