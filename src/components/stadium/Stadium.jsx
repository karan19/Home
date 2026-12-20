import Highlights from './Highlights';
import Button from './ReplayButton';
import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ACESFilmicToneMapping } from 'three';
import Pitch from './Pitch';
import Stands from './Stands';
import Athletes from './Athletes';
import MatchBall from './MatchBall';
import { runnerView } from './runnerCamera';
import { nextReplay, replayById, matchReplays } from './replays';

function rateAt({seconds,slow,replay}){
  return slow && seconds>=replay.strike-1.65 && seconds<replay.strike+1.04 ? .4 : 1;
}

function Match({playback,update,audio,replay}){
  const {goal,end}=replay;
  useFrame(({camera,invalidate},delta)=>{
    const state=playback.current;
    if(!state.paused){
      const rate=rateAt(state);
      state.seconds=Math.min(end,state.seconds+Math.min(delta,.08)*rate);
      state.paused=state.seconds>=end;
      if(!state.paused) invalidate();
      update();
    }
    const track=audio.current;
    if(track){
      if(state.paused || state.seconds<0 || state.muted) track.pause();
      else {
        const speed=rateAt(state);
        if(track.playbackRate!==speed) track.playbackRate=speed;
        if(Math.abs(track.currentTime-state.seconds)>.16) track.currentTime=state.seconds;
        if(track.paused) track.play().catch(()=>{state.muted=true;update()});
      }
    }
    runnerView(camera,goal,state.seconds,state.look);
  },-2);

  return <>
    <color attach="background" args={['#081324']} />
    <fog attach="fog" args={['#1c2a3b', 75, 244]} />
    <hemisphereLight args={['#eff6ff','#acc69b',1.55]} />
    <directionalLight position={[32,54,38]} color="#fff7ee" intensity={2.15}/>
    <directionalLight position={[-30,40,-42]} color="#d8ecff" intensity={1.45}/>
    <Stands quarter={goal.quarter}/>
    <Pitch quarter={goal.quarter} playback={playback} />
    <Athletes motion={replay} playback={playback} />
    <MatchBall playback={playback}/>
  </>;
}

function readState({replay,seconds,paused,muted,slow}){
  const {goal,end}=replay;
  const when=Math.floor(goal.clock+Math.max(0,seconds));
  return {scored:seconds>=goal.goalTime, paused, muted, slow, ended:seconds>=end,
    clock:goal.kick ? `PK ${goal.kick}/${goal.quarter?10:8}` : Math.floor(when/60)+':'+String(when%60).padStart(2,'0')};
}

