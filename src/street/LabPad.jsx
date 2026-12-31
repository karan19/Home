import React, { useLayoutEffect, useRef } from 'react';
import { labInput, leaveDesk } from './labWork.js';
import { drawSensor, epochs, partNames, testCount, trialCount } from './labVision.js';
import './lab.css';

function Crop({sample}) {
  const ref=useRef();
  useLayoutEffect(()=>drawSensor(ref.current.getContext('2d'),sample.image,0,0,96),[sample]);
  return <canvas ref={ref} width="96" height="96" aria-label={'Camera image of a '+partNames[sample.kind].toLowerCase()}/>;
}
function Task({job,send}) {
  const {phase,examples,labels,hits,epoch,correct,sorted}=job;
  if(phase==='label') {
    const sample=examples[labels.length];
    return <>
      {sample && <Crop sample={sample}/>}
      <div className="lab-readout" aria-live="polite">
        <small>01 / Label parts</small>
        <strong>{sample?'What shape is this?':'All four parts labeled'}</strong>
        <div className="lab-labels">{examples.map((_,i)=><b key={i} data-next={i===labels.length}>
          {partNames[labels[i]] ?? (i+1)}
        </b>)}</div>
      </div>
      <div className="lab-actions">
        {sample ? partNames.map((name,i)=><button key={name} onClick={()=>send(String(i+1))}>
          <kbd>{i+1}</kbd>{name}</button>):<button onClick={()=>send('e')}><kbd>E</kbd>Train model</button>}
        <button className="lab-undo" title="Undo last label (Backspace)" aria-label="Undo last label"
          onClick={()=>send('backspace')} disabled={!labels.length}>
          <svg viewBox="0 0 24 24"><path d="m8 5-5 5 5 5M3 10h11a6 6 0 0 1 0 12h-3"/></svg>
        </button>
      </div>
    </>;
  }
  const training=phase==='train',ready=phase==='ready',testing=phase==='test';
  const trial=testing && job.trials[Math.floor(job.progress)];
  return <>
    <div className="lab-readout" aria-live="polite">
      <small>{training || ready?'02 / Train vision model':'03 / Test sorting arm'}</small>
      <strong>{training?'Training · '+epoch+' / '+epochs+' epochs':
        ready?hits+' / '+testCount+' new images classified correctly':
        testing?'Sorting part '+(Math.floor(job.progress)+1)+' / '+trialCount:
          correct+' / '+trialCount+' parts sorted correctly'}</strong>
      {training ? <progress max={epochs} value={epoch} aria-label="Training"/> :
        <p>{testing?'Predicted '+partNames[trial.bin].toLowerCase()+' · '+Math.round(trial.confidence*100)+'% confidence':
          ready?('Final loss '+job.curve.at(-1).toFixed(3)+' · '+(hits===testCount?'Ready for the bench':'Check labels or try the robot')):
          correct===trialCount?'Both bins match the labels.':'Try again with different labels.'}</p>}
    </div>
    {(ready || phase==='done') && <div className="lab-actions">
      <button onClick={()=>send('e')}><kbd>E</kbd>{ready?'Test robot':'Replay'}</button>
      <button onClick={()=>send('r')}><kbd>R</kbd>New set</button>
    </div>}
    {testing && <strong className="lab-score">{correct} / {sorted} correct</strong>}
  </>;
}
export default function LabPad({run}) {
  const {job,seat}=run.lab;
  const send=key=>labInput(run,key);
  if(seat.leaving) return <section className="street-playback helm"><span>Leaving the desk</span></section>;
  return <section className="street-playback lab-pad" aria-label="Vision workstation">
    <div className="lab-job"><Task job={job} send={send}/></div>
    <div className="lab-tools">
      <button onClick={()=>send('v')} aria-pressed={job.phase==='test'?!!seat.watchDesk:!!seat.close} title="Change view (V)">
        <svg viewBox="0 0 24 24"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.6"/></svg>
        <kbd>V</kbd>{job.phase==='test'?(seat.watchDesk?'Robot':'Desk'):(seat.close?'Follow':'Close-up')}
      </button>
      <button onClick={()=>leaveDesk(run)}><kbd>Esc</kbd>Stand up</button>
    </div>
  </section>;
}
