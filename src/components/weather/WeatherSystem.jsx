import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import NightSky from './NightSky';
import { createPrecipitation, advancePrecipitation } from './precipitation';

function WeatherSystem({ 
  dayMode = true,
  weather = 'clear' // 'clear', 'rain', 'snow'
}) {
  const points = useRef();

  const particles = useMemo(() => createPrecipitation(weather), [weather]);

  useFrame(({ clock }, delta) => {
    if (!particles || !points.current) return;
    advancePrecipitation(particles, clock.elapsedTime, delta);
    points.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <group name="Weather_System">
      {!dayMode && weather === 'clear' && <NightSky />}

      {particles && (
        <points key={weather} ref={points} raycast={() => null}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[particles.positions, 3]} />
          </bufferGeometry>
          <pointsMaterial
            size={particles.size}
            color={weather === 'snow' ? 0xffffff : 0xadd8e6}
            transparent
            opacity={weather === 'snow' ? .8 : .6}
            sizeAttenuation
          />
        </points>
      )}
    </group>
  );
}

export default WeatherSystem;
