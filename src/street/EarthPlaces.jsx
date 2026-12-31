import React from 'react';
import { useFrame } from '@react-three/fiber';
import { StreetBatches } from './Parts';
import { streetBatches } from './streetBatches.js';
import { useGLTF } from '@react-three/drei';
import { streetModels, modelUrl } from '../shared/streetModels.js';
import AssetBoundary from '../components/AssetBoundary';
import Block from './Block';
import Buildings from './Buildings';
import PlanetWalk from './PlanetWalk';
import WalkToWork from './WalkToWork';

// This module is lazy-loaded only for a surface visit. Start the independent
// requests together so a suspended room doesn't serialise its furniture.
for (const path of streetModels.keys()) useGLTF.preload(modelUrl(path));

// Keep all four addresses and the walker mounted as one open world. A
// student joining a flight directly can start before these GLBs download.
export default function EarthPlaces({street,loop,cars,drive,night,daylight,onReady,ready,showRoof,cutaway,mail,newspaper,
  journey,onStage,onStep,follow,walking,revealed}) {
  // Refreshes may temporarily suspend a single room or the walking avatar.
  // Keep the rest of the street visible after the first complete load.
  const batches=React.useMemo(streetBatches,[]);
  useFrame(({camera})=>batches.update(camera));
  const shown=React.useRef(false);
  React.useLayoutEffect(()=>{if(ready) shown.current=true;},[ready]);
  return <group name="Neighborhood" visible={ready || shown.current}>
    <StreetBatches.Provider value={batches}>
      <Block cars={cars} drive={drive} street={street} night={night} daylight={daylight} onReady={onReady} run={loop}/>
      <Buildings loop={loop} ready={ready} street={street} night={night} onReady={onReady}
        showRoof={showRoof} cutaway={cutaway} mail={ready && mail} newspaper={ready && newspaper}/>
    </StreetBatches.Provider>
    <AssetBoundary id="the walk to work" onReady={onReady}>
      {loop ? <PlanetWalk run={loop} ready={ready} revealed={revealed} night={night} daylight={daylight}
        showRoof={showRoof} cutaway={cutaway} onStep={onStep}/> :
        <WalkToWork street={street} journey={journey} onStage={onStage} onStep={onStep}
          night={night} follow={follow} walking={walking} ready={ready} revealed={revealed}/>}
    </AssetBoundary>
  </group>;
}
