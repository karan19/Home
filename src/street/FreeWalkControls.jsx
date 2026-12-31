import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { canReboard, nearbyPort, ports, sailTo, interactBoat, takeWheel } from './waterfront';
import { breathSeconds, canLeaveBoat, swimFromBoat } from './swimming.js';
import { nearShuttle } from './shuttleFlight';
import { entryLabels, nearEntrance } from './entryWalk.js';
import { enterCar, nearbyCar, requestExit, switchDriverView } from './driving.js';
import LabPad from './LabPad.jsx';
import { actionLabels, labInput, labStatus, nearLabAction } from './labWork.js';
import { leaveSkyView, walkView } from './streetScale.js';

const moves={w:'Forward',a:'Left',s:'Back',d:'Right'};
function switchView(run) {
  if (!run?.manual || run.boat.aboard) return;
  if (run.drive) return switchDriverView(run);
  leaveSkyView(run);
  const eye=run.eye || run.pitch<=0 || run.boom<.95;
  if (eye) {
    if (run.boom<.95) run.boom=walkView.boom;
    run.pitch=run.followPitch ?? .22;
  } else {
    run.followPitch=run.pitch;
    run.pitch=.046;
  }
  run.eye=!eye;
  run.invalidate?.();
}
function lights(run) {
  const d=run.drive;
  d.lights=!(d.lights??run.night);
  run.updateHelm?.();
  run.invalidate?.();
}

function change(run,key,pressed) {
  if (!run?.manual || run.keys.has(key)===pressed) return;
  if (pressed && key==='h' && run.drive) run.drive.horn=.15;
  if (pressed) run.keys.add(key);
  else run.keys.delete(key);
  run.showKeys?.(new Set(run.keys));
  run.invalidate?.();
}

// Install before a walk starts, so the first W both enters the walk and
// moves. The journey ref also catches a keyup before React's first commit.
export function useWalkKeys(journey, enabled, start, gesture, onShuttle, onVisit) {
  const handlers=useRef();
  useLayoutEffect(()=>{handlers.current={start,gesture,onShuttle,onVisit};});
  useEffect(()=>{
    const release=()=>{
      const run=journey.current;
      if (!run?.manual) return;
      run.keys.clear();
      run.showKeys?.(new Set());
      run.invalidate?.();
    };
    if (!enabled) { release(); return; }
    function down(event) {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey ||
          event.ctrlKey || event.metaKey || event.target.closest?.('input:not([type=range]),textarea,select,[contenteditable]')) return;
      const key=event.key.toLowerCase();
      const runNow=journey.current;
      if (labInput(runNow,key)) {
        event.preventDefault();
        handlers.current.gesture(event);
        return;
      }
      if ((key==='f' || key==='e') && runNow?.manual && (runNow.drive || nearbyCar(runNow))) {
        event.preventDefault();
        handlers.current.gesture(event);
        if(runNow.drive) requestExit(runNow);
        else enterCar(runNow);
        return;
      }
      if (runNow?.drive && [' ','h','c','l'].includes(key)) {
        if(key===' ' && event.target.closest?.('button,input')) return;
        event.preventDefault();
        handlers.current.gesture(event);
        if(key==='l') lights(runNow);
        else change(runNow,key,true);
        return;
      }
      if (key==='v' && runNow?.manual) {
        event.preventDefault();
        switchView(runNow);
        return;
      }
      if (runNow?.manual && runNow.swim && (key==='c' || key===' ') &&
          !(key===' ' && event.target.closest?.('button,input'))) {
        event.preventDefault();
        handlers.current.gesture(event);
        change(runNow,key,true);
        return;
      }
      if (key==='f' && runNow?.manual && canLeaveBoat(runNow)) {
        event.preventDefault();
        swimFromBoat(runNow);
        return;
      }
      if (key==='e' && journey.current?.manual) {
        event.preventDefault();
        const door=nearEntrance(journey.current);
        if (door) handlers.current.onVisit(door);
        else if (nearShuttle(journey.current)) handlers.current.onShuttle();
        else interactBoat(journey.current);
        return;
      }
      if (key==='shift') { change(journey.current,key,true); return; }
      if (!Object.hasOwn(moves,key)) return;
      event.preventDefault();
      handlers.current.gesture(event);
      const run=journey.current?.manual ? journey.current : handlers.current.start();
      change(run,'shift',event.shiftKey);
      change(run,key,true);
    }
    const up=event=>change(journey.current,event.key.toLowerCase(),false);
    window.addEventListener('keydown',down);
    window.addEventListener('keyup',up);
    window.addEventListener('blur',release);
    document.addEventListener('visibilitychange',release);
    return ()=>{
      window.removeEventListener('keydown',down);
      window.removeEventListener('keyup',up);
      window.removeEventListener('blur',release);
      document.removeEventListener('visibilitychange',release);
    };
  },[journey,enabled]);
}

