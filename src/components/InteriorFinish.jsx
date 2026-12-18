import { RoundedBox } from '@react-three/drei';
import WalkWindows from './WalkWindows';
import { useFinishes } from '../context/Finishes';
import WalkScenery from './WalkScenery';
import Placement from './Placement';
import { HOUSE_PROPS } from '../config/houseProps';
import { KITCHEN } from '../config/groundFloorCoordinates';
import React from 'react';
import RepeatedMesh from './RepeatedMesh';
import { BACK, CENTER_X, CENTER_Z, DEPTH, EAST, WIDTH } from '../config/footprint';

const trim = { color:'#e6dfcf', roughness:.72 };
const bronze = { color:'#403831', roughness:.48, metalness:.36 };
const levels = [.1,3,6];
const ceilings = [2.7,5.7,9];
const lamps = ceilings.flatMap(y => [-3.6,-.6,2.4].flatMap(z =>
  [-2.9,.2,3.4].filter(x => !(x < -2 && z > 0)).map(x => [x,y-.015,z])));

export default function InteriorFinish({ walking, dayMode }) {
  const {veneer, linen}=useFinishes();
  return <group name="Interior_finish">
    <RepeatedMesh positions={ceilings.map(y=>[EAST-.31,y-.065,CENTER_Z])} args={[.12,.13,DEPTH-.52]}
      material={{color:'#e7dac6',roughness:.8}} receiveShadow/>
    <RepeatedMesh positions={ceilings.map(y=>[CENTER_X,y-.065,BACK+.31])} args={[WIDTH-.48,.13,.12]}
      material={{color:'#e7dac6',roughness:.8}} receiveShadow/>
    <RepeatedMesh positions={ceilings.map(y=>[EAST-.308,y-.137,CENTER_Z])} args={[.07,.012,DEPTH-.52]}
      material={{color:'#d1bda6',emissive:'#ffd196',emissiveIntensity:dayMode ? .04 : 1.25}}/>
    <RepeatedMesh positions={levels.slice(0,2).map(y=>[CENTER_X,y+.055,BACK+.266])}
      args={[WIDTH,.11,.035]} material={trim} receiveShadow/>
    <RepeatedMesh positions={levels.slice(0,2).map(y=>[EAST-.266,y+.055,CENTER_Z])}
      args={[.035,.11,DEPTH-.5]} material={trim} receiveShadow/>
    <RepeatedMesh shape="cylinder" positions={lamps} args={[.09,.09,.028,24]} material={trim}/>
    <RepeatedMesh shape="cylinder" positions={lamps.map(([x,y,z])=>[x,y-.014,z])} args={[.071,.071,.009,24]}
      material={{color:'#fff4dc',emissive:'#ffdb9f',emissiveIntensity:dayMode ? .4:2.4}}/>
    <Placement id="island">
      <group position={KITCHEN.kitchenIsland.position}>
        {[-.42,.42].map(x=><group key={x} position-x={x}>
          <mesh position-y={2.47}><cylinderGeometry args={[.008,.008,.46,10]}/><meshStandardMaterial {...bronze}/></mesh>
          <mesh position-y={2.24}><cylinderGeometry args={[.035,.035,.09,20]}/><meshStandardMaterial color="#c89a58" metalness={.45}/></mesh>
          <mesh position-y={2.13}><cylinderGeometry args={[.055,.19,.16,40]}/><meshStandardMaterial {...bronze}/></mesh>
          <mesh position-y={2.047}><cylinderGeometry args={[.18,.18,.008,40]}/><meshStandardMaterial emissive="#ffe0ac" emissiveIntensity={dayMode ? .3:2}/></mesh>
        </group>)}
      </group>
    </Placement>
    <Placement id="coffee">
      <group position={[2.5,3,-3.69]}>
        <mesh position={[0,1.29,-.035]} receiveShadow>
          <boxGeometry args={[2.32,2.58,.045]}/>
          <meshStandardMaterial map={veneer} color="#9b6b48" roughness={.56}/>
        </mesh>
        <RepeatedMesh positions={Array.from({length:38},(_,i)=>[(i-18.5)*.061,1.29,0])}
          args={[.049,2.58,.032]} material={{map:veneer,color:'#c49265',roughness:.57}} receiveShadow/>
        {Array.from({length:9},(_,i)=>
          <RoundedBox key={i} position={[(i-4)*.2,.79,.195]} args={[.199,.74,.105]}
            radius={.027} smoothness={2} receiveShadow castShadow>
            <meshStandardMaterial map={linen} color="#dfcdb3" roughness={.9}/>
          </RoundedBox>)}
      </group>
      <group position={[2.5,4.79,-3.635]}>
        <mesh><boxGeometry args={[1.42,.83,.054]}/><meshStandardMaterial color="#533726"/></mesh>
        <mesh position-z={.029}><planeGeometry args={[1.37,.78]}/><meshStandardMaterial color="#eee2cc"/></mesh>
        <mesh position-z={.032}><planeGeometry args={[1.18,.6]}/><meshStandardMaterial color="#c5c5af"/></mesh>
        <mesh position={[-.18,.065,.035]}><circleGeometry args={[.16,48]}/><meshStandardMaterial color="#c4653c"/></mesh>
        {['#81866a','#44564e','#35413a'].map((color,i)=>
          <mesh key={color} position={[0,-.30,.038+i*.003]} scale-y={.55-i*.14}>
            <circleGeometry args={[.59,64,0,Math.PI]}/><meshStandardMaterial color={color}/>
          </mesh>)}
      </group>
      {!dayMode && <group position={HOUSE_PROPS.lamp.position}>
        <pointLight position={[0,.3,.14]} intensity={.61} color="#ffbf74" distance={2.2}/>
      </group>}
    </Placement>
    {walking && <>
      <WalkScenery dayMode={dayMode}/>
      {levels.map((y,i)=><group key={y}>
        <WalkWindows bottom={y} top={ceilings[i]}/>
        <pointLight position={[.1,ceilings[i]-.32,.2]} color="#ffdfb0" intensity={dayMode?3:5} distance={5.3} decay={2}/>
      </group>)}
    </>}
  </group>;
}
