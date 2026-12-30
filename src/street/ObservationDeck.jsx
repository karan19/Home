import React, { memo, useEffect, useMemo } from 'react';
import { DoubleSide } from 'three';
import { observationGeometry } from './observationGeometry';

export default memo(function ObservationDeck() {
  const {room,glass}=useMemo(observationGeometry,[]);
  useEffect(()=>()=>{room.dispose();glass.dispose();},[room,glass]);
  return <group name="Meridian · Observation lounge">
    <mesh geometry={room}>
      <meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false}/>
    </mesh>
    <mesh geometry={glass} renderOrder={1} raycast={()=>null}>
      <meshBasicMaterial vertexColors transparent depthWrite={false} side={DoubleSide}
        forceSinglePass toneMapped={false}/>
    </mesh>
  </group>;
});
