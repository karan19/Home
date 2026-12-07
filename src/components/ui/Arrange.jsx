import React, { useState } from 'react';
import { furniture } from '../../config/furnitureLayout';
import './Arrange.css';

const items = Object.entries(furniture);
const floors = [...new Set(Object.values(furniture).map(item => item.floor))];

export default function Arrange({ edits, onChange }) {
  const [open, setOpen] = useState(false);
  const [id, select] = useState('island');
  const pair = edits[id] ?? [0, 0];
  const update = values => onChange({ ...edits, [id]: values });

  return <>
    <button className="arrange-toggle" type="button" aria-expanded={open}
      aria-controls="arrange-panel" onClick={() => setOpen(!open)}>Arrange</button>
    {open && <section id="arrange-panel" aria-label="Arrange furniture" onKeyDown={e => {
      if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); }
    }}>
      <header><strong>Arrange furniture</strong><button type="button" onClick={() => setOpen(false)}>Done</button></header>
      <select aria-label="Furniture" value={id} onChange={e => select(e.target.value)}>
        {floors.map(floor => <optgroup key={floor} label={floor}>
          {items.filter(([, item]) => item.floor === floor).map(([key, item]) =>
            <option value={key} key={key}>{item.name}</option>)}
        </optgroup>)}
      </select>
      {['x', 'z'].map((axis, i) => {
        const [min, max] = furniture[id][axis];
        const [negative, positive] = i === 0 ? ['Left', 'Right'] : ['Back', 'Front'];
        const distance = Math.round(Math.abs(pair[i]) * 100);
        const reading = distance ? `${distance} cm ${(pair[i] < 0 ? negative : positive).toLowerCase()}` : '0 cm';
        return <label key={axis}>
          <span>{negative} / {positive}</span><output>{reading}</output>
          <input type="range" aria-label={negative + ' / ' + positive} aria-valuetext={reading}
            min={min} max={max} step=".05" value={pair[i]}
            onChange={e => update(pair.map((v, index) => index === i ? e.target.valueAsNumber : v))} />
        </label>;
      })}
      <button type="button" disabled={!pair.some(Boolean)} onClick={() => update([0, 0])}>Reset item</button>
    </section>}
  </>;
}
