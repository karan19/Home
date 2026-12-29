import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { createStreetDetail } from './detailLevels.js';

function startWorker() {
  return new Worker(new URL('./detail.worker.js', import.meta.url), { type: 'module' });
}

export default function StreetDetail({ modelRef, ready }) {
  const details = useRef();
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
  // Reconcile on React commits, never traverse the scene during a walk.
  useLayoutEffect(() => { details.current?.refresh(modelRef.current); });
  useFrame(({ camera, size }) => {
    details.current?.update(camera, size.height);
  });
  return null;
}
