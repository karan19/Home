import React,{useMemo,useEffect} from 'react';
import {RoundedBox} from '@react-three/drei';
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
function Prop({id,x,z,y=0,s,yaw=0,path}){
  return <group name={id} position={[x,y,z]} rotation-y={yaw}>
    <Contact x={0} z={0} y={y===0?.011:.002} w={s[0]*1.52} d={s[2]*1.35}/>
    <FittedModel modelPath={'/models/'+(path||'coffee-shop/'+id)+'.glb'} modelSize={s} name={id}/>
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
    <Box p={[0,-.21,0]} s={[10.3,.38,7.5]} r={.065}/>
    <Box p={[0,-.071,0]} s={[10.31,.032,7.51]} c={brass}/>
    <Print kind="floor" p={[0,0,0]} s={[10.24,7.44]} flat/>
    <Box p={[0,1.8,-3.59]} s={[10.25,3.62,.2]} c={cream}/>
    <Print kind="tile" p={[0,1.79,-3.48]} s={[9.98,3.59]}/>
    <Box p={[0,3.62,-3.59]} s={[10.36,.14,.31]}/>
    <Box p={[0,3.49,-3.438]} s={[10.12,.045,.07]} c={brass}/>
    <Box p={[5,1.79,-3.51]} s={[.18,3.6,.27]}/>
    <Box p={[-5,.4,0]} s={[.23,.8,7.45]} c={oak}/>
    <Box p={[-5,3.61,0]} s={[.3,.16,7.48]}/>
    {[-2.34,0,2.34].map(z=><group key={z}>
      <Print kind="window" p={[-5.055,2.15,z]} s={[2.36,2.81]} rot={pi/2} lit/>
      <Box p={[-4.966,2.18,z]} s={[.085,2.77,.05]}/>
      <Box p={[-4.96,2.78,z]} s={[.12,.065,2.35]}/>
    </group>)}
    {[-3.51,-1.17,1.17,3.51].map(z=><Box key={z} p={[-5,1.8,z]} s={[.23,3.65,.15]}/>)}
    <Box p={[-4.82,.98,.16]} s={[.67,.095,6.82]} c={oak}/>
    <Box p={[-4.93,3.37,.02]} s={[.22,.32,7.22]} c={oak}/>
    <Box p={[4.93,.64,-.64]} s={[.2,1.29,5.79]}/>
    <Box p={[4.93,1.31,-.64]} s={[.24,.05,5.79]} c={brass}/>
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
function Table({x,z,h=.75,r=.5}){
  return <group position={[x,0,z]}>
    <Contact x={0} z={0} y={.013} w={1.15} d={1.15}/>
    <Disc p={[0,.045,0]} r={.3} top={.23} h={.09} c={ink}/>
    <Disc p={[0,h/2,0]} r={.055} h={h} c={ink}/>
    <Disc p={[0,h-.043,0]} r={r} h={.033}/>
    <Disc p={[0,h-.018,0]} r={r} h={.04} c={cream}/>
    <Disc p={[0,h+.058,0]} r={.067} top={.084} h={.115} c="#eee7d5"/>
    <Disc p={[0,h+.116,0]} r={.074} h={.006} c="#683718"/>
    <mesh position={[.084,h+.06,0]}><torusGeometry args={[.034,.008,8,24]}/><meshStandardMaterial color={cream}/></mesh>
  </group>;
}
function Seating(){
  return <>
    {[-1.58,-.41,.76,1.93].map(z=><Prop key={z} id="stool" x={-4.22} z={z} path="house-props/oak-island-stool" s={[.47,.73,.47]}/>)}
    <Plant x={-4.76} z={2.92} h={.84} y={1.029}/>
    <Box p={[4.43,.22,-.55]} s={[.78,.44,5.12]}/>
    <Box p={[4.43,.47,-.55]} s={[.84,.16,5.16]} r={.068} c={green}/>
    {Array.from({length:17},(_,i)=><Box key={i} p={[4.72,.87,-2.95+.3*i]} s={[.23,.76,.296]} r={.058} c={green}/>)}
    {[-2.18,-.56,1.06].map(z=><Table key={z} x={3.75} z={z} r={.43}/>)}
    <Plant x={4.33} z={2.97} h={1.9}/>
    <Print kind="rug" p={[-2.18,.009,1.83]} flat s={[3.45,2.61]}/>
    <Prop id="armchair" x={-3.22} z={1.69} yaw={1.28} s={[.94,.91,.93]} path="chair/chair"/>
    <Prop id="armchair" x={-1.13} z={1.72} yaw={-1.22} s={[.94,.91,.93]} path="chair/chair"/>
    <Table x={-2.18} z={1.87} r={.43} h={.5}/>
    <Contact x={1.54} z={2.06} y={.01} w={3.72} d={2.21}/>
    <Box p={[1.54,.8,2.06]} s={[2.33,.1,1]} c={oak} r={.034}/>
    {[-1,1].map(i=><group key={i}>
      <Box p={[1.54+.92*i,.38,2.06]} s={[.11,.76,.77]} c={wood}/>
      {[-1,1].map(j=><Prop key={j} id="stool" x={1.54+.56*i} z={2.06+.73*j} path="house-props/oak-island-stool" s={[.43,.55,.43]}/>)}
    </group>)}
    <Plant x={1.54} z={2.06} h={.46} y={.85}/>
    <Plant x={-3.84} z={3.18} h={1.08}/>
  </>;
}
export default function Interior(){
  return <group><Shell/><CoffeeBar/><Seating/></group>;
}
