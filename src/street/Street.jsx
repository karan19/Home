import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Raycaster, Vector2, Vector3 } from 'three';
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
import PlanetCamera from './PlanetCamera';
import PlanetWalk from './PlanetWalk.jsx';
import { freeWalk } from './freeWalk';
import Waterfront from './Waterfront.jsx';
import { island, landAt } from './waterfront';
import { useWalkKeys, WalkPad } from './FreeWalkControls';
import PlanetSky from './PlanetSky';
import { StarInfo } from './StarInfo';
import { createFlight } from './shuttleFlight';
import { arrive, observe } from './spaceFlight';
import { returnToShuttle, stepOutside } from './spaceWalk';
import FlightControls from './FlightControls';
import { skyView } from './seattleSky';
import PlanetTransition from './PlanetTransition';
import { lapLength } from './planet';
import { addresses, streetRoute } from './addresses';
import { streetArc } from './streetScale';
import Buildings from './Buildings';
import { buildingLots, tripMatrix } from './buildingLots';
import WalkToWork from './WalkToWork';
import AssetBoundary from '../components/AssetBoundary';
import { activities, streetTrips as trips } from './activities';
import { streetMaterials } from './localLights';
import StreetDetail from './StreetDetail';
import StreetShadows from './StreetShadows';
import { scenes } from '../shared/scenes';
import { places, pavementY, roomCenter, routeLength } from './plan';
import './street.css';

const makeTrip = (destination, paused = false) => ({ destination, elapsed: paused ? 1 : 0, paused, rate: 1 });

// Start on the open crosswalk for a sky preview. From a walk or a boat,
// keep the actual location, including any obstructions.
function aimAt(light,id,run,place='planet') {
  if (!run) {
    run=freeWalk(0,1,place);
    run.z=14.5;
  }
  run.beforeSky ??= {pitch:run.pitch,yaw:run.yaw,boom:run.boom};
  return Object.assign(run,skyView(light[id]),{skyTarget:id,skyZoom:id==='polaris'?1:3});
}

// Target, eye offset and visible span in metres.
const views = {
  street: [[2,1.5,8.2],[-34,40,60],42,31],
  along: [[1,1.5,8.5],[-64,57,24],36,39],
  cafe: [[17,1,1],[14,19,32],17.5,13],
  gym: [[0,1,25],[10,24,-33],18.8,14],
  office: [[17,1,25.6],[-13,20,-33],21,15],
};
const icons = {
  shuttle:'M12 2q3 2 3 9l6 6v3l-7-2v3h-4v-3l-7 2v-3l6-6q0-7 3-9ZM10 9h4',
  planet:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3c-5.5 4.9-5.5 13.1 0 18 5.5-4.9 5.5-13.1 0-18Z',
  plus:'M5 12h14M12 5v14', minus:'M5 12h14', reverse:'M4 8h16l-4-4M20 16H4l4 4',
  sound:'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
  muted:'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5',
  controls:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  gym:'M2 10v4m3-7v10m3-12v14m8-14v14m3-12v10m3-7v4M8 12h8',
  marina:'M3 13l9-3 9 3-3 5m-12 0-3-5M7 11V6h10v5M12 6V3M2 20q2 2 5 0t5 0 5 0 5 0',
  night:'M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z',
  day:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  reset:'M3 4v6h6M4 10a8.5 8.5 0 1 1 2 8',
  walk:'M15 4a1.65 1.65 0 1 1-3.3 0 1.65 1.65 0 0 1 3.3 0M5 12l2-4 5-1 4 4h4m-8-4-2 7 5 3 1 5m-6-8-2 5-4 2',
  pause:'M8 5v14M16 5v14',
  play:'M6 4l13 8-13 8z',
  skip:'M5 5l10 7-10 7zM19 5v14',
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

function StreetRig({ shot, pan, modelRef, tripId }) {
  const ref = useRef(), ready = useRef(false);
  const { width, height } = useThree(s=>s.size);
  const canvas = useThree(s=>s.gl.domElement);
  const routeTo=tripId ?? shot.destination;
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
    const smooth = ready.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let target,eye,w,h;
    if (routeTo) {
      // Fit the complete trip even when the office is half a lap away.
      const dx=addresses[routeTo], center=streetArc(dx/2);
      const span=Math.abs(dx)+28;
      target=[center.x,center.y,12];
      const portrait=width<height;
      eye=[center.x+(portrait ? -45 : 0),110,12+(portrait ? 0 : 45)];
      w=portrait ? 46 : span;
      h=portrait ? span : 46;
    } else {
      const [center,direction,wide,tall]=views[along ? 'along' : shot.id];
      w=wide; h=tall;
      const matrix=buildingLots(true)[shot.id]?.matrix;
      const position=new Vector3(...(shot.focus ?? center));
      const camera=position.clone().add(new Vector3(...direction));
      if (!shot.focus && matrix) {
        position.applyMatrix4(matrix);
        camera.applyMatrix4(matrix);
      }
      target=position.toArray();
      eye=camera.toArray();
    }
    ref.current.setLookAt(...eye,...target,smooth);
    const zoom = shot.focus ? Math.min(width,height)/5 : Math.min(width*.96/w, (height-115)/h);
    ref.current.zoomTo(Math.max(1,zoom),smooth);
    ready.current = true;
  },[shot,width,height,routeTo]);
  return <CameraControls ref={ref} minZoom={routeTo ? 1 : Math.max(2,Math.min(width,height)/85)} maxZoom={300} maxPolarAngle={Math.PI*.48}
    minPolarAngle={.06} smoothTime={.35} dollyToCursor/>;
}

