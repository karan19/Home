import React from 'react';
import { RoundedBox } from '@react-three/drei';
import Mailbox from './Mailbox';
import EveningLights from './EveningLights';
import LampPostHotspot from './LampPostHotspot';
import Lawn, { PathGrass } from './Lawn';
import { steppingStones } from './lawnGeometry';
import VictorianLanterns from '../../shared/VictorianLanterns';
import { OUTSIDE, lawnY } from '../../config/outsideCoordinates';

const { yard } = OUTSIDE;
const [lampX, lampZ] = yard.lamps[0];

function Compound({ dayMode = false, mailReady = false, mailScheduled = false, interactive = true }) {
  return (
    <group name="Compound">
      <EveningLights active={!dayMode} />
      {/* Clickable backyard lamp post (kitchen side): Dwight Schrute audio */}
      {interactive && <LampPostHotspot position={[lampX, 1.4, lampZ]} />}
      <React.Suspense fallback={null}>
        <Lawn position={yard.position} size={yard.size} night={!dayMode}/>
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

      <Mailbox ready={mailReady} scheduled={mailScheduled}/>
      <group position-y={lawnY}>
        <VictorianLanterns posts={yard.lamps} garden night={!dayMode}/>
      </group>
    </group>
  );
}

export default Compound;
