import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { CameraControls, Html, Line } from '@react-three/drei';
import Block from './Block';
import Building from './Buildings';
import { scenes } from '../shared/scenes';
import { places, pavementY, road, routeLength, routeTo } from './plan';
import './street.css';

// Target, eye offset and visible span in metres.
const views = {
  street: [[8.5,1.45,11.5],[-36,54,54],59,47],
  home: [[0,3.5,1],[-10,11,35],21,17],
  cafe: [[17,1.5,2],[-10,12,33],19,14],
  gym: [[0,1.6,24],[10,12,-33],19,14],
  office: [[17,3.2,24],[10,12,-33],23,17],
  route: [[8,0,12],[0,70,6],39,32],
};
const icons = {
  gym:'M2 10v4m3-7v10m3-12v14m8-14v14m3-12v10m3-7v4M8 12h8',
  night:'M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z',
  day:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  reset:'M3 4v6h6M4 10a8.5 8.5 0 1 1 2 8',
};
function Icon({ id }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={scenes[id]?.icon ?? icons[id]}/></svg>;
}

function Rig({ shot }) {
  const ref = useRef(), ready = useRef(false);
  const { width, height } = useThree(s=>s.size);
  useLayoutEffect(()=>{
    const [target, direction, w, h] = views[shot.id];
    const smooth = ready.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const eye = target.map((v,i)=>v+direction[i]);
    ref.current.setLookAt(...eye,...target,smooth);
    ref.current.zoomTo(Math.min(width*.96/w, (height-100)/h),smooth);
    ready.current = true;
  },[shot,width,height]);
  return <CameraControls ref={ref} minZoom={2} maxZoom={240} maxPolarAngle={Math.PI*.48}
    minPolarAngle={.06} smoothTime={.43} dollyToCursor/>;
}

function Route({ points }) {
  const path = points.map(([x,z])=>[x,pavementY+.14,z]);
  return <>
    <Line points={path} color="#fff5dd" lineWidth={8} toneMapped={false}/>
    <Line points={path} color="#dc5328" lineWidth={4} toneMapped={false} renderOrder={2} depthWrite={false}/>
    {[path[0],path.at(-1)].map(([x,y,z])=><mesh key={z} position={[x,y,z]}>
      <sphereGeometry args={[.28,16,12]}/><meshBasicMaterial color="#f35d2a" toneMapped={false}/>
    </mesh>)}
  </>;
}

function Light({ night }) {
  const target=useRef(), sun=useRef();
  useLayoutEffect(()=>{sun.current.target=target.current;},[]);
  return <>
    <hemisphereLight args={[night?'#b5ccff':'#fff9ef',night?'#776b79':'#ecd3bd',night?.73:1.65]}/>
    <object3D ref={target} position={[8,0,11]}/>
    <directionalLight ref={sun} position={[-12,34,28]} color={night?'#a8c6ff':'#ffe1af'}
      intensity={night?.64:2.6} castShadow shadow-mapSize={[2048,2048]}
      shadow-camera-left={-31} shadow-camera-right={31} shadow-camera-top={31} shadow-camera-bottom={-31}
      shadow-camera-far={95} shadow-normalBias={.025} shadow-bias={-.00015}/>
  </>;
}

export default function Street() {
  const [place,setPlace]=useState('street');
  const [shot,setShot]=useState({id:'street'});
  const [night,setNight]=useState(()=>new URLSearchParams(location.search).get('time')==='evening');
  const route=place==='street'?[]:routeTo(place);
  const routing=shot.id==='route';
  // Hide the opposite row for close-ups without slicing through the cars or
  // lamps. Both rows stay visible in the map and walking route views.
  const focus=places[shot.id];
  const select=id=>{setPlace(id); setShot({id});};
  useEffect(()=>{
    const reset=e=>{ if(e.key==='Escape') select('street'); };
    window.addEventListener('keydown',reset);
    return ()=>window.removeEventListener('keydown',reset);
  },[]);
  return <main className={'street-scene'+(night?' after-dark':'')}>
    <Canvas orthographic frameloop="demand" shadows dpr={[1,1.75]}
      camera={{position:[-30,45,67],near:.1,far:240,zoom:14}}>
      <Rig shot={shot}/><Light night={night}/>
      <Block night={night}/>
      {Object.entries(places).map(([id,{door:[x,z],height,label}])=><React.Fragment key={id}>
        <Building id={id} choose={select} night={night}
          visible={!focus || (focus.door[1] > road.far) === (z > road.far)}/>
        {place==='street' && <Html center position={[x,height+1,z+(z>15?4:-3)]} zIndexRange={[5,1]}>
          <button className="street-pin" onClick={()=>select(id)}><Icon id={id}/>{label}</button>
        </Html>}
      </React.Fragment>)}
      {routing && <Route points={route}/>}
    </Canvas>
    <header className={focus?'street-closeup':''}><h1>Street 19</h1><p>{place==='street'?'Select a building to explore':places[place].label}</p></header>
    <aside>
      <button onClick={()=>setNight(!night)} aria-label={night?'Switch to day':'Switch to night'}><Icon id={night?'day':'night'}/></button>
      <button onClick={()=>select('street')} aria-label="Reset street view"><Icon id="reset"/></button>
    </aside>
    <footer>
      {place!=='street' && <section>
        {route.length>0 && <button onClick={()=>setShot({id:routing?place:'route'})}>
          {routing?'Show building':'Route from home · '+Math.round(routeLength(route))+' m'}</button>}
        {scenes[place] && <a href={scenes[place].href}>Enter {places[place].label} ↗</a>}
      </section>}
      <nav aria-label="Street destinations">
        {Object.entries({street:'Street',home:'Home',cafe:'Café',gym:'Gym',office:'Office'}).map(([id,label])=>
          <button key={id} aria-pressed={place===id} onClick={()=>select(id)}><Icon id={id}/>{label}</button>)}
      </nav>
    </footer>
  </main>;
}
