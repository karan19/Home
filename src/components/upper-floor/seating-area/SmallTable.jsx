import React from 'react';
import { Vector2 } from 'three';
import { RoundedBox } from '@react-three/drei';
import { SEATING_AREA } from '../../../config/upperFloorCoordinates';
import { useFinishes } from '../../../context/Finishes';

const stem = [[0,0],[.184,0],[.187,.011],[.18,.02],[.113,.034],[.082,.046],
  [.06,.062],[.048,.082],[.04,.126],[.037,.31],[.041,.37],[.056,.405],
  [.086,.431],[.154,.452],[.16,.475],[0,.475]].map(p=>new Vector2(...p));

export default function SmallTable({position}) {
  const {tabletop:t} = SEATING_AREA.smallTable;
  const {stone}=useFinishes();
  return <group position={position} name="Small_Table">
    <mesh castShadow receiveShadow>
      <latheGeometry args={[stem,48]}/>
      <meshStandardMaterial color="#473a30" roughness={.39} metalness={.43}/>
    </mesh>
    <mesh position-y={.018}>
      <cylinderGeometry args={[.184,.187,.008,48]}/>
      <meshStandardMaterial color="#b28651" metalness={.75} roughness={.31}/>
    </mesh>
    <RoundedBox args={[t.width,t.height,t.depth]} radius={t.radius} smoothness={3}
      position-y={t.positionY} castShadow receiveShadow>
      <meshStandardMaterial map={stone} roughness={.34}/>
    </RoundedBox>
  </group>;
}