// Keep room selection separate from interactions inside the focused house.
function Destinations({ select, current }) {
  const lots=buildingLots(current!=='planet');
  return Object.entries(places).map(([id,{size}]) =>
    <group key={id} matrixAutoUpdate={false} matrix={lots[id].matrix}>
      <mesh position={roomCenter(id)} layers-mask={2} visible={false}
        onClick={e => {
          // Ignore a lot on the hidden side, using its own horizon.
          if (current==='planet') {
            const {up,origin}=lots[id];
            const eye=e.camera.position.clone();
            eye.y-=pavementY;
            if (eye.sub(origin).dot(up)<=0) return;
          }
          e.stopPropagation();
          if (id!==current && e.delta < 5) select(id);
        }}>
        <boxGeometry args={size}/>
      </mesh>
    </group>);
}

function Route({ points }) {
  // Short segments follow the pavement instead of cutting through the hill.
  const path=[];
  points.forEach(([x,z],i)=>{
    const [x0,z0]=points[i-1] ?? points[0];
    const count=Math.max(1,Math.ceil(Math.hypot(x-x0,z-z0)/5));
    for (let j=1;j<=count;j++) {
      const a=x0+(x-x0)*j/count, b=z0+(z-z0)*j/count;
      path.push(new Vector3(a,pavementY+.14,b).applyMatrix4(tripMatrix(a,b,true)).toArray());
    }
  });
  return <>
    <Line points={path} color="#fff5dd" lineWidth={8} toneMapped={false} depthWrite={false} renderOrder={1}/>
    <Line points={path} color="#dc5328" lineWidth={4} toneMapped={false} renderOrder={2} depthWrite={false}/>
    {[path[0],path.at(-1)].map(([x,y,z])=><mesh key={z} position={[x,y,z]}>
      <sphereGeometry args={[.28,16,12]}/><meshBasicMaterial color="#f35d2a" toneMapped={false}/>
    </mesh>)}
  </>;
}

