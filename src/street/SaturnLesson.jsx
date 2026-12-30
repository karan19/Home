import React, { useEffect, useState } from 'react';
import { lightSpeed } from './missionScale.js';
import { lunarDistanceKm } from './spaceMap.js';
import { nearSaturn, ringAt, ringBands, ringInnerKm, ringOrbit, ringOuterKm } from './saturnSystem.js';
import './saturnLesson.css';

const integer=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
const missionDate=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',year:'numeric'});
const labels=['C','B','Cassini','A','F'];
const benchmark=ringOrbit(83500);

export default function SaturnLesson({flight,earthLD}) {
  const [radius,setRadius]=useState(119300);
  const [topic,setTopic]=useState('rings');
  const system=flight.saturn;
  const mark=(radius-ringInnerKm)/(ringOuterKm-ringInnerKm);
  const here=nearSaturn(flight);
  const band=ringAt(radius);
  const orbit=ringOrbit(radius);
  const minutes=system.km/lightSpeed/60;
  useEffect(()=>{
    system.highlight=radius;
    flight.invalidate?.();
    return ()=>{
      system.highlight=0;
      flight.invalidate?.();
    };
  },[flight,system,radius]);

  return <div className="saturn-lab" data-topic={topic}>
    <div className="saturn-topics" role="group" aria-label="Saturn experiments">
      <button type="button" aria-pressed={topic==='rings'} onClick={()=>setTopic('rings')}>Ring explorer</button>
      <button type="button" aria-pressed={topic==='light'} onClick={()=>setTopic('light')}>Light travel</button>
    </div>
    <div className="saturn-light">
    <div className="mission-label">Earth to Saturn · {missionDate.format(system.date)}</div>
    <div className="saturn-range">{(system.km/1e9).toFixed(3)} billion km</div>
    <div>About {integer.format(system.km/lunarDistanceKm)} times the average distance to the Moon.</div>
    <div className="signal-delay">
      <div><strong>{minutes.toFixed(1)} min</strong>Light one way</div>
      <div><strong>{(2*minutes).toFixed(1)} min</strong>Earliest reply</div>
    </div>
    {!here && <div className="mission-track"><i/>Shuttle from Earth<strong>{integer.format(earthLD)} LD</strong></div>}
    </div>
    <div className="mission-experiment">
      <div className="saturn-question"><strong>Do the rings turn as one?</strong>
        Each piece of ice has its own orbit. Compare two rings to see which completes a lap first.
      </div>
      <div className="mission-labs" role="group" aria-label="Select a ring">
        {ringBands.map((b,i)=><button key={b.name} type="button" aria-label={b.name}
          aria-pressed={band===b} onClick={()=>setRadius(b.at)}>{labels[i]}</button>)}
      </div>
      <label className="ring-scan">
        <span className="ring-strip" aria-hidden="true"><b style={{left:100*mark+'%'}}/></span>
        <input aria-label="Radius from Saturn’s center" type="range" min={ringInnerKm} step={1} max={ringOuterKm-1}
          value={radius} onChange={event=>setRadius(event.target.valueAsNumber)}
          aria-valuetext={integer.format(radius)+' kilometres, '+band.name}/>
        <span className="ring-selection"><b>{band.name}</b>{integer.format(radius)} km from center</span>
      </label>
      <div>{band.detail}</div>
      {radius>=122050 && radius<136770 && <div className="ring-gaps">
        <button type="button" onClick={()=>setRadius(133584)} aria-pressed={band.name==='Encke Gap'}>Pan · Encke Gap</button>
        <button type="button" onClick={()=>setRadius(136505)} aria-pressed={band.name==='Keeler Gap'}>Daphnis · Keeler Gap</button>
      </div>}
      <div className="orbit-race">
        <svg viewBox="-48 -48 96 96" aria-hidden="true">
          <circle r="15" fill="#e3bd88" stroke="#ffdeb3"/>
          <path d="M-14 -3Q0 -6 14 -3 M-14 5Q0 2 14 5" stroke="#a07852" fill="none"/>
          <circle r="26" stroke="#ffca744d"/><circle r={radius/83500*26} stroke="#9aefee55"/>
          <g key={radius}>
            <g className="spin-wheel" style={{animationDuration:benchmark.hours+'s'}}>
              <circle cy="-26" r="3.6" fill="#ffca74" stroke="#ffca74"/>
            </g>
            <g className="spin-wheel" style={{animationDuration:orbit.hours+'s'}}>
              <circle cy={-radius/83500*26} r="2.7" fill="#92ffff" stroke="#92ffff"/>
            </g>
          </g>
        </svg>
        <div>
          <div>One lap at this radius</div>
          <output>{orbit.hours.toFixed(1)} h · {orbit.speed.toFixed(1)} km/s</output>
          <small>C ring reference · {benchmark.hours.toFixed(1)} h</small>
        </div>
      </div>
    </div>
    <div className="mission-note">{here?'The blue line marks the selected orbit. ':'The blue line will mark the selected orbit at Saturn. '}
      The diagram models circular orbits at one hour per second. The flight compresses time, enlarges the shuttle and uses an illustrative route and season.</div>
    <div className="mission-sources">Sources
      <a href="https://science.nasa.gov/saturn/facts/" target="_blank" rel="noreferrer">NASA</a>
      <a href="https://pds-rings.seti.org/saturn/saturn_rings_table.html" target="_blank" rel="noreferrer">Ring data</a>
      <a href="https://ssd.jpl.nasa.gov/sats/phys_par/" target="_blank" rel="noreferrer">JPL</a>
    </div>
  </div>;
}
