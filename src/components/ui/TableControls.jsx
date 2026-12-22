import React from 'react';
import ReplayButton from '../stadium/ReplayButton';
import '../stadium/stadium.css';

export default function TableControls({ table, setPov, onReset }) {
  return <div className="match-controls table-controls" role="group" aria-label="Foosball replay controls">
    <select className="table-fixture" aria-label="Foosball match" value={table.quarter?'ned':'fra'}
      onChange={event=>table.switchMatch(event.target.value==='ned')}>
      <option value="fra">ARG – FRA</option>
      <option value="ned">ARG – NED</option>
    </select>
    <ReplayButton icon={table.ended ? 'again' : table.paused ? 'play' : 'pause'}
      label={table.ended ? (table.kick ? 'Replay shootout' : 'Replay goal') : table.paused ? 'Play' : 'Pause'} onClick={table.toggle}/>
    <ReplayButton className="pov-trigger" icon="eye" label={table.replay.name+" POV"} onClick={()=>{
      if(!table.paused && !table.ended) table.toggle();
      setPov(table.replay);
    }}><span>{table.replay.name}</span> POV</ReplayButton>
    <ReplayButton icon="next" label="Next goal" onClick={table.next}>Next goal</ReplayButton>
    <ReplayButton icon="goal" label="Penalty shootout" aria-pressed={!!table.kick} onClick={table.shootout}>
      {table.kick ? (table.ended ? table.finalScore : `PK ${table.kick}/${table.total}`) : 'Shootout'}
    </ReplayButton>
    <span className="divider" aria-hidden="true"/>
    <ReplayButton icon={table.closeUp ? 'table' : 'zoom'} label={table.closeUp ? 'Full table' : 'Follow ball'}
      aria-pressed={table.closeUp} onClick={table.zoom}/>
    <ReplayButton icon="exit" label="Return to house" onClick={()=>{table.stop();onReset();}}/>
  </div>;
}