function Light({ street, place, light, shadowSize, modelRef, ready, paletteId, offsets, showRoof, journey, atHome }) {
  const target=useRef(), sun=useRef();
  const [surfaces] = useState(streetMaterials);
  // Suspense can attach a furnished room before the other models finish.
  // Install its local light shader before the renderer compiles the surface.
  useFrame(() => {
    if (!ready && modelRef.current) surfaces.update(modelRef.current);
  });
  useLayoutEffect(() => {
    if (modelRef.current) surfaces.update(modelRef.current);
  }, [surfaces, modelRef, ready, light.night, light.mail, light.newspaper, paletteId, street]);
  useLayoutEffect(() => () => surfaces.dispose(), [surfaces]);
  useLayoutEffect(()=>{sun.current.target=target.current;},[shadowSize]);
  return <>
    <StreetShadows street={street} place={place} sun={sun} modelRef={modelRef} ready={ready} light={light}
      showRoof={showRoof} offsets={offsets} journey={journey} atHome={atHome}/>
    <hemisphereLight color={light.sky} groundColor={light.night?'#98aad2':'#f5e5d7'} intensity={light.ambient}/>
    {/* A cool, shadowless bounce on the underside. Its direction keeps it
        off the upstairs floors and the level street. */}
    <directionalLight color="#bbdcff" position={[.14,-1,-.2]} intensity={.38+.59*light.day}/>
    <object3D ref={target} position={[8,0,11]}/>
    <directionalLight key={shadowSize} ref={sun} position={light.position} color={light.color}
      intensity={light.intensity} castShadow shadow-mapSize={[shadowSize,shadowSize]}
      shadow-camera-left={-31} shadow-camera-right={31} shadow-camera-top={31} shadow-camera-bottom={-31}
      shadow-camera-far={95} shadow-normalBias={.025} shadow-bias={-.00015}/>
  </>;
}

// useFrame runs before Three draws. Cross the next display boundary so a
// slow shader compilation can't uncover an incomplete canvas.
function FirstStreetFrame({opening, onReveal}) {
  const invalidate = useThree(state=>state.invalidate);
  const frame = useRef(null);
  useLayoutEffect(()=>{
    invalidate();
    return ()=>{
      cancelAnimationFrame(frame.current);
      frame.current = null;
    };
  },[invalidate]);
  useFrame(()=>{
    frame.current ??= requestAnimationFrame(()=>opening.complete(onReveal));
  });
  return null;
}

