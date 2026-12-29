import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { VSMShadowMap } from 'three';
import { createStreetShadowCache } from './streetShadowCache.js';

export default function StreetShadows({ sun, modelRef, ready, light, showRoof, offsets, journey, atHome }) {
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
  }, [ready, light, showRoof, offsets, atHome, gl, invalidate]);

  // WalkToWork samples at -1. Read the resulting pose even on a paused
  // seek or final frame. Home interactions use the regular full shadow pass.
  useFrame(() => {
    const shadow = sun.current?.shadow, model = modelRef.current;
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
