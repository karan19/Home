import React, { useEffect, useRef, useState } from 'react';
import { lunarDistanceKm } from './spaceMap.js';
import { distanceLabel, meridianDelay, meridianKm, meridianLD, modelRange, moonDelay, nearMoon, pulseStage } from './missionScale.js';
import { jumpOnMoon } from './spaceWalk.js';
import { outerMission } from './saturnSystem.js';
import { earthGravity, earthJump, lunarGravity, moonJump, takeoffSpeed } from './gravity.js';
import { habitatRadius, ringRate, spinAcceleration } from './stationMotion.js';
import './missionMap.css';
const SaturnLesson=React.lazy(()=>import('./SaturnLesson.jsx'));

const data=[
  ['Earth','Home','About 30 Earths would fit across the average distance to the Moon.'],
  ['Moon',lunarDistanceKm.toLocaleString('en-US')+' km','Gravity here is about one sixth of Earth’s. Step outside and press Space to feel the difference.'],
  ['Meridian',meridianKm.toLocaleString('en-US')+' km','Our fictional station is twice as far from Earth as the Moon. The shuttle matches the docking port’s rotation before the clamps close.'],
];

function JumpLab({flight}) {
  const [elapsed,update]=useState(null);
  const start=useRef(null);
  const active=elapsed!==null && elapsed<moonJump.duration;
  const onMoon=flight.walk?.area==='moon';
  useEffect(()=>{
    const begin=jump=>{
      start.current={jump};
      update(jump.time);
    };
    if(flight.walk?.jump) begin(flight.walk.jump);
    flight.onJump=begin;
    return ()=>{delete flight.onJump;};
  },[flight]);
  useEffect(()=>{
    if(!active) return;
    let frame;
    function sample(now) {
      const {jump,at}=start.current;
      const seconds=jump ? (jump===flight.walk?.jump ? jump.time : moonJump.duration) : (now-at)/1000;
      const t=Math.min(moonJump.duration,Math.max(0,seconds));
      update(t);
      if(t<moonJump.duration) frame=requestAnimationFrame(sample);
    }
    frame=requestAnimationFrame(sample);
    return ()=>cancelAnimationFrame(frame);
  },[active,flight]);
  const landed=elapsed>=earthJump.duration;
  return <div className="mission-experiment" data-live={active && onMoon}>
    <div className="jump-prompt"><strong>Same push, different gravity</strong>
      Jump straight up at {takeoffSpeed} m/s on level ground. Which landing comes first?
    </div>
    <div className="jump-chart">
      {[[earthJump,'Earth'],[moonJump,'Moon']].map(([path,body])=>
        <div key={body}>
          <div className="jump-track" aria-hidden="true">
            <i style={{bottom:50*path.peak+'%'}}/>
            <b style={{bottom:50*path.height(elapsed??0)+'%'}}/>
          </div>
          <span>{body}<span className="jump-peak"> · {path.peak.toFixed(2)} m</span></span>
          <small>{path.duration.toFixed(2)} s in the air</small>
        </div>
      )}
    </div>
    <button type="button" disabled={active} onClick={()=>{
      if(onMoon) jumpOnMoon(flight);
      else {start.current={at:performance.now()};update(0);}
    }}>{active?elapsed.toFixed(2)+' s':elapsed===null?'Compare jumps':'Jump again'}</button>
    <div role="status">{elapsed!==null && (active?(landed?'Earth landed · Moon still airborne':'Both airborne'):'About six times higher on the Moon.')}</div>
  </div>;
}

