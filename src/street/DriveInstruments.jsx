import React, { useLayoutEffect, useRef } from 'react';
import { drawDriveMap } from './driveMap.js';

const ticks=Array.from({length:41},(_,i)=>{
  const a=(i/40-.5)*Math.PI*1.43, x=Math.sin(a),y=-Math.cos(a);
  const r=i%5?67:63;
  return <path key={i} d={'M'+(80+r*x)+' '+(80+r*y)+' L'+(80+70*x)+' '+(80+70*y)}
    stroke={i>34?'#ff8452':'#f9f4dd'} strokeOpacity={i%5?.55:.88} strokeWidth={i%5?1.3:2}/>;
});

export default function DriveInstruments({run,drive,metric,setMetric}) {
  const map=useRef(),speed=useRef(),arc=useRef(),gear=useRef(),info=useRef();
  useLayoutEffect(()=>{
    drive.metric=metric;
    run.invalidate?.();
    const context=map.current.getContext('2d');
    let last=-Infinity;
    run.drawInstruments=()=>{
      if(run.drive!==drive) return;
      const now=performance.now();
      if(now-last>1000/30 || !drive.speed) {
        drawDriveMap(context,run);
        last=now;
      }
      const value=String(Math.round(Math.abs(drive.speed)*(metric?3.6:2.236936)));
      const shift=drive.gear<0?'R':drive.speed===0 && drive.gas<.01?'N':String(drive.gear);
      const status=drive.notice?'Move to a clearer spot':drive.stage==='leaving'?'Parking':
        drive.stopping?'Stopping':drive.stage==='entering'?'Getting in':
        drive.bump?(drive.reversing?'Drive forward':'Reverse to clear'):run.keys.has(' ')?'Handbrake':drive.speed<-.05?'Reverse':'';
      if(speed.current.textContent!==value) speed.current.textContent=value;
      if(gear.current.textContent!==shift) gear.current.textContent=shift;
      if(info.current.textContent!==status) info.current.textContent=status;
      arc.current.style.strokeDashoffset=100-100*drive.rpm/7500;
    };
    run.drawInstruments();
    return ()=>{delete run.drawInstruments;};
  },[run,drive,metric]);
  return <>
    <canvas className="drive-map" ref={map} width="320" height="320" aria-label="Nearby buildings and parked cars"/>
    <button className="drive-speed" onClick={()=>setMetric(v=>!v)} title="Switch between mph and km/h"
      aria-label="Change speed units">
      <svg viewBox="0 0 160 160" aria-hidden="true">
        {ticks}
        <path className="rev-track" pathLength="100" d="M34.7 116.2 A58 58 0 1 1 125.3 116.2"/>
        <path className="rev-level" ref={arc} pathLength="100" d="M34.7 116.2 A58 58 0 1 1 125.3 116.2"/>
      </svg>
      <span ref={gear} className="drive-gear" aria-label="Gear">N</span>
      <output ref={speed} aria-live="off">0</output>
      <span className="drive-unit">{metric?'km/h':'mph'}</span>
    </button>
    <div ref={info} className="drive-status" role="status"/>
  </>;
}
