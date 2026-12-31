import Extras,{Robot} from "./Extras";
import Lab,{Whiteboard} from "./Lab";
import React,{useMemo} from 'react';
import {DoubleSide,SRGBColorSpace} from 'three';
import {useTexture} from '@react-three/drei';
import {shelfBooks} from '../components/ground-floor/living-room/shelfBooks';
import {Box,Disc,Prop,Print,Plant,RoomSurface} from '../shared/Furniture';
import BakeryCase from '../shared/BakeryCase';
import SimReady from '../shared/SimReady';
import { Glazing, Parts } from '../street/Parts';
import {draw} from './art';
import StudioDisplays from './StudioDisplays';
import { chairSize, pods } from './officePlan';

const black='#222f30',walnut='#805033',white='#f6f0de',pine='#18443f',orange='#f66428';
const half=Math.PI/2;
const Art=props=><Print draw={draw} lit {...props}/>;
const Model=({id,...props})=><Prop path={'studio/'+id} id={id} {...props}/>;
function Pane({p,w,h,rot=0}){
  return <mesh position={p} rotation-y={rot}>
    <planeGeometry args={[w,h]}/>
    <meshStandardMaterial transparent opacity={.118} color="#80ccd8" roughness={.12} side={DoubleSide} depthWrite={false}/>
  </mesh>;
}
const studioGlass=Array.from({length:6},(_,i)=>[-2.385+i*1.19,1.82,-5.245,1.185,3.02,1,'#92b4bc']);
function windowTrim({box,metal,glow,rod}) {
  box(.59,.341,-5.142,7.21,.047,.385,'#966743');
  metal(.59,.353,-4.966,7.19,.039,.026,'#ba9468');
  for(let i=0;i<=6;i++) {
    const x=-2.98+i*1.19;
    for(const d of [-1,1]) box(x+d*.035,1.794,-5.231,.021,2.967,.087,'#38444a');
    metal(x,2.78,-5.095,.108,.104,.012,'#966844');
  }
  // Slim suspension cables and continuous diffuser strips. The pair of
  // mounting rails tie back to the wall over the glazing.
  for(const x of [-2.5,.37,3.24]) {
    for(const dz of [-.67,.67]) {
      rod(x,2.937,-1.74+dz,.0045,.815,'#9c9993');
      rod(x,3.317,-1.74+dz,.024,.045,'#747772');
      rod(x,2.553,-1.74+dz,.012,.045,'#b8915a');
    }
    metal(x,2.51,-1.74,.104,.049,1.84,'#777972');
    glow(x,2.485,-1.74,.083,.018,1.803,'#ffefd0');
    for(const side of [-1,1]) metal(x,2.503,-1.74+.912*side,.115,.059,.021,'#b49461');
  }
  for(const dz of [-.67,.67]) metal(.37,3.34,-1.74+dz,7.24,.024,.028,'#a7a493');
  for(const x of [-3.217,3.957]) metal(x,3.34,-3.12,.034,.042,4.18,'#8b8e84');
}
function Shell({street}){
  return <>
    <Box p={[0,-.216,0]} s={[16.36,.4,10.76]} c={black} r={.04}/>
    <Box p={[0,-.075,0]} s={[16.39,.083,10.79]} c={walnut}/>
    {street ? <RoomSurface kind="stoneFlags" color="#b5afa4" p={[0,0,0]} s={[16.33,10.73]} flat/> :
      <Print kind="floor" p={[0,0,0]} s={[16.33,10.73]} flat/>}
    <Box p={[-8,1.72,0]} s={[.2,3.44,10.68]} c={white}/>
    <Box p={[-8,3.44,0]} s={[.26,.075,10.71]} c={black}/>
    <Box p={[-5.5,1.72,-5.24]} s={[5.14,3.44,.2]} c={pine}/>
    <Box p={[6.105,1.72,-5.24]} s={[3.98,3.44,.2]} c={white}/>
    {street ? <><Glazing items={studioGlass} opacity={.22}/><Parts build={windowTrim} night/></>
      : <Art kind="city" p={[.58,1.82,-5.24]} s={[7.16,3.02]}/>}
    <Box p={[.59,.16,-5.23]} s={[7.19,.32,.2]} c={black}/>
    <Box p={[0,3.4,-5.24]} s={[16.24,.17,.26]} c={black}/>
    {Array.from({length:7},(_,i)=><Box key={i} p={[-2.98+i*1.19,1.81,-5.18]} s={[.065,3.1,.12]} c={black}/>)}
    <Box p={[.59,2.78,-5.17]} s={[7.19,.057,.095]} c={black}/>
  </>;
}
function Meeting({cutaway}){
  return <group position={[-5.45,0,-2.79]}>
    <Box p={[0,.015,0]} s={[4.88,.03,4.66]} c="#929892"/>
    <Box p={[0,1.83,-2.28]} s={[2.68,1.53,.105]} c={black}/>
    <Art kind="screen" p={[0,1.83,-2.223]} s={[2.59,1.44]}/>
    <Box p={[0,.52,-2.23]} s={[3.08,.12,.35]} c={walnut}/>
    <Box p={[0,.655,-2.20]} s={[1.46,.145,.15]} c={black}/>
    <Plant x={-1.88} z={-1.90} h={1.59}/>
    <Model id="conference" x={0} z={.05} y={.03} s={[2.93,.76,1.27]} yaw={half}/>
    {[-1,1].map(side=><group key={side}>
      {[-.91,.02,.95].map(z=><SimReady key={z} id="meeting-chair" position={[side*.97,.03,z]} size={[.55,.84,.59]} yaw={-side*half}/>)}
    </group>)}
    <Prop id="latte" x={-.38} z={.71} y={.79} s={[.18,.095,.18]}/>
    <SimReady id="notebook" position={[.31,.79,-.03]} size={[.23,.012,.17]} yaw={half-.08}/>
    <Plant x={0} z={-.94} h={.38} y={.79}/>
    {/* Slim glazed partitions with a walk-in opening on the right. */}
    <group visible={!cutaway}>
    <Pane p={[0,1.56,2.33]} w={4.9} h={3.1}/>
    <Pane p={[2.45,1.56,-.55]} w={3.6} h={3.1} rot={half}/>
    {[-2.45,-1.24,1.24,2.45].map(x=><Box key={x} p={[x,1.55,2.33]} s={[.052,3.1,.052]} c={black}/>)}
    {[-2.34,-.54,1.25].map(z=><Box key={z} p={[2.45,1.55,z]} s={[.052,3.1,.052]} c={black}/>)}
    {[.048,3.13].map(y=><group key={y}>
      <Box p={[0,y,2.33]} s={[4.98,.093,.09]} c={black}/>
      <Box p={[2.45,y,y<1?-.55:0]} s={[.09,.093,y<1?3.6:4.72]} c={black}/>
    </group>)}
    </group>
    <Whiteboard/>
  </group>;
}
function Engineering({street}){
  return <>
    <StudioDisplays/>
    <Box p={[.37,.019,-1.74]} s={[5.78,.038,4.1]} c="#98978b"/>
    {[-1.49,.37,2.23].map((x,i)=><group key={x} position={[x,.038,-1.74]}>
      {[-1,1].map(d=><group key={d} rotation-y={d===1?0:Math.PI}>
        <Model id="workstation" x={0} z={.445} s={[1.81,1.317,.873]}/>
        {street && i===2 && d===1 ?
          <group name="Engineering desk chair" position={[-.45,0,1.9]}>
            <Model id="chair" x={0} z={0} yaw={Math.PI} s={chairSize}/>
          </group> :
          <Model id="chair" x={i===1?.17:0} z={i===1?1.49:1.34} yaw={Math.PI+[.18,-.44,.05][i]} s={chairSize}/>}
      </group>)}
    </group>)}
    <Plant x={-.55} z={-4.78} h={.86}/>
    <Plant x={-2.25} z={-4.4} h={1.83}/>
    <Plant x={3.53} z={-4.46} h={1.64}/>
    <Prop id="backpack" path="house-props/canvas-backpack" x={-2.23} z={-.95} yaw={.43} s={[.39,.51,.24]} y={.038}/>
    {[-.56,1.3].map(x=><group key={x}>
      <Box p={[x,.9,-1.74]} s={[.035,.29,1.62]} c={pine}/>
    </group>)}
  </>;
}
function Focus({onReplay}){
  const [w,h,d]=pods.size;
  return <>
    {pods.xs.map(x=><group key={x} position={[x,0,pods.z]}>
      <Model id="pod" x={0} z={0} s={pods.size}/>
      <Pane p={[0,h/2,d/2+.01]} w={w-.19} h={h-.21}/>
      <Box p={[-w/2+.23,1.13,d/2+.032]} s={[.037,.48,.044]} c={black}/>
      <Box p={[0,h-.24,d/2+.02]} s={[.37,.04,.04]} c="#9fdd93"/>
    </group>)}
    <Plant x={7.43} z={-2.74} h={1.23}/>
    <Box p={[7.99,1.33,-2.54]} s={[.14,2.66,5.23]} c={pine}/>
    <Box p={[7.94,2.66,-2.54]} s={[.24,.075,5.23]} c={black}/>
    <Box p={[7.88,1.6,-1.34]} s={[.11,1.44,2.33]} c={walnut}/>
    <Art kind="board" p={[7.82,1.6,-1.34]} s={[2.22,1.35]} rot={-half}/>
    <Box p={[5.65,.01,-1.51]} s={[3.19,.02,2.26]} c="#73867e"/>
    <group onClick={onReplay && (e=>{if(e.delta<5){e.stopPropagation();onReplay()}})}>
      <Prop y={.02} id="foosball" path="loft-foosball/foosball" x={5.71} z={-1.49} yaw={.18} s={[1.79,1.02,1.52]}/>
    </group>
  </>;
}
function Library(){
  const books=useMemo(shelfBooks,[]);
  const jackets=useTexture('/models/bookshelf/spines.svg');
  jackets.colorSpace=SRGBColorSpace;
  jackets.anisotropy=8;
  return <group position={[-7.67,0,4.8]} rotation-y={half}>
    <Prop id="bookshelf" path="bookshelf/bookshelf" x={0} z={0} s={[1,1.8,.3]}/>
    <mesh geometry={books} castShadow receiveShadow><meshStandardMaterial map={jackets}/></mesh>
    <Plant x={.22} z={0} h={.5} y={1.8}/>
  </group>;
}
function BreakRoom(){
  return <>
    <Library/>
    <group position={[-7.42,0,1.56]} rotation-y={half}>
      <Box p={[0,1.46,-.44]} s={[3.75,2.92,.06]} c={pine}/>
      <Print kind="brand" p={[0,2.26,-.4]} s={[2.26,.85]} lit/>
      <Prop id="counter" x={0} z={0} s={[3.52,.945,.79]}/>
      <Box p={[0,.964,0]} s={[3.59,.062,.834]} c={white}/>
      <Prop id="espresso" x={-.49} z={0} y={.995} s={[.99,.61,.68]}/>
      <Prop id="grinder" x={-1.27} z={0} y={.995} s={[.28,.67,.35]}/>
      <Prop id="cups" x={.33} z={0} y={.995} s={[.2,.29,.21]}/>
      <BakeryCase position={[1.09,.995,0]} compact/>
    </group>
    <Box p={[-3.64,.018,3.06]} s={[4.58,.036,3.57]} c="#c0ac8a" r={.015}/>
    <Prop id="sofa" x={-3.77} z={1.91} y={.036} s={[2.61,.86,1]} path="sofa/sofa" tint="#b5612e"/>
    {[-1,1].map(d=><Prop key={d} id="armchair" x={-3.71+d*1.57} z={3.78} y={.036} yaw={-d*2.18} s={[.92,.88,.92]} path="chair/chair"/>)}
    <Disc p={[-3.69,.26,3.26]} r={.31} top={.23} h={.46} c={walnut}/>
    <Disc p={[-3.69,.508,3.26]} r={.61} h={.07} c={white}/>
    <Prop id="latte" x={-3.45} z={3.2} y={.543} s={[.18,.094,.18]}/>
    <SimReady id="notebook" position={[-3.87,.543,3.28]} size={[.23,.012,.17]} yaw={-half+.18}/>
    <Prop id="lamp" x={-5.56} z={1.89} y={.036} s={[.57,1.88,.48]}/>
    <Plant x={-1.78} z={1.74} h={1.48}/>
    <Prop id="retriever" x={-6.58} z={4.63} s={[1.07,.355,.74]} yaw={.25}/>
  </>;
}
function Reception({cutaway}){
  return <group position={[5.41,0,1.13]}>
    <group visible={!cutaway}>
    <Box p={[0,1.29,0]} s={[4.42,2.58,.16]} c={pine}/>
    {[-1,1].map(d=><group key={d}>
      {Array.from({length:6},(_,i)=><Box key={i} p={[d*(1.59+i*.107),1.29,.116]} s={[.067,2.58,.079]} c={walnut}/>)}
    </group>)}
    <Art kind="logo" p={[0,1.79,.086]} s={[2.6,.65]}/>
    </group>
    <Prop id="counter" x={0} z={2.11} s={[3.38,1.02,.83]}/>
    <Box p={[0,1.03,2.11]} s={[3.43,.063,.86]} c={white}/>
    <SimReady id="desk-chair" position={[0,0,1.09]} size={[.62,1.2,.69]}/>
    <SimReady id="monitor" position={[0,1.062,2.23]} size={[.542,.394,.172]} yaw={Math.PI}/>
    <SimReady id="keyboard" position={[0,1.062,1.865]} size={[.442,.02,.142]} yaw={Math.PI}/>
    <SimReady id="mouse" position={[-.392,1.062,1.88]} size={[.25,.05,.19]} yaw={Math.PI}/>
    <Plant x={1.27} z={2.1} h={.53} y={1.062}/>
    {!cutaway&&<Plant x={-1.88} z={.64} h={1.87}/>}

    <Box p={[0,.012,3.32]} s={[2.88,.024,.93]} c={pine}/>
  </group>;
}
export default function Office({view,onHeadset,onReplay,live=true}){
  return <group>
    <Shell street={!live}/>{live&&<Extras onHeadset={onHeadset}/>}
    <Meeting cutaway={view==='Meeting'}/>
    <Engineering street={!live}/>
    <group visible={view!=='Engineering'}><Lab live={live}/><Robot/></group>
    <Focus onReplay={onReplay}/>
    <BreakRoom/>
    <Reception cutaway={view==='Focus'||view==='Engineering'}/>
  </group>;
}
