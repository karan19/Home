import React, { useEffect, useLayoutEffect, useReducer } from 'react';
import { flightDuration } from './shuttleFlight';
import { guidedFlight, orbitMoon, pauseFlight, pilotInput, resumeFlight, returnToPad, takeOver, toggleCamera } from './pilotFlight';
import { canDock } from './spaceMap';
import { atVista, interplanetary, nearSaturn } from './saturnSystem.js';
import { modelRange, signalTime } from './missionScale.js';
import { cycleTarget, observe, setCourse } from './spaceFlight';
import { stopStationFloat } from './stationFloat';
import { faceDestination, interactOnFoot, jumpOnMoon, returnToShuttle, startSpacewalk, stepOutside, toggleWalkCamera, walkActions, walkInput } from './spaceWalk';
import './flight.css';

const bindings={
  w:['W','Thrust forward'],a:['A','Turn left'],s:['S','Brake and reverse'],d:['D','Turn right'],
  space:['↑','Climb (Space)'],shift:['↓','Descend (Shift)'],
};
const keyFor=e=>e.key===' ' ? 'space' : e.key.toLowerCase();
const walkingKeys={w:['W','Forward'],a:['A','Left'],s:['S','Back'],d:['D','Right']};
const floatKeys={...walkingKeys,space:['↑','Rise (Space)'],shift:['↓','Descend (Shift)']};

function changeKey(f,key,down) {
  if (down && !f.walk && (f.mode==='docked'||f.mode==='surface') &&
      Object.hasOwn(f.observing ? floatKeys : walkingKeys,key)) stepOutside(f);
  if (f.walk) {
    if (key==='shift' || key==='space' || Object.hasOwn(walkingKeys,key)) walkInput(f,key,down);
  } else pilotInput(f,key,down);
}

function FlightKeys({flight}) {
  const floating=!!flight.walk?.float;
  const keys=floating ? floatKeys : flight.walk ? walkingKeys : bindings;
  return <div className="flight-keys" role="group" aria-label={floating?'Float in zero gravity':flight.walk?'Free walk':'Fly manually'}>
    {Object.entries(keys).map(([key,[label,title]])=>{
      const release=()=>changeKey(flight,key,false);
      return <button key={key} aria-label={title} title={title} aria-pressed={flight.keys.has(key)}
        onPointerDown={e=>{
          if (e.button!==0) return;
          // Pressing a second control must not blur the first held key.
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          changeKey(flight,key,true);
        }}
        onPointerUp={release} onLostPointerCapture={release} onPointerCancel={release}
        onKeyDown={e=>{
          if (e.key==='Enter' || e.key===' ') {
            e.preventDefault();
            if (!e.repeat) changeKey(flight,key,true);
          }
        }}
        onKeyUp={e=>{if (e.key==='Enter' || e.key===' ') release();}}
        onBlur={release}>{label}</button>;
    })}
  </div>;
}

function SpacewalkButton({flight}) {
  return <button className="view-toggle" title="Start a spacewalk (X)" onClick={()=>startSpacewalk(flight)}>
    <kbd aria-hidden="true">X</kbd>Spacewalk</button>;
}

// The middle of a real interplanetary view is nearly empty. Track
// playback here and use the physical range only for the radio delay.
function CruiseReadout({flight}) {
  const [progress,setProgress]=React.useState(0);
  const outbound=flight.navigation==='saturn';
  useLayoutEffect(()=>{
    function sample() {
      if(interplanetary(flight)) setProgress(Math.min(1,flight.route.time/flight.route.legs[0].duration));
    }
    sample();
    const id=setInterval(sample,100);
    return ()=>clearInterval(id);
  },[flight]);
  return <div className="cruise-readout">
    <div className="cruise-caption"><span>Time-lapse · {Math.floor(100*progress)}%</span>
      <span>Light to Earth · <b>{signalTime(modelRange(flight))}</b></span>
    </div>
    <div className="cruise-path" role="progressbar" aria-label={outbound?'Time-lapse to Saturn':'Time-lapse to Earth'}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(100*progress)}>
      <i className="cruise-earth"/><i className="cruise-saturn"/>
      <i className="cruise-ship" style={{left:100*(outbound?progress:1-progress)+'%',scale:outbound?'1':'-1 1'}}/>
    </div>
  </div>;
}

