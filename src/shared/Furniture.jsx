import { modelUrl } from './streetModels.js';
import React,{useMemo,useEffect} from 'react';
import {RoundedBox} from '@react-three/drei';
import FittedModel from '../components/FittedModel';
import {paint} from '../cafe/graphics';

const wood='#503023',brass='#d39a53',pi=Math.PI;
export function Box({p,s,c=wood,r=0,finish}){
  const material=<meshStandardMaterial color={c} roughness={finish==='quartz'?.29:.63} userData={{surface:finish}}/>;
  const radius=r || (Math.min(...s)>=.035 && Math.max(...s)<=4.92 ? Math.min(.012,Math.min(...s)*.11):0);
  return radius?<RoundedBox position={p} args={s} radius={radius} smoothness={r?2:1} castShadow receiveShadow>{material}</RoundedBox>
    :<mesh position={p} castShadow receiveShadow><boxGeometry args={s}/>{material}</mesh>;
}
export function Disc({p,r,h,c=brass,top=r}){
  return <mesh castShadow receiveShadow position={p}><cylinderGeometry args={[top,r,h,40]}/><meshStandardMaterial color={c} metalness={c===brass?.52:0} roughness={.45}/></mesh>;
}
export function RoomSurface({kind,color,p,s,rot=0,flat=false}){
  return <mesh name={kind} receiveShadow position={p} rotation={[flat?-pi/2:0,rot,0]}>
    <planeGeometry args={s}/>
    <meshStandardMaterial color={color} roughness={.48} userData={{surface:kind}}/>
  </mesh>;
}
export function Print({kind,p,s,rot=0,flat=false,lit=false,draw=paint}){
  const map=useMemo(()=>draw(kind),[kind,draw]);
  useEffect(()=>()=>map.dispose(),[map]);
  return <mesh receiveShadow position={p} rotation={[flat?-pi/2:0,rot,0]}>
    <planeGeometry args={s}/>
    {lit?<meshBasicMaterial map={map} transparent toneMapped={false}/>:<meshStandardMaterial map={map} roughness={.63}/>}
  </mesh>;
}
export function Contact({x,z,y,w,d}){
  return <mesh position={[x,y,z]} rotation-x={-pi/2}>
    <planeGeometry args={[w,d]}/>
    <shaderMaterial transparent depthWrite={false}
      vertexShader="varying vec2 st; void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
      fragmentShader="varying vec2 st;void main(){gl_FragColor=vec4(.13,.055,.015,.38*(1.-smoothstep(.2,1.,length(st))));}"/>
  </mesh>;
}
export function Prop({id,x,z,y=0,s,yaw=0,path,tint}){
  // Treat the object and its soft contact as one detail, so no orphan
  // shadow appears when viewing tabletop accessories from down the road.
  const span=Math.max(...s);
  const detail=span<=.6 ? {accessorySpan:span,exportAlways:true} : undefined;
  return <group name={id} position={[x,y,z]} rotation-y={yaw} userData={detail}>
    <Contact x={0} z={0} y={y===0?.011:.002} w={s[0]*1.52} d={s[2]*1.35}/>
    <FittedModel modelPath={modelUrl(path || 'coffee-shop/'+id)} modelSize={s} name={id} tint={tint}/>
  </group>;
}
export function Plant({x,z,h=1.6,y=0}){
  return <Prop id="plant" x={x} z={z} y={y} s={[h*.54,h,h*.54]} path="plant/plant"/>;
}
