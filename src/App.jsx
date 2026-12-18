import {clearwater,beachStops} from './utils/clearwater';
import Clearwater from './components/outside/Clearwater';
import {aspen,aspenStops} from './utils/aspen';
import Aspen from './components/outside/Aspen';
import { WalkCamera, WalkPanel, startWalk } from './components/Walkthrough';
import ReplayButton from './components/stadium/ReplayButton';
import './components/stadium/stadium.css';
import { TableReplayContext } from './components/loft/TableReplayContext';
import Arrange from './components/ui/Arrange';
import { PlacementContext } from './components/Placement';
import { loadLayout, layoutKey, placementOffsets } from './config/furnitureLayout';
import { OVERVIEW } from './config/loft';
import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import Neighborhood from './components/outside/Neighborhood';
import House from './components/House';
import { HOUSE_PALETTES, HousePaletteContext } from './context/HousePalette';
import SceneMetrics from './components/SceneMetrics';
import AdaptiveQuality from './components/AdaptiveQuality';
import { QUALITY, lowerQuality } from './config/renderQuality';
import { usePageVisible } from './hooks/usePageVisible';
import PostProcessing from './components/PostProcessing';
import SceneController from './components/SceneController';
import WeatherSystem from './components/weather/WeatherSystem';
import SceneToolbar from './components/ui/SceneToolbar';
import SettingsPanel from './components/ui/SettingsPanel';
import CoordinateExplorer from './components/CoordinateExplorer';
import LoadingScreen from './components/LoadingScreen';
import { TIME_BASED_CONFIG, getCurrentHour } from './config/timeBasedSettings';
import { cycleHour, previewHour, sunlight } from './config/sunlight';
import Sunlight from './components/Sunlight';

// Configure Draco decoder globally
useGLTF.setDecoderPath('https://www.gstatic.com/draco/v1/decoders/');

const getRandomNightWeather = () => {
  const { options } = TIME_BASED_CONFIG.nightWeather;
  if (!options.length) return 'clear';
  return options[Math.floor(Math.random() * options.length)];
};

