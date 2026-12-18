import { RoundedBox } from '@react-three/drei';
import RepeatedMesh from '../../RepeatedMesh';
import { useFinishes } from '../../../context/Finishes';
import React from 'react';
import BarStool from './BarStool';
import IslandBreakfast from './IslandBreakfast';
import { KITCHEN } from '../../../config/groundFloorCoordinates';

function KitchenIsland({ position }) {
  const { veneer, stone } = useFinishes();
  const { base, countertop, barStools } = KITCHEN.kitchenIsland;


  return (
    <group position={position} name="Kitchen_Island">
      {/* Island base */}
      <mesh position={[0, base.positionY, 0]} castShadow receiveShadow>
        <boxGeometry args={[base.width, base.height, base.depth]} />
        <meshStandardMaterial map={veneer} color="#71523e" roughness={.58} />
      </mesh>

      <RepeatedMesh positions={Array.from({length:34},(_,i)=>[(i-16.5)*.044,.515,.407])}
        args={[.035,.76,.016]} material={{map:veneer,color:'#b68760',roughness:.52}} receiveShadow/>
      {[-1,1].map(side=><RoundedBox key={side} position={[side*.774,.505,0]} args={[.048,.806,.848]}
        radius={.005} smoothness={2} receiveShadow castShadow>
        <meshStandardMaterial map={stone} roughness={.33}/>
      </RoundedBox>)}
      <RoundedBox position={[0, countertop.positionY, 0]} args={[countertop.width, countertop.height, countertop.depth]}
        radius={.008} smoothness={2} castShadow receiveShadow>
        <meshStandardMaterial map={stone} roughness={.28} />
      </RoundedBox>

      <IslandBreakfast />

      {/* Bar stools */}
      {barStools.positions.map((pos, i) => (
        <BarStool key={i} position={pos} />
      ))}

    </group>
  );
}

export default KitchenIsland;
