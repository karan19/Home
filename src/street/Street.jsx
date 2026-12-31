import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three';
import { useHouseDesign } from '../hooks/useHouseDesign';
import { usePageVisible } from '../hooks/usePageVisible';
import { HOUSE_PALETTES, HousePaletteContext } from '../context/HousePalette';
import { PlacementContext } from '../components/Placement';
import { AssetRevision } from '../components/AssetBoundary';
import { TableReplayContext } from '../components/loft/TableReplayContext';
import TableControls from '../components/ui/TableControls';
import GoalPOV from '../components/stadium/GoalPOV';
import CameraBar from '../components/ui/CameraBar';
import SceneMetrics from '../components/SceneMetrics';
import { approachingHome, surfaceVisibility } from './earthDetail.js';
import StreetResolution from './StreetResolution';
import StreetReflections from './StreetReflections';
import CoordinateExplorer from '../components/CoordinateExplorer';
import HomeCamera from './HomeCamera';
import { facadeView } from './facadeView.js';
import StreetAtmosphere from './StreetAtmosphere';
import StreetControls from './StreetControls';
import useStreetControls from './useStreetControls';
import useStreetAudio from './useStreetAudio';
import { CameraControls, CameraControlsImpl, Line } from '@react-three/drei';
import DriveInstruments from './DriveInstruments';
import PlanetCamera from './PlanetCamera';
import { leaveDesk, startLab } from './labWork.js';
import { freeWalk, startDrive } from './freeWalk';
import { carForPlace, createCars, requestExit } from './driving.js';
import { startSwim } from './swimming.js';
import Waterfront from './Waterfront.jsx';
import { housePosition, houseScale, islandFloors } from './beachPlan';
import { island, launchIsland, marina, landAt } from './waterfront';
import { useWalkKeys, WalkPad } from './FreeWalkControls';
import PlanetSky from './PlanetSky';
import { StarInfo } from './StarInfo';
import { createFlight, flightScene } from './shuttleFlight';
import { arrive, observe } from './spaceFlight';
import { returnToShuttle, stepOutside } from './spaceWalk';
import FlightControls from './FlightControls';
import MissionMap from './MissionMap';
import { retainSurfaces } from '../shared/surfaceLibrary.js';
import { skyView } from './seattleSky';
import PlanetTransition from './PlanetTransition';
import { lapLength } from './planet';
import { addresses, streetRoute } from './addresses';
import { streetArc } from './streetScale';
import { buildingLots, tripMatrix } from './buildingLots';
import { activities, streetTrips as trips } from './activities';
import { streetMaterials } from './localLights';
import { openFronts, shopfronts } from './shopfronts.js';
import { joinWalk, nearEntrance } from './entryWalk.js';
import StreetDetail from './StreetDetail';
import StreetShadows from './StreetShadows';
import { scenes } from '../shared/scenes';
import { places, pavementY, roomCenter, routeLength } from './plan';
import './street.css';
import './driving.css';

const EarthPlaces=React.lazy(()=>import('./EarthPlaces.jsx'));
const PostProcessing=React.lazy(()=>import('../components/PostProcessing.jsx'));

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
  lab:'M5 5h14v14H5zM9 9h6v6H9zM9 5V2m6 3V2M9 22v-3m6 3v-3M5 9H2m3 6H2m20-6h-3m3 6h-3',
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

function ExteriorRig(props) {
  const get=useThree(s=>s.get),set=useThree(s=>s.set);
  const [camera]=useState(()=>new PerspectiveCamera(48,1,.04,370));
  useLayoutEffect(()=>{
    const previous=get().camera;
    set({camera});
    return ()=>set({camera:previous});
  },[get,set,camera]);
  return <StreetRig {...props} perspective={camera}/>;
}