function App() {
  const [table, setTable] = useState(null);
  const [edits, setEdits] = useState(loadLayout);
  const offsets = React.useMemo(() => placementOffsets(edits), [edits]);
  useEffect(() => {
    try { localStorage.setItem(layoutKey, JSON.stringify(edits)); }
    catch { /* Storage may be disabled. Layout edits still work in this tab. */ }
  }, [edits]);
  const [navigationMode, setNavigationMode] = useState(clearwater||aspen?'walk':'rotate');
  const walking = navigationMode === 'walk';
  const walkInput = useRef(clearwater ? startWalk(beachStops[0]) : aspen ? startWalk(aspenStops[0]) : null);
  const isDevelopment = import.meta.env.MODE === 'development';
  const showDevTools = isDevelopment && new URLSearchParams(window.location.search).get('debug') === '1';
  const [paletteId, setPaletteId] = useState(() => {
    try {
      const saved = localStorage.getItem('home-palette');
      return Object.hasOwn(HOUSE_PALETTES, saved) ? saved : 'sage';
    } catch { return 'sage'; }
  });
  useEffect(() => {
    try { localStorage.setItem('home-palette', paletteId); } catch { /* Storage can be unavailable. */ }
  }, [paletteId]);
  const controlsRef = useRef(null);
  const modelRef = useRef(null);
  
  const [settings, setSettings] = useState({
    showGrid: showDevTools, // Keep the normal house view free of development helpers
    weather: 'clear',
    enabled: true,
    masterVolume: 0.7,
    ambientVolume: 0.5,
    bloom: true,
    bloomIntensity: 0.2,
    // Screen-space AO introduced speckled patches on bedding and plain walls.
    ssao: false,
    ssaoIntensity: 1.5,
    performanceMode: 'Auto'
  });
  
  const visible = usePageVisible();
  const [autoQuality, setAutoQuality] = useState('High');
  const qualityName = settings.performanceMode === 'Auto' ? autoQuality : settings.performanceMode;
  const quality = QUALITY[qualityName] || QUALITY.High;
  const lowerAutoQuality = useCallback(() => setAutoQuality(lowerQuality), []);
  const [metrics, setMetrics] = useState(null);
  const [polyCount, setPolyCount] = useState(0);
  const [modelReady, setModelReady] = useState(false);
  const [sceneActions, setSceneActions] = useState(null);
  const [exportStatus, setExportStatus] = useState('idle');

  const handleSettingsChange = useCallback((nextSettings) => {
    setSettings(prev => ({ ...prev, ...nextSettings }));
  }, []);

  const handleSceneActionsReady = useCallback((actions) => {
    setSceneActions(actions);
  }, []);

  const handleModelReadyChange = useCallback((ready) => {
    setModelReady(ready);
  }, []);

  const handleToggleGrid = useCallback(() => {
    setSettings(prev => ({ ...prev, showGrid: !prev.showGrid }));
  }, []);

  const exitWalk = useCallback(() => {
    setNavigationMode(mode => mode === 'walk' ? 'rotate' : mode);
  }, []);
  useEffect(() => {
    window.addEventListener('house-view-reset', exitWalk);
    return () => window.removeEventListener('house-view-reset', exitWalk);
  }, [exitWalk]);

  const handleResetCamera = useCallback(() => {
    sceneActions?.resetCamera();
  }, [sceneActions]);

  const handleExportGlb = useCallback(async () => {
    if (!sceneActions || !modelReady || exportStatus === 'exporting') return;

    setExportStatus('exporting');

    try {
      await sceneActions.exportGlb();
      setExportStatus('success');
      window.setTimeout(() => setExportStatus('idle'), 2500);
    } catch (error) {
      console.error('GLB export failed:', error);
      setExportStatus('error');
    }
  }, [exportStatus, sceneActions, modelReady]);

  const time = new URLSearchParams(window.location.search).get('time');
  const cycle = isDevelopment && time === 'cycle';
  const preview = cycle ? cycleHour(0) : previewHour(time);
  const [dayMode, setDayMode] = useState(() => sunlight(preview ?? getCurrentHour(isDevelopment)).day);

  // Auto-update weather at night (random rain/snow)
  useEffect(() => {
    if (preview !== null) return;
    if (!dayMode && TIME_BASED_CONFIG.nightWeather.enabled) {
      // It's night time - set random weather
      setSettings(prev => ({ ...prev, weather: getRandomNightWeather() }));
      
      // Change weather periodically at night
      const interval = setInterval(() => {
        setSettings(prev => ({ ...prev, weather: getRandomNightWeather() }));
      }, TIME_BASED_CONFIG.nightWeather.changeIntervalMinutes * 60 * 1000);
      
      return () => clearInterval(interval);
    } else if (dayMode) {
      // It's day time - clear weather
      setSettings(prev => (
        prev.weather === 'clear' ? prev : { ...prev, weather: 'clear' }
      ));
    }
  }, [dayMode, preview]);

  const showGrid = settings.showGrid !== undefined ? settings.showGrid : showDevTools;


  return (
    <HousePaletteContext.Provider value={HOUSE_PALETTES[paletteId]}>
    <div style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      <TableReplayContext.Provider value={setTable}>
      <Canvas
        shadows="soft"
        dpr={[1, quality.dpr]}
        frameloop={visible ? 'always' : 'never'}
        camera={{
          position: OVERVIEW.position,
          fov: 50,
          near: 0.1,
          far: 1000
        }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          outputColorSpace: THREE.SRGBColorSpace
        }}
      >
        {showDevTools && <SceneMetrics onSample={setMetrics} />}
        {settings.performanceMode === 'Auto' && modelReady && visible && <AdaptiveQuality onDecline={lowerAutoQuality} />}

        <Suspense fallback={null}>
          <PlacementContext.Provider value={offsets}>
          <SceneController
            controlsRef={controlsRef}
            modelRef={modelRef}
            onActionsReady={handleSceneActionsReady}
          />

          {/* Controls */}
          <OrbitControls
            enabled={!walking}
            makeDefault
            ref={controlsRef}
            enableDamping
            dampingFactor={0.05}
            enablePan
            screenSpacePanning
            panSpeed={.8}
            mouseButtons={{ LEFT: navigationMode === 'move' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: navigationMode === 'move' ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN }}
            touches={{ ONE: navigationMode === 'move' ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
            minDistance={0.75}
            maxDistance={50}
            maxPolarAngle={Math.PI / 2}
            target={OVERVIEW.target}
          />

          {walking && modelReady && <WalkCamera input={walkInput} house={modelRef} />}
          <Sunlight follow={(clearwater||aspen) && walking} preview={preview} cycle={cycle && modelReady} shadowSize={quality.shadowSize}
            onDayChange={setDayMode} />

          {/* Grid Helper */}
          {showGrid && <gridHelper args={[20, 20, 0x888888, 0xcccccc]} />}

          <Suspense fallback={null}>
            {clearwater ? <Clearwater preview={preview} dayMode={dayMode}/> : aspen ? <Aspen dayMode={dayMode}/> : <Neighborhood walking={walking} dayMode={dayMode}/>}
          </Suspense>
          {/* House Model */}
          <House
            walking={walking}
            dayMode={dayMode}
            interiorShadows={quality.interiorShadows}
            contactResolution={qualityName === 'Low' ? 384 : 768}
            modelRef={modelRef}
            onModelReadyChange={handleModelReadyChange}
            onPolyCountUpdate={setPolyCount}
          />

          {/* Coordinate Explorer - Shows preview marker at slider position */}
          {showDevTools && (
            <CoordinateExplorer 
              previewPosition={{ 
                x: settings.x || 0, 
                y: settings.y || 0, 
                z: settings.z || 0 
              }}
              placedMarkers={[]}
            />
          )}

          {/* Weather System - Sky, Rain, Snow */}
          <WeatherSystem 
            dayMode={dayMode}
            weather={preview !== null ? 'clear' : settings.weather}
          />

          {/* Spatial Audio System - Ambient sounds (DISABLED - See AUDIO_SETUP_GUIDE.md) */}
          {/* <SpatialAudioSystem 
            dayMode={dayMode}
            enabled={settings.enabled}
          /> */}

          {/* Post-Processing Effects - Bloom & SSAO */}
          <PostProcessing 
            bloomEnabled={settings.bloom && quality.bloom}
            bloomIntensity={settings.bloomIntensity}
            ssaoEnabled={settings.ssao && quality.ssao}
            ssaoIntensity={settings.ssaoIntensity}
          />
          </PlacementContext.Provider>
        </Suspense>
      </Canvas>
      </TableReplayContext.Provider>
      {clearwater && <a href="/clearwater-credits.html" target="_blank" rel="noreferrer" style={{position:'absolute',right:10,top:10,background:'#163c47bd',borderRadius:5,color:'white',font:'11px system-ui',padding:'5px 8px',zIndex:5}}>USGS LiDAR · © OpenStreetMap contributors</a>}
      {aspen && <a href="/aspen-credits.html" target="_blank" rel="noreferrer" style={{position:'absolute',right:10,top:10,background:'#162a27cc',borderRadius:5,color:'white',font:'11px system-ui',padding:'5px 8px',zIndex:5}}>Aspen · City of Aspen GIS / Pitkin County · Terrain credits</a>}
      <LoadingScreen sceneReady={modelReady} />

      {walking ? <WalkPanel input={walkInput} exit={handleResetCamera} /> : table ? <div className="match-controls table-controls" role="group" aria-label="Foosball replay controls">
        <ReplayButton icon={table.ended ? 'again' : table.paused ? 'play' : 'pause'}
          label={table.ended ? (table.kick ? 'Replay shootout' : 'Replay goal') : table.paused ? 'Play' : 'Pause'} onClick={table.toggle}/>
        <ReplayButton icon="next" label="Next goal" onClick={table.next}>Next goal</ReplayButton>
        <ReplayButton icon="goal" label="Penalty shootout" aria-pressed={!!table.kick} onClick={table.shootout}>
          {table.kick ? (table.ended ? table.finalScore : `PK ${table.kick}/8`) : 'Shootout'}
        </ReplayButton>
        <span className="divider" aria-hidden="true"/>
        <ReplayButton icon={table.closeUp ? 'table' : 'zoom'} label={table.closeUp ? 'Full table' : 'Follow ball'}
          aria-pressed={table.closeUp} onClick={table.zoom}/>
        <ReplayButton icon="exit" label="Return to house" onClick={()=>{table.stop();sceneActions?.resetCamera();}}/>
      </div> : <div className="house-navigation" style={{position:'absolute',bottom:14,padding:8,borderRadius:12,background:'#f4f1e8ee',color:'#3d493e',font:'12px system-ui',display:'flex',gap:6,alignItems:'center',flexWrap:'wrap',maxWidth:'calc(100vw - 28px)'}}>
        <div role="group" aria-label="Drag action" style={{display:'flex',gap:4}}>
          {['rotate','move','walk'].map(mode=><button key={mode} type="button" aria-pressed={navigationMode===mode}
            onClick={()=>{
              if (mode === 'walk') {
                handleResetCamera();
                walkInput.current = startWalk();
              }
              setNavigationMode(mode);
            }}
            style={{border:'1px solid #aab3a4',borderRadius:7,padding:'7px 12px',cursor:'pointer',background:navigationMode===mode?'#425746':'transparent',color:navigationMode===mode?'white':'#354338'}}>
            {mode==='rotate'?'Rotate':mode==='walk'?'Walk':'Move'}
          </button>)}
        </div>
        {showDevTools && <Arrange edits={edits} onChange={setEdits} />}
        <span>Drag to {navigationMode} · Scroll to zoom</span>
        <button type="button" onClick={()=>sceneActions?.resetCamera()} style={{border:0,background:'transparent',color:'#354338',cursor:'pointer',padding:7}}>Reset view</button>
      </div>}
      {showDevTools && metrics && <output data-testid="scene-metrics" data-metrics={JSON.stringify(metrics)} style={{position:'absolute',left:16,bottom:16,color:'#fff',background:'#222b',padding:'6px 10px',borderRadius:8,font:'11px monospace',pointerEvents:'none'}}>{qualityName} · {metrics.frameMs} ms · {metrics.calls} draws · DPR {metrics.dpr}</output>}
      {showDevTools && <SceneToolbar
        paletteId={paletteId}
        onPaletteChange={setPaletteId}
        canExport={Boolean(sceneActions && modelReady)}
        exportStatus={exportStatus}
        polyCount={polyCount}
        showGrid={showGrid}
        onExport={handleExportGlb}
        onResetCamera={handleResetCamera}
        onToggleGrid={handleToggleGrid}
      />}

      {/* Development tools are opt-in via ?debug=1 */}
      {showDevTools && (
        <SettingsPanel onSettingsChange={handleSettingsChange} />
      )}
    </div>
    </HousePaletteContext.Provider>
  );
}

export default App;
