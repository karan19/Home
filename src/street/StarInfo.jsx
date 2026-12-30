import React, {useEffect, useImperativeHandle, useRef, useState} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {constellations, lightYears, nearestStar, obscured} from './starPick';
import {pauseFlight} from './pilotFlight';
import './stars.css';

export function StarInfo({inspector}) {
  const [hit,setHit]=useState(null);
  const state=useRef(null);
  useImperativeHandle(inspector,()=>({
    get hit(){return state.current;},
    show(next) {
      if (state.current===next) return;
      state.current=next;
      setHit(next);
    },
    dismiss() {
      if (!state.current) return false;
      state.current=null;
      setHit(null);
      return true;
    },
  }),[]);
  if (!hit) return null;
  const {x,y,width,height,mag,az,alt,pinned,details}=hit;
  const [name,id,code,pc,type]=details;
  const bearing=['N','NE','E','SE','S','SW','W','NW'][Math.round(az/45)%8];
  const left=Math.max(10,Math.min(width-263,x>width/2 ? x-273 : x+20));
  const top=width<546 ? (y>height/2 ? y-(pinned?228:112) : y+22)
    : Math.max(10,Math.min(height-(pinned?218:99),y-(pinned?90:36)));
  return <>
    <div className="star-reticle" style={{left:x,top:y}} aria-hidden="true"/>
    <section className={'star-card'+(pinned?' is-pinned':'')} style={{left,top}}
      aria-label="Star information" aria-live="polite">
      {pinned && <button onClick={()=>inspector.current.dismiss()} aria-label="Close star details">×</button>}
      <div className="star-category">{constellations[code]}{name!==id && ' · '+id}</div>
      <strong>{name}</strong>
      {pinned ? <dl>
        <dt>Distance</dt><dd>{lightYears(pc).replace(/ ly$/,' light-years')}</dd>
        <dt>Apparent magnitude</dt><dd>{mag.toFixed(2)}</dd>
        <dt>Spectral type</dt><dd>{type || 'Unknown'}</dd>
        <dt>Seattle altitude</dt><dd>{Math.abs(alt).toFixed(1)}° {alt<0?'below':'above'}</dd>
        <dt>Azimuth</dt><dd>{az.toFixed(1)}° {bearing}</dd>
      </dl> : <span>{pc!=null && lightYears(pc)+' · '}Click for details</span>}
    </section>
  </>;
}

export function StarPicker({geometry,uniforms,points,inspector,modelRef,flight}) {
  const canvas=useThree(s=>s.gl.domElement);
  const camera=useThree(s=>s.camera);
  const data=useRef();
  useEffect(()=>{
    const controller=new AbortController();
    fetch('/star-details.json',{signal:controller.signal}).then(r=>r.json()).then(rows=>{
      if(!controller.signal.aborted) data.current=rows;
    }).catch(e=>{if(!controller.signal.aborted) console.warn('Cannot load star details',e);});
    return ()=>controller.abort();
  },[]);
  useEffect(()=>{
    let start,timer;
    const clear=()=>{
      clearTimeout(timer);
      inspector.current?.dismiss();
    };
    const pick=(clientX,clientY,pinned,touch)=>{
      const panel=inspector.current;
      if (!panel || !points.current || !data.current || (!pinned && panel.hit?.pinned)) return;
      const rect=canvas.getBoundingClientRect();
      const hit=nearestStar(geometry.attributes,uniforms,points.current.matrixWorld,camera,rect,
        clientX-rect.left,clientY-rect.top,touch?17:8);
      if (!hit || !data.current[hit.index] || obscured(hit,camera,modelRef.current)) return clear();
      if (pinned && flight?.playing) pauseFlight(flight);
      panel.show({...hit,width:rect.width,height:rect.height,pinned,details:data.current[hit.index]});
    };
    const down=e=>{
      clearTimeout(timer);
      start=e.isPrimary && e.button===0 ? {x:e.clientX,y:e.clientY} : null;
      // In flight a star can travel several pixels between press and release.
      if (start && flight?.playing) {
        pick(start.x,start.y,true,e.pointerType==='touch');
        start.picked=!!inspector.current?.hit?.pinned;
      }
    };
    const move=e=>{
      if (start || e.buttons) {
        if (start && Math.hypot(e.clientX-start.x,e.clientY-start.y)>4) { start=null; clear(); }
        return;
      }
      if (e.pointerType==='touch' || flight?.playing || inspector.current?.hit?.pinned) return;
      clearTimeout(timer);
      timer=setTimeout(()=>pick(e.clientX,e.clientY,false,false),64);
    };
    const up=e=>{
      if (start && !start.picked && Math.hypot(e.clientX-start.x,e.clientY-start.y)<=4)
        pick(e.clientX,e.clientY,true,e.pointerType==='touch');
      start=null;
    };
    const cancel=()=>{start=null;clear();};
    const leave=()=>{if (!inspector.current?.hit?.pinned) clear();};
    const handlers={pointerdown:down,pointermove:move,pointerup:up,pointercancel:cancel,pointerleave:leave,wheel:clear};
    for(const [event,fn] of Object.entries(handlers)) canvas.addEventListener(event,fn);
    window.addEventListener('resize',cancel);
    return ()=>{
      cancel();
      for(const [event,fn] of Object.entries(handlers)) canvas.removeEventListener(event,fn);
      window.removeEventListener('resize',cancel);
    };
  },[canvas,geometry,camera,inspector,points,modelRef,uniforms,flight]);

  // Never leave the label over a different star after the camera or clock moves.
  useFrame(()=>{
    const hit=inspector.current?.hit;
    if (!hit || !points.current) return;
    points.current.updateWorldMatrix(true,false);
    const current=nearestStar(geometry.attributes,uniforms,points.current.matrixWorld,camera,hit,hit.x,hit.y,4,hit.index);
    if (current?.index!==hit.index) inspector.current.dismiss();
  });
  return null;
}