function OnFoot({flight:f}) {
  const w=f.walk;
  const hints={
    berth:'Walk to the doors · Space to lift off',concourse:'Follow the aisle to the lift or the berth',
    eva:'WASD to glide',
    lounge:'Float over the compass for the lift',moon:'Shift to walk faster',
  };
  const action=w.area==='lounge' && w.action==='concourse' ? 'Lift to arrivals' :
    w.area==='eva' && w.action==='berth' ? 'Land on berth' : walkActions[w.action];
  return <>
    <div className="planet-instruction flight-hint">
      {w.earthView ? 'The Moon spins once per orbit, keeping this side toward Earth. Scroll to zoom.' :
        <>{w.float ? 'Space to rise · Shift to descend · ' : ''}{hints[w.area]} · Drag to look{!w.float && ' · Scroll to zoom'}</>}
    </div>
    <section className="street-playback flight-playback" aria-label={w.float?'Explore in zero gravity':'Explore on foot'}>
      <FlightKeys flight={f}/>
      <div className="flight-actions">
        {w.area==='moon' && <button className="view-toggle" title="Jump (Space)" disabled={!!w.jump}
          onClick={()=>jumpOnMoon(f)}><kbd aria-hidden="true">Space</kbd>Jump</button>}
        {action && <button className="walk-primary" disabled={!!w.jump} onClick={()=>interactOnFoot(f)}>
          <kbd aria-hidden="true">E</kbd>{action}</button>}
        {f.mode==='docked' && w.area!=='eva' && <SpacewalkButton flight={f}/>}
        {w.area==='eva' && w.action!=='concourse' &&
          <button onClick={()=>faceDestination(f,'airlock')}>Face airlock</button>}
        {w.area==='moon' && !action && <button onClick={()=>faceDestination(f,'ship')}>Face shuttle</button>}
        {w.area==='moon' && <button disabled={!w.earthVisible && !w.earthView}
          onClick={()=>faceDestination(f,'home')}>{w.earthView?'Surface view':w.earthVisible?'Earth view':'Earth below horizon'}</button>}
        {w.area==='lounge' && <div className="flight-courses">
          <button onClick={()=>faceDestination(f,'home')}>Home view</button>
          <button onClick={()=>faceDestination(f,'moon')}>Moon view</button>
        </div>}
        <button className="view-toggle" onClick={()=>toggleWalkCamera(f)}>
          <kbd aria-hidden="true">C</kbd>{w.firstPerson?'Third person':'First person'}
        </button>
        {w.action!=='board' && <button title="Return to shuttle (Esc)" onClick={()=>returnToShuttle(f)}>Back to shuttle</button>}
      </div>
    </section>
  </>;
}

