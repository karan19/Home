import GoalPOV from '../components/stadium/GoalPOV';
import Immersion from './Immersion';
import React,{Suspense,useState} from 'react';
import {Canvas} from '@react-three/fiber';
import {ContactShadows,Html} from '@react-three/drei';
import RoomRig from '../shared/RoomRig';
import Office from './Office';
import './studio.css';

const views=[
  ['Overview',[-.32,.63,0],[.4,.72,1],29,36,'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
  ['Engineering',[.37,1.22,-1.55],[.22,.115,1],7.25,11.65,'M2 4h20v13H2zM8 21h8m-4-4v4m-2-13-3 2.5 3 2.5m4-5 3 2.5-3 2.5'],
  ['Lab',[.33,1.04,3.77],[.27,.22,1],4.86,6.8,'M5 8V3h14v5M5 17H2V8h20v9h-3M5 14h14v7H5zM17 11h2'],
  ['Meeting',[-5.45,1.1,-2.72],[.32,.55,1],6.9,9.9,'M3 8h18v4H3zM6 12l-2 8m14-8 2 8M7 8V4h10v4'],
  ['Focus',[5.98,1.07,-2.89],[-.5,.42,1],5.89,8.4,'M5 21V3h14v18zM9 21V7h6v14M11 13v2'],
  ['Lounge',[-4.51,.82,2.52],[.52,.46,1],8.32,12.68,'M5 11V7q0-3 3-3h8q3 0 3 3v4M6 19v2m12-2v2M3 17v-5a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5q0 2-2 2H5q-2 0-2-2z'],
  ['Reception',[5.58,1,2.79],[.54,.32,1],6.45,10.27,'M2 17h20M4 17a8 8 0 0 1 16 0M12 9V5m-2 0h4M3 21h18']
];
function Icon({path}){
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg>;
}
export default function Studio(){
  const [pov,setPov]=useState(false);
  const [immersed,enter]=useState(false);
  const [current,select]=useState(()=>{
    const view=new URLSearchParams(location.search).get('view');
    return {index:Math.max(0,views.findIndex(([name])=>name.toLowerCase()===view))};
  });
  return <main className="studio">
    <Canvas shadows frameloop={pov?"never":"demand"} camera={{position:[11,17,23],fov:34,near:.035,far:160}} dpr={[1,2]}>
      <hemisphereLight args={['#fffaf0','#ffe0bd',1.05]}/>
      <directionalLight position={[-4,12,7]} intensity={1.98} color="#fff0d7" castShadow
        shadow-mapSize={[2048,2048]} shadow-camera-left={-11} shadow-camera-right={11}
        shadow-camera-top={10} shadow-camera-bottom={-10} shadow-normalBias={.012} shadow-bias={-.00016}/>
      <RoomRig current={current} views={views}/>
      <Suspense fallback={<Html center><div className="studio-load">Opening Studio 19…</div></Html>}>
        <Office onReplay={()=>setPov(true)} onHeadset={()=>enter(true)} view={views[current.index][0]}/>
        <ContactShadows position={[0,-.44,0]} scale={23} resolution={512} far={3} opacity={.75} blur={2.25} color="#382c1a" frames={1}/>
      </Suspense>
    </Canvas>
    <header><i/><h1>Studio 19</h1></header>
    <button className="studio-reset" onClick={()=>select({index:0})} title="Reset view" aria-label="Reset view"><Icon path="M3 4v6h6M3 10a9 9 0 1 1 2 8"/></button>
    <nav aria-label="Office views">
      {views.map(([name,,,,,icon],index)=><button key={name} aria-pressed={current.index===index} onClick={()=>select({index})}>
        <Icon path={icon}/>{name}</button>)}
    </nav>
    {pov&&<GoalPOV onClose={()=>setPov(false)}/>}
    {immersed&&<Immersion close={()=>enter(false)}/>}
  </main>;
}
