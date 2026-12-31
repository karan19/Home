import React, { useEffect, useMemo } from 'react';
import { KITCHEN } from '../../../config/groundFloorCoordinates.js';
import { stoneCounter, steelBasin, plumbing } from './millwork.js';

// Both kitchens share the construction details, each with its own
// counter profile, cut-out, tap clearance and finish.
export default function Countertop({layout=KITCHEN.kitchen,metal='#ffffff',stone='#dfd9cf'}) {
  const parts=useMemo(()=>[stoneCounter(layout),steelBasin(layout),plumbing(layout)],[layout]);
  useEffect(()=>()=>parts.forEach(g=>g.dispose()),[parts]);
  return <>
    <mesh name="Quartz counter" geometry={parts[0]} castShadow receiveShadow>
      <meshStandardMaterial color={stone} roughness={.31} userData={{surface:'quartz'}}/>
    </mesh>
    <mesh name="Sink" geometry={parts[1]} castShadow receiveShadow>
      <meshStandardMaterial vertexColors metalness={.72} roughness={.27} userData={{surface:'metal'}}/>
    </mesh>
    <mesh name="Faucet" geometry={parts[2]} castShadow receiveShadow>
      <meshStandardMaterial vertexColors color={metal} metalness={.86} roughness={.184} userData={{surface:'metal'}}/>
    </mesh>
  </>;
}