export default function Street({opening}) {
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
  const [revealed,setRevealed] = useState(()=>!opening || opening.closed);
  useEffect(()=>{ opening?.update(controls.loadingPercent); },[opening,controls.loadingPercent]);
  const { night }=light;
  const orbit=useRef();
  const inspector=useRef();
  const [loop,setLoop]=useState(()=>{
    const params=new URLSearchParams(location.search);
    const id=params.get('sky');
    if (params.get('view')==='island' && !params.has('walk') && !params.has('debug')) {
      return landAt(freeWalk(),island);
    }
    if (params.has('walk') || params.has('debug') || params.has('view')) return null;
    if (!['sun','moon','polaris'].includes(id) || light[id].altitude<0) return null;
    if (id==='polaris' && light.sun.altitude> -6) return null;
    return aimAt(light,id);
  });
  const [shot,setShot]=useState(()=>{
    const params=new URLSearchParams(location.search);
    const id=params.get('view');
    if (id==='gym') return {id};
    if (params.has('walk') || params.has('debug') || id==='street') return {id:'street'};
    if (id==='shuttle') return {id:'planet',flight:createFlight(null,params.has('cockpit'))};
    if (id==='station'||id==='moon') {
      const flight=createFlight(null,params.has('cockpit'));
      const explore=params.has('explore');
      arrive(flight,id==='station'?'dock':explore?'land':'moon');
      if (id==='station' && params.has('deck')) observe(flight,params.get('deck')==='moon'?'moon':'home');
      if (explore) stepOutside(flight,params.get('explore'));
      return {id:'planet',flight};
    }
    return {id:'planet'};
  });
  const globe=shot.id==='planet';
  const flight=shot.flight;
  useLayoutEffect(()=>{
    if (!flight) return;
    flight.onWalkChange=()=>setShot(current=>current.flight===flight ? {...current} : current);
    return ()=>{delete flight.onWalkChange;};
  },[flight]);
  const place=shot.destination ?? shot.id;
  // A direct preview link plays once. The normal map waits for the button.
  const [preview] = useState(() => {
    const id = new URLSearchParams(location.search).get('walk');
    return Object.hasOwn(trips,id) ? id : null;
  });
  const journey = useRef(loop ?? (preview ? makeTrip(preview,window.matchMedia('(prefers-reduced-motion: reduce)').matches) : null));
  const [stage, setStage] = useState(preview ? 'Getting ready…' : null);
  const [destination, setDestination] = useState(preview);
  const [arrived, setArrived] = useState(false);
  const trip = trips[destination];
  const [playback, setPlayback] = useState(loop?'playing':'loading');
  const [rate, setRate] = useState(1);
  const [follow, setFollow] = useState(true);
  const walking = stage !== null || !!loop;
  const manual=loop?.manual;
  const audio=useStreetAudio(settings,update,night,visible && !pov,walking && !arrived && playback==='playing',loop,flight?.walk);
  useLayoutEffect(()=>{
    if (!flight) return;
    flight.onFootstep=audio.step;
    flight.onGesture=audio.onGesture;
    return ()=>{delete flight.onFootstep;delete flight.onGesture;};
  },[flight,audio.step,audio.onGesture]);
  const tracking = walking && follow;
  const streetScale=!globe || tracking;
  const atHome = !walking && shot.id==='home';
  const continuous = atHome || (walking && playback === 'playing');
  const resetView = ()=>manual || flight ? orbit.current?.reset() : setShot({id:globe?'planet':walking?'street':place});
  const focusMarker = ()=>{
    if (loop) { setLoop(null); journey.current=null; }
    if (walking) setFollow(false);
    update({marker:true});
    setShot({id:globe || walking?'street':place,focus:[settings.x,settings.y,settings.z]});
    setPanel(null);
  };
  const beginLoop = run => {
    journey.current=run;
    setLoop(run);
    setPanel(null);
    setShot({id:'planet'});
    setPlayback('playing');
    setFollow(true);
    setRate(1);
    setArrived(false);
    return run;
  };
  const walkLoop = ()=>beginLoop({distance:0,direction:1,paused:false,rate:1,follow:true});
  const visitMarina=()=>beginLoop(landAt(freeWalk(0,1,place),undefined,true));
  const visitShuttle=()=>{
    loop?.keys.clear();
    journey.current=null;
    setLoop(null);
    setPanel(null);
    setShot({id:'planet',flight:createFlight(manual ? loop : null),returnTo:place});
  };
  const aimSky=id=>{
    const run=aimAt(light,id,manual ? loop : null,place);
    if (!manual) beginLoop(run);
    setPanel(null);
    run.invalidate?.();
  };
  const walkFreely = ()=>{
    const run=freeWalk(loop?.distance ?? addresses[place] ?? 0,loop?.direction,place);
    if (!loop && (place==='gym' || place==='office')) run.z=18.82;
    return beginLoop(run);
  };
  useWalkKeys(journey,ready && revealed && visible && !panel && !table && !pov && !flight &&
    (globe || (!walking && place==='street')),walkFreely,audio.onGesture,visitShuttle);
  const start = id => {
    journey.current = makeTrip(id);
    setDestination(id);
    setArrived(false);
    setShot({id:'street'});
    setPanel(null);
    setFollow(true);
    setStage('Getting ready…');
    setPlayback('loading');
    setRate(1);
  };
  const updateStage = (label, finished, atStation) => {
    setStage(label);
    setArrived(atStation);
    setPlayback(finished ? 'ended' : journey.current.paused ? 'paused' : 'playing');
  };
  const seek = (elapsed, paused) => {
    const run = journey.current;
    Object.assign(run, { elapsed, paused, seek: true });
    setPlayback(elapsed >= trip.duration ? 'ended' : paused ? 'paused' : 'playing');
    run.invalidate();
  };
  const route=globe || place==='street'?[]:streetRoute(place);
  const routing=shot.id==='route';
  const select=id=>{
    setLoop(null);
    journey.current = null;
    if (preview && location.search.includes('walk=')) {
      const url = new URL(location.href);
      url.searchParams.delete('walk');
      if (url.search === '?street=') url.search = '?street';
      history.replaceState(history.state, '', url);
    }
    setStage(null);
    setPanel(null);
    setShot({id});
  };
  const leaveFlight=()=>flight.previous ? beginLoop(flight.previous) : select(shot.returnTo ?? 'planet');
  useEffect(()=>{
    const escape=e=>{
      if(e.key!=='Escape' || e.defaultPrevented || pov) return;
      if (flight && e.repeat) return;
      if (inspector.current?.dismiss()) return;
      if(table) { setShot({id:'home'}); return; }
      if(panel) setPanel(null);
      else if(flight?.walk) returnToShuttle(flight);
      else if(flight?.observing) observe(flight,null);
      else if(flight) leaveFlight();
      else select(loop?.returnTo ?? (globe?'planet':'street'));
    };
    window.addEventListener('keydown',escape);
    return ()=>window.removeEventListener('keydown',escape);
  },[panel,table,pov,globe,loop,flight]);
  return <>
  <main className={'street-scene'+(night?' after-dark':'')+(globe?' planet-mode':'')}
    onPointerDownCapture={audio.onGesture} onClickCapture={event=>{
      audio.onGesture(event);
      // Keep Space available to climb after a pointer click on zoom/reset.
      // Tab-focused buttons keep their normal keyboard activation.
      if (flight && event.detail>0) event.target.closest('button')?.blur();
    }} onKeyDownCapture={audio.onGesture}>
    <Canvas orthographic frameloop={!visible || pov?'never':atHome?'always':'demand'}
      shadows dpr={[1,quality.dpr]} onCreated={({raycaster})=>raycaster.layers.set(1)}
      style={{pointerEvents:tracking && !loop?'none':'auto', touchAction:'none'}}
      camera={{position:[-30,45,67],near:.1,far:240,zoom:14}}>
      <HousePaletteContext.Provider value={HOUSE_PALETTES[paletteId]}>
        <PlacementContext.Provider value={offsets}>
          <TableReplayContext.Provider value={setTable}>
            {globe ? <PlanetCamera light={light} night={night} perspective={settings.planetPerspective} shot={shot} run={loop} follow={follow} controls={orbit}/> :
              atHome ? <HomeCamera shot={shot} pan={pan} modelRef={modelRef}/> :
              !tracking && <Rig shot={shot} pan={pan} modelRef={modelRef} tripId={walking ? destination : null}/>}
            <group name="Street 19" ref={modelRef}>
              <Block street={streetScale} night={night} daylight={light.day} onReady={onReady}/>
              <Waterfront street={streetScale} run={loop} night={night} flight={flight} walk={flight?.walk}/>
              <Buildings loop={loop} street={streetScale} night={night} onReady={onReady} showRoof={settings.showRoof}
                mail={ready && light.mail} newspaper={ready && light.newspaper}/>
              <AssetBoundary id="the walk to work" onReady={onReady}>
                {loop ? <PlanetWalk run={loop} ready={ready} revealed={revealed} night={night} onStep={audio.step}/> :
                <WalkToWork street={streetScale} journey={journey} onStage={updateStage} onStep={audio.step}
                  night={night} follow={follow} walking={walking} ready={ready} revealed={revealed}/>}
              </AssetBoundary>
            </group>
          </TableReplayContext.Provider>
        </PlacementContext.Provider>
      </HousePaletteContext.Provider>
      <Light place={place} street={streetScale} light={light} shadowSize={quality.shadowSize} modelRef={modelRef} ready={ready}
        paletteId={paletteId} offsets={offsets} showRoof={settings.showRoof} journey={journey} atHome={atHome}/>
      <PlanetTransition globe={globe} active={!flight && !walking && (globe || place==='street')}/>
      <StreetDetail loop={loop} modelRef={modelRef} ready={ready}/>
      {ready && !revealed && <FirstStreetFrame opening={opening} onReveal={setRevealed}/>}
      {!walking && !atHome && !flight && <Destinations select={select} current={shot.id}/>}
      {!walking && routing && <Route points={route}/>}
      {settings.showGrid && <gridHelper args={[36,36,0x385648,0x9ca294]} position={[8.5,pavementY+.04,13]}/>}
      {settings.marker && <CoordinateExplorer previewPosition={settings} placedMarkers={[]}/>}
      <PlanetSky light={light} ground={streetScale} run={tracking ? loop : null} flight={flight} weather={settings.weather}
        inspector={inspector} modelRef={modelRef}/>
      <StreetAtmosphere loop={loop} street={streetScale} weather={settings.weather} night={night}/>
      {open && ready && visible && <SceneMetrics key={[night,shot.id,tracking,playback,quality.shadowSize].join('/')}
        continuous={continuous} onSample={setMetrics}/>}
      {/* Allow normal display jitter around 60 Hz. An idle or weather-only
          demand canvas intentionally runs at a much lower rate. */}
      {settings.performanceMode==='Auto' && ready && visible && continuous &&
        <AdaptiveQuality minimumFps={57} onDecline={lowerAutoQuality}/>}
      <PostProcessing bloomEnabled={quality.bloom && settings.bloom} bloomIntensity={settings.bloomIntensity}
        ssaoEnabled={quality.ssao && settings.ssao} ssaoIntensity={settings.ssaoIntensity}/>
    </Canvas>
    {!table && <>
    {!open && (globe || atHome) && <StarInfo inspector={inspector}/>}
    <header className={loop || flight?'loop-heading':undefined}>
      <h1>{flight?.walk ? (flight.walk.area==='moon'?'Moon':'Meridian') : flight?'Kestrel 19':'Street 19'}</h1>
      <p className="seattle-time"><time dateTime={light.local.date+'T'+light.local.time}>
        {settings.clock==='real' ? 'Seattle' : 'Preview'} · {light.local.time} {light.local.zone}
      </time></p>
      {flight ? <p ref={element=>{flight.readout=element;}}>{flight.phase}</p> :
      loop ? <p ref={element=>{loop.readout=element;}}>{'0 / '+Math.round(lapLength)+' m'}</p> :
      <p aria-live="polite">{globe ? 'Little planet' : stage ?? (place==='street'?'Neighborhood':places[place].label)}</p>}
      {flight && <p className="walk-next" ref={el=>{flight.telemetry=el;}}/>}
      {manual && <p className="walk-next" ref={element=>{loop.nextStop=element;}}/>}
      {manual && <p className="sky-bearing" ref={element=>{loop.bearing=element;}}/>}
    </header>
    <aside className={walking?'walking':undefined}>
      {walking && !manual && <button className="street-camera" onClick={()=>{
        if (panel==='arrange') setPanel(null);
        if (loop) loop.follow=!follow;
        setFollow(!follow);
      }}>
        <Icon id={follow?(loop?'planet':'street'):'walk'}/>{follow?(loop?'Planet view':'Street view'):'Follow'}
      </button>}
      <button className="street-sound" aria-label={audio.label} title={audio.label} onClick={audio.toggle}>
        <Icon id={audio.playing?'sound':'muted'}/>
      </button>
      <button onClick={()=>update({clock:night?'14:00':'00:00',date:light.local.date})} aria-label={night?'Switch to day':'Switch to night'}><Icon id={night?'day':'night'}/></button>
      <button className="street-camera" aria-expanded={open} aria-controls="street-controls" onClick={()=>setPanel(open?null:'settings')}>
        <Icon id="controls"/>Controls
      </button>
    </aside>
    {open && <StreetControls {...controls} globe={globe && !tracking && !flight} paletteId={paletteId} setPaletteId={setPaletteId}
      onAim={!flight && ((manual && !loop.boat.route) || (!walking && (globe || place==='street'))) ? aimSky : null}
      onClose={()=>setPanel(null)} onFocus={focusMarker}/>}
    {globe && !open && <div className="planet-zoom">
      <button aria-label="Zoom in" onClick={()=>orbit.current?.zoom(.70)}><Icon id="plus"/></button>
      <button aria-label="Zoom out" onClick={()=>orbit.current?.zoom(1/.70)}><Icon id="minus"/></button>
      <button aria-label="Reset view" onClick={resetView}><Icon id="reset"/></button>
    </div>}
    <footer>
      {!tracking && !globe && <div className="street-camera-bar">
        <CameraBar mode={mode} onMode={setMode} edits={edits} onChange={setEdits} onReset={resetView}
          arranging={panel==='arrange'} onArrange={show=>setPanel(show?'arrange':null)}/>
      </div>}
      {flight ? <FlightControls flight={flight} onExit={leaveFlight} enabled={ready && visible && revealed && !panel}/> :
      manual ? <WalkPad run={loop} onExit={()=>select(loop.returnTo)} onShuttle={visitShuttle}/> : loop ?
      <section className="street-playback planet-playback" aria-label="Walk around the planet">
        <button className="walk-primary" onClick={()=>{
          loop.paused=!loop.paused;
          setPlayback(loop.paused?'paused':'playing');
          loop.invalidate?.();
        }}>
          <Icon id={playback==='playing'?'pause':'play'}/>{playback==='playing'?'Pause':'Resume'}
        </button>
        <input type="range" min="0" max={lapLength} step="any" defaultValue="0"
          aria-label="Distance around planet" ref={element=>{loop.slider=element;}}
          onChange={event=>{
            loop.distance=event.target.valueAsNumber;
            loop.seek=true;
            loop.invalidate?.();
          }}/>
        <button aria-label="Walking playback speed" onClick={()=>{
          loop.rate=rate===8?1:rate*2;
          setRate(loop.rate);
        }}>{rate}×</button>
        <button aria-label="Reverse direction" title="Reverse direction" onClick={()=>{
          loop.direction*=-1;
          loop.invalidate?.();
        }}><Icon id="reverse"/></button>
        <button aria-label="Back to planet" onClick={()=>select('planet')}><Icon id="close"/></button>
      </section>
      : walking ?
      <section className="street-playback" aria-label={activities[destination].label}>
        {playback === 'loading' ? <span>Preparing the walk…</span> : <>
          <button className="walk-primary" onClick={() => seek(playback === 'ended' ? 0 : journey.current.elapsed, playback === 'playing')}>
            <Icon id={playback === 'playing' ? 'pause' : playback === 'ended' ? 'reset' : 'play'}/>
            {playback === 'playing' ? 'Pause' : playback === 'ended' ? 'Replay' : 'Resume'}
          </button>
          <input type="range" min="0" max={trip.duration} step="any" defaultValue="0"
            aria-label="Walk progress" ref={element => {if (journey.current) journey.current.slider = element;}}
            onChange={event => seek(event.target.valueAsNumber, true)}/>
          {playback === 'ended' ? <button onClick={()=>select(destination)}>Explore {activities[destination].place}</button> :
            <button aria-label="Walking playback speed" onClick={() => {
              journey.current.rate = rate === 8 ? 1 : rate*2;
              setRate(journey.current.rate);
            }}>{rate}×</button>}
          {!arrived && <button className="skip-walk" onClick={()=>{setFollow(true);seek(trip.arrival,false)}}>
            <Icon id="skip"/>Skip walk
          </button>}
          {arrived && <button className="skip-walk" onClick={()=>seek(trip.arrival,false)} aria-label="Replay activity">
            <Icon id="reset"/>Activity
          </button>}
        </>}
        <button aria-label="Back to street" onClick={() => select('street')}><Icon id="close"/></button>
      </section>
      : <>
      {route.length>0 && <section>
        <button onClick={()=>setShot(routing ? {id:place} : {id:'route',destination:place})}>
          {routing?'Show building':'Route from home · '+Math.round(routeLength(route))+' m'}</button>
      </section>}
      {globe && <div className="planet-instruction">Select a star · Drag to spin · Scroll to zoom · WASD to walk</div>}
      <div className="street-dock">
      <nav aria-label="Street destinations">
        {Object.entries({planet:'Planet',street:'Street',home:'Home',cafe:'Café',gym:'Gym',office:'Office'}).map(([id,label])=>
          <button key={id} aria-pressed={place===id} onClick={()=>select(id)}><Icon id={id}/>{label}</button>)}
        <button onClick={visitMarina}><Icon id="marina"/>Marina</button>
        <button onClick={visitShuttle}><Icon id="shuttle"/>Shuttle</button>
      </nav>
      <nav className="street-activities" aria-label="Resident activities">
        <button className="walk-primary" onClick={walkFreely} title="Walk with WASD">Free walk</button>
        <button className="walk-primary" onClick={walkLoop}><Icon id="walk"/>Walk loop</button>
        {Object.entries(activities).map(([id,{label}])=>
          <button className="walk-primary" key={id} onClick={()=>start(id)}>
            <Icon id={id==='office'?'walk':id}/>{label}
          </button>)}
      </nav>
      </div>
      </>}
    </footer>
    </>}
  </main>
  {pov && <GoalPOV replay={pov} onClose={()=>setPov(null)}/>}
  {table && <TableControls table={table} setPov={setPov} onReset={resetView}/>}
  </>;
}
