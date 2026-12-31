import React,{useMemo} from 'react';
import {SRGBColorSpace} from 'three';
import {shelfBooks} from '../components/ground-floor/living-room/shelfBooks';
import {useTexture} from '@react-three/drei';
import { Glazing, Parts } from '../street/Parts';
import {Box,Disc,Print,Prop,Plant,RoomSurface} from '../shared/Furniture';
import BakeryCase from '../shared/BakeryCase';
import {cafeCasePosition} from './bakery.js';

const oak='#895334',wood='#503023',green='#17534a',brass='#d39a53',cream='#f6dfbb',ink='#252722';
const pi=Math.PI;
function Lamp({x,z}){
  return <group position={[x,0,z]}>
    <Disc p={[0,3.59,0]} h={.063} r={.067} c={ink}/>
    <Disc p={[0,3.09,0]} h={1.03} r={.006} c={ink}/>
    <Disc p={[0,2.612,0]} h={.14} r={.045}/>
    <Disc p={[0,2.676,0]} h={.024} r={.027} c={ink}/>
    <Disc p={[0,2.43,0]} h={.25} r={.32} top={.08} c={green}/>
    <Disc p={[0,2.305,0]} h={.026} r={.324}/>
    <mesh position-y={2.29}><sphereGeometry args={[.107,24,16]}/><meshBasicMaterial color="#fff4c6" toneMapped={false}/></mesh>
    <pointLight position={[0,2.14,0]} color="#ffbb65" intensity={4} distance={3.3}/>
  </group>;
}
const panes=[-2.34,0,2.34].map(z=>[-5.055,2.15,z,2.36,2.81,1,'#9ebabc',pi/2]);

function windowTrim({box,metal}) {
  for(const z of [-2.34,0,2.34]) {
    for(const k of [-1,1]) {
      box(-4.938,2.14,z+k*1.083,.04,2.51,.023,'#93674a');
      box(-5.075,2.14,z+k*.029,.075,2.51,.023,'#543e2a');
    }
    metal(-4.882,1.677,z,.025,.19,.026,brass);
    metal(-4.913,1.742,z,.073,.028,.028,brass);
    metal(-4.913,1.611,z,.073,.028,.028,brass);
  }
  box(-5.034,.797,-.015,.37,.057,7.46,wood);
  metal(-4.884,.816,0,.055,.032,7.39,brass);
  // The shadow gap between the two cabinets has a matching walnut back.
  box(-.28,.503,-.908,6.406,.861,.019,'#4d2e1d');
  // Fluted base and a narrow kick plate below the pastry counter.
  for(let i=0;i<95;i++) box(-3.429+i*.067,.492,-.89,.046,.86,.047,i%3===0?'#70432b':'#814c2d');
  metal(-.28,.112,-.879,6.412,.093,.048,'#a08351');
  metal(-.28,.955,-.884,6.463,.036,.049,brass);
}

