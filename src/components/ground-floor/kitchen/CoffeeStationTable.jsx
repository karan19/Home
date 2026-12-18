import React from 'react';
import { KITCHEN } from '../../../config/groundFloorCoordinates';
import Sideboard from '../../Sideboard';

export default function CoffeeStationTable({position}) {
  const {dimensions, tabletop} = KITCHEN.coffeeStationTable;
  return <group position={position} name="Furniture_CoffeeStationTable">
    <Sideboard width={dimensions.tableWidth} depth={dimensions.tableDepth}
      top={dimensions.tableHeight+tabletop.height/2}/>
  </group>;
}
