import React, { useLayoutEffect, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { DefaultLoadingManager } from 'three';
import decoder from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url';
import wrapper from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url';
import { OUTSIDE } from '../config/outsideCoordinates';
import { ResidentProvider } from '../context/ResidentContext';
import { TVPlaybackProvider } from '../context/TVPlaybackContext';
import { TVFocus } from './HomeCamera';
import AssetBoundary from '../components/AssetBoundary';
import FittedModel from '../components/FittedModel';
import Structure from '../components/Structure';
import Stairs from '../components/Stairs';
import LoftStairs from '../components/loft/LoftStairs';
import CreativeLoft from '../components/loft/CreativeLoft';
import FloorContacts from '../components/FloorContacts';
import Furniture from '../components/Furniture';
import Balcony from '../components/outside/Balcony';
import Compound from '../components/outside/Compound';
import Gym from '../components/outside/Gym';
import RoofPortraits from '../components/RoofPortraits';
import { CENTER_X, CENTER_Z } from '../config/footprint';
import RolledNewspaper from '../components/outside/RolledNewspaper';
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
const { car, gym } = OUTSIDE;
for (const item of [car, gym]) useGLTF.preload(item.modelPath);

// The cutaway is an explicit choice shared by every camera, including the walk.
function Shell({ night, showRoof }) {
  const house = useRef();
  useLayoutEffect(() => {
    house.current.getObjectByName('Roof').visible = showRoof;
  }, [showRoof]);
  return <group ref={house}>
    <Structure/>
    <group visible={showRoof} userData={{exportAlways:true}}>
      <RoofEdgeLighting active={night}/>
      <group name="Roof_Media" position={[CENTER_X,3,CENTER_Z]}><RoofPortraits dayMode={!night}/></group>
    </group>
  </group>;
}

export default function StreetHouse({ night, ready, onReady, mail, newspaper, showRoof = true }) {
  const building=useRef();
  return <ResidentProvider><TVPlaybackProvider>
    <TVFocus/>
    <group ref={building} name="Home">
      {ready && <FloorContacts house={building} strength={.85}/>}
      <Compound dayMode={!night} mailReady={mail} mailScheduled/>
      <RolledNewspaper active={newspaper}/>
      <Shell night={night} showRoof={showRoof}/>
      <Balcony position={OUTSIDE.balcony.position}/>
      <Stairs dayMode={!night}/>
      <LoftStairs dayMode={!night}/>
      <InteriorLights active={night} shadows={false}/>
      <AssetBoundary id="loft" onReady={onReady}><CreativeLoft dayMode={!night}/></AssetBoundary>
      <AssetBoundary id="furniture" onReady={onReady}><Furniture dayMode={!night}/></AssetBoundary>
      <AssetBoundary id={car.modelPath} onReady={onReady}>
        <group name="Outdoor_Car" position={car.position} rotation-y={car.rotation}>
          <FittedModel modelPath={car.modelPath} targetSize={car.targetSize} thinGlass/>
        </group>
      </AssetBoundary>
      <AssetBoundary id={gym.modelPath} onReady={onReady}><Gym/></AssetBoundary>
    </group>
  </TVPlaybackProvider></ResidentProvider>;
}
