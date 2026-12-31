import React from 'react';
import { RoundedBox } from '@react-three/drei';
import BarStool from './BarStool';
import IslandBreakfast from './IslandBreakfast';
import { KITCHEN } from '../../../config/groundFloorCoordinates';
import { Parts } from '../../../street/Parts';
import { islandWood, pendantProfile } from './millwork.js';

export default function KitchenIsland({ position, night=false }) {
  const { countertop, barStools } = KITCHEN.kitchenIsland;
  return (
    <group position={position} name="Kitchen_Island">
      <Parts build={islandWood} architecture/>
      <RoundedBox radius={.005} smoothness={1} args={[countertop.width,countertop.height,countertop.depth]}
        position-y={countertop.positionY} castShadow receiveShadow>
        <meshStandardMaterial color="#ded9cc" roughness={.31} userData={{surface:'quartz'}}/>
      </RoundedBox>
      {[-1,1].map(s=><React.Fragment key={s}>
        <RoundedBox radius={.004} smoothness={1} args={[.047,.799,.85]}
          position={[s*.776,.5,0]} castShadow receiveShadow>
          <meshStandardMaterial color="#ded9cc" roughness={.31} userData={{surface:'quartz'}}/>
        </RoundedBox>
        <mesh position-x={s*.467} castShadow receiveShadow>
          <latheGeometry args={[pendantProfile,40]}/>
          <meshStandardMaterial color="#383e39" roughness={.326} metalness={.42}/>
        </mesh>
        <mesh position={[s*.467,2.167,0]}>
          <sphereGeometry args={[.061,24,14]}/>
          <meshStandardMaterial color="#fff3d5" emissive="#ffd09c" emissiveIntensity={night?2.24:.04} roughness={.45}/>
        </mesh>
      </React.Fragment>)}
      <IslandBreakfast />
      {barStools.positions.map((pos, i) => (
        <BarStool key={i} position={pos} />
      ))}
    </group>
  );
}