export default function Stadium({visible,onClose,initial}){
  const [films,setFilms]=useState(false);
  const [replay,setReplay]=useState(initial);
  const {goal,start,end,strike,name,number}=replay;
  const total=goal.quarter?10:8;
  const keeper=goal.quarter?replayById(replay.id==='ned-save1'||(!goal.keeperView && goal.kick===3)?'ned-save3':'ned-save1'):replayById(replay.id==='lloris' || (!goal.keeperView && goal.minute>=118)?'martinez':'lloris');
  const playback=useRef({goal,replay,seconds:start,muted:true,slow:false,look:{yaw:0,pitch:0},
    paused:window.matchMedia('(prefers-reduced-motion: reduce)').matches});
  const [view,setView]=useState(()=>readState(playback.current));
  const last=useRef(view),render=useRef(),scrub=useRef(),audio=useRef(),drag=useRef();
  const {scored,paused,muted,slow,ended,clock}=view;

  function update(){
    const state=playback.current, next=readState(state);
    if(scrub.current){
      scrub.current.value=state.seconds;
      scrub.current.style.setProperty('--progress',100*(state.seconds-start)/(end-start)+'%');
    }
    if(Object.keys(next).some(k=>next[k]!==last.current[k])){
      last.current=next;
      setView(next);
    }
  }
  function change(values){
    Object.assign(playback.current,values);
    render.current?.();
    update();
  }
  function select(next){
    if(next===replay) return change({seconds:start,paused:false,look:{yaw:0,pitch:0}});
    audio.current?.pause();
    const state=playback.current;
    Object.assign(state,{goal:next.goal,replay:next,seconds:next.start,paused:false,look:{yaw:0,pitch:0}});
    setReplay(next);
    setView(last.current=readState(state));
  }
  useEffect(()=>{
    render.current?.();
  },[replay]);
  useEffect(()=>{
    if(!films && ended && goal.kick && goal.kick<total && !goal.keeperView && visible){
      const timer=setTimeout(()=>select(nextReplay(replay)),350);
      return ()=>clearTimeout(timer);
    }
  },[films,ended,visible,replay]);
  function toggle(){
    const state=playback.current;
    if(state.seconds>=end && goal.kick===total) return select(replayById(goal.quarter?'ned-pk1':'pk1'));
    change(state.seconds>=end?{seconds:start,paused:false,look:{yaw:0,pitch:0}}:{paused:!state.paused});
  }
  useEffect(()=>{
    if(visible && !films) render.current?.();
    else audio.current?.pause();
  },[visible,films]);
  useEffect(()=>{
    const key=e=>{
      if(!films && e.code==='Space' && !e.target.closest('button,input')){
        e.preventDefault();
        if(!e.repeat) toggle();
      }
    };
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  },[replay,films]);

  return <section className="stadium-view">
    {replay.audio && <audio key={replay.id} ref={audio} src={replay.audio} preload="auto"/>}
    {films && <Highlights quarter={goal.quarter} visible={visible} muted={muted} onKeeper={id=>{setFilms(false);select(replayById(id))}} onBack={()=>setFilms(false)}/>}
    <div inert={films||undefined} style={{visibility:films?"hidden":"visible"}}>
    <div className="runner-view" onPointerDown={e=>{
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current={x:e.clientX,y:e.clientY,...playback.current.look};
    }} onPointerMove={e=>{
      const d=drag.current;
      if(d) change({look:{yaw:d.yaw+(e.clientX-d.x)*.004,
        pitch:Math.max(-.75,Math.min(.58,d.pitch+(e.clientY-d.y)*.004))}});
    }} onLostPointerCapture={()=>{drag.current=null;change({look:{yaw:0,pitch:0}})}}>
      <Canvas camera={{near:.32,far:320,fov:72}} dpr={[1,1.75]}
        onCreated={({invalidate})=>{render.current=invalidate}}
        frameloop={visible && !films?'demand':'never'} gl={{antialias:true,toneMapping:ACESFilmicToneMapping}}>
        {/* Loading a different squad must never suspend the dialog or
            dispose its WebGL context. Keep the replay clock inside too. */}
        <React.Suspense fallback={null}>
          <Match replay={replay} playback={playback} audio={audio} update={update}/>
        </React.Suspense>
      </Canvas>
    </div>
    <div className="match-score">
      <div className="match-scoreline">
        <span className="arg-side">ARG</span><strong>{scored?goal.after:goal.before}</strong>
        <span className={goal.quarter?'ned-side':'fra-side'}>{goal.quarter?'NED':'FRA'}</span><time>{clock}</time>
      </div>
      <div className={'match-caption'+(scored?' is-goal':'')} aria-live="polite">
        {number} · {name} / {scored?(goal.result??'Goal'):'POV'}{!goal.kick && ` · ${goal.minute}′`}
      </div>
    </div>
    <select className="replay-picker" aria-label="Choose match and replay" value={replay.id}
      onChange={e=>select(replayById(e.target.value))}>
      {[true,false].map(quarter=><optgroup key={String(quarter)} label={quarter?'Quarter-final · Argentina – Netherlands':'Final · Argentina – France'}>
        {matchReplays.filter(r=>!!r.goal.quarter===quarter).map(r=>
          <option key={r.id} value={r.id}>{quarter?'NED':'FRA'} · {r.goal.kick?'PK '+r.goal.kick:r.goal.minute+'′'} · {r.name}
            {r.goal.keeperView?' · Save':r.id==='ned-assist'?' · Assist':r.id==='ned-free-kick'?' · Free kick':r.goal.result==='POST'?' · Post':''}</option>)}
      </optgroup>)}
    </select>
    <Button className="open-keeper" icon="eye" label={keeper.name+' POV'} onClick={()=>select(keeper)}>{keeper.name} POV</Button>
    <Button className="open-highlights" icon="play" label="Match highlights" onClick={()=>{
      change({paused:true});
      audio.current?.pause();
      setFilms(true);
    }}>Highlights</Button>
    <Button className="exit-stadium" icon="exit" label="Return to table" onClick={onClose}/>
    <div className="match-controls" role="group" aria-label="Replay controls">
      <Button icon={ended?'again':paused?'play':'pause'} label={ended?(goal.keeperView?'Replay save':goal.kick===total?'Replay shootout':'Replay goal'):paused?'Play':'Pause'} onClick={toggle}/>
      <input key={replay.id} ref={scrub} type="range" min={start} max={end} step={.001} defaultValue={start} aria-label="Replay position"
        onChange={e=>change({seconds:Number(e.target.value),paused:true})}/>
      <Button icon="goal" label="Slow motion finish" aria-pressed={slow} onClick={()=>
        change(slow?{slow:false}:{slow:true,seconds:Math.max(0,strike-1.75),paused:false})}>Slow<span> finish</span></Button>
      <Button icon="next" label={goal.kick===total?(goal.quarter?'Restart shootout':'First goal'):goal.kick?'Next kick':goal.quarter?(goal.minute===121?'Penalty shootout':'Next moment'):goal.minute>=118?'Penalty shootout':'Next goal'} onClick={()=>select(nextReplay(replay))}/>
      {replay.audio && <Button icon={muted?'mute':'sound'} label={muted?'Enable match audio':'Mute match audio'} onClick={()=>change({muted:!muted})}/>}
    </div>
    </div>
  </section>;
}