const rotationPeriod=2*Math.PI/ringRate;
const experiments=['Light travel','Gravity','Spin'];
function SpinLab() {
  const [radius,setRadius]=useState(habitatRadius);
  const acceleration=spinAcceleration(radius);
  const nearMoon=Math.abs(acceleration-lunarGravity)<.05;
  return <div className="mission-experiment">
    <strong>Can a spinning floor give you weight?</strong>
    Meridian turns {(60/rotationPeriod).toFixed(0)} times a minute. Move the dot from the hub to the living quarters.
    <div className="spin-lab">
      <svg aria-hidden="true" viewBox="-48 -48 96 96">
        <g className="spin-wheel" style={{animationDuration:rotationPeriod+'s'}}>
          <circle r="33" strokeWidth="4" stroke="#65778a"/>
          <path d="M0 0V-33" stroke="#9aabba" strokeWidth="5"/>
          {Array.from({length:12},(_,i)=><g key={i} transform={'rotate('+i*30+')'}>
            <rect x="-5.5" y="-41" width="11" height="16" rx="1.4" stroke="#d9e0dc" fill={i%3?'#83939f':'#bfc4bb'}/>
            <path d="M-3 -37H3M-3 -33H3M-3 -29H3" stroke={i%3?'#435564':'#995e3b'} strokeWidth="2"/>
          </g>)}
          <circle r="7" fill="#16293d" stroke="#8b9ead" strokeWidth="2"/>
          <circle cy={-33*radius/habitatRadius} r="4.4" stroke="#192736" fill="#ffce72" strokeWidth="1.8"/>
        </g>
      </svg>
      <div>
        <output>{Math.round(100*acceleration/earthGravity)}% of Earth weight</output>
        <div>{acceleration.toFixed(2)} m/s² inward</div>
        <label>Distance from hub
          <span>{radius.toFixed(1)} m</span>
          <input type="range" min="0" max={habitatRadius} step=".1" value={radius}
            aria-label="Distance from hub" aria-valuetext={radius.toFixed(1)+' metres'}
            onChange={event=>setRadius(event.target.valueAsNumber)}/>
        </label>
      </div>
    </div>
    <div role="status">{nearMoon?'You found Moon weight, about one sixth of Earth’s.':
      radius===0?'At the axis you float. Move outward and the floor pushes you inward.':
      'Can you find Moon weight? Aim for '+lunarGravity.toFixed(2)+' m/s².'}</div>
  </div>;
}

