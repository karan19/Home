import React, { useMemo, useState } from 'react';
import { HOUSE_PALETTES } from '../context/HousePalette';
import { QUALITY } from '../config/renderQuality';
import { countStreetTriangles } from './streetExport';
import { timeOptions, markerLimits } from './streetSettings';
import './controls.css';

function Slider({ label, value, min=0, max=1, step=.1, onChange, unit='' }) {
  return <label className="street-slider">
    <span>{label}<output>{value}{unit}</output></span>
    <input aria-label={label} type="range" min={min} max={max} step={step} value={value}
      onChange={event=>onChange(event.target.valueAsNumber)}/>
  </label>;
}

const bearings = ['N','NE','E','SE','S','SW','W','NW'];

function SkyPosition({ name, body }) {
  const azimuth = Math.round(body.azimuth) % 360;
  const bearing = bearings[Math.round(body.azimuth / 45) % 8];
  return <tr>
    <th scope="row">{name}{name==='Moon' && <small> {Math.round(body.fraction*100)}% lit</small>}</th>
    <td>{body.altitude.toFixed(1)}°</td>
    <td>{azimuth}° {bearing}</td>
  </tr>;
}

function SeattleSky({ light, clock, update, onAim }) {
  const { local, sun, moon } = light;
  const [draft,setDraft] = useState(null);
  const live = clock === 'real';
  const selectTime = (clock,date=local.date) => {
    setDraft(null);
    update({ clock, date:clock==='real' ? null : date });
  };
  const edit = ({currentTarget:input}) => {
    // Allow partial keyboard edits without sending invalid dates to the ephemeris.
    if (!input.validity.valid) return setDraft(input.value);
    const [date,time] = input.value.split('T');
    selectTime(time,date);
  };
  return <section className="street-sky" aria-label="Seattle sky">
    <div className="street-setting">
      <strong>Seattle <small>· {local.zone}</small></strong>
      <button type="button" aria-pressed={live} onClick={()=>selectTime('real')}>
        {live ? 'Live' : 'Return to live'}
      </button>
    </div>
    <input type="datetime-local" aria-label="Seattle date and time" required
      min="1900-01-01T00:00" max="2100-12-31T23:59"
      value={draft ?? local.date+'T'+local.time} onChange={edit} onBlur={()=>setDraft(null)}/>
    <label className="street-setting">Time simulator
      <select value={clock} onChange={e=>selectTime(e.target.value)}>
        {!Object.hasOwn(timeOptions,clock) && <option value={clock}>{local.time}</option>}
        {Object.entries(timeOptions).map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select>
    </label>
    <table aria-label="Positions relative to the Seattle horizon">
      <thead><tr><th>Body</th><th>Altitude</th><th>Azimuth</th></tr></thead>
      <tbody>
        <SkyPosition name="Sun" body={sun}/>
        <SkyPosition name="Moon" body={moon}/>
      </tbody>
    </table>
    {onAim && <div className="sky-find" role="group" aria-label="Find in the sky">
      Find
      {[
        ['Sun',sun.altitude<0 && 'Below the horizon'],
        ['Moon',moon.altitude<0 && 'Below the horizon'],
        ['Polaris',sun.altitude> -6 && 'Visible after twilight'],
      ].map(([name,reason])=>
        <button key={name} type="button" disabled={!!reason} aria-label={'Find '+name}
          title={reason || 'Look toward '+name} onClick={()=>onAim(name.toLowerCase())}>{name}</button>
      )}
    </div>}
  </section>;
}

export default function StreetControls({
  globe, settings, update, light, paletteId, setPaletteId, qualityName, autoQuality, metrics, modelRef, ready,
  exportStatus, onExport, onFocus, onClose, onAim,
}) {
  const triangles = useMemo(() => ready ? countStreetTriangles(modelRef.current) : 0, [ready, modelRef]);
  const quality = QUALITY[qualityName];
  const change = key => value => update({[key]:value});
  const toggle = (key, label, disabled=false) => <label className="street-setting">
    {label}
    <input type="checkbox" checked={settings[key]} disabled={disabled}
      onChange={event=>change(key)(event.target.checked)}/>
  </label>;
  const slider = (key,label,options) =>
    <Slider label={label} value={settings[key]} onChange={change(key)} {...options}/>;
  const status = { exporting:'Exporting…', success:'GLB downloaded', error:'Export failed · Retry' };
  return <div className="street-controls" role="region" aria-label="Scene controls" id="street-controls">
    <div className="street-controls-title">
      <strong>Scene controls</strong><button onClick={onClose}>Done</button>
    </div>
    <div className="street-fields">
      {globe && slider('planetPerspective','Planet perspective',{max:100,step:1,unit:'%'})}
      <SeattleSky light={light} clock={settings.clock} update={update} onAim={onAim}/>
      <label className="street-setting">Weather
        <select value={settings.weather} onChange={e=>change('weather')(e.target.value)}>
          <option value="clear">Clear</option><option value="rain">Rain</option><option value="snow">Snow</option>
        </select>
      </label>
      {toggle('showRoof','Show house roof')}
      {toggle('showFronts','Show façades and shop roofs')}
      {toggle('showGrid','Show grid')}
      <label className="street-setting">House colors
        <select aria-label="House color palette" value={paletteId} onChange={e=>setPaletteId(e.target.value)}>
          {Object.entries(HOUSE_PALETTES).map(([id,palette])=><option key={id} value={id}>{palette.name}</option>)}
        </select>
      </label>
    </div>
    <details>
      <summary>Coordinate explorer</summary>
      <div className="street-fields">
        {toggle('marker','Show marker')}
        {Object.entries(markerLimits).map(([axis,[min,max]]) =>
          <Slider key={axis} label={axis.toUpperCase()+' position'} min={min} max={max} step={.05}
            value={settings[axis]} unit=" m" onChange={value=>update({[axis]:value,marker:true})}/>)}
        <button onClick={onFocus}>Focus on marker</button>
      </div>
    </details>
    <details>
      <summary>Audio</summary>
      <div className="street-fields">
        {toggle('enabled','Enable audio')}
        {slider('masterVolume','Master volume')}
        {slider('ambientVolume','Ambient volume')}
      </div>
    </details>
    <details>
      <summary>Performance</summary>
      <div className="street-fields">
        <label className="street-setting">Quality preset
          <select value={settings.performanceMode} onChange={e=>change('performanceMode')(e.target.value)}>
            <option value="Auto">Auto · {autoQuality}</option>
            {Object.keys(QUALITY).map(id=><option key={id}>{id}</option>)}
          </select>
        </label>
        {toggle('showStats','Show live frame rate')}
        {metrics ? <output data-testid="scene-metrics" data-metrics={JSON.stringify(metrics)}>
          Last {metrics.count} frames<br/>
          {metrics.fps} FPS · {metrics.frameMs} ms · {metrics.calls} draws · DPR {metrics.dpr}
        </output> : <small>Move the camera or start a walk to measure FPS.</small>}
      </div>
    </details>
    <details>
      <summary>Post-processing</summary>
      <div className="street-fields">
        {toggle('bloom','Bloom effect',!quality.bloom)}
        {slider('bloomIntensity','Bloom intensity')}
        {toggle('ssao','SSAO',!quality.ssao)}
        {slider('ssaoIntensity','SSAO intensity',{step:.5,max:10})}
        {!quality.ssao && <small>Choose High quality for all effects.</small>}
      </div>
    </details>
    <div className="street-export">
      <button onClick={onExport} disabled={!ready || exportStatus==='exporting'}>
        {status[exportStatus] ?? 'Export GLB'}
      </button>
      <span aria-live="polite">{ready ? triangles.toLocaleString()+' triangles' : 'Preparing scene…'}</span>
      <a href="/celebrities/credits.html" target="_blank" rel="noreferrer">Media credits</a>
      <a href="/star-catalog.txt" target="_blank" rel="noreferrer">Sky credits</a>
    </div>
  </div>;
}
