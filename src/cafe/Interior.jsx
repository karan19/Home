import React,{useMemo,useEffect} from 'react';
import {SRGBColorSpace} from 'three';
import {shelfBooks} from '../components/ground-floor/living-room/shelfBooks';
import {RoundedBox,useTexture} from '@react-three/drei';
import FittedModel from '../components/FittedModel';
import {paint} from './graphics';

const oak='#895334',wood='#503023',green='#17534a',brass='#d39a53',cream='#f6dfbb',ink='#252722';
const pi=Math.PI;
function Box({p,s,c=wood,r=0}){
  const material=<meshStandardMaterial color={c} roughness={.63}/>;
  return r?<RoundedBox position={p} args={s} radius={r} smoothness={2} castShadow receiveShadow>{material}</RoundedBox>
    :<mesh position={p} castShadow receiveShadow><boxGeometry args={s}/>{material}</mesh>;
}
function Disc({p,r,h,c=brass,top=r}){
  return <mesh castShadow receiveShadow position={p}><cylinderGeometry args={[top,r,h,40]}/><meshStandardMaterial color={c} metalness={c===brass?.52:0} roughness={.45}/></mesh>;
}
function Print({kind,p,s,rot=0,flat=false,lit=false}){
  const map=useMemo(()=>paint(kind),[kind]);
  useEffect(()=>()=>map.dispose(),[map]);
  return <mesh receiveShadow position={p} rotation={[flat?-pi/2:0,rot,0]}>
    <planeGeometry args={s}/>
    {lit?<meshBasicMaterial map={map} transparent toneMapped={false}/>:<meshStandardMaterial map={map} roughness={.63}/>}
  </mesh>;
}
function Contact({x,z,y,w,d}){
  return <mesh position={[x,y,z]} rotation-x={-pi/2}>
    <planeGeometry args={[w,d]}/>
    <shaderMaterial transparent depthWrite={false}
      vertexShader="varying vec2 st; void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
      fragmentShader="varying vec2 st;void main(){gl_FragColor=vec4(.13,.055,.015,.38*(1.-smoothstep(.2,1.,length(st))));}"/>
  </mesh>;
}
function Prop({id,x,z,y=0,s,yaw=0,path,tint}){
  return <group name={id} position={[x,y,z]} rotation-y={yaw}>
    <Contact x={0} z={0} y={y===0?.011:.002} w={s[0]*1.52} d={s[2]*1.35}/>
    <FittedModel modelPath={'/models/'+(path||'coffee-shop/'+id)+'.glb'} modelSize={s} name={id} tint={tint}/>
  </group>;
}
function Plant({x,z,h=1.6,y=0}){
  return <Prop id="plant" x={x} z={z} y={y} s={[h*.54,h,h*.54]} path="plant/plant"/>;
}
function Lamp({x,z}){
  return <group position={[x,0,z]}>
    <Disc p={[0,3.09,0]} h={1.12} r={.014} c={ink}/>
    <Disc p={[0,2.62,0]} h={.2} r={.073}/>
    <Disc p={[0,2.43,0]} h={.25} r={.32} top={.08} c={green}/>
    <Disc p={[0,2.305,0]} h={.026} r={.324}/>
    <mesh position-y={2.29}><sphereGeometry args={[.107,24,16]}/><meshBasicMaterial color="#fff4c6" toneMapped={false}/></mesh>
    <pointLight position={[0,2.14,0]} color="#ffbb65" intensity={4} distance={3.3}/>
  </group>;
}
function Shell(){
  return <>
    <group position={[.6,0,.85]} scale={[1.117,1,1.227]}>
    <Box p={[0,-.21,0]} s={[10.3,.38,7.5]} r={.065}/>
    <Box p={[0,-.071,0]} s={[10.31,.032,7.51]} c={brass}/>
    <Print kind="floor" p={[0,0,0]} s={[10.24,7.44]} flat/>
    </group>
    <group position-x={.6} scale-x={1.117}>
    <Box p={[0,1.8,-3.59]} s={[10.25,3.62,.2]} c={cream}/>
    <Print kind="tile" p={[0,1.79,-3.48]} s={[9.98,3.59]}/>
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
      <Print kind="window" p={[-5.055,2.15,z]} s={[2.36,2.81]} rot={pi/2} lit/>
      <Box p={[-4.966,2.18,z]} s={[.085,2.77,.05]}/>
      <Box p={[-4.96,2.78,z]} s={[.12,.065,2.35]}/>
    </group>)}
    {[-3.51,-1.17,1.17,3.51].map(z=><Box key={z} p={[-5,1.8,z]} s={[.23,3.65,.15]}/>)}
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
    {Array.from({length:12},(_,i)=><group key={i}>
      <Box p={[-3.88+i*.66,.48,-2.82]} s={[.639,.82,.035]}/>
      <Box p={[-3.88+i*.66,.8,-2.79]} s={[.23,.023,.034]} c={brass}/>
    </group>)}
    <Box p={[-.25,1.44,-3.29]} s={[7.94,.064,.38]} c={oak}/>
    {[-3.6,-2.7,1.92,2.8].map(x=><Prop key={x} id="jars" x={x} z={-3.28} y={1.473} s={[.74,.33,.22]}/>)}
    {[-1.5,-1.15,-.8,.1,.45,.8].map(x=><Prop key={x} id="cups" x={x} z={-3.23} y={1.473} s={[.21,.27,.21]}/>)}
    <Plant x={-4.56} z={-2.97} h={1.87}/>
    <Plant x={3.45} z={-3.09} h={.8} y={1}/>
    <Prop id="counter" x={-.28} z={-1.41} s={[6.54,1.015,1.03]}/>
    <Box p={[-.28,1.037,-1.41]} s={[6.62,.075,1.075]} c="#fff1d8" r={.018}/>
    <Box p={[-.28,.055,-.901]} s={[6.5,.068,.04]} c={brass}/>
    <Prop id="espresso" x={-1.24} z={-1.45} y={1.075} s={[1.15,.67,.73]}/>
    <Prop id="grinder" x={-2.17} z={-1.46} y={1.075} s={[.32,.83,.39]}/>
    <Prop id="cold" x={-2.95} z={-1.47} y={1.075} s={[.4,.83,.42]}/>
    <Prop id="pour" x={.52} z={-1.43} y={1.075} s={[.39,.56,.29]}/>
    {[-.37,-.09].map(x=><Prop key={x} id="cups" x={x} z={-1.38} y={1.075} s={[.225,.32,.23]}/>)}
    <Prop id="pastry" x={1.94} z={-1.46} y={1.075} s={[1.76,.73,.68]}/>
    <mesh position={[1.94,1.54,-1.105]}><planeGeometry args={[1.77,.49]}/><meshStandardMaterial color="#d5faff" transparent opacity={.11} roughness={.1}/></mesh>

    {[-3.68,3.06].map(x=><Box key={x} p={[x,3.61,-2.4]} s={[.08,.075,2.15]} c={ink}/>)}
    {[-3.68,3.06].map(x=><Lamp key={x} x={x} z={-1.33}/>)}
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
  const sleeves=['#b64b33','#315a51','#daa744','#764129','#c68e64','#2e3739','#f2dcad'];
  return <>
    <Library/>
    <Box p={[-4.86,2.77,4.42]} s={[.08,1.06,1.06]}/>
    <Print kind="album" p={[-4.8,2.77,4.42]} rot={pi/2} s={[1,1]}/>
    <group position={[-4.54,0,2.94]} rotation-y={pi/2}>
      <Box p={[0,.15,0]} s={[1.34,.09,.56]}/>
      <Box p={[0,.71,0]} s={[1.41,.085,.63]} c={oak} r={.018}/>
      {[-.64,0,.64].map(x=><Box key={x} p={[x,.35,0]} s={[.055,.7,.54]}/>)}
      {[-.32,.32].map(x=><group key={x} position={[x,0,0]}>
        {Array.from({length:15},(_,i)=><Box key={i} p={[-.248+i*.033,.389,.05+.018*Math.cos(i)]} s={[.031,.38,.38]} c={sleeves[i%7]}/>)}
      </group>)}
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
    <Prop id="lamp" x={-3.65} z={1.15} yaw={.84} s={[.52,1.78,.41]}/>
    <pointLight position={[-3.47,1.33,1.31]} intensity={1.65} distance={2.5} color="#ffb761"/>
    <Prop id="retriever" x={-3.54} z={4.45} yaw={.4} s={[1.15,.385,.79]}/>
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
    {[-1.81,.65].map(z=><Prop key={z} id="booth" x={5.56} z={z} yaw={-pi/2} s={[2.46,1.21,.84]}/>)}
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
export default function Interior(){
  return <group>
    <Shell/>
    <CoffeeBar/>
    {[-1.81,-.74,.33].map(z=><Prop key={z} id="stool" x={-4.22} z={z} path="house-props/oak-island-stool" s={[.47,.73,.47]}/>)}
    <Latte x={-4.74} y={1.029} z={-.82}/>
    <RecordCorner/>
    <Lounge/>
    <Dining/>
  </group>;
}
