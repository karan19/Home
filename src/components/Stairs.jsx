import React from 'react';
import { useHousePalette } from '../context/HousePalette';
import StairFlight from './StairFlight';
import { STAIR_RAIL } from '../config/stairRailing';
import { useRoomFrame } from './useRoomFrame';
import { useStairWood } from './useStairWood';

function Stairs({ dayMode }) {
  const palette = useHousePalette();
  const [root,inverse]=useRoomFrame();
  const treadMaterial = useStairWood(palette.stairs, .65, STAIR_RAIL.lowerFoot, dayMode, inverse);

  return <group ref={root} name="Stairs">
    <StairFlight treadMaterial={treadMaterial}/>
  </group>;
}

export default Stairs;
