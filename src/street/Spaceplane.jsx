import React, { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, DoubleSide, MathUtils } from 'three';
import { flightFinish } from './flightFinish.js';
import { boardingLadder, dockingProbe, jets, kestrelGeometry, ladderFold, ladderRotation, probePosition } from './spaceplaneGeometry.js';
import { ladderHinge, portHeight } from './spaceMap.js';

function plume(mesh,axis,power,length) {
  mesh.visible=power>.005;
  mesh.material.opacity=Math.sqrt(power);
  mesh.scale[axis]=Math.max(.01,length*power);
}

// The pilot and chase cameras see the same telescopic capture head.
export function DockingProbe({flight,solar}) {
  const {probe}=useMemo(dockingProbe,[]);
  const surface=useMemo(()=>flightFinish(solar,'probe',{side:DoubleSide,roughness:.4,metalness:.16}),[solar]);
  useEffect(()=>()=>surface.dispose(),[surface]);
  const hook=useRef();
  useEffect(()=>()=>probe.dispose(),[probe]);
  useFrame(()=>{
    hook.current.visible=flight.probe>.001;
    hook.current.position.z=probePosition(flight.probe);
  });
  return <mesh geometry={probe} name="Axial capture probe" ref={hook} position-y={portHeight} visible={false} userData={{sunCaster:'probe'}} material={surface}/>;
}

export default memo(function Spaceplane({flight,solar}) {
  const finishes=useMemo(()=>({
    hull:flightFinish(solar,'hull',{side:DoubleSide,roughness:.48,metalness:.12}),
    windows:flightFinish(solar,'glass',{side:DoubleSide,roughness:.109,metalness:.49}),
    leg:flightFinish(solar,'gear',{side:DoubleSide,roughness:.39,metalness:.52}),
  }),[solar]);
  useEffect(()=>()=>Object.values(finishes).forEach(m=>m.dispose()),[finishes]);
  const {body,glass,light,core,legs,main,lift,retro,ladder}=useMemo(()=>({
    ...kestrelGeometry(),main:jets(false),lift:jets(true),retro:jets(false,true),ladder:boardingLadder(),
  }),[]);
  const gear=useRef(), aft=useRef(), down=useRef(), glow=useRef(), stair=useRef(), forward=useRef();
  useEffect(()=>()=>{
    for(const g of [body,glass,light,core,main,lift,retro,ladder,...legs.map(l=>l.geometry)]) g.dispose();
  },[body,glass,light,core,main,lift,retro,ladder,legs]);
  useFrame(({clock})=>{
    const gearDown=MathUtils.clamp(flight?.gear ?? 1,0,1);
    const thrust=MathUtils.clamp(flight?.power ?? 0,0,1);
    const vertical=MathUtils.clamp(flight?.lift ?? 0,0,1);
    const flicker=1+.024*Math.sin(52*clock.elapsedTime);
    gear.current.visible=gearDown>.012;
    const folded=ladderFold(flight?.altitude??0);
    stair.current.visible=folded<1 && gearDown>.012;
    stair.current.rotation.z=folded*ladderRotation;
    for (const [i,leg] of legs.entries()) {
      const strut=gear.current.children[i];
      strut.rotation.x=leg.sign*(1-gearDown)*Math.PI/2;
      strut.position.y=leg.position[1]+(1-gearDown)*.36;
    }
    glow.current.color.setScalar(.009+1.85*thrust);
    plume(aft.current,'z',thrust,3.3*flicker);
    plume(forward.current,'z',flight?.brake??0,1.65*flicker);
    plume(down.current,'y',vertical,1.59*flicker);
  });
  return <group name="Kestrel 19">
    <mesh geometry={body} material={finishes.hull} castShadow receiveShadow userData={{sunCaster:'hull'}}/>
    <mesh geometry={glass} material={finishes.windows} castShadow userData={{sunCaster:'hull'}}/>
    <mesh geometry={light}><meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false}/></mesh>
    <mesh geometry={core}><meshBasicMaterial ref={glow} vertexColors side={DoubleSide} toneMapped={false}/></mesh>
    <mesh ref={stair} position={ladderHinge} name="Starboard boarding ladder" geometry={ladder}
      material={finishes.leg} castShadow receiveShadow userData={{sunCaster:'ladder'}}/>
    <group name="Landing gear" ref={gear}>
      {legs.map(leg=><mesh key={leg.position[0]} geometry={leg.geometry} position={leg.position} castShadow receiveShadow
        userData={{sunCaster:'gear'}} material={finishes.leg}/>)}
    </group>
    <mesh ref={aft} geometry={main} position-z={-5.4} visible={false} userData={{skipExport:true}}>
      <meshBasicMaterial transparent vertexColors blending={AdditiveBlending} toneMapped={false}
        depthWrite={false} side={DoubleSide} forceSinglePass/>
    </mesh>
    <mesh ref={forward} geometry={retro} position-z={5.534} visible={false} userData={{skipExport:true}}>
      <meshBasicMaterial transparent vertexColors blending={AdditiveBlending} toneMapped={false}
        depthWrite={false} side={DoubleSide} forceSinglePass/>
    </mesh>
    <mesh ref={down} geometry={lift} position-y={.895} visible={false} userData={{skipExport:true}}>
      <meshBasicMaterial transparent vertexColors blending={AdditiveBlending} toneMapped={false}
        depthWrite={false} side={DoubleSide} forceSinglePass/>
    </mesh>
  </group>;
});
