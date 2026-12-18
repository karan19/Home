import React,{Suspense,useState,useRef,useLayoutEffect} from 'react';
import {Canvas,useThree} from '@react-three/fiber';
import {CameraControls,ContactShadows,Html} from '@react-three/drei';
import {PMREMGenerator} from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import Interior from './Interior';
import './cafe.css';

const views=[
  ['Overview',[.32,.74,.82],[.4,.53,.92],21.8,27.2,'M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5'],
  ['Coffee bar',[-.29,1.66,-1.7],[.018,.106,1],6.42,12.3,'M3 8h14v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM17 9h2a3 3 0 0 1 0 6h-2M7 3v2m5-2v2'],
  ['Espresso',[-1.54,1.46,-1.39],[.32,.26,1],2.1,3.97,'M6 3h12v7H6zM4 4v16h16M10 10v3m4-3v3M8 15h8v2H8z'],
  ['Lounge',[-2.54,.69,2.61],[.68,.47,.81],6.76,10.3,'M5 11V7q0-3 3-3h8q3 0 3 3v4M6 19v2m12-2v2M3 17v-5a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5q0 2-2 2H5q-2 0-2-2z'],
  ['Records',[-4.18,.83,3.31],[1,.79,.11],4.72,7.71,'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M6 12a6 6 0 0 1 6-6'],
  ['Tables',[3.34,.65,1.92],[-.55,.59,.94],8.3,12.63,'M3 7h18v3H3zM6 10l-2 10m14-10 2 10M6 15h12']
];
function Rig({current}){
  const {size,gl,scene}=useThree();
  const ref=useRef(),started=useRef(false);
  useLayoutEffect(()=>{
    const gen=new PMREMGenerator(gl),room=new RoomEnvironment();
    const env=gen.fromScene(room,.04);
    scene.environment=env.texture;
    scene.environmentIntensity=.43;
    gen.dispose();room.dispose();
    return ()=>{scene.environment=null;env.dispose()};
  },[gl,scene]);
  useLayoutEffect(()=>{
    const [,target,dir,d,width]=views[current.index];
    const k=Math.max(d,width*size.height/size.width)/Math.hypot(...dir);
    ref.current.setLookAt(...target.map((v,i)=>v+dir[i]*k),...target,started.current);
    started.current=true;
  },[size,current]);
  return <CameraControls ref={ref} minDistance={.4} maxDistance={85} maxPolarAngle={Math.PI*.492} smoothTime={.36} dollyToCursor/>;
}
export default function Cafe(){
  const [current,select]=useState({index:0});
  return <main className="cafe">
    <Canvas shadows frameloop="demand" camera={{position:[8,10,17],fov:34,near:.025,far:130}} dpr={[1,2]}>
      <hemisphereLight args={['#ffefd4','#ffdbb3',1.15]}/>
      <directionalLight position={[2,8,5]} intensity={1.75} color="#ffe1b8" castShadow
        shadow-mapSize={[2048,2048]} shadow-camera-left={-7} shadow-camera-right={7}
        shadow-camera-top={7} shadow-camera-bottom={-7} shadow-normalBias={.009} shadow-bias={-.00015}/>
      <Rig current={current}/>
      <Suspense fallback={<Html center><div className="cafe-load">Opening Chapter 19…</div></Html>}>
        <Interior/>
        <ContactShadows position={[0,-.44,0]} scale={17} resolution={512} far={3} opacity={.65} blur={2.6} color="#4a2f1c" frames={1}/>
      </Suspense>
    </Canvas>
    {current.index===0&&<header><span>Chapter 19</span><small>COFFEE HOUSE</small></header>}
    <nav aria-label="Camera views">{views.map(([name,,,,,icon],index)=>
      <button key={name} aria-pressed={index===current.index} onClick={()=>select({index})}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round"><path d={icon}/></svg>{name}
      </button>)}</nav>
  </main>;
}