// Identical drawer and record assemblies share draw calls. Keep individual
// sleeves slightly staggered, with bands of gilt type along their spines.
function cabinets({box,metal}) {
  for(let i=0;i<12;i++) {
    const x=-3.88+i*.66;
    box(x,.48,-2.82,.639,.82,.035,wood);
    box(x,.528,-2.798,.531,.61,.011,i%3===0?'#5d3624':'#593326');
    for(const dx of [-.092,.092]) metal(x+dx,.8,-2.769,.016,.016,.053,brass);
    metal(x,.8,-2.745,.23,.019,.019,brass);
  }
}
const sleeves=['#b64b33','#315a51','#daa744','#764129','#c68e64','#2e3739','#f2dcad'];
function vinylShelf({box}) {
  for(const center of [-.32,.32]) for(let i=0;i<15;i++) {
    const x=center-.248+i*.033,z=.05+.018*Math.cos(i);
    box(x,.389,z,.031,.38,.38,sleeves[i%7]);
    for(const y of [.247,.279,.541]) box(x,y,z+.1905,.023,.005,.002,brass);
    box(x,.461,z+.1905,.009,.078,.002,i%3?'#eee1cc':'#211f26');
  }
}
function Shell({street}){
  return <>
    <group position={[.6,0,.85]} scale={[1.117,1,1.227]}>
    <Box p={[0,-.21,0]} s={[10.3,.38,7.5]} r={.065}/>
    <Box p={[0,-.071,0]} s={[10.31,.032,7.51]} c={brass}/>
    {street ? <RoomSurface kind="oakBoards" color="#b8885c" p={[0,0,0]} s={[10.24,7.44]} flat/> :
      <Print kind="floor" p={[0,0,0]} s={[10.24,7.44]} flat/>}
    </group>
    <group position-x={.6} scale-x={1.117}>
    <Box p={[0,1.8,-3.59]} s={[10.25,3.62,.2]} c={cream}/>
    {street ? <RoomSurface kind="glazedTile" color="#205348" p={[0,1.79,-3.48]} s={[9.98,3.59]}/> :
      <Print kind="tile" p={[0,1.79,-3.48]} s={[9.98,3.59]}/>}
    <Box p={[0,3.62,-3.59]} s={[10.36,.14,.31]}/>
    <Box p={[0,3.49,-3.438]} s={[10.12,.045,.07]} c={brass}/>
    <Box p={[5,1.79,-3.51]} s={[.18,3.6,.27]}/>
    </group>
    <Box p={[-5,1.8,4.43]} s={[.205,3.6,1.71]} c={cream}/>
    <Box p={[-5,3.61,4.5175]} s={[.3,.16,1.555]}/>
    <Box p={[-5,1.8,5.25]} s={[.23,3.65,.15]}/>
    <Box p={[-5,.4,0]} s={[.23,.8,7.45]} c={oak}/>
    <Box p={[-5,3.61,0]} s={[.3,.16,7.48]}/>
    {[-2.34,0,2.34].map(z=><group key={z}>
      {!street && <Print kind="window" p={[-5.055,2.15,z]} s={[2.36,2.81]} rot={pi/2} lit/>}
      <Box p={[-4.966,2.18,z]} s={[.085,2.77,.05]}/>
      <Box p={[-4.96,2.78,z]} s={[.12,.065,2.35]}/>
    </group>)}
    {[-3.51,-1.17,1.17,3.51].map(z=><Box key={z} p={[-5,1.8,z]} s={[.23,3.65,.15]}/>)}
    {street && <><Glazing items={panes} opacity={.26}/><Parts build={windowTrim}/></>}
    <Box p={[-4.82,.98,-1.22]} s={[.67,.095,4.4]} c={oak}/>
    <Box p={[-4.93,3.37,.02]} s={[.22,.32,7.22]} c={oak}/>
    <Box p={[6.13,.64,-.64]} s={[.2,1.29,5.79]}/>
    <Box p={[6.13,1.31,-.64]} s={[.24,.05,5.79]} c={brass}/>
    <Print kind="brand" p={[-.32,2.65,-3.445]} s={[3.35,1.25]} lit/>
    {[-3.12,2.5].map((x,i)=><group key={x}>
      <Box p={[x,2.48,-3.412]} s={[1.56,1.56,.12]} c={oak}/>
      <Print kind={i?'bake':'menu'} p={[x,2.48,-3.343]} s={[1.47,1.47]} lit/>
    </group>)}
  </>;
}
function CoffeeBar(){
  return <>
    <Box p={[-.25,.47,-3.14]} s={[7.94,.94,.62]} c={oak}/>
    <Box p={[-.25,.964,-3.12]} s={[8.04,.074,.72]} c={cream}/>
    <Parts build={cabinets}/>
    <Box p={[-.25,1.44,-3.29]} s={[7.94,.064,.38]} c={oak}/>
    {[-3.6,-2.7,1.92,2.8].map(x=><Prop key={x} id="jars" x={x} z={-3.28} y={1.473} s={[.74,.33,.22]}/>)}
    {[-1.5,-1.15,-.8,.1,.45,.8].map(x=><Prop key={x} id="cups" x={x} z={-3.23} y={1.473} s={[.21,.27,.21]}/>)}
    <Plant x={-4.56} z={-2.97} h={1.87}/>
    <Plant x={3.45} z={-3.09} h={.8} y={1}/>
    {[-1,1].map(side=><Prop key={side} id="counter" x={-.28+side*1.635} z={-1.41} s={[3.27,1.015,1.03]}/>)}
    <Box p={[-.28,1.037,-1.41]} s={[6.62,.075,1.075]} c="#f4ead9" finish="quartz" r={.018}/>
    <Box p={[-.28,.055,-.901]} s={[6.5,.068,.04]} c={brass}/>
    <Prop id="espresso" x={-1.24} z={-1.45} y={1.075} s={[1.15,.67,.73]}/>
    <Prop id="grinder" x={-2.17} z={-1.46} y={1.075} s={[.32,.83,.39]}/>
    <Prop id="cold" x={-2.95} z={-1.47} y={1.075} s={[.4,.83,.42]}/>
    {/* Keep the pickup lane in front of the center aisle clear. */}
    <Prop id="pour" x={-.45} z={-1.43} y={1.075} s={[.39,.56,.29]}/>
    {[-.12,.13].map(x=><Prop key={x} id="cups" x={x} z={-1.38} y={1.075} s={[.225,.32,.23]}/>)}
    <BakeryCase position={cafeCasePosition}/>

    {[-4.21,3.72].map(x=><group key={x}>
      <Box p={[x,3.61,-2.4]} s={[.034,.037,2.21]} c="#735d40"/>
      <Lamp x={x} z={-1.33}/>
    </group>)}
  </>;
}
function Library(){
  const books=useMemo(shelfBooks,[]);
  const jackets=useTexture('/models/bookshelf/spines.svg');
  jackets.colorSpace=SRGBColorSpace;
  jackets.anisotropy=8;
  return <group position={[-4.69,0,4.45]} rotation-y={pi/2}>
    <Prop id="bookshelf" x={0} z={0} path="bookshelf/bookshelf" s={[1,1.8,.3]}/>
    <mesh geometry={books} castShadow receiveShadow>
      <meshStandardMaterial map={jackets} roughness={.72}/>
    </mesh>
    <Plant x={.26} z={0} y={1.8} h={.56}/>
  </group>;
}
function RecordCorner(){
  return <>
    <Library/>
    <Box p={[-4.86,2.77,4.42]} s={[.08,1.06,1.06]}/>
    <Print kind="album" p={[-4.8,2.77,4.42]} rot={pi/2} s={[1,1]}/>
    <group position={[-4.54,0,2.94]} rotation-y={pi/2}>
      <Box p={[0,.15,0]} s={[1.34,.09,.56]}/>
      <Box p={[0,.71,0]} s={[1.41,.085,.63]} c={oak} r={.018}/>
      {[-.64,0,.64].map(x=><Box key={x} p={[x,.35,0]} s={[.055,.7,.54]}/>)}
      <Parts build={vinylShelf}/>
      <Prop id="vinyl" x={0} z={0} y={.753} s={[.55,.135,.435]}/>
      {[-.48,.48].map(x=><group key={x} position={[x,.753,0]}>
        <Box p={[0,.171,0]} s={[.215,.342,.218]} c={wood} r={.012}/>
        {[.11,.259].map((y,i)=><group key={y} position={[0,y,.112]} rotation-x={pi/2}>
          <Disc p={[0,0,0]} r={i?.043:.082} h={.016} c={ink}/>
          <Disc p={[0,.012,0]} r={i?.021:.038} h={.01} c={i?brass:'#483d30'}/>
        </group>)}
      </group>)}
    </group>
    <group position={[-4.51,0,1.73]} rotation-y={1.03}>
      <Box p={[0,.033,0]} s={[.39,.066,.3]} r={.022}/>
      <Box p={[0,.38,-.11]} s={[.04,.76,.04]} c={ink}/>
      <Box p={[0,.744,-.074]} s={[.12,.032,.065]} c={ink}/>
      <Prop id="guitar" x={0} z={0} y={.065} s={[.44,1.14,.155]}/>
    </group>
    <Prop id="lamp" x={-4.51} z={1.15} yaw={.84} s={[.52,1.78,.41]}/>
    <pointLight position={[-4.33,1.33,1.31]} intensity={1.65} distance={2.5} color="#ffb761"/>
    <Prop id="retriever" x={-3.63} z={4.45} yaw={.4} s={[1.15,.385,.79]}/>
  </>;
}
function Lounge(){
  return <>
    <Print kind="rug" p={[-2.02,.009,2.59]} flat s={[3.61,2.95]}/>
    <Prop id="sofa" x={-3.12} z={2.63} y={.009} yaw={pi/2} s={[2.16,.86,.92]} path="sofa/sofa" tint="#a4572d"/>
    <Prop id="armchair" x={-.82} z={2.28} y={.009} yaw={-1.22} s={[.9,.91,.93]} path="chair/chair"/>
    <group position={[-1.97,.009,2.65]}>
      <Disc p={[0,.045,0]} r={.26} top={.22} h={.09} c={ink}/>
      <Disc p={[0,.25,0]} r={.05} h={.42} c={ink}/>
      <Disc p={[0,.46,0]} r={.417} h={.033}/>
      <Disc p={[0,.49,0]} r={.42} h={.035} c={cream}/>
      <Latte x={-.125} y={.508} z={.075}/>
      <Box p={[.12,.522,-.06]} s={[.18,.03,.265]} c={green}/>
      <Box p={[.11,.55,-.048]} s={[.168,.028,.255]} c="#ca7045"/>
    </group>
  </>;
}
function Latte({x,y,z}){
  return <Prop id="latte" x={x} y={y} z={z} s={[.193,.101,.193]}/>;
}
function Dining(){
  return <>
    {[-1.81,.65].map(z=><Prop key={z} id="booth" x={5.56} z={z} yaw={-pi/2} s={[2.46,1.14,.72]}/>)}
    {[-2.11,-.56,.99].map((z,i)=><group key={z}>
      <Prop id="marble" x={4.79} z={z} s={[.79,.751,.79]}/>
      {i!==1?<Latte x={4.88} z={z+.06} y={.749}/>:<Plant x={4.79} z={z} h={.355} y={.75}/>}
    </group>)}
    <Plant x={5.55} z={2.56} h={1.72}/>
    <Prop id="communal" x={2.36} z={3.09} s={[2.84,.788,1.09]}/>
    {[-1,1].map(i=>[-1,1].map(j=>
      <Prop key={i+':'+j} id="bentwood" x={2.36+.64*i} z={3.09+.794*j} yaw={(j===1?pi:0)+i*j*.09} s={[.46,.91,.49]}/>
    ))}
    <Plant x={2.36} z={3.09} h={.48} y={.786}/>
    <Latte x={1.47} y={.786} z={3.22}/>
    <Latte x={3.12} y={.786} z={2.81}/>
    <Prop id="camera" x={2.99} y={.786} z={3.27} yaw={-.44} s={[.202,.14,.171]}/>
  </>;
}
export default function Interior({street=false}){
  return <group>
    <Shell street={street}/>
    <CoffeeBar/>
    {[-1.81,-.74,.33].map(z=><Prop key={z} id="stool" x={-4.39} z={z} path="house-props/oak-island-stool" s={[.47,.73,.47]}/>)}
    <Latte x={-4.74} y={1.029} z={-.82}/>
    <RecordCorner/>
    <Lounge/>
    <Dining/>
  </group>;
}