function RangeChart({flight}) {
  const [selected,select]=useState(flight.zone==='home'?0:flight.navigation==='station'?2:flight.navigation==='moon'?1:0);
  const [lab,setLab]=useState(flight.walk?.area==='moon'?1:0);
  const [elapsed,setElapsed]=useState(null);
  const [readout,refresh]=useState(()=>modelRange(flight));
  const [trueScale,setTrueScale]=useState(!!flight.trueScale);
  const start=useRef(null);
  useEffect(()=>{
    const id=setInterval(()=>refresh(modelRange(flight)),160);
    return ()=>clearInterval(id);
  },[flight]);
  const sending=elapsed!==null && elapsed<meridianDelay;
  useEffect(()=>{
    if(!sending) return;
    let frame;
    function sample(now) {
      const t=Math.min(meridianDelay,Math.max(0,(now-start.current)/1000));
      setElapsed(t);
      if(t<meridianDelay) frame=requestAnimationFrame(sample);
    }
    frame=requestAnimationFrame(sample);
    return ()=>cancelAnimationFrame(frame);
  },[sending]);
  const range=Math.min(100,100*readout/meridianLD);
  if(outerMission(flight)) return <React.Suspense fallback={<div>Preparing the ring chart…</div>}>
    <SaturnLesson flight={flight} earthLD={readout}/>
  </React.Suspense>;
  const location=flight.walk?.area==='moon' || flight.mode==='surface' ? 'On the Moon' :
    nearMoon(flight) ? 'Near the Moon' : flight.mode==='docked'?'At Meridian' :
    flight.zone==='home'?'Near Earth':distanceLabel(readout);
  return <>
    <div className="mission-label">Distance from Earth</div>
    <div className="mission-chart">
      <div className="mission-axis" aria-hidden="true">
        <i className="mission-ship" style={{left:range+'%'}}/>
        {elapsed!==null && <i className="mission-pulse" style={{left:100*elapsed/meridianDelay+'%'}}/>}
      </div>
      {data.map(([name,range],i)=><button type="button" key={name} aria-pressed={i===selected}
        onClick={()=>{select(i);setLab(i);setElapsed(null);}} className={'mission-stop stop-'+i}>
        <span aria-hidden="true"/>{name}<small>{range}</small>
      </button>)}
    </div>
    <div className="mission-track"><i/>{location}<strong>{readout.toFixed(2)} LD</strong></div>
    <div className="mission-fact">{selected===1 && flight.walk?.area==='moon'?
      'Lunar gravity is about one sixth of Earth’s. Press Space to test your jump.':data[selected][2]}</div>
    <label className="mission-scale"><input type="checkbox" checked={trueScale} onChange={event=>{
      flight.trueScale=event.target.checked;
      setTrueScale(flight.trueScale);
      flight.invalidate?.();
    }}/>True sizes from deep space</label>
    <div className="mission-labs" role="group" aria-label="Experiments">
      {experiments.map((name,index)=><button type="button" key={name} aria-pressed={lab===index}
        onClick={()=>{setLab(index);if(index) setElapsed(null);}}>{name}</button>)}
    </div>
    {lab===2?<SpinLab/>:lab===1?<JumpLab flight={flight}/>:<div className="mission-experiment">
      <strong>How fast does light travel?</strong>
      <div>Send a signal from Earth to each destination at the same time.</div>
      <div className="mission-timing">
        <span data-received={elapsed>=moonDelay}>Moon · {moonDelay.toFixed(2)} s</span>
        <span data-received={elapsed>=meridianDelay}>Meridian · {meridianDelay.toFixed(2)} s</span>
      </div>
      <button type="button" disabled={sending} onClick={()=>{start.current=performance.now();setElapsed(0);}}>
        {sending?elapsed.toFixed(2)+' s':elapsed===null?'Send light pulses':'Send again'}
      </button>
      <div role="status">{elapsed!==null && pulseStage(elapsed)}</div>
    </div>}
    <div className="mission-note">1 LD is the average distance between the centers of Earth and the Moon. {trueScale?'Earth and the Moon are to scale from afar.':'Both worlds are magnified equally from afar.'} Terrain is enlarged and flights are shortened. {lab===2?'The diagram assumes you rotate with the floor at normal playback speed.':lab===1?'The comparison ignores air resistance.':'Light pulses run in real time.'}</div>
    <div className="mission-sources">Sources <a href="https://science.nasa.gov/moon/facts/" target="_blank" rel="noreferrer">NASA</a>
      {lab===2?<a href="https://ntrs.nasa.gov/api/citations/20205005149/downloads/Artificial%20Gravity%20Student%20Presentation.pptx.pdf#page=12" target="_blank" rel="noreferrer">Artificial gravity</a>:
      lab===1?<a href="https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html" target="_blank" rel="noreferrer">Moon fact sheet</a>:
      <a href="https://www.nist.gov/pml/owm/si-units-length" target="_blank" rel="noreferrer">NIST</a>}</div>
  </>;
}

export default function MissionMap({flight}) {
  const [open,setOpen]=useState(false);
  const toggle=useRef();
  useEffect(()=>{
    if(!open) return;
    function close(e) {
      if(e.key!=='Escape') return;
      e.preventDefault();
      setOpen(false);
      toggle.current.focus({preventScroll:true});
    }
    window.addEventListener('keydown',close,true);
    return ()=>window.removeEventListener('keydown',close,true);
  },[open]);
  return <div className="mission-map">
    <button ref={toggle} aria-expanded={open} type="button" onClick={()=>setOpen(shown=>!shown)}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3"/>
        <ellipse cx="10" cy="10" rx="10" ry="4.5" transform="rotate(-38 10 10)"/></svg>
      Mission map<span aria-hidden="true">{open?'−':'+'}</span>
    </button>
    {open && <section aria-label="Mission map"><RangeChart flight={flight}/></section>}
  </div>;
}