function HoldKey({run,keys,id,label,children}) {
  return <button aria-label={label} title={label} aria-pressed={keys.has(id)}
    onPointerDown={e=>{
      if (e.button!==0) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      change(run,id,true);
    }}
    onPointerUp={()=>change(run,id,false)}
    onPointerCancel={()=>change(run,id,false)}
    onLostPointerCapture={()=>change(run,id,false)}
    onKeyDown={e=>{if (e.key===' ' || e.key==='Enter') change(run,id,true);}}
    onKeyUp={e=>{if (e.key===' ' || e.key==='Enter') change(run,id,false);}}
    onBlur={()=>change(run,id,false)}>{children}</button>;
}

export function WalkPad({run,onExit,onShuttle,onVisit}) {
  const [keys,showKeys]=useState(()=>new Set(run.keys));
  const [{aboard,port,target,shuttle,door,wet,canSwim,boarding,diving,pier,eye,car,drive,cockpit,lit,labAction},setHelm]=useState({});
  const air=useRef();
  useLayoutEffect(()=>{
    run.showKeys=showKeys;
    let last={};
    run.updateHelm=()=>{
      const {aboard,route}=run.boat;
      const port=nearbyPort(run), target=route?.port;
      const shuttle=nearShuttle(run),door=nearEntrance(run);
      const wet=!!run.swim, boarding=canReboard(run), canSwim=canLeaveBoat(run);
      const diving=wet && (run.swim.depth>.24 || run.swim.air<breathSeconds);
      if (diving && air.current) air.current.value=run.swim.air;
      const pier=!wet && !aboard && !!port;
      const eye=!!run.eye || run.pitch<=0 || run.boom<.95;
      const car=nearbyCar(run),drive=run.drive;
      const next={aboard,port,target,shuttle,door,wet,canSwim,boarding,diving,pier,eye,
        labAction:nearLabAction(run),labStatus:labStatus(run),
        car,drive,cockpit:drive?.cockpit,lit:drive?.lights??run.night};
      if (Object.keys(next).some(k=>last[k]!==next[k])) {
        last=next;
        setHelm(next);
      }
    };
    run.updateHelm();
    return ()=>{delete run.showKeys;delete run.updateHelm;};
  },[run]);
  if(run.lab?.seat) return <LabPad run={run}/>;
  if(drive) return <section className="street-playback drive-pad" aria-label="Drive car">
    <div className="drive-keys">
      {Object.entries({a:'Left',d:'Right',s:'Brake / reverse',w:'Gas'}).map(([key,label])=>
        <HoldKey key={key} run={run} keys={keys} id={key} label={label+' ('+key.toUpperCase()+')'}>
          <kbd>{key.toUpperCase()}</kbd><span>{key==='s'?'Brake / R':label}</span>
        </HoldKey>)}
      <HoldKey run={run} keys={keys} id=" " label="Handbrake (Space)"><kbd>Space</kbd><span>Handbrake</span></HoldKey>
    </div>
    <div className="drive-tools">
      <HoldKey run={run} keys={keys} id="c" label="Look back (C)">
        <svg viewBox="0 0 24 24"><path d="M4 6H20L22 15H2Z M12 6V3 M4 12l5-2 5 2 3-1 4 2"/></svg><kbd>C</kbd>
      </HoldKey>
      <HoldKey run={run} keys={keys} id="h" label="Horn (H)">
        <svg viewBox="0 0 24 24"><path d="M3 10h4l7-5v14l-7-5H3ZM7 14l2 6H6l-2-6M17 9q3 3 0 6M20 6q5 6 0 12"/></svg><kbd>H</kbd>
      </HoldKey>
      <button onClick={()=>lights(run)} aria-label="Headlights (L)" title="Headlights (L)" aria-pressed={!!lit}>
        <svg viewBox="0 0 24 24"><path d="M12 5C25 5 25 19 12 19Q8 12 12 5ZM2 9l5-2M2 13l5-2M2 17l5-2"/></svg><kbd>L</kbd>
      </button>
      <button onClick={()=>switchDriverView(run)} aria-label={cockpit?'Chase camera (V)':'Driver view (V)'} title="Switch camera (V)">
        <svg viewBox="0 0 24 24"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.6"/></svg><kbd>V</kbd>
      </button>
      <button className="walk-primary" onClick={()=>requestExit(run)}><kbd>F</kbd>Get out</button>
    </div>
  </section>;
  return <>
    {labAction && <section className="street-playback helm" aria-label="AI lab">
      {labAction==='flying' || labAction==='pick' ? <span>{actionLabels[labAction]}</span> :
        <button className="walk-primary" onClick={()=>labInput(run,'e')}><kbd>E</kbd>{actionLabels[labAction]}</button>}
    </section>}
    {car && <section className="street-playback helm" aria-label="Nearby car">
      <button className="walk-primary" onClick={()=>enterCar(run,car)}><kbd>F</kbd>Drive {car.spec.name}</button>
    </section>}
    {door && <section className="street-playback helm" aria-label="At the entrance">
      <button className="walk-primary" onClick={()=>onVisit(door)}><kbd>E</kbd>{entryLabels[door]}</button>
    </section>}
    {shuttle && <section className="street-playback helm" aria-label="Launch pad">
      <button className="walk-primary" onClick={onShuttle}><kbd>E</kbd>Board shuttle</button>
    </section>}
    {(aboard || port || boarding) && <section className="street-playback helm" aria-label="Boat controls">
      {(port || boarding) && !target && <button className="walk-primary" onClick={()=>interactBoat(run)}>
        <kbd>E</kbd>{aboard ? 'Dock' : 'Board boat'}
      </button>}
      {aboard && (target ? <>
        <span>Heading to {target.name}</span>
        <button className="walk-primary" onClick={()=>takeWheel(run)}>Take wheel</button>
      </> : <>
        <span>Set course</span>
        {ports.filter(p=>p!==port).map(p=>
          <button className="sail-to" key={p.id} onClick={()=>sailTo(run,p)}>{p.name}</button>)}
        {canSwim && <button className="walk-primary" onClick={()=>swimFromBoat(run)}><kbd>F</kbd>Swim</button>}
      </>)}
    </section>}
  {diving && <div className="swim-air">
    <span>Air</span><progress aria-label="Air remaining" ref={air} max={breathSeconds} value={run.swim?.air ?? breathSeconds}/>
  </div>}
  {wet && <section className="street-playback helm swim-pad" aria-label="Swim controls">
    <HoldKey run={run} keys={keys} id="c" label="Dive (C)"><kbd>C</kbd>Dive</HoldKey>
    <HoldKey run={run} keys={keys} id=" " label="Surface (Space)"><kbd>Space</kbd>Surface</HoldKey>
    <HoldKey run={run} keys={keys} id="shift" label="Swim faster (Shift)"><kbd>Shift</kbd>Fast</HoldKey>
  </section>}
  <section className="street-playback walk-pad" aria-label={aboard?'Steer boat':wet?'Swim':'Free walk'}>
    <div className="walk-keys">
      {Object.entries(moves).map(([key,label])=>
        <HoldKey key={key} run={run} keys={keys} id={key} label={label+' ('+key.toUpperCase()+')'}>{key.toUpperCase()}</HoldKey>)}
    </div>
    {aboard ? <span>W / S throttle <small>· A / D steer</small></span> :
      wet ? <span>Drag to look <small>· Hold keys to swim</small></span> :
      pier ? <span>Walk off the pier to swim</span> : <span>Drag to look <small>· Shift to walk faster</small></span>}
    {!aboard && <button className="walk-view" aria-label={eye?'Third person (V)':'First person (V)'}
      title={eye?'Third person (V)':'First person (V)'} aria-pressed={eye} onClick={()=>switchView(run)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.6"/>
      </svg>
    </button>}
    <button className="walk-primary" onClick={onExit} title="Exit free walk (Esc)">Exit</button>
  </section></>;
}
