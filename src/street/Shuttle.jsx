import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils } from 'three';
import LaunchPad from './LaunchPad';
import Spaceplane, { DockingProbe } from './Spaceplane';
import Cockpit from './Cockpit';
import { Pool } from './Parts';
import { launchRotation, pad, pilotEye } from './shuttleFlight';
import { advanceFlight } from './pilotFlight';
import { canDock, distanceToHome, lunarDistanceKm } from './spaceMap';
import { advanceSpaceWalk, walkLocations } from './spaceWalk';
import SpaceDestinations from './SpaceDestinations';
import { flightLabel, flightReadout, localGuidance, modelRange } from './missionScale.js';
import { createOrbitalLight } from './orbitalLight.js';
import { atVista, nearSaturn, shiftedOrigin } from './saturnSystem.js';

const arrows=['↑','↗','→','↘','↓','↙','←','↖'];
function walkReadouts(f) {
  const w=f.walk;
  const arrow=w.bearing!=null && arrows[MathUtils.euclideanModulo(Math.round((w.yaw-w.bearing)*4/Math.PI),8)];
  let label=w.float ? walkLocations[w.area] : w.jump ? 'Jump · '+w.height.toFixed(1)+' m high' :
    walkLocations[w.area]+' · '+Math.floor(w.distance)+' m';
  let detail=w.area==='moon' ? 'Shuttle '+arrow+' '+Math.round(w.range)+' m' :
    w.float ? 'Zero G · '+w.height.toFixed(1)+' m up' : 'Meridian · Airlock';
  if (w.earthView) {
    label='Earth · '+lunarDistanceKm.toLocaleString('en-US')+' km on average';
    detail=(f.trueScale?'True size':'Enlarged')+' · '+w.zoom.toFixed(1)+'× zoom';
  }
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
  const cue=f.zone==='space' && !nearSaturn(f) && f.mode==='manual' && Math.abs(height)>5 ?
    ' · '+(height>0?'Climb':'Descend')+(localGuidance(f)?' '+Math.abs(height)+' m':'') : '';
  const radial=f.zone==='space'?modelRange(f):0;
  const label=flightLabel(f,radial)+cue;
  if (f.readout && f.readout.textContent!==label) f.readout.textContent=label;
  if (f.telemetry) {
    const bearing=f.zone==='moon' && Math.abs(height)+.01>=f.padDistance?'↓':
      arrows[(Math.round(f.padBearing*4/Math.PI)+8)%8];
    const data=flightReadout(f,bearing,radial);
    if (f.telemetry.textContent!==data) f.telemetry.textContent=data;
  }
}

export function Shuttle({flight,night,walk,saturn}) {
  const orbit=useRef(), ship=useRef(), shade=useRef(), cabin=useRef(), exterior=useRef();
  const solar=useMemo(()=>flight && createOrbitalLight(),[flight]);
  useEffect(()=>()=>solar?.dispose(),[solar]);
  // Apply a single pose before the camera and the cockpit instruments.
  // No continuous rendering is needed in a steady hover.
  useFrame(({invalidate},dt)=>{
    if (!flight) return;
    flight.invalidate=invalidate;
    const zone=flight.zone, docking=canDock(flight),bySaturn=nearSaturn(flight),vista=atVista(flight);
    advanceFlight(flight,dt);
    if (flight.walk) advanceSpaceWalk(flight,dt);
    if (flight.zone!==zone || docking!==canDock(flight) || bySaturn!==nearSaturn(flight) || vista!==atVista(flight)) flight.notify?.();
    if (flight.playing) invalidate();
    launchRotation(flight,orbit.current.quaternion);
    if(shiftedOrigin(flight)) orbit.current.position.copy(flight.position).negate().applyQuaternion(orbit.current.quaternion);
    else orbit.current.position.set(0,0,0);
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
      orbit.current.position.set(0,0,0);
      ship.current.matrix.identity();
      ship.current.matrixWorldNeedsUpdate=true;
      shade.current.material.opacity=.6;
      exterior.current.visible=true;
    }
  },[flight]);
  return <group position-y={pad.y}>
    <LaunchPad night={night}/>
    <Pool ref={shade} x={0} z={-.22} width={10.5} depth={12.5} color="#081221" opacity={.6}/>
    <group ref={orbit} userData={{flightRoot:true}}>
      {flight && <SpaceDestinations flight={flight} walk={walk} saturn={saturn} solar={solar}/>}
      <group ref={ship} matrixAutoUpdate={false}>
        <group ref={exterior}><Spaceplane flight={flight} solar={solar}/></group>
        {flight && <DockingProbe flight={flight} solar={solar}/>}
        {flight && <group ref={cabin} position={pilotEye}><Cockpit flight={flight}/></group>}
      </group>
      {flight && <SolarPass root={orbit} flight={flight} solar={solar}/>}
    </group>
  </group>;
}

function SolarPass({root,flight,solar}) {
  useFrame(({gl})=>solar.update(gl,root.current,flight));
  return null;
}
