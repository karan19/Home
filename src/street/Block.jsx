import React, {useEffect, useMemo} from 'react';
import AssetBoundary from '../components/AssetBoundary';
import { Instances } from './Parts';
import { benchGeometry } from './benchGeometry.js';
import StreetTrees from './StreetTrees';
import PlanetGround from './PlanetGround';
import { midZ, streetFrame } from './planet';
import ParkedVehicles from './ParkedVehicles';
import VictorianLanterns from '../shared/VictorianLanterns';
import { approaches, furnitureFrame } from './streetScale';
import { benches, lamps } from './streetFurniture';
import { pavementY } from './plan';

const avenue=approaches(lamps);
const seats=benches.map(([x,z])=>[x,0,z,1,1,1,'#fff',z<midZ?0:Math.PI]);
const streetSeats=approaches(seats);

function Seating({street,frame}) {
  const geometry=useMemo(benchGeometry,[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <Instances frame={frame} items={street?streetSeats:seats} geometry={geometry} material={
    <meshStandardMaterial vertexColors roughness={.51} metalness={.081} userData={{surface:'deck'}}/>
  }/>;
}

export default function Block({ night, daylight, onReady, street, run, cars, drive }) {
  const frame=street ? furnitureFrame : streetFrame;
  return <group position-y={pavementY} userData={{lanternReceiver:true}}>
    <Seating frame={frame} street={street}/>
    <VictorianLanterns posts={street?avenue:lamps} frame={frame} night={night}/>
    <AssetBoundary id="ground" onReady={onReady}><PlanetGround street={street} daylight={daylight} run={run}/></AssetBoundary>
    <AssetBoundary id="trees" onReady={onReady}><StreetTrees street={street}/></AssetBoundary>
    <AssetBoundary id="parked cars" onReady={onReady}><ParkedVehicles street={street} night={night} cars={cars} drive={drive} run={run}/></AssetBoundary>
  </group>;
}