function StreetRig({ shot, pan, modelRef, tripId, perspective }) {
  const ref = useRef(), previousView = useRef(null);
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
        if(perspective) ref.current.dollyTo(4,true);
        else ref.current.zoomTo(Math.min(300,Math.min(width,height)/4),true);
      }
    };
    canvas.addEventListener('dblclick',inspect);
    return ()=>canvas.removeEventListener('dblclick',inspect);
  },[canvas,modelRef,width,height,perspective]);
  useLayoutEffect(()=>{
    const { ROTATE, TRUCK, TOUCH_ROTATE, TOUCH_TRUCK } = CameraControlsImpl.ACTION;
    ref.current.mouseButtons.left = pan ? TRUCK : ROTATE;
    ref.current.mouseButtons.right = pan ? ROTATE : TRUCK;
    ref.current.touches.one = pan ? TOUCH_TRUCK : TOUCH_ROTATE;
  }, [pan]);
  useLayoutEffect(()=>{
    // Looking along the road on tall screens keeps both sidewalks in view.
    const along = shot.id === 'street' && width < height;
    // Cross-block interpolation would sweep through walls and trees,
    // particularly between the opposing storefronts. Ease local moves.
    const smooth = previousView.current!==null && (!perspective || previousView.current===shot.id)
      && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    previousView.current=shot.id;
    if(perspective) {
      const {eye,target,up,fov,offset}=facadeView(shot.id,width,height);
      perspective.up.copy(up);
      perspective.fov=fov;
      perspective.setViewOffset(width,height,0,offset,width,height);
      ref.current.updateCameraUp();
      if(shot.focus) {
        eye.sub(target).setLength(4);
        target.fromArray(shot.focus);
        eye.add(target);
      }
      ref.current.setLookAt(...eye.toArray(),...target.toArray(),smooth);
      return;
    }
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
  },[shot,width,height,routeTo,perspective]);
  return <CameraControls ref={ref} camera={perspective} minDistance={.37} maxDistance={perspective?85:Infinity} minZoom={routeTo ? 1 : Math.max(2,Math.min(width,height)/85)} maxZoom={300} maxPolarAngle={Math.PI*.48}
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

function EarthDetail({flight,modelRef,ready,loadGround,requestGround,revision}) {
  const [layers]=useState(surfaceVisibility);
  const far=useRef(false), requested=useRef(false), scanned=useRef(-1);
  useLayoutEffect(()=>{
    far.current=false;
    return ()=>layers.restore();
  },[flight,layers,ready,loadGround]);
  useFrame(()=>{
    if(!loadGround && !requested.current && approachingHome(flight)) {
      requested.current=true;
      React.startTransition(()=>requestGround(true));
    }
    const distant=!!flight?.orbitOnly;
    if(!modelRef.current || (far.current===distant && scanned.current===revision.current)) return;
    scanned.current=revision.current;
    far.current=distant;
    if(distant) layers.mute(modelRef.current);
    else layers.restore();
  },-.65);
  return null;
}

