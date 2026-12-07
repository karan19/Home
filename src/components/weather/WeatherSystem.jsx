import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sky } from '@react-three/drei';
import NightSky from './NightSky';
import { createPrecipitation, advancePrecipitation } from './precipitation';

/**
 * Weather System Component
 * 
 * Features:
 * - Dynamic sky with realistic sun position
 * - Rain particle system
 * - Seasonal variations
 * - Day/night cycle support
 */

function WeatherSystem({ 
  dayMode = true,
  weather = 'clear' // 'clear', 'rain', 'snow'
}) {
  const points = useRef();

  // Sky configuration based on day/night
  const skyConfig = useMemo(() => {
    if (dayMode) {
      return {
        sunPosition: [100, 20, 100],
        turbidity: 8,
        rayleigh: 1,
        mieCoefficient: 0.005,
        mieDirectionalG: 0.8,
        elevation: 2,
        azimuth: 180
      };
    } else {
      return {
        sunPosition: [100, -20, 100],
        turbidity: 10,
        rayleigh: 0.5,
        mieCoefficient: 0.005,
        mieDirectionalG: 0.8,
        elevation: -2,
        azimuth: 180
      };
    }
  }, [dayMode]);

  const particles = useMemo(() => createPrecipitation(weather), [weather]);

  useFrame(({ clock }, delta) => {
    if (!particles || !points.current) return;
    advancePrecipitation(particles, clock.elapsedTime, delta);
    points.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <group name="Weather_System">
      {/* Dynamic Sky */}
      {dayMode && <Sky
        distance={450000}
        sunPosition={skyConfig.sunPosition}
        inclination={0}
        azimuth={0.25}
        {...skyConfig}
      />}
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
