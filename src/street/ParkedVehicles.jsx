import React, { memo, useEffect, useLayoutEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { CanvasTexture, EquirectangularReflectionMapping, SRGBColorSpace } from 'three';
import { OUTSIDE } from '../config/outsideCoordinates';
import { approaches, furnitureFrame } from './streetScale';
import { streetFrame } from './planet';
import { Instances } from './Parts';
import { carBatches, streetVehicles as vehicles } from './parkedCars';

const carrera = '/Car/carrera/scene.glb';
useGLTF.preload(carrera);

const credits = {
  mclaren:'2015 McLaren 675LT by OUTPISTON, recolored and batched, CC BY-NC-SA 4.0. https://sketchfab.com/3d-models/2015-mclaren-675lt-7692518992a94103a72f569e633b7b43',
  carrera:'Porsche 911 Carrera 4S by Karol Miklas, simplified and recolored, CC BY-SA 4.0. https://sketchfab.com/3d-models/free-porsche-911-carrera-4s-d01b254483794de3819786d93e0e1ebf',
};

// A shared, static reflection of sky, dark pavement and shop windows. A live
// cube camera per vehicle would render the block six extra times per car.
function reflectionMap(night) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const sky = ctx.createLinearGradient(0,0,0,256);
  sky.addColorStop(0,night?'#0d1931':'#699bc8');
  sky.addColorStop(.48,night?'#62749b':'#fff9e8');
  sky.addColorStop(.506,night?'#1c222e':'#676659');
  sky.addColorStop(1,night?'#0b0e16':'#35363a');
  ctx.fillStyle = sky;
  ctx.fillRect(0,0,512,256);
  for (const [x,w,h] of [[23,43,27],[69,36,34],[106,48,23],[189,42,20],[277,64,32],[357,41,23],[403,73,38]]) {
    ctx.fillStyle = night?'#131b2b':'#555d61';
    ctx.fillRect(x,129-h,w,h);
    ctx.fillStyle = night?'#ffd494':'#d3e4ee';
    for (let i=x+4; i<x+w-6; i+=9) ctx.fillRect(i,114,6,10);
    ctx.fillRect(x,128-h,w,2);
  }
  const map = new CanvasTexture(canvas);
  map.mapping = EquirectangularReflectionMapping;
  map.colorSpace = SRGBColorSpace;
  return map;
}

function contactMap() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.filter = 'blur(8px)';
  ctx.fillRect(25,23,206,82);
  ctx.filter = 'blur(3px)';
  for (const x of [53,199]) for (const y of [22,106]) ctx.fillRect(x-12,y-9,24,18);
  return new CanvasTexture(canvas);
}
const shadows = vehicles.map(({x,z}) => [x,-.102,z,5.25,2.54,1,'#ffffff',0,-Math.PI/2]);

const streetShadows=approaches(shadows);

export default memo(function ParkedVehicles({night,street}) {
  const frame=street ? furnitureFrame : streetFrame;
  const {scene:coupe} = useGLTF(carrera);
  const {scene:supercar} = useGLTF(OUTSIDE.car.modelPath);
  const batches = useMemo(() => [
    ...carBatches(coupe,'carrera',vehicles), ...carBatches(supercar,'mclaren',vehicles),
  ],[coupe,supercar]);
  const layout=useMemo(()=>street ? batches.map(b=>({...b,items:approaches(b.items)})) : batches,[batches,street]);
  const contact = useMemo(contactMap,[]);
  const reflection = useMemo(() => reflectionMap(night),[night]);
  useLayoutEffect(() => {
    for (const {material,glossy} of batches) if (glossy) {
      material.envMap = reflection;
      material.envMapIntensity = night ? 1.12 : .85;
    }
    return () => reflection.dispose();
  },[batches,reflection,night]);
  useEffect(() => () => {
    for (const {geometry,material} of batches) {
      geometry.dispose();
      material.dispose();
    }
  },[batches]);
  useEffect(() => () => contact.dispose(),[contact]);
  return <group name="Parked cars" userData={credits}>
    {layout.map(({geometry,material,items}) =>
      <Instances frame={frame} key={material.name} geometry={geometry} items={items}
        castShadow={!material.transparent} material={<primitive object={material} attach="material"/>}/>
    )}
    <group userData={{skipExport:true}}>
      <Instances frame={frame} items={street ? streetShadows : shadows} luminous material={
        <meshBasicMaterial map={contact} transparent depthWrite={false} opacity={.7}/>
      }><planeGeometry/></Instances>
    </group>
  </group>;
});
