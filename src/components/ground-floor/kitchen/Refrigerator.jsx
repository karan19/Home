import React from 'react';
import SimReady from '../../../shared/SimReady';
import { KITCHEN } from '../../../config/groundFloorCoordinates';

function Refrigerator({ position = [0, 0, 0], rotation = [0, 0, 0] }) {
  const { width, height, depth, positionY } = KITCHEN.refrigerator.mainBody;

  return (
    <group position={position} rotation={rotation} name="Refrigerator">
      <SimReady id="fridge" position={[0, positionY - height / 2, 0]} size={[width, height, depth]} />
    </group>
  );
}

export default Refrigerator;
