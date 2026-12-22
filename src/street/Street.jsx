import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { CameraControls, CameraControlsImpl, Line } from '@react-three/drei';
import Block from './Block';
import Buildings from './Buildings';
import WalkToWork from './WalkToWork';
import AssetBoundary from '../components/AssetBoundary';
import { commuteDuration } from './commute';
import { scenes } from '../shared/scenes';
import { places, pavementY, roomCenter, routeLength, routeTo } from './plan';
import './street.css';

const makeTrip = (paused = false) => ({ elapsed: paused ? 1 : 0, paused, rate: 1 });

// Target, eye offset and visible span in metres.
const views = {
  street: [[8.5,1.5,11.8],[-20,42,60],45,32],
  along: [[8.5,1.5,13],[-64,66,10],42.5,39],
  home: [[0,3.8,0],[-12,10,33],17.8,15.5],
  cafe: [[17,1,1],[14,19,32],17.5,13],
  gym: [[0,1,25],[10,24,-33],18.8,14],
  office: [[17,1,25.6],[-13,20,-33],21,15],
  route: [[8,0,12],[0,70,6],39,32],
};
const icons = {
  move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
  orbit:'M6 7C3 8 2 10 2 12c0 3 4 5 10 5s10-2 10-5-4-5-10-5H9m3-3L9 7l3 3M9 13a3 3 0 1 0 6 0',
  gym:'M2 10v4m3-7v10m3-12v14m8-14v14m3-12v10m3-7v4M8 12h8',
  night:'M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z',
  day:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  reset:'M3 4v6h6M4 10a8.5 8.5 0 1 1 2 8',
  walk:'M15 4a1.65 1.65 0 1 1-3.3 0 1.65 1.65 0 0 1 3.3 0M5 12l2-4 5-1 4 4h4m-8-4-2 7 5 3 1 5m-6-8-2 5-4 2',
  pause:'M8 5v14M16 5v14',
  play:'M6 4l13 8-13 8z',
  close:'M6 6l12 12M6 18 18 6',
};
function Icon({ id }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={scenes[id]?.icon ?? icons[id]}/></svg>;
}

function Rig({ shot, pan }) {
  const ref = useRef(), ready = useRef(false);
  const { width, height } = useThree(s=>s.size);
  useLayoutEffect(()=>{
    const { ROTATE, TRUCK, TOUCH_ROTATE, TOUCH_TRUCK } = CameraControlsImpl.ACTION;
    ref.current.mouseButtons.left = pan ? TRUCK : ROTATE;
    ref.current.mouseButtons.right = pan ? ROTATE : TRUCK;
    ref.current.touches.one = pan ? TOUCH_TRUCK : TOUCH_ROTATE;
  }, [pan]);
  useLayoutEffect(()=>{
    // Looking along the road on tall screens keeps both sidewalks in view.
    const along = shot.id === 'street' && width < height;
    const [target, direction, w, h] = views[along ? 'along' : shot.id];
    const smooth = ready.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const eye = target.map((v,i)=>v+direction[i]);
    ref.current.setLookAt(...eye,...target,smooth);
    ref.current.zoomTo(Math.max(2, Math.min(width*.96/w, (height-85)/h)),smooth);
    ready.current = true;
  },[shot,width,height]);
  return <CameraControls ref={ref} minZoom={Math.max(2,Math.min(width,height)/85)} maxZoom={300} maxPolarAngle={Math.PI*.48}
    minPolarAngle={.06} smoothTime={.35} dollyToCursor/>;
}

