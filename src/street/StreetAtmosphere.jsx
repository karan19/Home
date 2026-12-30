import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CanvasTexture, DynamicDrawUsage, Vector3 } from 'three';
import { midX, longitude, midZ, surface, radius } from './planet';
import { walkingRadius, streetSurface } from './streetScale';
import { wrappedX, spacing } from './addresses';
import { pavementY } from './plan';
import { buildingLots, nearbyLot } from './buildingLots';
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

// Rain and snow share the buildings’ street addresses. Move each particle
// onto the visible approach when the viewer crosses the lap boundary.
function weatherField(length, street) {
  const dest = new Float32Array(length), p = new Vector3(), n = new Vector3();
  const sample=street ? streetSurface : surface;
  const center=new Vector3(midX,street ? -walkingRadius : -radius,midZ);
  const lots=buildingLots(street), ids=['home','cafe','office','gym'];
  function project(source,viewer) {
    for(let i=0;i<length;i+=3) {
      const x=source[i], z=source[i+2], height=source[i+1]-pavementY;
      const at=viewer==null ? x : viewer+longitude(x-viewer+midX);
      const id=ids[(Math.round(x/spacing)+4)%4];
      const lot=street ? nearbyLot(id,at) : lots[id];
      if (Math.abs(at-lot.streetCenter)<lot.width/2 && Math.abs(z-lot.middle)<lot.length/2) {
        p.set(at,source[i+1],z).applyMatrix4(lot.pathMatrix);
      } else {
        sample(at,z,p);
        p.addScaledVector(n.subVectors(p,center).normalize(),height);
        p.y+=pavementY;
      }
      p.toArray(dest,i);
    }
  }
  return {dest,project};
}

function Precipitation({ weather, night, street, loop }) {
  const snow = weather === 'snow';
  const particles = useMemo(() => streetPrecipitation(weather,Math.random,true), [weather]);
  const field = useMemo(()=>weatherField(particles.positions.length,street),[particles,street]);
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
    field.project(particles.positions,street && loop ? wrappedX(loop.distance) : null);
    positions.current.needsUpdate = true;
    // Orthographic point sizes are screen pixels, independent of camera zoom.
    if (snow) material.current.size = Math.max(2.3, Math.min(7, camera.zoom * .052));
  });

  const geometry = <bufferGeometry>
    <bufferAttribute ref={positions} attach="attributes-position"
      args={[field.dest, 3]} usage={DynamicDrawUsage}/>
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

export default function StreetAtmosphere({ weather = 'clear', night, street, loop }) {
  return weather === 'rain' || weather === 'snow'
    ? <Precipitation loop={loop} street={street} key={weather} weather={weather} night={night}/> : null;
}
