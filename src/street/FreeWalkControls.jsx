import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { canReboard, nearbyPort, ports, sailTo, interactBoat, takeWheel } from './waterfront';
import { breathSeconds, canLeaveBoat, swimFromBoat } from './swimming.js';
import { nearShuttle } from './shuttleFlight';
import { entryLabels, nearEntrance } from './entryWalk.js';
import { leaveSkyView, walkView } from './streetScale.js';

const moves={w:'Forward',a:'Left',s:'Back',d:'Right'};
function switchView(run) {
  if (!run?.manual || run.boat.aboard) return;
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
function change(run,key,pressed) {
  if (!run?.manual || run.keys.has(key)===pressed) return;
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
  return <button aria-label={label} aria-pressed={keys.has(id)}
    onPointerDown={e=>{
      if (e.button!==0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      change(run,id,true);
    }}
    onPointerUp={()=>change(run,id,false)}
    onLostPointerCapture={()=>change(run,id,false)}
    onKeyDown={e=>{if (e.key===' ' || e.key==='Enter') change(run,id,true);}}
    onKeyUp={e=>{if (e.key===' ' || e.key==='Enter') change(run,id,false);}}
    onBlur={()=>change(run,id,false)}>{children}</button>;
}

export function WalkPad({run,onExit,onShuttle,onVisit}) {
  const [keys,showKeys]=useState(()=>new Set(run.keys));
  const [{aboard,port,target,shuttle,door,wet,canSwim,boarding,diving,pier,eye},setHelm]=useState({});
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
      const next={aboard,port,target,shuttle,door,wet,canSwim,boarding,diving,pier,eye};
      if (Object.keys(next).some(k=>last[k]!==next[k])) {
        last=next;
        setHelm(next);
      }
    };
    run.updateHelm();
    return ()=>{delete run.showKeys;delete run.updateHelm;};
  },[run]);
  return <>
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
