import React, { memo, useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AssetRevision } from '../components/AssetBoundary';
import { pavementY } from './plan';
import { createCarRig } from './carRig';
import { useGLTF } from '@react-three/drei';
import { CanvasTexture, EquirectangularReflectionMapping, PlaneGeometry, SRGBColorSpace } from 'three';
import { OUTSIDE } from '../config/outsideCoordinates';
import { approaches } from './streetScale';
import { carFrame, roadSupport } from './vehicleMotion.js';
import { Instances } from './Parts';
import { carBatches } from './parkedCars';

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
const roadFrame=(x,z)=>carFrame(x,z,true);
const globeFrame=(x,z)=>carFrame(x,z,false);
const pad=new PlaneGeometry(5.25,2.54).rotateX(-Math.PI/2).rotateY(Math.PI/2);

function DrivenCar({drive,run,batches,night,contact,reflection}) {
  const root=useRef(),shade=useRef();
  const revision=useContext(AssetRevision);
  const rig=useMemo(()=>createCarRig(drive.car,batches),[drive,batches]);
  useEffect(()=>()=>rig.dispose(),[rig]);
  useLayoutEffect(()=>{
    rig.body.traverse(node=>{
      if(node.material?.userData.carGloss) {
        node.material.envMap=reflection;
        node.material.envMapIntensity=night?1.12:.85;
      }
    });
    if(revision) revision.current++;
  },[revision,rig,reflection,night]);
  useFrame(()=>{
    const m=run.motion;
    root.current.visible=!!m?.driving;
    if(!m?.driving) return;
    root.current.position.set(m.x,m.y-pavementY,m.z);
    root.current.rotation.set(m.latitude,0,m.angle,'ZXY');
    rig.body.rotation.set(m.trim,m.heading,m.bank,'YXZ');
    rig.pose(drive,m,night);
    shade.current.rotation.set(m.grade,m.heading,m.crossfall,'YXZ');
  },-.82);
  return <group ref={root} name={drive.car.spec.name}>
    <primitive object={rig.body}/>
    <mesh ref={shade} geometry={pad} position-y={.008} userData={{skipExport:true}}>
      <meshBasicMaterial map={contact} transparent depthWrite={false} opacity={.78}/>
    </mesh>
  </group>;
}

export default memo(function ParkedVehicles({night,street,drive,cars,run}) {
  const frame=street ? roadFrame : globeFrame;
  const {scene:coupe} = useGLTF(carrera);
  const {scene:supercar} = useGLTF(OUTSIDE.car.modelPath);
  const batches = useMemo(() => [
    ...carBatches(coupe,'carrera',cars), ...carBatches(supercar,'mclaren',cars),
  ],[coupe,supercar,cars]);
  const {layout,shadows}=useMemo(()=>{
    const parked=cars.filter(car=>car!==drive?.car).map(car=>({...car,...roadSupport(car)}));
    const row=(source,scale,paint,shadow=false)=>{
      const items=source.map(({x,z,lift,trim,bank,yaw,tint})=>[x,lift+(shadow?.006:0),z,
        scale,scale,scale,paint?tint:'#ffffff',Math.PI/2-yaw,trim,bank]);
      return street?approaches(items):items;
    };
    return {
      layout:batches.map(b=>({...b,items:row(parked.filter(car=>car.model===b.model),b.scale,b.paint)})),
      shadows:row(parked,1,false,true),
    };
  },[batches,cars,street,drive]);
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
  return <group name="Street cars" userData={credits}>
    {drive && <DrivenCar drive={drive} run={run} batches={batches} night={night} contact={contact} reflection={reflection}/>}
    {layout.map(({geometry,material,items}) =>
      <Instances frame={frame} key={material.name} geometry={geometry} items={items}
        castShadow={!material.transparent} material={<primitive object={material} attach="material"/>}/>
    )}
    <group userData={{skipExport:true}}>
      <Instances frame={frame} items={shadows} geometry={pad} luminous material={
        <meshBasicMaterial map={contact} transparent depthWrite={false} opacity={.7}/>
      }/>
    </group>
  </group>;
});
