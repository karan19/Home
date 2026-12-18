import React from 'react';
import { ENTERTAINMENT } from '../../../config/groundFloorCoordinates';
import Sideboard from '../../Sideboard';

export default function TVTable({position}) {
  const {width, depth, positionY, thickness} = ENTERTAINMENT.tvTable.tabletop;
  return <group position={position} rotation-y={Math.PI} name="Furniture_TVTable">
    <Sideboard width={width} depth={depth} top={positionY+thickness/2} media/>
  </group>;
}
