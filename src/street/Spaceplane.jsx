import React, { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, DoubleSide, MathUtils } from 'three';
import { Sign } from './Parts';
import { jets, kestrelGeometry } from './spaceplaneGeometry.js';

function plume(mesh,axis,power,length) {
  mesh.visible=power>.005;
  mesh.material.opacity=Math.sqrt(power);
  mesh.scale[axis]=Math.max(.01,length*power);
}

export default memo(function Spaceplane({flight}) {
  const {body,glass,light,core,legs,main,lift}=useMemo(()=>({
    ...kestrelGeometry(),main:jets(false),lift:jets(true),
  }),[]);
  const gear=useRef(), aft=useRef(), down=useRef(), glow=useRef();
  useEffect(()=>()=>{
    for(const g of [body,glass,light,core,main,lift,...legs.map(l=>l.geometry)]) g.dispose();
  },[body,glass,light,core,main,lift,legs]);
  useFrame(({clock})=>{
    const gearDown=MathUtils.clamp(flight?.gear ?? 1,0,1);
    const thrust=MathUtils.clamp(flight?.power ?? 0,0,1);
    const vertical=MathUtils.clamp(flight?.lift ?? 0,0,1);
    const flicker=1+.024*Math.sin(52*clock.elapsedTime);
    gear.current.visible=gearDown>.012;
    for (const [i,leg] of legs.entries()) {
      const strut=gear.current.children[i];
      strut.rotation.x=leg.sign*(1-gearDown)*Math.PI/2;
      strut.position.y=leg.position[1]+(1-gearDown)*.36;
    }
    glow.current.color.setScalar(.31+1.7*Math.max(thrust,vertical));
    plume(aft.current,'z',thrust,3.3*flicker);
    plume(down.current,'y',vertical,1.59*flicker);
  });
  return <group name="Kestrel 19">
    <mesh geometry={body} receiveShadow>
      <meshStandardMaterial side={DoubleSide} vertexColors roughness={.41} metalness={.14}/>
    </mesh>
    <mesh geometry={glass}>
      <meshStandardMaterial side={DoubleSide} vertexColors roughness={.12} metalness={.33} emissive="#092439"/>
    </mesh>
    <mesh geometry={light}><meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false}/></mesh>
    <mesh geometry={core}><meshBasicMaterial ref={glow} vertexColors side={DoubleSide} toneMapped={false}/></mesh>
    <group rotation-x={-Math.PI/2} position-y={1.841}>
      <Sign text="19" position={[-3.54,2.21,0]} width={.86} height={.75} color="#273745" face="italic bold 142px Arial"/>
      <Sign text="KESTREL" position={[3.54,2.21,0]} width={.89} height={.23} color="#273745" face="italic bold 117px Arial"/>
    </group>
    <group name="Landing gear" ref={gear}>
      {legs.map(leg=><mesh key={leg.position[0]} geometry={leg.geometry} position={leg.position}>
        <meshStandardMaterial side={DoubleSide} vertexColors metalness={.36} roughness={.3}/>
      </mesh>)}
    </group>
    <mesh ref={aft} geometry={main} position-z={-5.4} visible={false} userData={{skipExport:true}}>
      <meshBasicMaterial transparent vertexColors blending={AdditiveBlending} toneMapped={false}
        depthWrite={false} side={DoubleSide} forceSinglePass/>
    </mesh>
    <mesh ref={down} geometry={lift} position-y={.895} visible={false} userData={{skipExport:true}}>
      <meshBasicMaterial transparent vertexColors blending={AdditiveBlending} toneMapped={false}
        depthWrite={false} side={DoubleSide} forceSinglePass/>
    </mesh>
  </group>;
});
