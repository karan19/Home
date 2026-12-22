import React from 'react';
import Arrange from './Arrange';

export default function CameraBar({ mode, onMode, edits, onChange, onReset, arranging, onArrange }) {
  return <>
    <div role="group" aria-label="Drag action" style={{display:'flex',gap:4}}>
      {['rotate','move'].map(action=><button key={action} type="button" aria-pressed={mode===action}
        onClick={()=>onMode(action)}
        style={{border:'1px solid #aab3a4',borderRadius:7,padding:'7px 12px',cursor:'pointer',background:mode===action?'#425746':'transparent',color:mode===action?'white':'#354338'}}>
        {action==='rotate'?'Rotate':'Move'}
      </button>)}
    </div>
    {edits && <Arrange edits={edits} onChange={onChange} open={arranging} setOpen={onArrange}/>}
    <span className="camera-hint">Drag to {mode} · Scroll to zoom</span>
    <button type="button" onClick={onReset} style={{border:0,background:'transparent',color:'#354338',cursor:'pointer',padding:7}}>Reset view</button>
  </>;
}
