import React, { useMemo } from 'react';
import { Object3D } from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import Placement from './Placement';
import { LOFT, ROOF, loftPoint } from '../config/loft';
import { STAIRCASE } from '../config/staircase';
import { STAIR_RAIL } from '../config/stairRailing';

RectAreaLightUniformsLib.init();

const loftCeiling = ROOF.position[1] - ROOF.size[1] / 2;
const loftFixture = (id, dx, dz) => loftPoint(id, dx, loftCeiling - LOFT.floor, dz);

// Positions are on the underside of the slab, relative to each furniture group.
// The game table also needs a small amount of task lighting during the day.
const fixtures = [
  { id: 'island', position: [-1.65, 2.7, -2.15], power: 12, color: '#ffe0bc', shadow: true },
  { id: 'sofa', position: [1.5, 2.7, 1.7], power: 14, color: '#ffd3a0', shadow: true },
  { id: 'bookshelf', position: [1.65, 2.7, -2.15], power: 6, color: '#ffcf97' },
  { id: 'desk', position: [-2.5, 5.7, -1.85], power: 8, color: '#ffdfbb' },
  { id: 'reading', position: [1, 5.7, 1], power: 13, color: '#ffd3a0', shadow: true },
  { id: 'coffee', position: [2.1, 5.7, -1.6], power: 6, color: '#ffcf97' },
  { id: 'listening', position: loftFixture('listening', -.8, 1.15), power: 10, color: '#ffce94' },
  { id: 'foosball', position: loftFixture('foosball', 0, 0), power: 16, daytime: 10, color: '#ffe3c3' },
  { id: 'feeding', position: loftFixture('feeding', -.3, 1.4), power: 5, color: '#ffe3c3' },
  { id: 'sketching', position: loftFixture('sketching', -.9, .5), power: 7, color: '#ffdaab' },
  // Light the telescope from the front left so the brass and tripod pick up an edge.
  { id: 'telescope', position: loftFixture('telescope', -.7, .35), power: 11, color: '#ffdfbb', shadow: true },
];

function Downlight({ position, color, intensity, shadows = false, distance = 4.1 }) {
  // Keep the target local so the beam stays vertical when the layout changes.
  const target = useMemo(() => new Object3D(), []);
  return <group position={position}>
    <mesh rotation-x={Math.PI / 2} position-y={-.004}>
      <ringGeometry args={[.065, .095, 24]} />
      <meshStandardMaterial color="#a19886" roughness={.75} />
    </mesh>
    <mesh rotation-x={Math.PI / 2} position-y={-.003}>
      <circleGeometry args={[.065, 24]} />
      <meshStandardMaterial color="#eae6dc" emissive={color} emissiveIntensity={intensity ? 1.45 : 0} />
    </mesh>
    {(intensity > 0 || !shadows) && <>
      <primitive object={target} position-y={-1} />
      <spotLight target={target} position-y={-.025} color={color} intensity={intensity}
        angle={1.16} penumbra={.87} distance={distance} decay={2}
        castShadow={shadows} shadow-mapSize={[512, 512]}
        shadow-camera-near={.1} shadow-bias={-.00025} shadow-normalBias={.012} />
    </>}
  </group>;
}

function LandingLight({ name, position, target, distance, active }) {
  const aim = useMemo(() => new Object3D(), []);
  return <group name={name} userData={{ skipExport: true }}>
    <primitive object={aim} position={target} />
    <spotLight position={position} target={aim} color="#ffd19a"
      intensity={active?.75:0} angle={1.25} penumbra={1} distance={distance} decay={2} />
  </group>;
}

export default function InteriorLights({ active = false, shadows = true }) {
  return <group name="Interior_Lights">
    {fixtures.map(({ id, position, color, power, daytime = 0, shadow }) =>
      <Placement key={id} id={id}>
        <Downlight position={position} color={color} intensity={active ? power * 1.28 : daytime}
          distance={active ? 4.45 : 4.1}
          shadows={shadows && !!shadow} />
      </Placement>
    )}
    {/* The stair openings need a longer throw to reach the lower steps. */}
    <Downlight position={[STAIRCASE.x, 5.7, 1.4]} color="#ffdaab" intensity={active ? 15 : 0} distance={7} />
    <Downlight position={[LOFT.stairX, loftCeiling, 1.4]} color="#ffdaab" intensity={active ? 15 : 0} distance={7} />
    {/* Leave the shadow-free street lights mounted at zero intensity by
        day. Three keys every lit shader by the number of each lamp type. */}
    {(active || !shadows) && STAIR_RAIL.lights.map(({ position, rotation, length }) =>
      <group key={position[0]} position={position} rotation={rotation} userData={{ skipExport: true }}>
        <rectAreaLight position-z={-.026} width={.025} height={length} color="#ffd19a" intensity={active?38:0} />
      </group>
    )}
    {(active || !shadows) && <>
      <LandingLight active={active} name="Landing_Light" {...STAIR_RAIL.landingLight} />
      <LandingLight active={active} name="Loft_Landing_Light" {...STAIR_RAIL.loftLandingLight} />
    </>}
    {/* A narrow light on the inside of the front post washes the back of the loft steps. */}
    {(active || !shadows) && <rectAreaLight position={[LOFT.west + .16, 4.05, 3.58]} rotation-y={-.27}
      width={.065} height={1.8} color="#ffdaac" intensity={active?43:0} userData={{ skipExport: true }} />}
  </group>;
}
