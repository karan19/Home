import { useFinishes } from '../../../context/Finishes';
import React from 'react';
import {useTVPlayback} from '../../../context/TVPlaybackContext';
import FittedModel from '../../FittedModel';
import { Shape } from 'three';
import RepeatedMesh from '../../RepeatedMesh';
import { LIVING_ROOM } from '../../../config/groundFloorCoordinates';

const {tabletop} = LIVING_ROOM.coffeeTable;
const radius = tabletop.depth/2-.008, span = (tabletop.width-tabletop.depth)/2;
const outline = new Shape();
outline.absarc(span,0,radius,-Math.PI/2,Math.PI/2);
outline.absarc(-span,0,radius,Math.PI/2,Math.PI*1.5);
outline.closePath();
const profile = { depth:tabletop.height-.016, bevelSize:.008, bevelThickness:.008, bevelSegments:4, curveSegments:20 };
const feet = [-.32,.32].flatMap(x=>Array.from({length:26},(_,i)=>{
  const a=i*2*Math.PI/26;
  return [x+.132*Math.cos(a),.245,.132*Math.sin(a)];
}));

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
  const { wood,veneer } = useFinishes();


  return (
    <group position={position} rotation={rotation} name="Coffee_Table">
      <mesh position-y={tabletop.positionY-profile.depth/2} rotation-x={-Math.PI/2} castShadow receiveShadow>
        <extrudeGeometry args={[outline,profile]}/>
        <meshStandardMaterial map={wood} color="#be946f" roughness={.36}/>
      </mesh>
      <RepeatedMesh shape="cylinder" args={[.13,.13,.275,48]}
        positions={[-.32,.32].map(x=>[x,.2375,0])} material={{color:'#503827'}} castShadow/>
      <RepeatedMesh shape="cylinder" args={[.015,.015,.26,10]} positions={feet}
        material={{color:'#996a49',map:veneer,roughness:.51}} castShadow receiveShadow/>
      <RepeatedMesh shape="cylinder" args={[.136,.136,.015,48]}
        positions={[-.32,.32].map(x=>[x,.1075,0])} material={{color:'#bc955c',metalness:.7,roughness:.38}}/>

      <group position={[-.23, tabletop.positionY + tabletop.height / 2 + .001, -.02]} rotation={[0,.28,0]} name="TV_Remote_On_Table" onClick={useRemote}
        onPointerOver={()=>{document.body.style.cursor='pointer';}}
        onPointerOut={()=>{document.body.style.cursor='auto';}}>
        <mesh visible={false}><boxGeometry args={[.12,.065,.30]}/><meshBasicMaterial/></mesh>
        <FittedModel modelPath="/models/tv-remote/remote.glb" modelSize={[.075,.028,.28]} name="TV_Remote" />

      </group>
    </group>
  );
}

export default CoffeeTable;
