import {DoubleSide} from 'three';
import React,{useEffect,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {Box,Disc,Print,Contact} from '../shared/Furniture';
import {useGLTF} from '@react-three/drei';
import {draw} from './art';
import {whiteboard} from './officePlan';

const ink='#192427', steel='#a3afae', pine='#20504c', orange='#ff6123';
const sides=[-1,1];

export function LabModel({name}){
  const {nodes}=useGLTF('/models/studio/'+name+'.glb');
  const mesh=nodes[name];
  return <mesh geometry={mesh.geometry} material={mesh.material} castShadow receiveShadow dispose={null}/>;
}

export function Whiteboard(){
  return <group position={[whiteboard.x,.031,whiteboard.z]} rotation-y={whiteboard.yaw}>
    <LabModel name="whiteboard"/>
    <Print kind="architecture" draw={draw} p={[0,1.398,.009]} s={[1.66,1.1]}/>
    {[pine,orange,ink].map((c,i)=><Box key={c} p={[-.24+i*.18,.798,.037]} s={[.145,.025,.023]} c={c} r={.01}/>)}
  </group>;
}

function Rack(){
  const rows=useRef();
  useFrame(({clock})=>{
    const tick=Math.floor(clock.elapsedTime*7);
    rows.current.children.forEach(({children},i)=>{
      children[0].visible=Math.sin(tick*1.3+i*23)*Math.cos(tick*.3+i)>.06;
    });
  });
  return <group position={[.91,0,-.07]}>
    <LabModel name="rack"/>
    <Print kind="servers" draw={draw} p={[0,.985,.447]} s={[.476,1.78]} lit/>
    <group ref={rows}>
      {Array.from({length:13},(_,i)=><group key={i} position={[.182,1.875-(i+.5)*1.78/13,.449]}>
        <mesh><planeGeometry args={[.027,.012]}/><meshBasicMaterial color={i%4?'#62ffbb':'#ffaf42'} toneMapped={false}/></mesh>
      </group>)}
    </group>
  </group>;
}

const radiusAt=f=>.093+.022*Math.sin(Math.PI*2*f);
const profile=Array.from({length:129},(_,i)=>({x:radiusAt(i/128),y:.24*i/128}));

function Printer(){
  const rail=useRef(),head=useRef(),part=useRef(),progress=useRef();
  useFrame(({clock})=>{
    const t=clock.elapsedTime%18;
    const f=Math.min(1,t/16);
    const a=f*Math.PI*32;
    const radius=radiusAt(f);
    const height=.24*f;
    rail.current.position.set(0,.21+height,.042+radius*Math.sin(a));
    head.current.position.x=radius*Math.cos(a);
    // Reveal complete rings from the bed up without stretching the printed layers.
    part.current.geometry.setDrawRange(0,Math.floor(f*128)*32*6);
    progress.current.scale.x=f;
  });
  return <group position={[-.46,.92,0]}>
    <LabModel name="printer-enclosure"/>
    <Box p={[0,.401,-.158]} s={[.61,.51,.012]} c={ink}/>
    {sides.map(side=><Box key={side} p={[side*.303,.401,0]} s={[.012,.51,.56]} c={ink}/>)}
    <Box p={[0,.179,.042]} s={[.434,.008,.39]} c={ink}/>
    <Box p={[0,.073,.355]} s={[.18,.062,.012]} c={ink} r={.005}/>
    <group ref={rail}>
      <Box p={[0,.104,0]} s={[.596,.035,.032]} c={steel}/>
      <group ref={head}>
        <Box p={[0,.104,.018]} s={[.117,.146,.114]} c={ink} r={.015}/>
        <Box p={[0,.118,.078]} s={[.081,.049,.008]} c={orange}/>
        <Disc p={[0,.002,0]} r={.006} top={.025} h={.058}/>
      </group>
    </group>
    <group position={[0,.183,.042]}>
      <mesh ref={part} castShadow>
        <latheGeometry args={[profile,32]} onUpdate={geometry=>{
          const indices=[];
          for(let row=0;row<128;row++)for(let col=0;col<32;col++){
            const a=col*129+row,b=a+129;
            indices.push(a,b,a+1,b+1,a+1,b);
          }
          geometry.setIndex(indices);
        }}/>
        <meshStandardMaterial color={orange} side={DoubleSide}/>
      </mesh>
    </group>
    <group position={[-.075,.073,.363]} ref={progress}>
      <mesh position={[.075,0,0]}><planeGeometry args={[.15,.011]}/><meshBasicMaterial color="#65ffe2"/></mesh>
    </group>

  </group>;
}

export default function Lab({live=true}){
  const invalidate=useThree(s=>s.invalidate);
  useEffect(()=>{
    if(!live)return;
    // Keep the demand-rendered scene idle in hidden tabs.
    const timer=setInterval(()=>{if(!document.hidden) invalidate()},1000/24);
    return ()=>clearInterval(timer);
  },[invalidate,live]);
  return <group position={[.94,0,3.77]}>
    <Contact x={0} y={.009} z={0} w={3.75} d={1.56}/>
    <Box p={[-.98,.427,0]} s={[2.84,.854,.76]} c={pine} r={.018}/>
    <Box p={[-.98,.887,0]} s={[2.91,.066,.84]} c="#b98351" r={.013}/>
    {[-2.14,-1.58,-1.02,-.44,.14].map(x=><group key={x}>
      <Box p={[x,.456,.39]} s={[.568,.766,.025]} c="#31635b"/>
      <Box p={[x,.76,.421]} s={[.21,.019,.035]} c="#d7ac69"/>
    </group>)}
    {['#eee4ce',orange,pine].map((c,i)=><group key={c} position={[.18,1.097,i*.11-.14]} rotation-x={Math.PI/2}>
      <Disc p={[0,0,0]} r={.16} h={.084} c={c}/>
      {sides.map(d=><Disc key={d} p={[0,d*.045,0]} r={.177} h={.01} c={ink}/>)}
      <Disc p={[0,.053,0]} r={.06} h={.007} c={c}/>
    </group>)}
    <Printer/>
    <Rack/>
  </group>;
}
