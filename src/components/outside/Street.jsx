import StreetLife, { Chai, Terrace, Auto } from './StreetLife';
import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { OUTSIDE } from '../../config/outsideCoordinates';
import { grade, lots, parkedCar, isParked, rise, isCafe } from './streets';
import { entranceGeometry, homeGeometry, carGeometry, moveTraffic, streetGeometry } from './residential';

function Home({lot,dayMode,walking}) {
  const ref=useRef();
  const model=useMemo(()=>homeGeometry(lot),[lot]);
  useEffect(()=>()=>{model.walls.dispose(); model.glass.dispose();},[model]);
  useFrame(({camera})=>{
    // Cut away only the near neighbours in the orbit camera's sightline.
    const {x,z}=camera.position;
    const r=Math.hypot(x,z);
    const along=lot.x*x+lot.z*z;
    const across=Math.abs(lot.x*z-lot.z*x);
    ref.current.visible=walking || !(along>0 && along<r*(r+8) && across<11*r);
  });
  return <group ref={ref} position={[lot.x,grade+rise(lot.x),lot.z]} rotation-y={lot.face<0?Math.PI:0}>
    {isCafe(lot)?<Chai dayMode={dayMode}/>:<Terrace lot={lot}/>}
    <mesh geometry={model.walls} castShadow receiveShadow><meshLambertMaterial vertexColors/></mesh>
    <mesh geometry={model.glass}>
      {dayMode ? <meshStandardMaterial color="#435967" roughness={.27}/> : <meshBasicMaterial vertexColors toneMapped={false}/>}
    </mesh>
  </group>;
}

export function Sedan({model}) {
  return <>
    <mesh geometry={model.body} castShadow><meshStandardMaterial vertexColors roughness={.38}/></mesh>
    <mesh geometry={model.lamps}><meshBasicMaterial vertexColors/></mesh>
    <mesh rotation-x={-Math.PI/2} position-y={.009} scale={[2.28,.96,1]}>
      <circleGeometry args={[1,24]}/><meshBasicMaterial color="#141710" transparent opacity={.48} depthWrite={false}/>
    </mesh>
    {[-1.39,1.37].map(x=><group key={x} position={[x,.36,0]} rotation-x={Math.PI/2}>
      <mesh><cylinderGeometry args={[.36,.36,1.92,24]}/><meshLambertMaterial color="#151619"/></mesh>
      <mesh><cylinderGeometry args={[.225,.225,1.93,18]}/><meshStandardMaterial color="#adaeac"/></mesh>
      <mesh><cylinderGeometry args={[.115,.115,1.94,18]}/><meshStandardMaterial color="#4a5156"/></mesh>
    </group>)}
  </>;
}

function Traffic({walking}){
  const traffic=useRef();
  const cars=useMemo(()=>['#e7dfce','#813932','#476270','#beb8aa'].map(carGeometry),[]);
  useEffect(()=>()=>cars.forEach(c=>{c.body.dispose();c.lamps.dispose();}),[cars]);
  const laneTimes=useRef([0,0]);
  useFrame(({camera},dt)=>{
    const pedestrian=walking && camera.position.y<2.5+rise(camera.position.x) ? camera.position : null;
    const times=laneTimes.current;
    for(let lane=0;lane<2;lane++){
      const yielding=pedestrian && traffic.current.children.some(({position},i)=>{
        const ahead=(pedestrian.x-position.x)*(lane===0?1:-1);
        return i%2===lane && Math.abs(position.z-pedestrian.z)<1.8 && ahead>0 && ahead<4;
      });
      if(!yielding) times[lane]+=Math.min(dt,.08);
    }
    moveTraffic(traffic.current,times);
  });
  return <>
    <group ref={traffic} name="Street_Traffic">
      {cars.map((model,i)=><group key={i}>{i===1 ?
        <React.Suspense fallback={<Sedan model={model}/>}>
          <group rotation-y={Math.PI}><Auto/></group>
        </React.Suspense> : <Sedan model={model}/>}</group>)}
    </group>
    {lots.filter(isParked).map(lot=>
      <group key={lot.id} position={parkedCar(lot)} rotation-y={lot.face*Math.PI/2}>
        <Sedan model={cars[lot.id%cars.length]}/>
      </group>)}
  </>;
}

export default function Street({dayMode,walking}) {
  const road=useMemo(streetGeometry,[]);
  const entrance=useMemo(()=>entranceGeometry(OUTSIDE.car.position[0]),[]);
  useEffect(()=>()=>entrance.dispose(),[entrance]);
  useEffect(()=>()=>road.dispose(),[road]);
  return <>
    <StreetLife dayMode={dayMode} walking={walking}/>
    <mesh geometry={entrance} receiveShadow><meshLambertMaterial vertexColors/></mesh>
    <mesh geometry={road} receiveShadow><meshLambertMaterial vertexColors/></mesh>
    {lots.map(lot=><Home key={lot.id} lot={lot} walking={walking} dayMode={dayMode}/>)}
    <Traffic walking={walking}/>
  </>;
}
