import React from 'react';
import { RoundedBox } from '@react-three/drei';
import FlyingPaper from './FlyingPaper';
import EveningLights from './EveningLights';
import LampPostHotspot from './LampPostHotspot';
import Lawn, { PathGrass } from './Lawn';
import { steppingStones } from './lawnGeometry';
import RepeatedMesh from '../RepeatedMesh';
import { OUTSIDE } from '../../config/outsideCoordinates';
import { EXTRA_DEPTH, EXTRA_WIDTH } from '../../config/footprint';

const { yard, mailbox } = OUTSIDE;
const [lampX, lampZ] = yard.lamps[0];

function Compound({ dayMode = false, mailReady = false, mailScheduled = false, interactive = true }) {
  // Simple toggle: ON = day (white), OFF = night (orange)
  const lightColor = '#ffe0ac';
  return (
    <group name="Compound">
      <EveningLights active={!dayMode} />
      {/* Clickable backyard lamp post (kitchen side): Dwight Schrute audio */}
      {interactive && <LampPostHotspot position={[lampX, 1.4, lampZ]} />}
      <React.Suspense fallback={null}>
        <Lawn position={yard.position} size={yard.size}/>
        <PathGrass level={yard.position[1]+yard.size[1]/2}/>
      </React.Suspense>

      {/* Spaced stones leave the existing lawn visible between each step. */}
      <group name="Grass_Stepping_Stone_Walkway">
        {steppingStones.map(([x,z], i) => (
          <RoundedBox key={z} args={[1.12, .055, .50]} radius={.025} smoothness={3}
            position={[x, -.2225, z]} castShadow receiveShadow>
            <meshStandardMaterial color={i % 2 ? '#c5bfb0' : '#d0c9b9'} roughness={.95} />
          </RoundedBox>
        ))}
      </group>

      {/* Slanted ramp to platform */}
      <mesh 
        position={[0, -0.05, -1]} 
        rotation={[Math.atan(0.3 / 2), 0, 0]}
        castShadow 
        receiveShadow
      >
        <boxGeometry args={[1.5, 0.02, 2]} />
        <meshStandardMaterial color="#CCCCCC" roughness={0.6} metalness={0} />
      </mesh>

      {/* Concrete patio around house entrance (shortened to not overlap walls) */}
      <mesh position={[yard.position[0], -0.18, -1 + yard.position[2]]} receiveShadow>
        <boxGeometry args={[10 + EXTRA_WIDTH, 0.02, 4 + EXTRA_DEPTH]} />
        <meshStandardMaterial color="#CCCCCC" roughness={0.6} metalness={0} />
      </mesh>



      {/* MAILBOX (at edge of green grass, facing outward) */}
      <group name="Mailbox" position={mailbox.position}>
        {/* Post */}
        <mesh position={[0, 0.6, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 1.2, 8]} />
          <meshStandardMaterial color="#654321" roughness={0.5} metalness={0} />
        </mesh>

        {/* Mailbox body */}
        <mesh position={[0, mailbox.height, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.3, 0.2, mailbox.depth]} />
          <meshStandardMaterial color="#CC0000" roughness={0.4} metalness={0.2} />
        </mesh>

        {/* Mailbox door (front) */}
        <mesh position={[0, mailbox.height, mailbox.depth / 2 + .001]} castShadow>
          <boxGeometry args={[0.28, 0.18, 0.002]} />
          <meshStandardMaterial color="#AA0000" roughness={0.4} metalness={0.2} />
        </mesh>

        {/* The paper and the dark opening share the same street-facing origin.
            The front panel occludes the part of the sheet already inside. */}
        <group name="Mail_Slot" position={[0, mailbox.height + mailbox.slotOffset, mailbox.depth / 2 + .003]}>
          <mesh>
            <boxGeometry args={[mailbox.slotWidth, mailbox.slotHeight, .002]} />
            <meshStandardMaterial color="#310f0f" roughness={.85} />
          </mesh>
          <mesh position={[0, mailbox.slotHeight / 2 + .004, .001]} castShadow>
            <boxGeometry args={[mailbox.slotWidth + .014, .008, .016]} />
            <meshStandardMaterial color="#cc2824" roughness={.45} />
          </mesh>
          {mailReady && <FlyingPaper scheduled={mailScheduled}/>}
        </group>

        {/* Flag */}
        <mesh position={[0.16, 1.35, 0]} castShadow>
          <boxGeometry args={[0.08, 0.03, 0.01]} />
          <meshStandardMaterial color="#CC0000" roughness={0.4} metalness={0.2} />
        </mesh>

        {/* Flag pole */}
        <mesh position={[0.15, 1.3, 0]} castShadow>
          <cylinderGeometry args={[0.005, 0.005, 0.1, 6]} />
          <meshStandardMaterial color="#2C2C2C" roughness={0.3} metalness={0.5} />
        </mesh>
      </group>

      {/* LAMP POSTS (4 at corners of green field) */}
      <RepeatedMesh name="Lamp_Posts" shape="cylinder" args={[0.05, 0.05, 3, 8]}
        positions={yard.lamps.map(([x, z]) => [x, 1.25, z])}
        material={{color:'#35332e',roughness:0.4,metalness:0.6}} castShadow />
      <RepeatedMesh name="Lamp_Fixtures" args={[0.2, 0.2, 0.2]}
        positions={yard.lamps.map(([x, z]) => [x, 2.75, z])}
        material={{color:lightColor,emissive:lightColor,emissiveIntensity:dayMode ? 0 : 1.2,roughness:0.2}} />

    </group>
  );
}

export default Compound;
