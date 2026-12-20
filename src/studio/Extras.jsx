import React,{useRef,useState} from 'react';
import {useFrame} from '@react-three/fiber';
import {useCursor} from '@react-three/drei';
import {MathUtils} from 'three';
import {Box,Contact,Disc,Print} from '../shared/Furniture';
import {LabModel} from './Lab';
import {draw} from './art';

const ink='#192d2d',mint='#73ffc5';
const smooth=(x,a,b)=>MathUtils.smoothstep(x,a,b);

function Action({run,children,...props}){
  const [over,hover]=useState(false);
  useCursor(over);
  return <group {...props} onPointerOver={()=>hover(true)} onPointerOut={()=>hover(false)}
    onClick={e=>{if(e.delta<5){e.stopPropagation();run()}}}>{children}</group>;
}

function Light({p,s,c}){
  return <mesh position={p}>
    <planeGeometry args={s}/>
    <meshBasicMaterial color={c} toneMapped={false}/>
  </mesh>;
}

function Macintosh(){
  const start=useRef(-Infinity),screen=useRef(),boot=useRef(),desktop=useRef();
  useFrame(()=>{
    const t=(performance.now()-start.current)/1000;
    screen.current.scale.y=.01+.99*smooth(t,0,.28);
    boot.current.visible=t<1.25;
    desktop.current.visible=t>=1.25;
  });
  return <Action position={[4.27,1.062,3.23]} rotation-y={.18} run={()=>start.current=performance.now()}>
    <LabModel name="mac"/>
    <group position={[0,.272,.157]} rotation-x={-.085}>
      <Box p={[0,0,0]} s={[.25,.188,.014]} r={.006} c={ink}/>
      <group ref={screen} position={[0,0,.0072]}>
        <group ref={boot}><Print kind="boot" draw={draw} p={[0,0,0]} s={[.23,.17]} lit/></group>
        <group ref={desktop}><Print kind="desktop" draw={draw} p={[0,0,0]} s={[.23,.17]} lit/></group>
      </group>
    </group>
    <Box p={[.058,.116,.174]} s={[.12,.009,.004]} c={ink}/>
    {['#71ac52','#ffd13b','#ff8924','#da384c','#9b539a','#3da5e8'].map((c,i)=>
      <Light key={c} p={[-.109,.141-i*.004,.18]} s={[.02,.004]} c={c}/>)}
  </Action>;
}

// The imported claw sits 42 cm from the turntable and 9.4 cm above it.
const reach=.42, sweep=.69;
export function Robot(){
  const turn=useRef(),lift=useRef(),part=useRef();
  useFrame(({clock})=>{
    const time=clock.elapsedTime%10, t=time%5, sign=time<5?1:-1;
    const yaw=sign*sweep*(2*smooth(t,1,3.6)-1);
    const pitch=.32*(smooth(t,.4,1.2)-smooth(t,3.5,4.3));
    turn.current.rotation.y=yaw;
    lift.current.rotation.z=-pitch;
    const radius=reach*Math.cos(pitch)-.04*Math.sin(pitch);
    part.current.position.set(-radius*Math.cos(yaw),.097+reach*Math.sin(pitch),radius*Math.sin(yaw));
    part.current.rotation.y=yaw;
  });
  return <group position={[-.596,.92,3.77]}>
    <Disc p={[0,.033,0]} h={.066} r={.128} c={ink}/>
    <group ref={turn}>
      <group ref={lift} position={[0,.076,0]}>
        <group position={[-.168,-.076,0]}><LabModel name="arm"/></group>
      </group>
    </group>
    {[-1,1].map(side=><group key={side} position={[-reach*Math.cos(sweep),.025,side*reach*Math.sin(sweep)]}>
      <Disc p={[0,0,0]} r={.104} h={.05} c={ink}/>
      <Disc p={[0,.027,0]} r={.086} h={.004} c="#bb9764"/>
    </group>)}
    <group ref={part}><Disc p={[0,0,0]} h={.086} r={.031} c="#60bbaa"/></group>
  </group>;
}

