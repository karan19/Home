import React, { useMemo } from 'react';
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

export default function StreetControls({
  settings, update, paletteId, setPaletteId, qualityName, autoQuality, metrics, modelRef, ready,
  exportStatus, onExport, onFocus, onClose,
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
      <label className="street-setting">Time simulator
        <select value={settings.clock} onChange={e=>change('clock')(e.target.value)}>
          {!Object.hasOwn(timeOptions,settings.clock) && <option>{settings.clock}</option>}
          {Object.entries(timeOptions).map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label className="street-setting">Weather
        <select value={settings.weather} onChange={e=>change('weather')(e.target.value)}>
          <option value="clear">Clear</option><option value="rain">Rain</option><option value="snow">Snow</option>
        </select>
      </label>
      {toggle('showRoof','Show house roof')}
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
        {metrics ? <output data-testid="scene-metrics" data-metrics={JSON.stringify(metrics)}>
          Last 120 frames<br/>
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
    </div>
  </div>;
}
