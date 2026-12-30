import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Quaternion, Vector3 } from 'three';
import { createQualityMonitor } from '../utils/qualityMonitor.js';
import { displayScale, walkingPixelLimit } from './displayScale.js';

export default function StreetResolution({quality,mode,flight,loop,walking,playing,canvasRatio,active,onDecline}) {
  const walkLimit=useMemo(walkingPixelLimit,[walking,mode]);
  const state=useMemo(()=>({
    position:new Vector3(),rotation:new Quaternion(),camera:null,zoom:0,lastMove:-Infinity,
    wake:null,monitor:createQualityMonitor(57),
  }),[]);
  useEffect(()=>()=>clearTimeout(state.wake),[state]);
  useFrame(({camera,gl,size,setDpr,invalidate},delta)=>{
    if(!active) return;
    const now=performance.now();
    const zoom=camera.projectionMatrix.elements[5];
    // A fixed shot of the weights or the coffee bar can still contain
    // a moving resident. Resolve it at rest only after playback pauses.
    const moved=camera===state.camera && (
      playing || !!loop?.swim || (flight?.playing && flight.saturn && (flight.speed>.01 || flight.mode==='transfer')) ||
      state.position.distanceToSquared(camera.position)>.000006 ||
      1-Math.abs(state.rotation.dot(camera.quaternion))>.00000015 ||
      Math.abs(zoom-state.zoom)>.0001
    );
    state.camera=camera;
    state.position.copy(camera.position);
    state.rotation.copy(camera.quaternion);
    state.zoom=zoom;
    if(moved) {
      state.lastMove=now;
      // Demand rendering can stop the instant the pointer is released.
      // Schedule one more frame to resolve fine details in that case.
      if(!state.wake) {
        const settle=()=>{
          const ms=state.lastMove+650-performance.now();
          if(ms>1) state.wake=setTimeout(settle,ms+8);
          else { state.wake=null; invalidate(); }
        };
        state.wake=setTimeout(settle,675);
      }
    }
    const moving=now-state.lastMove<625;
    const automatic=mode==='Auto';
    // An idle boat and a stationary sky deliberately render at 20 Hz
    // or on demand. Only count frames during movement or playback.
    if(automatic && state.monitor(delta,moved && !document.hidden)) onDecline();
    const motionLimit=automatic && walking ? walkLimit(delta,moved && !document.hidden,gl.getPixelRatio()) : Infinity;
    const ratio=displayScale({...size,native:window.devicePixelRatio,quality,automatic,moving,flight:!!flight,motionLimit});
    // Canvas also configures the renderer on parent updates. Preserve
    // this size across telemetry samples rather than reallocating twice.
    canvasRatio.current=ratio;
    if(Math.abs(gl.getPixelRatio()-ratio)>.009) setDpr(ratio);
  });
  return null;
}