// Only these four simple hit volumes can receive street clicks. Props in
// the standalone rooms can have their own navigation and media actions.
function Destinations({ select }) {
  return Object.entries(places).map(([id,{size}]) =>
    <mesh key={id} position={roomCenter(id)} layers-mask={2} visible={false}
      onClick={e => {
        e.stopPropagation();
        if (e.delta < 5) select(id);
      }}>
      <boxGeometry args={size}/>
    </mesh>);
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
  const [pan,setPan]=useState(true);
  const [shot,setShot]=useState({id:'street'});
  const place=shot.destination ?? shot.id;
  const [night,setNight]=useState(()=>new URLSearchParams(location.search).get('time')==='evening');
  // A direct preview link plays once. The normal map waits for the button.
  const [preview] = useState(() => new URLSearchParams(location.search).get('walk') === 'office');
  const journey = useRef(preview ? makeTrip(window.matchMedia('(prefers-reduced-motion: reduce)').matches) : null);
  const [stage, setStage] = useState(preview ? 'Getting ready…' : null);
  const [playback, setPlayback] = useState('loading');
  const [rate, setRate] = useState(1);
  const [follow, setFollow] = useState(true);
  const walking = stage !== null;
  const tracking = walking && follow;
  const start = () => {
    journey.current = makeTrip();
    setShot({id:'street'});
    setFollow(true);
    setStage('Getting ready…');
    setPlayback('loading');
    setRate(1);
  };
  const updateStage = (label, finished) => {
    setStage(label);
    setPlayback(finished ? 'ended' : journey.current.paused ? 'paused' : 'playing');
  };
  const seek = (elapsed, paused) => {
    const run = journey.current;
    Object.assign(run, { elapsed, paused, seek: true });
    setPlayback(elapsed >= commuteDuration ? 'ended' : paused ? 'paused' : 'playing');
    run.invalidate();
  };
  const route=place==='street'?[]:routeTo(place);
  const routing=shot.id==='route';
  const select=id=>{
    journey.current = null;
    if (preview && location.search.includes('walk=office')) {
      const url = new URL(location.href);
      url.searchParams.delete('walk');
      if (url.search === '?street=') url.search = '?street';
      history.replaceState(history.state, '', url);
    }
    setStage(null);
    setShot({id});
  };
  useEffect(()=>{
    const reset=e=>{ if(e.key==='Escape') select('street'); };
    window.addEventListener('keydown',reset);
    return ()=>window.removeEventListener('keydown',reset);
  },[]);
  return <main className={'street-scene'+(night?' after-dark':'')}>
    <Canvas orthographic frameloop="demand" shadows dpr={[1,1.5]} onCreated={({raycaster})=>raycaster.layers.set(1)} style={{pointerEvents:tracking?'none':'auto'}}
      camera={{position:[-30,45,67],near:.1,far:240,zoom:14}}>
      {!tracking && <Rig shot={shot} pan={pan}/>}
      <Light night={night}/>
      <Block night={night}/>
      <Buildings night={night}/>
      <AssetBoundary id="the walk to work">
        <WalkToWork journey={journey} onStage={updateStage} night={night} follow={follow} walking={walking}/>
      </AssetBoundary>
      {!walking && <Destinations select={select}/>}
      {!walking && routing && <Route points={route}/>}
    </Canvas>
    <header>
      <h1>Street 19</h1>
      <p aria-live="polite">{stage ?? (place==='street'?(pan?'Drag to move · Scroll to zoom':'Drag to rotate · Scroll to zoom'):places[place].label)}</p>
    </header>
    <aside>
      {!tracking && <button onClick={()=>setPan(!pan)} title={pan?'Switch to rotation':'Switch to panning'}
        aria-label={pan?'Switch to rotation':'Switch to panning'}><Icon id={pan?'orbit':'move'}/></button>}
      {walking && <button className="street-camera" onClick={()=>setFollow(!follow)}>
        <Icon id={follow?'street':'walk'}/>{follow?'Street view':'Follow'}
      </button>}
      <button onClick={()=>setNight(!night)} aria-label={night?'Switch to day':'Switch to night'}><Icon id={night?'day':'night'}/></button>
      {!walking && <button onClick={()=>select('street')} aria-label="Reset street view"><Icon id="reset"/></button>}
    </aside>
    {walking ? <footer>
      <section className="street-playback" aria-label="Walk to work">
        {playback === 'loading' ? <span>Preparing the walk…</span> : <>
          <button className="walk-primary" onClick={() => seek(playback === 'ended' ? 0 : journey.current.elapsed, playback === 'playing')}>
            <Icon id={playback === 'playing' ? 'pause' : playback === 'ended' ? 'reset' : 'play'}/>
            {playback === 'playing' ? 'Pause' : playback === 'ended' ? 'Replay' : 'Resume'}
          </button>
          <input type="range" min="0" max={commuteDuration} step="any" defaultValue="0"
            aria-label="Walk progress" ref={element => {if (journey.current) journey.current.slider = element;}}
            onChange={event => seek(event.target.valueAsNumber, true)}/>
          {playback === 'ended' ? <button onClick={()=>select('office')}>Explore office</button> :
            <button aria-label="Walking playback speed" onClick={() => {
              journey.current.rate = rate === 1 ? 2 : 1;
              setRate(journey.current.rate);
            }}>{rate}×</button>}
        </>}
        <button aria-label="Back to street" onClick={() => select('street')}><Icon id="close"/></button>
      </section>
    </footer> : <footer>
      {route.length>0 && <section>
        <button onClick={()=>setShot(routing ? {id:place} : {id:'route',destination:place})}>
          {routing?'Show building':'Route from home · '+Math.round(routeLength(route))+' m'}</button>
      </section>}
      <nav aria-label="Street destinations">
        {Object.entries({street:'Street',home:'Home',cafe:'Café',gym:'Gym',office:'Office'}).map(([id,label])=>
          <button key={id} aria-pressed={place===id} onClick={()=>select(id)}><Icon id={id}/>{label}</button>)}
        <button className="walk-primary" onClick={start}><Icon id="walk"/>Walk to work</button>
      </nav>
    </footer>}
  </main>;
}
