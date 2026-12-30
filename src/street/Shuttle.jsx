import React, { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils } from 'three';
import LaunchPad from './LaunchPad';
import Spaceplane from './Spaceplane';
import Cockpit from './Cockpit';
import { Pool } from './Parts';
import { launchRotation, pad, pilotEye } from './shuttleFlight';
import { advanceFlight } from './pilotFlight';
import { canDock, distanceToHome } from './spaceMap';
import { advanceSpaceWalk, walkLocations } from './spaceWalk';
import SpaceDestinations from './SpaceDestinations';

const arrows=['↑','↗','→','↘','↓','↙','←','↖'];
function walkReadouts(f) {
  const w=f.walk;
  const arrow=w.bearing!=null && arrows[MathUtils.euclideanModulo(Math.round((w.yaw-w.bearing)*4/Math.PI),8)];
  let label=w.float ? walkLocations[w.area] : w.jump ? 'Jump · '+w.height.toFixed(1)+' m high' :
    walkLocations[w.area]+' · '+Math.floor(w.distance)+' m';
  let detail=w.area==='moon' ? 'Shuttle '+arrow+' '+Math.round(w.range)+' m' :
    w.float ? 'Zero G · '+w.height.toFixed(1)+' m up' : 'Meridian · Airlock';
  if (w.area==='eva') {
    const {vx,vy,vz}=w.float;
    label+=' · '+(w.atLimit ? 'Range limit' : Math.hypot(vx,vy,vz).toFixed(1)+' m/s');
    detail='Airlock '+arrow+' '+Math.round(w.range)+' m';
    if (Math.abs(w.vertical)>1) detail+=(w.vertical>0?' · Up ':' · Down ')+Math.round(Math.abs(w.vertical))+' m';
  }
  if (f.readout && f.readout.textContent!==label) f.readout.textContent=label;
  if (f.telemetry && f.telemetry.textContent!==detail) f.telemetry.textContent=detail;
}
function readouts(f) {
  if (f.walk) return walkReadouts(f);
  if (f.slider && f.slider.valueAsNumber!==f.t) f.slider.value=f.t;
  const height=Math.round(f.targetHeight);
  const cue=f.zone==='space' && f.mode==='manual' && Math.abs(height)>5 ?
    ' · '+(height>0?'Climb ':'Descend ')+Math.abs(height)+' m' : '';
  const label=f.observing?'Meridian · Observatory':(f.paused?'Paused · ':'')+f.phase+cue;
  if (f.readout && f.readout.textContent!==label) f.readout.textContent=label;
  if (f.telemetry) {
    const bearing=f.zone==='moon' && Math.abs(height)+.01>=f.padDistance?'↓':
      arrows[(Math.round(f.padBearing*4/Math.PI)+8)%8];
    const range=Math.round(f.padDistance);
    const target=f.zone==='home'?'Pad':f.navigation==='station'?'Dock':f.navigation==='moon'?'Moon':'Home';
    const data=f.mode==='pad'||f.mode==='surface' ? '' : f.mode==='docked'? (f.observing?'Panorama · 360°':'Berth 19') :
      Math.round(f.altitude)+' m · '+Math.round(f.speed)+' m/s'+
      (range>0 ? ' · '+target+' '+bearing+' '+range+' m' : '');
    if (f.telemetry.textContent!==data) f.telemetry.textContent=data;
  }
}

export function Shuttle({flight,night,walk}) {
  const orbit=useRef(), ship=useRef(), shade=useRef(), cabin=useRef(), exterior=useRef();
  // Apply a single pose before the camera and the cockpit instruments.
  // No continuous rendering is needed in a steady hover.
  useFrame(({invalidate},dt)=>{
    if (!flight) return;
    flight.invalidate=invalidate;
    const zone=flight.zone, docking=canDock(flight);
    if (flight.walk) advanceSpaceWalk(flight,dt);
    else advanceFlight(flight,dt);
    if (flight.zone!==zone || docking!==canDock(flight)) flight.notify?.();
    if (flight.playing) invalidate();
    launchRotation(flight,orbit.current.quaternion);
    ship.current.matrix.copy(flight.pose);
    ship.current.matrixWorldNeedsUpdate=true;
    shade.current.material.opacity=.6*(1-MathUtils.smoothstep(distanceToHome(flight),0,5));
    cabin.current.visible=flight.cockpit && !flight.observing && !flight.walk;
    exterior.current.visible=!cabin.current.visible;
    cabin.current.rotation.x=flight.windowTilt;
    readouts(flight);
  },-1);
  useLayoutEffect(()=>{
    if (!flight) {
      orbit.current.quaternion.identity();
      ship.current.matrix.identity();
      ship.current.matrixWorldNeedsUpdate=true;
      shade.current.material.opacity=.6;
      exterior.current.visible=true;
    }
  },[flight]);
  return <group position-y={pad.y}>
    <LaunchPad night={night}/>
    <Pool ref={shade} x={0} z={-.22} width={10.5} depth={12.5} color="#081221" opacity={.6}/>
    <group ref={orbit}>
      {flight && <SpaceDestinations flight={flight} walk={walk}/>}
      <group ref={ship} matrixAutoUpdate={false}>
        <group ref={exterior}><Spaceplane flight={flight}/></group>
        {flight && <group ref={cabin} position={pilotEye}><Cockpit flight={flight}/></group>}
        <pointLight position={[-5,7,5]} color="#e1f3ff" distance={17} intensity={night?104:32}/>
      </group>
    </group>
  </group>;
}
