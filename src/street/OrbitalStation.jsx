import React, { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide } from 'three';
import { bridgeRoot, stationGeometry } from './stationGeometry.js';
import { stationFinishes, stationFragment, stationVertex } from './meridianFinish.js';
import { dockSurface } from './berthSurface.js';
import { airlockX, dock } from './spaceMap.js';
import { Sign } from './Parts';

export default memo(function OrbitalStation({flight,solar}) {
  const rotor=useRef(),bearing=useRef(),gangway=useRef(),floor=useRef();
  const geometry=useMemo(stationGeometry,[]);
  const finish=useMemo(()=>stationFinishes(solar),[solar]);
  const map=useMemo(dockSurface,[]);
  useEffect(()=>()=>{
    for(const part of Object.values(geometry)) part.dispose();
    map.dispose();
    finish.dispose();
  },[geometry,map,finish]);
  useFrame(({invalidate})=>{
    if (!flight.visibility || flight.walk?.area==='concourse') return;
    const e=flight.frame.elements;
    const distance=Math.hypot(dock.x-e[12],dock.y-e[13],dock.z-e[14]);
    const nearby=flight.zone==='space' && distance<160;
    rotor.current.rotation.z=flight.stationAngle;
    bearing.current.rotation.z=flight.portAngle;
    geometry.jaws.userData.engage(flight.latch);
    gangway.current.visible=flight.bridge>.001;
    gangway.current.scale.z=flight.bridge;
    gangway.current.position.z=(1-flight.bridge)*bridgeRoot;
    floor.current.material.color.setScalar(flight.visibility);
    finish.update(flight,bridgeRoot);
    // Keep the wheel turning in open space, including during EVA and
    // stationary hover. Never force continuous frames over the street.
    if (nearby && !flight.paused && !flight.playing && !document.hidden) invalidate();
  });
  const material=id=><shaderMaterial uniforms={finish.uniforms[id]} side={DoubleSide}
    vertexShader={stationVertex} fragmentShader={stationFragment} toneMapped={false}/>;
  return <group name="Meridian Station">
    <mesh ref={rotor} name="Rotating habitat" geometry={geometry.habitat} userData={{sunCaster:'station'}}>{material('habitat')}</mesh>
    <mesh name="Pressure hull" geometry={geometry.fixed} userData={{sunCaster:'station'}}>{material('fixed')}</mesh>
    <group ref={bearing} name="Axial coupling">
      <mesh geometry={geometry.coupler} userData={{sunCaster:'station'}}>{material('coupler')}</mesh>
      <mesh name="Capture jaws" geometry={geometry.jaws} userData={{sunCaster:'station'}}>{material('jaws')}</mesh>
    </group>
    <group ref={gangway} name="Retractable transfer bridge">
      <mesh geometry={geometry.bridge} userData={{sunCaster:'bridge'}}>{material('bridge')}</mesh>
      <mesh ref={floor} geometry={geometry.deck}>
        <meshBasicMaterial map={map} side={DoubleSide} toneMapped={false}/>
      </mesh>
    </group>
    <Sign text="M E R I D I A N   /   1 9" width={1.87} height={.28} position={[-airlockX,1.632,18.221]}
      color="#f0eadb" face="600 108px Arial, sans-serif"/>
  </group>;
});
