import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { DefaultLoadingManager, Vector3 } from 'three';
import decoder from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url';
import wrapper from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url';
import { OUTSIDE } from '../config/outsideCoordinates';
import { loadLayout, placementOffsets } from '../config/furnitureLayout';
import { HOUSE_PALETTES, HousePaletteContext } from '../context/HousePalette';
import { ResidentProvider } from '../context/ResidentContext';
import { TVPlaybackProvider } from '../context/TVPlaybackContext';
import { TableReplayContext } from '../components/loft/TableReplayContext';
import { PlacementContext } from '../components/Placement';
import AssetBoundary from '../components/AssetBoundary';
import FittedModel from '../components/FittedModel';
import Structure from '../components/Structure';
import Stairs from '../components/Stairs';
import LoftStairs from '../components/loft/LoftStairs';
import CreativeLoft from '../components/loft/CreativeLoft';
import Furniture from '../components/Furniture';
import Balcony from '../components/outside/Balcony';
import Compound from '../components/outside/Compound';
import InteriorLights from '../components/InteriorLights';
import RoofEdgeLighting from '../components/outside/RoofEdgeLighting';

// Use the decoder shipped with Three for the car and the garden equipment.
// Vite gives these two files hashed names in the production build.
useGLTF.setDecoderPath('/draco/');
DefaultLoadingManager.setURLModifier(url => {
  if (url === '/draco/draco_decoder.wasm') return decoder;
  if (url === '/draco/draco_wasm_wrapper.js') return wrapper;
  return url;
});
const outside = [OUTSIDE.car, OUTSIDE.gym];
for (const item of outside) useGLTF.preload(item.modelPath);

function savedPalette() {
  try {
    const id = localStorage.getItem('home-palette');
    if (Object.hasOwn(HOUSE_PALETTES, id)) return HOUSE_PALETTES[id];
  } catch { /* Storage may be disabled. */ }
  return HOUSE_PALETTES.sage;
}

const ignoreReplay = () => {};

// Above the roof line the solid slab would hide the entire loft. Open it
// from overhead, keeping the normal silhouette at street and house level.
function Shell({ night }) {
  const house = useRef(), roof = useRef(), edge = useRef();
  const view = useMemo(() => new Vector3(), []);
  useLayoutEffect(() => {
    roof.current = house.current.getObjectByName('Roof');
  }, []);
  useFrame(({camera}) => {
    const elevation = view.set(0, 0, 1).applyQuaternion(camera.quaternion).y;
    roof.current.visible = edge.current.visible = elevation < .43;
  });
  return <group ref={house}>
    <Structure/>
    <group ref={edge}><RoofEdgeLighting active={night}/></group>
  </group>;
}

// Share the house's actual floors, props and lighting. The street has its own
// single resident, camera and controls, so the house tour stays independent.
export default function StreetHouse({ night }) {
  const offsets = useMemo(() => placementOffsets(loadLayout()), []);
  const palette = useMemo(savedPalette, []);
  return <HousePaletteContext.Provider value={palette}>
    <PlacementContext.Provider value={offsets}>
      <ResidentProvider><TVPlaybackProvider><TableReplayContext.Provider value={ignoreReplay}>
        <group name="Home">
          <Compound dayMode={!night} interactive={false}/>
          <Shell night={night}/>
          <Balcony position={OUTSIDE.balcony.position}/>
          <Stairs dayMode={!night}/>
          <LoftStairs dayMode={!night}/>
          <InteriorLights active={night} shadows={false}/>
          <AssetBoundary id="loft"><CreativeLoft dayMode={!night}/></AssetBoundary>
          <AssetBoundary id="furniture"><Furniture dayMode={!night}/></AssetBoundary>
          {outside.map(({ modelPath, position, rotation, targetSize }) =>
            <AssetBoundary key={modelPath} id="garden">
              <group position={position} rotation-y={rotation}>
                <FittedModel modelPath={modelPath} targetSize={targetSize}/>
              </group>
            </AssetBoundary>)}
        </group>
      </TableReplayContext.Provider></TVPlaybackProvider></ResidentProvider>
    </PlacementContext.Provider>
  </HousePaletteContext.Provider>;
}
