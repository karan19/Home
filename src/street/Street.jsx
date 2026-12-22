import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Raycaster, Vector2 } from 'three';
import { useHouseDesign } from '../hooks/useHouseDesign';
import { usePageVisible } from '../hooks/usePageVisible';
import { HOUSE_PALETTES, HousePaletteContext } from '../context/HousePalette';
import { PlacementContext } from '../components/Placement';
import { TableReplayContext } from '../components/loft/TableReplayContext';
import TableControls from '../components/ui/TableControls';
import GoalPOV from '../components/stadium/GoalPOV';
import CameraBar from '../components/ui/CameraBar';
import SceneMetrics from '../components/SceneMetrics';
import AdaptiveQuality from '../components/AdaptiveQuality';
import CoordinateExplorer from '../components/CoordinateExplorer';
import PostProcessing from '../components/PostProcessing';
import HomeCamera from './HomeCamera';
import StreetAtmosphere from './StreetAtmosphere';
import StreetControls from './StreetControls';
import useStreetControls from './useStreetControls';
import useStreetAudio from './useStreetAudio';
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
  cafe: [[17,1,1],[14,19,32],17.5,13],
  gym: [[0,1,25],[10,24,-33],18.8,14],
  office: [[17,1,25.6],[-13,20,-33],21,15],
  route: [[8,0,12],[0,70,6],39,32],
};
const icons = {
  sound:'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
  muted:'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5',
  controls:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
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

// Home restores the original camera in its layout cleanup. Wait for that
// camera before binding controls, otherwise its first shot would be lost.
function Rig(props) {
  const camera = useThree(s=>s.camera);
  return camera.isOrthographicCamera ? <StreetRig {...props}/> : null;
}

function StreetRig({ shot, pan, modelRef }) {
  const ref = useRef(), ready = useRef(false);
  const { width, height } = useThree(s=>s.size);
  const canvas = useThree(s=>s.gl.domElement);
  useEffect(()=>{
    const inspect = event=>{
      if (!modelRef.current || event.button !== 0) return;
      const rect = canvas.getBoundingClientRect();
      const ray = new Raycaster();
      ray.setFromCamera(new Vector2(
        2*(event.clientX-rect.left)/rect.width-1, 1-2*(event.clientY-rect.top)/rect.height
      ), ref.current.camera);
      const hit = ray.intersectObject(modelRef.current,true).find(({object})=>{
        for (let node=object;node;node=node.parent) if (!node.visible || node.userData.skipExport) return false;
        return object.isMesh && [object.material].flat().some(m=>m?.visible && m.opacity>.1);
      });
      if (hit) {
        ref.current.moveTo(...hit.point.toArray(),true);
        ref.current.zoomTo(Math.min(300,Math.min(width,height)/4),true);
      }
    };
    canvas.addEventListener('dblclick',inspect);
    return ()=>canvas.removeEventListener('dblclick',inspect);
  },[canvas,modelRef,width,height]);
  useLayoutEffect(()=>{
    const { ROTATE, TRUCK, TOUCH_ROTATE, TOUCH_TRUCK } = CameraControlsImpl.ACTION;
    ref.current.mouseButtons.left = pan ? TRUCK : ROTATE;
    ref.current.mouseButtons.right = pan ? ROTATE : TRUCK;
    ref.current.touches.one = pan ? TOUCH_TRUCK : TOUCH_ROTATE;
  }, [pan]);
  useLayoutEffect(()=>{
    // Looking along the road on tall screens keeps both sidewalks in view.
    const along = shot.id === 'street' && width < height;
    const [center, direction, w, h] = views[along ? 'along' : shot.id];
    const smooth = ready.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const target = shot.focus ?? center;
    const eye = target.map((v,i)=>v+direction[i]);
    ref.current.setLookAt(...eye,...target,smooth);
    const zoom = shot.focus ? Math.min(width,height)/5 : Math.min(width*.96/w, (height-115)/h);
    ref.current.zoomTo(Math.max(2,zoom),smooth);
    ready.current = true;
  },[shot,width,height]);
  return <CameraControls ref={ref} minZoom={Math.max(2,Math.min(width,height)/85)} maxZoom={300} maxPolarAngle={Math.PI*.48}
    minPolarAngle={.06} smoothTime={.35} dollyToCursor/>;
}

// Keep room selection separate from interactions inside the focused house.
function Destinations({ select, current }) {
  return Object.entries(places).map(([id,{size}]) =>
    <mesh key={id} position={roomCenter(id)} layers-mask={2} visible={false}
      onClick={e => {
        e.stopPropagation();
        if (id!==current && e.delta < 5) select(id);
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

function Light({ light, shadowSize }) {
  const target=useRef(), sun=useRef();
  useLayoutEffect(()=>{sun.current.target=target.current;},[shadowSize]);
  return <>
    <hemisphereLight color={light.sky} groundColor={light.night?'#776b79':'#ecd3bd'} intensity={light.ambient}/>
    <object3D ref={target} position={[8,0,11]}/>
    <directionalLight key={shadowSize} ref={sun} position={light.position} color={light.color}
      intensity={light.intensity} castShadow shadow-mapSize={[shadowSize,shadowSize]}
      shadow-camera-left={-31} shadow-camera-right={31} shadow-camera-top={31} shadow-camera-bottom={-31}
      shadow-camera-far={95} shadow-normalBias={.025} shadow-bias={-.00015}/>
  </>;
}

export default function Street() {
  const [mode,setMode]=useState('rotate');
  const pan=mode==='move';
  const [panel,setPanel]=useState(()=>new URLSearchParams(location.search).get('debug')==='1'?'settings':null);
  const open=panel==='settings';
  const [table,setTable]=useState(null);
  const [pov,setPov]=useState(null);
  const visible=usePageVisible();
  const { edits,setEdits,offsets,paletteId,setPaletteId }=useHouseDesign();
  const controls=useStreetControls();
  const { settings,update,light,quality,modelRef,onReady,ready,lowerAutoQuality,setMetrics }=controls;
  const { night }=light;
  const audio=useStreetAudio(settings,update,night,visible && !pov);
  const [shot,setShot]=useState({id:'street'});
  const place=shot.destination ?? shot.id;
  // A direct preview link plays once. The normal map waits for the button.
  const [preview] = useState(() => new URLSearchParams(location.search).get('walk') === 'office');
  const journey = useRef(preview ? makeTrip(window.matchMedia('(prefers-reduced-motion: reduce)').matches) : null);
  const [stage, setStage] = useState(preview ? 'Getting ready…' : null);
  const [playback, setPlayback] = useState('loading');
  const [rate, setRate] = useState(1);
  const [follow, setFollow] = useState(true);
  const walking = stage !== null;
  const tracking = walking && follow;
  const atHome = !walking && shot.id==='home';
  const resetView = ()=>setShot({id:walking?'street':place});
  const focusMarker = ()=>{
    if (walking) setFollow(false);
    update({marker:true});
    setShot({id:walking?'street':place,focus:[settings.x,settings.y,settings.z]});
    setPanel(null);
  };
  const start = () => {
    journey.current = makeTrip();
    setShot({id:'street'});
    setPanel(null);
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
    setPanel(null);
    setShot({id});
  };
  useEffect(()=>{
    const escape=e=>{
      if(e.key!=='Escape' || e.defaultPrevented || pov) return;
      if(table) { setShot({id:'home'}); return; }
      if(panel) setPanel(null);
      else select('street');
    };
    window.addEventListener('keydown',escape);
    return ()=>window.removeEventListener('keydown',escape);
  },[panel,table,pov]);
  return <>
  <main className={'street-scene'+(night?' after-dark':'')}
    onPointerDownCapture={audio.onGesture} onClickCapture={audio.onGesture} onKeyDownCapture={audio.onGesture}>
    <Canvas orthographic frameloop={!visible || pov?'never':atHome?'always':'demand'}
      shadows dpr={[1,quality.dpr]} onCreated={({raycaster})=>raycaster.layers.set(1)}
      style={{pointerEvents:tracking?'none':'auto'}}
      camera={{position:[-30,45,67],near:.1,far:240,zoom:14}}>
      <HousePaletteContext.Provider value={HOUSE_PALETTES[paletteId]}>
        <PlacementContext.Provider value={offsets}>
          <TableReplayContext.Provider value={setTable}>
            {atHome ? <HomeCamera shot={shot} pan={pan} modelRef={modelRef}/> :
              !tracking && <Rig shot={shot} pan={pan} modelRef={modelRef}/>}
            <group name="Street 19" ref={modelRef}>
              <Block night={night}/>
              <Buildings night={night} onReady={onReady} showRoof={settings.showRoof}
                mail={ready && light.mail} newspaper={ready && light.newspaper}/>
              <AssetBoundary id="the walk to work" onReady={onReady}>
                <WalkToWork journey={journey} onStage={updateStage} night={night} follow={follow} walking={walking}/>
              </AssetBoundary>
            </group>
          </TableReplayContext.Provider>
        </PlacementContext.Provider>
      </HousePaletteContext.Provider>
      <Light light={light} shadowSize={quality.shadowSize}/>
      {!walking && !atHome && <Destinations select={select} current={shot.id}/>}
      {!walking && routing && <Route points={route}/>}
      {settings.showGrid && <gridHelper args={[120,120,0x385648,0x9ca294]} position-y={pavementY+.04}/>}
      {settings.marker && <CoordinateExplorer previewPosition={settings} placedMarkers={[]}/>}
      <StreetAtmosphere weather={settings.weather} night={night}/>
      {open && <SceneMetrics onSample={setMetrics}/>}
      {settings.performanceMode==='Auto' && ready && visible && <AdaptiveQuality onDecline={lowerAutoQuality}/>}
      <PostProcessing bloomEnabled={quality.bloom && settings.bloom} bloomIntensity={settings.bloomIntensity}
        ssaoEnabled={quality.ssao && settings.ssao} ssaoIntensity={settings.ssaoIntensity}/>
    </Canvas>
    {!table && <>
    <header>
      <h1>Street 19</h1>
      <p aria-live="polite">{stage ?? (place==='street'?'Neighborhood':places[place].label)}</p>
    </header>
    <aside className={walking?'walking':undefined}>
      {walking && <button className="street-camera" onClick={()=>{
        if (panel==='arrange') setPanel(null);
        setFollow(!follow);
      }}>
        <Icon id={follow?'street':'walk'}/>{follow?'Street view':'Follow'}
      </button>}
      <button className="street-sound" aria-label={audio.label} title={audio.label} onClick={audio.toggle}>
        <Icon id={audio.playing?'sound':'muted'}/>
      </button>
      <button onClick={()=>update({clock:night?'14:00':'20:00'})} aria-label={night?'Switch to day':'Switch to night'}><Icon id={night?'day':'night'}/></button>
      <button className="street-camera" aria-expanded={open} aria-controls="street-controls" onClick={()=>setPanel(open?null:'settings')}>
        <Icon id="controls"/>Controls
      </button>
    </aside>
    {open && <StreetControls {...controls} paletteId={paletteId} setPaletteId={setPaletteId}
      onClose={()=>setPanel(null)} onFocus={focusMarker}/>}
    <footer>
      {!tracking && <div className="street-camera-bar">
        <CameraBar mode={mode} onMode={setMode} edits={edits} onChange={setEdits} onReset={resetView}
          arranging={panel==='arrange'} onArrange={show=>setPanel(show?'arrange':null)}/>
      </div>}
      {walking ?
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
      : <>
      {route.length>0 && <section>
        <button onClick={()=>setShot(routing ? {id:place} : {id:'route',destination:place})}>
          {routing?'Show building':'Route from home · '+Math.round(routeLength(route))+' m'}</button>
      </section>}
      <nav aria-label="Street destinations">
        {Object.entries({street:'Street',home:'Home',cafe:'Café',gym:'Gym',office:'Office'}).map(([id,label])=>
          <button key={id} aria-pressed={place===id} onClick={()=>select(id)}><Icon id={id}/>{label}</button>)}
        <button className="walk-primary" onClick={start}><Icon id="walk"/>Walk to work</button>
      </nav>
      </>}
    </footer>
    </>}
  </main>
  {pov && <GoalPOV replay={pov} onClose={()=>setPov(null)}/>}
  {table && <TableControls table={table} setPov={setPov} onReset={resetView}/>}
  </>;
}
