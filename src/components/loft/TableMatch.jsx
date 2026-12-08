import React from 'react';
import Athletes from '../stadium/Athletes';
import TableStadium from './TableStadium';
import TableGoals from './TableGoals';
import { FIGURE_SCALE, tableMotion } from './tableMotion';
import { PITCH_Y } from './goalReplay';

// Loaded on first replay. The pitch, cabinet and ball stay in the house scene.
export default function TableMatch({ playback, squadRef }) {
  return <group userData={{skipExport:true}}>
    <group ref={squadRef} visible={false} position-y={PITCH_Y} scale={FIGURE_SCALE}>
      <Athletes playback={playback} motion={tableMotion}/>
    </group>
    <TableStadium playback={playback}/>
    <TableGoals playback={playback}/>
  </group>;
}