export default function FlightControls({flight:f,enabled,onExit}) {
  // Only discrete controls need React updates. The camera, telemetry and
  // ship share one pose between frames, including while looking around.
  const [,refresh]=useReducer(n=>n+1,0);
  useLayoutEffect(()=>{
    f.notify=refresh;
    return ()=>{delete f.notify;};
  },[f]);
  useEffect(()=>{
    const release=()=>{
      if (f.walk?.float) {
        stopStationFloat(f.walk);
        f.invalidate?.();
      }
      if (f.keys.size) {
        f.keys.clear();
        refresh();
        f.invalidate?.();
      }
    };
    if (!enabled) { release(); return; }
    function down(e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing ||
          e.target.closest?.('input:not([type=range]),.mission-map input,select,textarea,[contenteditable]') ||
          (e.key===' ' && e.target.closest?.('.mission-map button, .mission-map a'))) return;
      const key=keyFor(e);
      if (key==='x' && f.mode==='docked') {
        e.preventDefault();
        if (!e.repeat) startSpacewalk(f);
        return;
      }
      if (!e.repeat && (key==='e' || Object.hasOwn(walkingKeys,key))) f.onGesture?.(e);
      if (key==='n' && f.mode==='manual' && f.zone==='space' && !nearSaturn(f)) {
        e.preventDefault();
        if (!e.repeat) cycleTarget(f);
        return;
      }
      if (key==='e' && (canDock(f) || f.mode==='docked' || f.mode==='surface')) {
        e.preventDefault();
        if (!e.repeat) {
          if (f.walk) interactOnFoot(f);
          else if (canDock(f)) setCourse(f,'dock');
          else stepOutside(f);
        }
        return;
      }
      if (key==='space' && e.target.closest?.('button')) return;
      if (key==='space' && !e.repeat && f.walk?.area==='moon') f.onGesture?.(e);
      if (key==='c' || Object.hasOwn(bindings,key)) {
        e.preventDefault();
        if (e.repeat) return;
        if (key==='c') f.walk ? toggleWalkCamera(f) : toggleCamera(f);
        else {
          changeKey(f,key,true);
          if (f.walk && e.shiftKey && key!=='shift' && !f.keys.has('shift')) walkInput(f,'shift',true);
        }
      }
    }
    const up=e=>changeKey(f,keyFor(e),false);
    window.addEventListener('keydown',down);
    window.addEventListener('keyup',up);
    window.addEventListener('blur',release);
    document.addEventListener('visibilitychange',release);
    return ()=>{
      window.removeEventListener('keydown',down);
      window.removeEventListener('keyup',up);
      window.removeEventListener('blur',release);
      document.removeEventListener('visibilitychange',release);
      release();
    };
  },[f,enabled]);

  const guided=f.mode==='guided', pad=f.mode==='pad', manual=f.mode==='manual';
  const docked=f.mode==='docked', surface=f.mode==='surface', transfer=f.mode==='transfer';
  const lunar=f.zone==='moon', locked=f.route?.legs?.[0]?.to.locked;
  const saturn=nearSaturn(f),wide=atVista(f);
  const course=target=>()=>setCourse(f,target);
  const pause=<button onClick={()=>f.paused ? resumeFlight(f) : pauseFlight(f)}>{f.paused?'Resume':'Pause'}</button>;
  if (f.walk) return <OnFoot flight={f}/>;
  if (f.observing) return <>
    <div className="planet-instruction flight-hint">Drag to look · Scroll to zoom · WASD to float</div>
    <section className="street-playback flight-playback" aria-label="Meridian observation deck">
      <button className="walk-primary" onClick={()=>stepOutside(f,'lounge')}>Float on deck</button>
      <SpacewalkButton flight={f}/>
      <button onClick={()=>observe(f,'home',f.lens<.3)}>Earth view</button>
      <button onClick={()=>observe(f,'moon',f.lens<.3)}>Moon view</button>
      <button onClick={()=>observe(f,f.observationTarget||'home',f.lens>=.3)}>{f.lens<.3?'Panorama':'Telescope'}</button>
      <button onClick={()=>observe(f,null)}>Back to shuttle</button>
    </section>
  </>;
  return <>
    {interplanetary(f)? <CruiseReadout flight={f}/>:<div className="planet-instruction flight-hint">
      {docked || surface ? 'E to step out · WASD to walk':canDock(f)?'Meridian in range · E to dock':
        locked?'Automatic maneuver':
        saturn && manual?'WASD to fly · Space / Shift altitude · Mission map to inspect rings':
        pad || manual ? 'W / S thrust & brake · A / D turn · Space / Shift altitude' : 'WASD to take over'}
      {' · '}{f.cockpit?'Drag to look':'Drag to orbit'}
    </div>}
    <section className="street-playback flight-playback" aria-label="Shuttle flight">
      {(pad || manual) && <FlightKeys flight={f}/>}
      <div className="flight-actions">
        {(docked || surface) && <button className="walk-primary" title="Step out of the shuttle (E)" onClick={()=>stepOutside(f)}>
          <kbd aria-hidden="true">E</kbd>Step out</button>}
        {docked ? <>
          <SpacewalkButton flight={f}/>
          <button onClick={()=>observe(f,'home')}>Observation deck</button>
          <button onClick={course('undock')}>Undock</button>
        </> : surface ? <button onClick={()=>takeOver(f)}>Lift off</button> : pad ? <>
          <button className="walk-primary" onClick={()=>takeOver(f)}>Launch</button>
          <button onClick={()=>guidedFlight(f)}>Guided tour</button>
        </> : manual ? <>
          {canDock(f) && <button className="walk-primary" title="Dock at Meridian (E)" onClick={course('dock')}>Dock</button>}
          {f.zone==='space' && !saturn && <button className="view-toggle" onClick={()=>cycleTarget(f)}
            title="Cycle navigation target without autopilot (N)"><kbd aria-hidden="true">N</kbd> Target</button>}
          {lunar && <button className="walk-primary" onClick={()=>orbitMoon(f)}>Orbit</button>}
          {saturn && <button className="walk-primary" onClick={course(wide?'rings':'saturn')}>
            {wide?'Ring pass':'Wide view'}</button>}
          {f.paused && pause}
        </> : <>
          {!locked && <button className="walk-primary" onClick={()=>takeOver(f)}>Take over</button>}
          {pause}
        </>}
        {(pad || manual || docked || lunar) && <div className="flight-courses" role="group" aria-label="Set course">
          {!docked && !canDock(f) && <button onClick={course('station')} title="Set course for Meridian Station">Station</button>}
          {!lunar && <button onClick={course('moon')} title="Set course for the Moon">Moon</button>}
          {lunar && !surface && <button onClick={course('land')}>Land on Moon</button>}
          {!saturn && <button onClick={course('saturn')} title="Time-lapse flight to Saturn’s rings">Saturn</button>}
          {!pad && <button onClick={()=>returnToPad(f)}>{f.zone==='home'?'Return & land':'Home'}</button>}
        </div>}
        {transfer && <button aria-label="Flight speed" onClick={()=>{f.rate=f.rate===4?1:f.rate*2;refresh();}}>{f.rate}×</button>}
        <button className="view-toggle" title="Switch view (C)" onClick={()=>toggleCamera(f)}>
          <kbd aria-hidden="true">C</kbd>{f.cockpit?'Exterior':'Cockpit'}
        </button>
        <button onClick={onExit} title="Exit shuttle (Esc)">Exit</button>
      </div>
      {guided && <div className="flight-timeline">
        <input type="range" aria-label="Flight progress" min="0" max={flightDuration} step="any" defaultValue={f.t}
          ref={el=>{f.slider=el;}} onChange={e=>guidedFlight(f,e.target.valueAsNumber,false)}/>
        <button aria-label="Flight speed" onClick={()=>{f.rate=f.rate===4?1:f.rate*2;refresh();}}>{f.rate}×</button>
      </div>}
    </section>
  </>;
}
