import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { DefaultLoadingManager, DoubleSide } from 'three';
import decoder from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url';
import wrapper from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url';
import { OUTSIDE } from '../config/outsideCoordinates';
import { ResidentProvider } from '../context/ResidentContext';
import { TVPlaybackProvider } from '../context/TVPlaybackContext';
import { TVFocus } from './HomeCamera';
import AssetBoundary from '../components/AssetBoundary';
import Structure from '../components/Structure';
import WindowBox from './WindowBox';
import { Parts, Glazing, Instances } from './Parts';
import { curtainGeometry } from './textiles.js';
import { borderPlants } from './borderPlants.js';
import { interiorCurtains, streetCurtains, balconyPanes, balconyHardware } from './homeFinishes.js';
import { buildHouseWalls, frontElevation, sideWindows, roofProfile, frontGlass, rearGlass } from './houseFacade.js';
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

const allCurtains=[...interiorCurtains,...streetCurtains];

// The cutaway is an explicit choice shared by every camera, including the walk.
function Shell({ night, showRoof, open }) {
  const plants=useMemo(borderPlants,[]);
  useEffect(()=>()=>plants.dispose(),[plants]);
  const curtains=useMemo(curtainGeometry,[]);
  useEffect(()=>()=>curtains.dispose(),[curtains]);
  const panels=open?interiorCurtains:allCurtains;
  const walls=useMemo(buildHouseWalls,[]);
  useEffect(()=>()=>walls.dispose(),[walls]);
  const house = useRef();
  useLayoutEffect(() => {
    house.current.getObjectByName('Roof').visible = showRoof;
  }, [showRoof]);
  return <group ref={house}>
    <Structure wallShape={walls}/>
    <group name="Garden and driveway windows">
      <Parts build={sideWindows} night={night} architecture/>
      <Instances geometry={curtains} items={panels} material={
        <meshStandardMaterial vertexColors side={DoubleSide} roughness={.912} userData={{surface:'linen'}}/>
      }/>
      <Glazing items={rearGlass} opacity={.226}/>
    </group>
    <group name="Townhouse exterior" visible={!open} userData={{exportAlways:true}}>
      <Parts build={frontElevation} night={night} architecture/>
      <Glazing items={frontGlass} opacity={.23}/>
      <mesh geometry={plants} name="Planting along the front steps" castShadow receiveShadow>
        <meshStandardMaterial vertexColors side={DoubleSide} roughness={.68} userData={{surface:'leaf'}}/>
      </mesh>
      <WindowBox position={[1.554,3.309,5.41]} width={1.477} height={.333}/>
    </group>
    <group visible={showRoof} userData={{exportAlways:true}}>
      <Parts build={roofProfile} architecture/>
      <RoofEdgeLighting active={night}/>
      <group name="Roof_Media" position={[CENTER_X,3,CENTER_Z]}><RoofPortraits dayMode={!night}/></group>
    </group>
  </group>;
}

export default function StreetHouse({ night, ready, onReady, mail, newspaper, showRoof = true, open = false }) {
  const building=useRef();
  return <ResidentProvider><TVPlaybackProvider>
    <TVFocus/>
    <group ref={building} name="Home">
      {ready && <FloorContacts house={building} strength={.85}/>}
      <Compound dayMode={!night} mailReady={mail} mailScheduled/>
      <RolledNewspaper active={newspaper}/>
      <Shell night={night} showRoof={showRoof} open={open}/>
      <Balcony position={OUTSIDE.balcony.position}>
        <Glazing items={balconyPanes} opacity={.142}/>
        <Parts build={balconyHardware} architecture/>
      </Balcony>
      <Stairs dayMode={!night}/>
      <LoftStairs dayMode={!night}/>
      <InteriorLights active={night} shadows={false}/>
      <AssetBoundary id="loft" onReady={onReady}><CreativeLoft dayMode={!night} finishedFloor/></AssetBoundary>
      <AssetBoundary id="furniture" onReady={onReady}><Furniture dayMode={!night}/></AssetBoundary>
      <AssetBoundary id={gym.modelPath} onReady={onReady}><Gym/></AssetBoundary>
    </group>
  </TVPlaybackProvider></ResidentProvider>;
}
