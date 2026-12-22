import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CanvasTexture, DynamicDrawUsage } from 'three';
import { streetPrecipitation } from './atmosphere.js';

function flakeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(16,16,7,16,16,16);
  gradient.addColorStop(0,'white');
  gradient.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,32,32);
  return new CanvasTexture(canvas);
}

function Precipitation({ weather, night }) {
  const snow = weather === 'snow';
  const particles = useMemo(() => streetPrecipitation(weather), [weather]);
  const flake = useMemo(() => snow ? flakeTexture() : null, [snow]);
  const positions = useRef(), material = useRef();
  const invalidate = useThree(state => state.invalidate);
  useEffect(() => {
    // In an otherwise idle street, limit the demand renderer to 30 fps.
    const timer = setInterval(invalidate, 1000 / 30);
    return () => {
      clearInterval(timer);
      flake?.dispose();
    };
  }, [invalidate, flake]);
  useFrame(({ clock, camera }, delta) => {
    particles.advance(clock.elapsedTime, delta);
    positions.current.needsUpdate = true;
    // Orthographic point sizes are screen pixels, independent of camera zoom.
    if (snow) material.current.size = Math.max(2.3, Math.min(7, camera.zoom * .052));
  });

  const geometry = <bufferGeometry>
    <bufferAttribute ref={positions} attach="attributes-position"
      args={[particles.positions, 3]} usage={DynamicDrawUsage}/>
  </bufferGeometry>;
  return snow ? <points raycast={() => null} frustumCulled={false}>
    {geometry}
    <pointsMaterial ref={material} map={flake} sizeAttenuation={false} transparent
      opacity={night ? .74 : .9} depthWrite={false} toneMapped={false}/>
  </points> : <lineSegments raycast={() => null} frustumCulled={false}>
    {geometry}
    <lineBasicMaterial color="#c9e6ff" transparent opacity={night ? .34 : .5}
      depthWrite={false} toneMapped={false}/>
  </lineSegments>;
}

export default function StreetAtmosphere({ weather = 'clear', night }) {
  return weather === 'rain' || weather === 'snow'
    ? <Precipitation key={weather} weather={weather} night={night}/> : null;
}
