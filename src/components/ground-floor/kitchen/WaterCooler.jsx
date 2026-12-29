import React from 'react';
import SimReady from '../../../shared/SimReady';
import { KITCHEN } from '../../../config/groundFloorCoordinates';

function WaterCooler({ position = [0, 0, 0] }) {
  const { floorOffset, modelSize } = KITCHEN.waterCooler;

  return (
    <group position={position} name="Furniture_WaterCooler">
      <SimReady id="cooler" position={[0, floorOffset, 0]} size={modelSize} />
    </group>
  );
}

export default WaterCooler;
