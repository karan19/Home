import Button from './ReplayButton';
import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ACESFilmicToneMapping } from 'three';
import Pitch from './Pitch';
import Stands from './Stands';
import Athletes from './Athletes';
import MatchBall from './MatchBall';
import { seatView } from './spectatorCamera';

const start = -.85;
const finish = goal => goal.goalTime + 2.7;

function Match({ playback, update }) {
  useFrame(({camera, invalidate}, delta) => {
    const state = playback.current;
    if (!state.paused) {
      state.seconds = Math.min(finish(state.goal), state.seconds + Math.min(delta,.1));
      if (state.seconds >= finish(state.goal)) state.paused = true;
      update();
      if (!state.paused) invalidate();
    }
    seatView(camera, state.goal, state.seconds, state.tier);
  }, -2);

  return <>
    <color attach="background" args={['#081324']} />
    <fog attach="fog" args={['#1c2a3b', 75, 244]} />
    <hemisphereLight args={['#eff6ff','#acc69b',1.55]} />
    <directionalLight position={[32,54,38]} color="#fff7ee" intensity={2.15}/>
    <directionalLight position={[-30,40,-42]} color="#d8ecff" intensity={1.45}/>
    <Stands />
    <Pitch playback={playback} />
    <Athletes playback={playback} />
    <MatchBall playback={playback}/>
  </>;
}

function readState({goal,seconds,paused,tier}) {
  const scored = seconds >= goal.goalTime;
  const when = Math.floor(goal.clock + Math.min(goal.goalTime,Math.max(0,seconds)));
  return { goal, scored, paused, tier, ended: seconds >= finish(goal),
    clock: Math.floor(when/60) + ':' + String(when%60).padStart(2,'0') };
}

export default function Stadium({session, visible, onClose}) {
  const playback = useRef({goal:session.goal,seconds:start,tier:0,
    paused:window.matchMedia('(prefers-reduced-motion: reduce)').matches});
  const [view,setView] = useState(()=>readState(playback.current));
  const last = useRef(view);
  const render = useRef();
  const scrub = useRef();
  const dialog = useRef();
  const { goal, scored, paused, tier, ended, clock } = view;

  function update() {
    const state = playback.current;
    const next = readState(state);
    if (scrub.current) {
      const fraction = (state.seconds - start)/(finish(state.goal)-start);
      scrub.current.value = fraction;
      scrub.current.style.setProperty('--progress', (100*fraction)+'%');
    }
    if (Object.keys(next).some(k=>next[k]!==last.current[k])) {
      last.current = next;
      setView(next);
    }
  }

  function change(values) {
    Object.assign(playback.current,values);
    render.current?.();
    update();
  }
  function toggle() {
    const { seconds,goal,paused } = playback.current;
    if (seconds >= finish(goal)) change({seconds:start,paused:false});
    else change({paused:!paused});
  }
  function nextGoal() { change({goal:session.pickGoal(),seconds:start,paused:false}); }
  function tableView() { session.playTable(playback.current.goal); onClose(); }

  useEffect(()=>{ if (visible) render.current?.(); },[visible]);
  useEffect(()=>{
    const previous = document.activeElement;
    dialog.current.focus({preventScroll:true});
    return ()=>previous?.focus({preventScroll:true});
  },[]);
  useEffect(()=>{
    const keydown = e => {
      if (e.key==='Escape') {
        e.stopImmediatePropagation();
        onClose();
      } else if (e.code==='Space' && e.target===dialog.current) {
        e.preventDefault();
        if (!e.repeat) toggle();
      }
    };
    window.addEventListener('keydown',keydown,true);
    return ()=>window.removeEventListener('keydown',keydown,true);
  },[onClose]);

  return <section ref={dialog} className="stadium-view" role="dialog" aria-modal="true"
      aria-label="2022 final stadium replay" tabIndex={-1}>
    <Canvas camera={{near:.12, far:320, position:[32,9.4,45]}}
      dpr={[1,1.75]} onCreated={({invalidate})=>{render.current=invalidate;}} frameloop={visible?'demand':'never'} gl={{antialias:true,toneMapping:ACESFilmicToneMapping}}>
      <Match playback={playback} update={update}/>
    </Canvas>
    <div className="match-score" aria-label={'Argentina ' + (scored ? goal.after : goal.before) + ' France'}>
      <div className="match-scoreline">
        <span className="arg-side">ARG</span>
        <strong>{scored ? goal.after : goal.before}</strong>
        <span className="fra-side">FRA</span>
        <time>{clock}</time>
      </div>
      <div className={'match-caption'+(scored?' is-goal':'')} aria-live="polite">
        {scored ? 'Goal  ' + goal.minute + '′' : 'Lusail  ·  Final 2022'}
      </div>
    </div>
    <Button className="exit-stadium" icon="exit" label="Return to house" onClick={onClose}/>
    <div className="match-controls" role="group" aria-label="Replay controls">
      <Button icon={ended?'again':paused?'play':'pause'} label={ended?'Replay goal':paused?'Play':'Pause'} onClick={toggle}/>
      <input ref={scrub} type="range" min={0} max={1} step={.001} defaultValue={0} aria-label="Replay position"
        onChange={e=>change({seconds:start+Number(e.target.value)*(finish(goal)-start)})}/>
      <Button className="next-goal" icon="next" label="Next goal" onClick={nextGoal}>Next goal</Button>
      <span aria-hidden="true" className="divider"/>
      <Button icon="seat" label={tier?'Switch to lower stand':'Switch to upper stand'}
        onClick={()=>change({tier:1-tier})}><span>{tier?'Upper stand':'Lower stand'}</span></Button>
      <Button icon="table" label="Replay on the foosball table" onClick={tableView}/>
    </div>
  </section>;
}
