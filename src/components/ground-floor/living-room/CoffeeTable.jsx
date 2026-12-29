import React from 'react';
import {useTVPlayback} from '../../../context/TVPlaybackContext';
import FittedModel from '../../FittedModel';
import SimReady from '../../../shared/SimReady';
import { LIVING_ROOM } from '../../../config/groundFloorCoordinates';

function CoffeeTable({ position = [0, 0, 0], rotation = [0, 0, 0] }) {
  const playback=useTVPlayback();
  const useRemote=e=>{
    e.stopPropagation();
    if(playback.active){
      // Returning to the couch must leave the current video's time and source intact.
      window.dispatchEvent(new Event('house-tv-focus'));
      return;
    }
    playback.playNext();
  };
  const { tabletop, floorOffset } = LIVING_ROOM.coffeeTable;
  const top = tabletop.positionY + tabletop.height / 2;

  return (
    <group position={position} rotation={rotation} name="Coffee_Table">
      <SimReady id="coffee-table" position={[0, floorOffset, 0]} size={[tabletop.width, top - floorOffset, tabletop.depth]} />

      <group position={[-.23, top + .001, -.02]} rotation={[0,.28,0]} name="TV_Remote_On_Table" onClick={useRemote}
        onPointerOver={()=>{document.body.style.cursor='pointer';}}
        onPointerOut={()=>{document.body.style.cursor='auto';}}>
        <mesh visible={false}><boxGeometry args={[.12,.065,.30]}/><meshBasicMaterial/></mesh>
        <FittedModel modelPath="/models/tv-remote/remote.glb" modelSize={[.075,.028,.28]} name="TV_Remote" />
      </group>
    </group>
  );
}

export default CoffeeTable;
