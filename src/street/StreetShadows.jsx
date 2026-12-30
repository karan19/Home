import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { VSMShadowMap } from 'three';
import { addresses, spacing, wrappedX } from './addresses';
import { streetArc } from './streetScale';
import { roadFrame } from './planet';
import { createStreetShadowCache } from './streetShadowCache.js';

const home=roadFrame(0,9.18);

export default function StreetShadows({ street, place, sun, modelRef, ready, light, showRoof, offsets, journey, atHome }) {
  const cache = useRef(null);
  const gl = useThree(state => state.gl);
  const invalidate = useThree(state => state.invalidate);
  useLayoutEffect(() => {
    const reset = () => {
      cache.current?.dispose();
      cache.current = null;
    };
    const restore = () => { reset(); invalidate(); };
    gl.domElement.addEventListener('webglcontextrestored', restore);
    invalidate();
    return () => {
      gl.domElement.removeEventListener('webglcontextrestored', restore);
      reset();
    };
  }, [ready, light, showRoof, offsets, atHome, street, gl, invalidate]);

  // WalkToWork samples at -1. Read the resulting pose even on a paused
  // seek or final frame. Home interactions use the regular full shadow pass.
  useFrame(() => {
    const shadow = sun.current?.shadow, model = modelRef.current;
    // Keep the original shadow resolution. Move both ends of the light
    // together every quarter block, leaving the cache valid in between.
    if (shadow) {
      const m=journey.current?.motion;
      const x=m?.streetX ?? (m ? wrappedX(m.distance) : addresses[place] ?? 0);
      const step=spacing/4;
      const z=m?.manual ? 11+step*Math.round((m.z-11)/step) : 11;
      const center=street ? streetArc(Math.round(x/step)*step,z) : {x:8,y:0,angle:0};
      const target=sun.current.target;
      if (target.position.x!==center.x || target.position.y!==center.y || target.position.z!==z) {
        target.position.set(center.x,center.y,z);
        shadow.needsUpdate=true;
      }
      // Pivot around local east as well as north, including out at sea.
      const {angle,latitude}=street ? center : home;
      const dx=light.position[0]-8, dy=light.position[1], dz=light.position[2]-11;
      const cos=Math.cos(angle), sin=Math.sin(angle);
      const y=dy*Math.cos(latitude)-dz*Math.sin(latitude);
      sun.current.position.set(center.x+cos*dx-sin*y,center.y+sin*dx+cos*y,
        z+dy*Math.sin(latitude)+dz*Math.cos(latitude));
    }
    const enabled = ready && !atHome && shadow && model && gl.shadowMap.type !== VSMShadowMap;
    if (cache.current && (!enabled || cache.current.shadow !== shadow || cache.current.model !== model)) {
      cache.current.dispose();
      cache.current = null;
    }
    if (!enabled) return;
    cache.current ??= createStreetShadowCache(shadow, model);
    cache.current.update(journey.current);
  });
  return null;
}
