import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { nearbyPort, ports, sailTo, interactBoat, takeWheel } from './waterfront';
import { nearShuttle } from './shuttleFlight';

const moves={w:'Forward',a:'Left',s:'Back',d:'Right'};
function change(run,key,pressed) {
  if (!run?.manual || run.keys.has(key)===pressed) return;
  if (pressed) run.keys.add(key);
  else run.keys.delete(key);
  run.showKeys?.(new Set(run.keys));
  run.invalidate?.();
}

// Install before a walk starts, so the first W both enters the walk and
// moves. The journey ref also catches a keyup before React's first commit.
export function useWalkKeys(journey, enabled, start, gesture, onShuttle) {
  const handlers=useRef();
  useLayoutEffect(()=>{handlers.current={start,gesture,onShuttle};});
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
      if (key==='e' && journey.current?.manual) {
        event.preventDefault();
        if (nearShuttle(journey.current)) handlers.current.onShuttle();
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

export function WalkPad({run,onExit,onShuttle}) {
  const [keys,showKeys]=useState(()=>new Set(run.keys));
  const [{aboard,port,target,shuttle},setHelm]=useState({});
  useLayoutEffect(()=>{
    run.showKeys=showKeys;
    let last={};
    run.updateHelm=()=>{
      const {aboard,route}=run.boat;
      const port=nearbyPort(run), target=route?.port;
      const shuttle=nearShuttle(run);
      if (last.aboard===aboard && last.port===port && last.target===target && last.shuttle===shuttle) return;
      last={aboard,port,target,shuttle};
      setHelm(last);
    };
    run.updateHelm();
    return ()=>{delete run.showKeys;delete run.updateHelm;};
  },[run]);
  return <>
    {shuttle && <section className="street-playback helm" aria-label="Launch pad">
      <button className="walk-primary" onClick={onShuttle}><kbd>E</kbd>Board shuttle</button>
    </section>}
    {(aboard || port) && <section className="street-playback helm" aria-label="Boat controls">
      {port && !target && <button className="walk-primary" onClick={()=>interactBoat(run)}>
        <kbd>E</kbd>{aboard ? 'Dock' : 'Board boat'}
      </button>}
      {aboard && (target ? <>
        <span>Heading to {target.name}</span>
        <button className="walk-primary" onClick={()=>takeWheel(run)}>Take wheel</button>
      </> : <>
        <span>Set course</span>
        {ports.filter(p=>p!==port).map(p=>
          <button className="sail-to" key={p.id} onClick={()=>sailTo(run,p)}>{p.name}</button>)}
      </>)}
    </section>}
  <section className="street-playback walk-pad" aria-label={aboard?'Steer boat':'Free walk'}>
    <div className="walk-keys">
      {Object.entries(moves).map(([key,label])=>
        <button key={key} aria-label={label+' ('+key.toUpperCase()+')'} aria-pressed={keys.has(key)}
          onPointerDown={e=>{
            if (e.button!==0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            change(run,key,true);
          }}
          onPointerUp={()=>change(run,key,false)}
          onLostPointerCapture={()=>change(run,key,false)}
          onKeyDown={e=>{if (e.key===' ' || e.key==='Enter') change(run,key,true);}}
          onKeyUp={e=>{if (e.key===' ' || e.key==='Enter') change(run,key,false);}}
          onBlur={()=>change(run,key,false)}>{key.toUpperCase()}</button>)}
    </div>
    {aboard ? <span>W / S throttle <small>· A / D steer</small></span> :
      <span>Drag to look <small>· Shift to walk faster</small></span>}
    <button className="walk-primary" onClick={onExit} title="Exit free walk (Esc)">Exit</button>
  </section></>;
}
