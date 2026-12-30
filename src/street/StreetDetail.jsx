import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { spacing, wrappedX } from './addresses';
import { createStreetDetail } from './detailLevels.js';

function startWorker() {
  return new Worker(new URL('./detail.worker.js', import.meta.url), { type: 'module' });
}

export default function StreetDetail({ modelRef, ready, loop, flight }) {
  const details = useRef(), sector=useRef(null);
  const invalidate = useThree(state => state.invalidate);
  useLayoutEffect(() => {
    if (!ready || typeof Worker === 'undefined') return;
    const manager = createStreetDetail(startWorker, invalidate);
    details.current = manager;
    return () => {
      details.current = null;
      manager.dispose();
    };
  }, [ready, invalidate]);
  // React can replace fitted clones when a room or its palette changes.
  // Reconcile on commits and when a room moves to the next lap.
  useLayoutEffect(() => { details.current?.refresh(modelRef.current); });
  useFrame(({ camera, size, gl }) => {
    if (flight?.orbitOnly) return;
    const next=loop?.follow ? Math.floor(wrappedX(loop.distance)/spacing) : null;
    if (sector.current!==next) {
      sector.current=next;
      details.current?.refresh(modelRef.current);
    }
    details.current?.update(camera, size.height * gl.getPixelRatio(),loop?.follow ? size.height : 0);
  });
  return null;
}