function Light({ street, place, light, shadowSize, modelRef, ready, paletteId, offsets, showRoof, cutaway, journey, atHome, loadGround, flight, revision }) {
  const invalidate=useThree(s=>s.invalidate);
  useEffect(()=>retainSurfaces(invalidate),[invalidate]);
  const target=useRef(), sun=useRef();
  const gl=useThree(s=>s.gl);
  const [surfaces] = useState(()=>streetMaterials(Math.min(8,gl.capabilities.getMaxAnisotropy())));
  const scanned=useRef(-1);
  useLayoutEffect(()=>surfaces.setLanterns(street,light.night),[surfaces,street,light.night]);
  // Suspense can attach a furnished room before the other models finish.
  // Install its local light shader before the renderer compiles the surface.
  useFrame(() => {
    if (scanned.current===revision.current || !modelRef.current) return;
    surfaces.update(modelRef.current);
    scanned.current=revision.current;
  });
  useLayoutEffect(() => {
    if (!modelRef.current) return;
    surfaces.update(modelRef.current);
    scanned.current=revision.current;
  }, [surfaces, modelRef, ready, loadGround, revision, light.night, light.mail, light.newspaper, paletteId, street]);
  useFrame(()=>surfaces.headlights.update(journey.current,light.night));
  useFrame(()=>surfaces.shadow.render(gl,street,ready && light.night && !flight && journey.current?.motion && !journey.current.motion.driving));
  useLayoutEffect(() => () => surfaces.dispose(), [surfaces]);
  useLayoutEffect(()=>{sun.current.target=target.current;},[shadowSize]);
  return <>
    <StreetReflections day={light.day}/>
    <StreetShadows street={street} place={place} sun={sun} modelRef={modelRef} ready={ready} light={light}
      showRoof={showRoof} cutaway={cutaway} offsets={offsets} journey={journey} atHome={atHome} flight={flight}/>
    <hemisphereLight color={light.sky} groundColor={light.night?'#98aad2':'#f5e5d7'} intensity={light.ambient*(.97-.16*light.day)}/>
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
function FirstStreetFrame({opening, onReveal, orbit}) {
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
    if(orbit) {
      const total=2+(orbit.lunarExpected||1)+(orbit.walk?1:0)+(orbit.saturn?1:0);
      const completed=(orbit.earthAssets||0)+(orbit.lunarAssets||0)+(orbit.walk?.modelReady?1:0)+(orbit.saturn?.loaded?1:0);
      opening.update(Math.round(10+80*completed/total));
      if(!orbit.lunarExpected || completed<total || (orbit.zone==='moon' && !orbit.lunarGround)) return;
    }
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
  const { settings,update,light,quality,modelRef,onReady,ready,lowerAutoQuality,metrics,setMetrics }=controls;
  const [revealed,setRevealed] = useState(()=>!opening || opening.closed);
  useEffect(()=>{ opening?.update(controls.loadingPercent); },[opening,controls.loadingPercent]);
  const { night }=light;
  const orbit=useRef();
  const inspector=useRef();
  const [storefront]=useState(()=>{
    const params=new URLSearchParams(location.search), id=params.get('view');
    return params.has('outside') && !params.has('walk') && (id==='home' || Object.hasOwn(shopfronts,id)) ? id : null;
  });
  const [cars]=useState(createCars);
  const [metric,setMetric]=useState(false);
  const [loop,setLoop]=useState(()=>{
    const params=new URLSearchParams(location.search);
    const id=params.get('sky');
    // A street-level view from the far end of each marked crossing.
    if(storefront) {
      if (storefront==='home') return Object.assign(freeWalk(0,1,'home'),{storefront,z:18.84,yaw:-Math.PI/2,pitch:-.184});
      const opposite=storefront==='cafe';
      return Object.assign(freeWalk(addresses[storefront],1,storefront),{
        storefront,z:opposite?18.84:9.15,yaw:(opposite?-1:1)*Math.PI/2,pitch:0,
      });
    }
    if(params.get('view')==='lab' && !params.has('walk')) return startLab(freeWalk(),params.get('room'));
    if(params.get('view')==='drive' && !params.has('walk')) {
      const model=params.get('car');
      const car=model==='home' ? cars.at(-1) : model==='carrera' ? cars[2] : cars[0];
      return startDrive(cars,car,'planet',params.has('outside'));
    }
    if(params.get('view')==='lamps' && !params.has('walk')) {
      // Stand at the curb for a direct size comparison with the walker.
      if(params.has('outside')) return Object.assign(freeWalk(-3.48),{z:9.69,yaw:-2.23,pitch:.135,boom:4.85});
      // Eye level at the home crossing, looking past the first lantern.
      return Object.assign(freeWalk(.15),{z:13.55,yaw:-2.79,pitch:-.105});
    }
    if(params.get('view')==='swim' && !params.has('walk')) {
      return startSwim(landAt(freeWalk(),island),params.has('dive'));
    }
    if(params.get('view')==='beach' && !params.has('walk')) {
      const run=landAt(freeWalk(),island);
      const room=params.get('room');
      // Room links start at reachable eye positions on the same walkable
      // plan as the stairs. The terrace faces the sea, the scope faces the marina.
      const views={
        suite:[.19,3.13,.927,.294,1], terrace:[.18,-.09,-Math.PI/2,.158,1],
        scope:[.105,1.738,-2.409,.31,1], living:[-.18,.54,1.102,.308,0],
      };
      const inside=Object.hasOwn(views,room);
      const [x,z,yaw,pitch,floor]=inside?views[room]:[0,-6.35,Math.PI/2,.17,0];
      return Object.assign(run,{distance:island.x+housePosition[0]+x*houseScale,
        z:island.z+housePosition[2]+z*houseScale,elevation:inside?islandFloors[floor]:.38,
        pitch,boom:inside?.19:5.19,yaw});
    }
    const port=[island,launchIsland,marina].find(p=>p.id===params.get('view'));
    if (port && !params.has('walk') && !params.has('debug')) {
      return landAt(freeWalk(),port,port===marina);
    }
    if (params.has('walk') || params.has('debug') || params.has('view')) return null;
    if (!['sun','moon','polaris'].includes(id) || light[id].altitude<0) return null;
    if (id==='polaris' && light.sun.altitude> -6) return null;
    return aimAt(light,id);
  });
  // The fleet lives for the whole open world. Only entering and leaving
  // changes the rendered batches. Driving itself never sets React state.
  const [drive,setDrive]=useState(()=>loop?.drive);
  useLayoutEffect(()=>{
    if(!loop?.manual) { setDrive(null); return; }
    loop.cars=cars;
    loop.onDrive=setDrive;
    setDrive(loop.drive);
    return ()=>{delete loop.onDrive;};
  },[loop,cars]);
  const [shot,setShot]=useState(()=>{
    const params=new URLSearchParams(location.search);
    const id=params.get('view');
    if (storefront) return {id:'planet'};
    if (['home','gym','office','cafe'].includes(id)) return {id};
    if (params.has('walk') || params.has('debug') || id==='street') return {id:'street'};
    if (id==='shuttle') return {id:'planet',flight:createFlight(null,params.has('cockpit'))};
    if (id==='saturn') {
      const flight=createFlight(null,params.has('cockpit'));
      flight.epoch=light.instant;
      arrive(flight,params.has('rings')?'rings':'saturn');
      return {id:'planet',flight};
    }
    if (id==='station'||id==='moon') {
      const flight=createFlight(null,params.has('cockpit'));
      const explore=params.has('explore');
      const approach=params.has('approach') && !explore && !params.has('deck');
      arrive(flight,id==='station' ? (approach?'station':'dock') : explore?'land':'moon');
      if (id==='station' && params.has('deck')) observe(flight,params.get('deck')==='moon'?'moon':'home');
      if (explore) stepOutside(flight,params.get('explore'));
      return {id:'planet',flight};
    }
    return {id:'planet'};
  });
  const globe=shot.id==='planet';
  const flight=shot.flight;
  const [orbitalStart]=useState(()=>!!flight && flight.zone!=='home');
  const [loadGround,setLoadGround]=useState(!orbitalStart);
  const revision=useRef(0);
  const inOrbit=!!flight && orbitalStart;
  const usable=ready || inOrbit;
  const canvasRatio=useRef(Math.min(window.devicePixelRatio||1,quality.dpr));
  useLayoutEffect(()=>{if(flight) flight.epoch=light.instant;},[flight,light.instant]);
  useLayoutEffect(()=>{
    if (!flight) return;
    flight.onSceneChange=()=>setShot(current=>current.flight===flight ? {...current} : current);
    return ()=>{delete flight.onSceneChange;};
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
  const entry=journey.current?.entry;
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
  const atShop=!walking && Object.hasOwn(shopfronts,shot.id);
  const [interiors,setInteriors]=useState(()=>new URLSearchParams(location.search).has('inside')?{[shot.id]:true}:{});
  const inside=interiors[shot.id] || panel==='arrange' || (atHome && !settings.showRoof);
  const shopExterior=atShop && !inside && settings.showFronts;
  const cutaway=atHome && inside && settings.showFronts ? 'home' :
    openFronts(settings.showFronts,shopExterior ? 'street' : place,walking && !loop ? destination : null);
  // Free walk sleeps between inputs. A still frame can be seconds old
  // when the next pan starts, even while the play button is active.
  const playingActivity = walking && !manual && playback === 'playing';
  const continuous = atHome || playingActivity;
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
    setStage(null);
    setDestination(null);
    setPanel(null);
    setShot({id:'planet'});
    setPlayback('playing');
    setFollow(true);
    setRate(1);
    setArrived(false);
    return run;
  };
  const driveHere=()=>beginLoop(startDrive(cars,carForPlace(cars,place),place));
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
    if (!loop && Object.hasOwn(addresses,place)) {
      const south=place==='gym' || place==='office';
      if (south) run.z=18.82;
      run.yaw=south?Math.PI/2:-Math.PI/2;
      run.pitch=.19;
    }
    return beginLoop(run);
  };
  const start = (id,arrival=null) => {
    journey.current = makeTrip(id);
    if(arrival) {
      journey.current.entry=arrival;
      journey.current.elapsed=arrival.time;
      setLoop(null);
    }
    setDestination(id);
    setArrived(false);
    setShot({id:'street'});
    setPanel(null);
    setFollow(true);
    setStage('Getting ready…');
    setPlayback('loading');
    setRate(1);
  };
  const visit = id => {
    if(!loop || nearEntrance(loop)!==id) return;
    loop.keys.clear();
    start(id,joinWalk(trips[id],loop));
  };
  useWalkKeys(journey,ready && revealed && visible && !panel && !table && !pov && !flight &&
    (globe || (!walking && (place==='street' || Object.hasOwn(addresses,place)))),walkFreely,audio.onGesture,visitShuttle,visit);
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
      if ((flight || loop?.manual) && e.repeat) return;
      if (inspector.current?.dismiss()) return;
      if(table) { setShot({id:'home'}); return; }
      if(panel) setPanel(null);
      else if(loop?.lab?.seat) leaveDesk(loop);
      else if(loop?.drive) requestExit(loop);
      else if(entry) beginLoop(entry.walk);
      else if(flight?.walk) returnToShuttle(flight);
      else if(flight?.observing) observe(flight,null);
      else if(flight) leaveFlight();
      else select(loop?.returnTo ?? (globe?'planet':'street'));
    };
    window.addEventListener('keydown',escape);
    return ()=>window.removeEventListener('keydown',escape);
  },[panel,table,pov,globe,loop,flight,entry]);
  return <>
  <main className={'street-scene'+(night?' after-dark':'')+(globe?' planet-mode':'')}
    onPointerDownCapture={audio.onGesture} onClickCapture={event=>{
      audio.onGesture(event);
      // Keep Space available to climb after a pointer click on zoom/reset.
      // Tab-focused buttons keep their normal keyboard activation.
      if ((flight || manual) && event.detail>0) event.target.closest('button')?.blur();
    }} onKeyDownCapture={audio.onGesture}>
    <Canvas orthographic frameloop={!visible || pov?'never':atHome?'always':'demand'}
      shadows dpr={canvasRatio.current} onCreated={({raycaster})=>raycaster.layers.set(1)}
      style={{pointerEvents:tracking && !loop?'none':'auto', touchAction:'none'}}
      camera={{position:[-30,45,67],near:.1,far:240,zoom:14}}>
      <HousePaletteContext.Provider value={HOUSE_PALETTES[paletteId]}>
        <PlacementContext.Provider value={offsets}>
          <TableReplayContext.Provider value={setTable}>
            {globe ? <PlanetCamera light={light} night={night} perspective={settings.planetPerspective} shot={shot} run={loop} follow={follow} controls={orbit}/> :
              atHome ? <HomeCamera shot={shot} pan={pan} modelRef={modelRef}/> :
              shopExterior ? <ExteriorRig shot={shot} pan={pan} modelRef={modelRef}/> :
              !tracking && <Rig shot={shot} pan={pan} modelRef={modelRef} tripId={walking ? destination : null}/>}
            {/* Let Suspense commit every model behind the opening screen.
                This avoids compiling a fresh set of shaders on each light-count change. */}
            <AssetRevision.Provider value={revision}>
            <group name="Street 19" ref={modelRef} visible={usable || revealed}>
              <Waterfront street={streetScale} run={loop} night={night} {...flightScene(flight)}
                loadGround={loadGround} onReady={onReady}/>
              {loadGround && <React.Suspense fallback={null}>
                <EarthPlaces cars={cars} drive={loop?.manual?drive:null} street={streetScale} loop={loop} night={night} daylight={light.day} ready={ready}
                  onReady={onReady} showRoof={settings.showRoof} cutaway={cutaway} mail={light.mail} newspaper={light.newspaper}
                  journey={journey} onStage={updateStage} onStep={audio.step} follow={follow} walking={walking} revealed={revealed}/>
              </React.Suspense>}
            </group>
            </AssetRevision.Provider>
          </TableReplayContext.Provider>
        </PlacementContext.Provider>
      </HousePaletteContext.Provider>
      <EarthDetail flight={flight} modelRef={modelRef} ready={ready} loadGround={loadGround} requestGround={setLoadGround} revision={revision}/>
      <Light place={place} street={streetScale} light={light} shadowSize={quality.shadowSize} modelRef={modelRef} ready={ready} flight={flight} loadGround={loadGround} revision={revision}
        paletteId={paletteId} offsets={offsets} showRoof={settings.showRoof} cutaway={cutaway} journey={journey} atHome={atHome}/>
      <PlanetTransition globe={globe} active={!flight && !walking && (globe || place==='street')}/>
      <StreetDetail loop={loop} modelRef={modelRef} ready={ready} flight={flight}/>
      {usable && !revealed && <FirstStreetFrame orbit={inOrbit?flight:null} opening={opening} onReveal={setRevealed}/>}
      {!walking && !atHome && !flight && <Destinations select={select} current={shot.id}/>}
      {!walking && routing && <Route points={route}/>}
      {settings.showGrid && <gridHelper args={[36,36,0x385648,0x9ca294]} position={[8.5,pavementY+.04,13]}/>}
      {settings.marker && <CoordinateExplorer previewPosition={settings} placedMarkers={[]}/>}
      <PlanetSky light={light} ground={streetScale} run={tracking ? loop : null} flight={flight} weather={settings.weather}
        inspector={inspector} modelRef={modelRef}/>
      <StreetAtmosphere loop={loop} street={streetScale} weather={settings.weather} night={night}/>
      {(open || settings.showStats) && usable && visible && revealed && <SceneMetrics key={[night,shot.id,tracking,playback,quality.shadowSize].join('/')}
        count={settings.showStats?45:120} continuous={continuous} onSample={setMetrics}/>}
      <StreetResolution mode={settings.performanceMode} quality={quality} flight={flight} loop={loop}
        walking={walking && !flight} playing={playingActivity}
        canvasRatio={canvasRatio} active={usable && visible && revealed} onDecline={lowerAutoQuality}/>
      {((quality.bloom && settings.bloom) || (quality.ssao && settings.ssao)) &&
        <React.Suspense fallback={null}>
          <PostProcessing bloomEnabled={quality.bloom && settings.bloom} bloomIntensity={settings.bloomIntensity}
            ssaoEnabled={quality.ssao && settings.ssao} ssaoIntensity={settings.ssaoIntensity}/>
        </React.Suspense>}
    </Canvas>
    {orbitalStart && revealed && !ready && !inOrbit && <div className="ground-progress" role="status">
      Preparing the neighborhood · {controls.loadingPercent}%
    </div>}
    {settings.showStats && !table && <output className="street-stats">
      {metrics ? <>{metrics.fps} FPS · {metrics.frameMs} ms · {metrics.calls} draws · {Math.round(metrics.triangles/1000)}k tris · DPR {metrics.dpr}</> : 'Sampling frames…'}
    </output>}
    {!table && <>
    {!open && manual && drive && <DriveInstruments run={loop} drive={drive} metric={metric} setMetric={setMetric}/>}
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
      {inOrbit && revealed && !ready && loadGround && <div className="ground-status">
        Preparing the neighborhood
        <progress aria-label="Neighborhood loaded" value={controls.loadingPercent} max={100}/>
      </div>}
      {flight && !open && <MissionMap flight={flight}/>}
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
      onAim={!flight && ((manual && !drive && !loop.lab?.seat && !loop.boat.route) || (!walking && (globe || place==='street'))) ? aimSky : null}
      onClose={()=>setPanel(null)} onFocus={focusMarker}/>}
    {globe && !open && <div className="planet-zoom">
      <button aria-label="Zoom in" onClick={()=>orbit.current?.zoom(.70)}><Icon id="plus"/></button>
      <button aria-label="Zoom out" onClick={()=>orbit.current?.zoom(1/.70)}><Icon id="minus"/></button>
      <button aria-label="Reset view" onClick={resetView}><Icon id="reset"/></button>
    </div>}
    <footer>
      {!tracking && !globe && <div className="street-camera-bar">
        {(atShop || atHome && settings.showRoof) && settings.showFronts && panel!=='arrange' &&
          <button className="arrange-toggle" onClick={()=>setInteriors(current=>({...current,[shot.id]:!inside}))}>
            {inside?'Exterior':'Inside'}
          </button>}
        <CameraBar mode={mode} onMode={setMode} edits={edits} onChange={setEdits} onReset={resetView}
          arranging={panel==='arrange'} onArrange={show=>setPanel(show?'arrange':null)}/>
      </div>}
      {flight ? <FlightControls flight={flight} onExit={leaveFlight} enabled={usable && visible && revealed && !panel}/> :
      manual ? <WalkPad run={loop} onExit={()=>select(loop.returnTo)} onShuttle={visitShuttle} onVisit={visit}/> : loop ?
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
          <button className="walk-primary" onClick={() => seek(playback === 'ended' ? entry?.time ?? 0 : journey.current.elapsed, playback === 'playing')}>
            <Icon id={playback === 'playing' ? 'pause' : playback === 'ended' ? 'reset' : 'play'}/>
            {playback === 'playing' ? 'Pause' : playback === 'ended' ? 'Replay' : 'Resume'}
          </button>
          <input type="range" min={entry?.time ?? 0} max={trip.duration} step="any" defaultValue={entry?.time ?? 0}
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
        {entry ? <button aria-label="Back to free walk" title="Back to free walk (Esc)" onClick={()=>beginLoop(entry.walk)}><Icon id="close"/></button> :
          <button aria-label="Back to street" onClick={() => select('street')}><Icon id="close"/></button>}
      </section>
      : <>
      {route.length>0 && <section className="street-route">
        <button onClick={()=>setShot(routing ? {id:place} : {id:'route',destination:place})}>
          {routing?'Show building':'Route from home · '+Math.round(routeLength(route))+' m'}</button>
      </section>}
      {globe && <div className="planet-instruction">Select a star · Drag to spin · Scroll to zoom · WASD to walk</div>}
      <div className="street-dock">
      <nav aria-label="Street destinations">
        {Object.entries({planet:'Planet',street:'Street',home:'Home',cafe:'Café',gym:'Gym',office:'Office'}).map(([id,label])=>
          <button key={id} aria-pressed={place===id} onClick={()=>select(id)}><Icon id={id}/>{label}</button>)}
        <button onClick={()=>beginLoop(startLab(freeWalk(0,1,place)))}><Icon id="lab"/>AI lab</button>
        <button onClick={visitMarina}><Icon id="marina"/>Marina</button>
        <button onClick={visitShuttle}><Icon id="shuttle"/>Shuttle</button>
      </nav>
      <nav className="street-activities" aria-label="Resident activities">
        <button className="walk-primary" onClick={walkFreely} title="Walk with WASD">Free walk</button>
        <button className="walk-primary" onClick={driveHere} title="Drive a nearby car">Drive</button>
        <button className="walk-primary" onClick={()=>beginLoop(startSwim(landAt(freeWalk(0,1,place),island)))} title="Swim off the private beach">Swim</button>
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