function Vending(){
  const start=useRef(-Infinity),can=useRef(),indicator=useRef();
  useFrame(()=>{
    const t=(performance.now()-start.current)/1000;
    can.current.visible=t<4;
    can.current.position.y=.329-.113*smooth(t,.15,.52)+.022*Math.max(0,1-Math.abs(t-.61)*11);
    can.current.position.z=.287+.165*smooth(t,.5,1)-.19*smooth(t,3.55,4);
    indicator.current.visible=t<1||t>4;
  });
  return <Action position={[-7.43,0,3.85]} rotation-y={Math.PI/2} run={()=>start.current=performance.now()}>
    <Contact x={0} y={.008} z={0} w={1.32} d={1.14}/>
    <LabModel name="vend"/>
    {[-1,1].map(d=><Box key={d} p={[d*.42,.944,0]} s={[.014,1.73,.735]} c="#235249" r={.005}/>)}
    <Box p={[-.076,1.151,.376]} s={[.56,1.24,.021]} c={ink}/>
    <Print draw={draw} kind="drinks" p={[-.076,1.151,.388]} s={[.524,1.197]} lit/>
    <Box p={[-.078,.326,.38]} s={[.48,.245,.016]} c="#101c21"/>
    <Box p={[-.078,.177,.414]} s={[.49,.06,.168]} c={ink} r={.012}/>
    <group ref={can} rotation-z={Math.PI/2} position={[-.078,0,0]}>
      <Disc p={[0,0,0]} r={.049} h={.179} c="#fd6834"/>
      {[-1,1].map(d=><Disc key={d} p={[0,d*.088,0]} r={.047} h={.01} c="#dadcdc"/>)}
    </group>
    <Box p={[-.078,.457,.408]} s={[.49,.085,.075]} c={ink}/>
    <Light p={[.307,1.413,.382]} s={[.12,.07]} c="#18353e"/>
    <group ref={indicator}><Light p={[.307,1.41,.383]} s={[.077,.014]} c={mint}/></group>
    {Array.from({length:12},(_,i)=><Light key={i} p={[.27+i%3*.036,1.205-Math.floor(i/3)*.039,.383]} s={[.024,.022]} c="#ebdfbf"/>)}
  </Action>;
}

function Copier(){
  const page=useRef(),glow=useRef(),start=useRef(-Infinity);
  useFrame(({clock})=>{
    const t=Math.min(clock.elapsedTime%15,(performance.now()-start.current)/1000);
    glow.current.position.x=.225-.47*smooth(t,0,1.4);
    glow.current.visible=t<1.4;
    page.current.position.z=.034+.269*smooth(t,1.3,2.7)-.269*smooth(t,6,7);
  });
  return <Action position={[-4.02,0,-.024]} rotation-y={.14} run={()=>start.current=performance.now()}>
    <LabModel name="copier"/>
    <Contact x={0} y={.006} z={0} w={1.06} d={1}/>
    <group ref={page} position={[-.062,.812,0]} rotation-x={.047}>
      <Box p={[0,0,0]} s={[.216,.004,.297]} c="#fffdf6"/>
    </group>
    <group ref={glow}><Light p={[0,.986,.365]} s={[.052,.009]} c={mint}/></group>
    <Box p={[.102,.962,.334]} s={[.17,.096,.053]} c={ink} r={.01}/>
    <Light p={[.102,.962,.362]} s={[.136,.068]} c="#85cbd1"/>
  </Action>;
}

function AcousticClouds(){
  const panels=useRef();
  useFrame(({camera})=>{panels.current.visible=camera.position.y<3.28});
  return <group ref={panels}>
    <Box p={[.37,3.44,-1.74]} s={[5.36,.065,.066]} c={ink}/>
    {[-1.49,.37,2.23].map(x=><group key={x} position={[x,3.09,-1.74]}>
      <group rotation-x={Math.PI}><LabModel name="baffle"/></group>
      {[-.67,.67].map(dx=><group key={dx}>
        <Box p={[dx,.172,0]} s={[.012,.35,.012]} c={ink}/>
        <mesh position={[dx,-.11,0]}><boxGeometry args={[.026,.012,.98]}/><meshBasicMaterial color="#ffebc7"/></mesh>
      </group>)}
    </group>)}
  </group>;
}

export default function Extras({onHeadset}){
  return <>
    <Macintosh/><Vending/><Copier/><AcousticClouds/>
    <group position={[7.55,0,3.04]} rotation-y={1.47}>
      <LabModel name="bike"/>
      <Contact x={0} y={.008} z={0} w={2.24} d={.54}/>
    </group>
    <Action position={[2.92,.841,-1.138]} run={onHeadset}>
      <LabModel name="vr"/>
    </Action>
  </>;
}
