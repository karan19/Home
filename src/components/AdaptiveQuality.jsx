import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { createQualityMonitor } from '../utils/qualityMonitor';

export default function AdaptiveQuality({ onDecline, minimumFps }) {
  const monitor = useMemo(() => createQualityMonitor(minimumFps), [minimumFps]);
  useFrame((_, delta) => {
    if (monitor(delta, !document.hidden)) onDecline();
  });
  return null;
}
