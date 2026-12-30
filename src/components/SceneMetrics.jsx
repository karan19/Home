import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

// Whole-frame counters, including shadow and composer passes.
export default function SceneMetrics({ onSample, continuous = false, count = 120 }) {
  const gl = useThree((state) => state.gl);
  const samples = useRef([]);
  useEffect(() => {
    const previous = gl.info.autoReset;
    gl.info.autoReset = false;
    return () => { gl.info.autoReset = previous; };
  }, [gl]);
  useFrame((state, delta) => {
    // An idle demand-rendered canvas can sleep for minutes. Once a walk is
    // underway keep its slower frames too, so the rate reflects actual time.
    const idleGap = delta >= .25 && (!continuous || !samples.current.length);
    if (document.hidden || idleGap) {
      samples.current = [];
    } else if (delta > 0 && gl.info.render.calls) {
      samples.current.push({ ms: delta * 1000, calls: gl.info.render.calls, triangles: gl.info.render.triangles });
      if (samples.current.length >= count) {
        const frames = samples.current;
        const times = frames.map((frame) => frame.ms).sort((a, b) => a - b);
        onSample({
          count:times.length,
          fps: Math.round(1000 * times.length / times.reduce((total, ms) => total + ms, 0)),
          frameMs: Number(times[Math.floor(times.length / 2)].toFixed(1)),
          p95Ms: Number(times[Math.ceil(times.length * .95) - 1].toFixed(1)),
          calls: Math.round(frames.reduce((sum, frame) => sum + frame.calls, 0) / frames.length),
          triangles: Math.round(frames.reduce((sum, frame) => sum + frame.triangles, 0) / frames.length),
          dpr: gl.getPixelRatio(),
          geometries: gl.info.memory.geometries,
          textures: gl.info.memory.textures,
        });
        samples.current = [];
      }
    }
    gl.info.reset();
  }, -100);
  return null;
}
