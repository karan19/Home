import FinalTable from './FinalTable';
import React from 'react';
import { RoundedBox } from '@react-three/drei';
import FittedModel from '../FittedModel';
import Aquarium from './Aquarium';
import { LOFT, LOFT_OBJECTS, LOFT_FURNITURE } from '../../config/loft';
import { EXTRA_WIDTH, EXTRA_DEPTH, CENTER_Z } from '../../config/footprint';
import Placement from '../Placement';
import { useHousePalette } from '../../context/HousePalette';

const oak = '#a5835f', walnut = '#66503e', ink = '#303c38', cream = '#eee5d6';
function Box({ position, size, color=oak, radius=.012, ...props }) {
  return <RoundedBox position={position} args={size} radius={Math.min(radius, ...size.map(value => value * .45))} smoothness={2} bevelSegments={2} castShadow receiveShadow {...props}>
    <meshStandardMaterial color={color} roughness={.78}/>
  </RoundedBox>;
}
function Disc({ position, radius, height, color, rotation }) {
  return <mesh position={position} rotation={rotation} castShadow receiveShadow><cylinderGeometry args={[radius,radius,height,32]}/><meshStandardMaterial color={color} roughness={.7}/></mesh>;
}
function Plant({ position, size=.85 }) {
  return <group position={position}><FittedModel modelPath="/models/plant/plant.glb" targetSize={size} name="Loft_Plant"/></group>;
}
function Lamp({ position, active }) {
  return <group position={position}>
    <Disc position={[0,.025,0]} radius={.13} height={.05} color={ink}/>
    <Disc position={[0,.24,0]} radius={.018} height={.43} color="#9b8154"/>
    <mesh position={[0,.49,0]}><cylinderGeometry args={[.14,.23,.25,32]}/><meshStandardMaterial color={cream} emissive="#ffcd8a" emissiveIntensity={active?.6:0} roughness={1}/></mesh>
    {active&&<pointLight position={[0,.45,0]} color="#ffd4a1" intensity={.8} distance={2.5} decay={2}/>}
  </group>;
}
function Artwork({ position, variant=0 }) {
  return <group position={position}>
    <Box size={[.8,1.05,.035]} color={walnut}/>
    <Box position={[0,0,.023]} size={[.73,.98,.012]} color={variant?'#c5cbbb':'#e9dcc3'}/>
    <mesh position={[.08,.16,.033]}><circleGeometry args={[.19,32]}/><meshStandardMaterial color={variant?'#d3aa6f':'#a26c50'}/></mesh>
    <Box position={[-.1,-.19,.038]} size={[.36,.23,.012]} color={variant?'#627768':'#87957c'}/>
  </group>;
}
export default function CreativeLoft({ dayMode }) {
  const palette = useHousePalette();
  const centerX = EXTRA_WIDTH / 2;
  const seams = Math.round((7.6 + EXTRA_WIDTH) / .4);
  return <group position={[0, LOFT.floor, 0]} name="Creative_Loft">
    {/* A continuous oak floor, with quiet seams rather than noisy textures. */}
    {Array.from({length:seams},(_,i)=><mesh key={i} position={[-3.8+i*.4,.006,CENTER_Z]} receiveShadow>
      <boxGeometry args={[.008,.008,7.65 + EXTRA_DEPTH]}/><meshStandardMaterial color="#b8a383" roughness={1}/>
    </mesh>)}
    <Box position={[centerX,.07,-3.73 - EXTRA_DEPTH]} size={[7.5 + EXTRA_WIDTH,.14,.06]} color={oak}/>
    <Box position={[3.73 + EXTRA_WIDTH,.07,CENTER_Z]} size={[.06,.14,7.5 + EXTRA_DEPTH]} color={oak}/>
    <Placement id="foosball">
      <group position={LOFT_FURNITURE.foosball} name="Walnut_Foosball_Centerpiece">
        <Box position={[0,.018,0]} size={[3.7,.025,3.4]} color="#c5cbb8" radius={.01}/>
        <Box position={[0,.034,0]} size={[3.35,.009,3.05]} color="#d7d8c5" radius={.003}/>
        <FinalTable />
      </group>
    </Placement>
    {/* The artwork stays on the wall if the listening cabinet moves. */}
    <group position={LOFT_FURNITURE.listening}>
      <Artwork position={[-.5,1.55,-.39]}/><Artwork position={[.5,1.55,-.39]} variant={1}/>
    </group>
    <Placement id="listening">
      <group position={LOFT_FURNITURE.listening} name="Listening_Corner">
        <Box position={[0,.45,0]} size={[2.5,.63,.6]} color={oak}/>
        {[-1.05,1.05].flatMap(x=>[-.2,.2].map(z=><Box key={`${x}-${z}`} position={[x,.1,z]} size={[.06,.2,.06]} color={ink}/>))}
        <Box position={[0,.46,.31]} size={[.03,.54,.025]} color={walnut}/>
        <Box position={[0,.8,0]} size={[.66,.07,.43]} color={walnut}/>
        <Disc position={[-.08,.844,0]} radius={.175} height={.012} color="#222925"/>
        <Disc position={[-.08,.853,0]} radius={.055} height={.008} color="#b8935c"/>
        <Box position={[.2,.87,-.015]} size={[.025,.025,.3]} color="#c2c4ba" rotation-y={-.35}/>
        {[-.93,.93].map(x=><group key={x} position={[x,.77,0]}>
          <Box position={[0,.23,0]} size={[.3,.46,.28]} color={walnut}/>
          {[.16,.34].map((y,i)=><Disc key={y} position={[0,y,.147]} radius={i?.045:.085} height={.015} color={ink} rotation={[Math.PI/2,0,0]}/>)}
        </group>)}
      </group>
    </Placement>
    <Placement id="sketching">
      <group position={LOFT_FURNITURE.sketching} rotation-y={-Math.PI/2} name="Makers_Desk">
        <Box position={[0,.91,0]} size={[1.8,.09,.8]} color="#b08b60"/>
        {[-.65,.65].map(x=><group key={x}>
          <Box position={[x,.44,0]} size={[.075,.88,.65]} color={ink}/>
          <Box position={[x,.055,0]} size={[.32,.11,.76]} color={walnut}/>
        </group>)}
        <Box position={[0,.26,0]} size={[1.35,.045,.5]} color={oak}/>
        <group position={[0,.2,0]}>
          <Box position={[-.15,.78,.02]} size={[.53,.018,.35]} color={cream}/>
          {[-.29,-.12,.05].map(x=><Box key={x} position={[x,.792,.02]} size={[.06,.004,.2]} color="#9caa9c" radius={.001}/>)}
          <Disc position={[-.65,.83,-.13]} radius={.055} height={.14} color={walnut}/>
          {[-.02,0,.02].map(x=><Disc key={x} position={[-.65+x,.94,-.13]} radius={.006} height={.2} color="#bc965c"/>)}
          <Box position={[.53,.78,-.05]} size={[.34,.025,.32]} color={walnut}/>
          <Box position={[.53,.87,-.05]} size={[.25,.16,.23]} color={cream}/>
          <Box position={[.53,.96,-.05]} size={[.29,.025,.27]} color="#627569"/>
          <Lamp position={[.65,.76,-.24]} active={!dayMode}/>
        </group>
      </group>
    </Placement>
    {/* Wall-mounted battens stay centred on the original desk bay. */}
    {Array.from({length:15},(_,i)=><Box key={i} position={[3.72 + EXTRA_WIDTH,1.25,LOFT_FURNITURE.sketching[2] + (i - 7)*.16]} size={[.06,2.5,.055]} color={oak}/>)}
    <Plant position={[3.15 + EXTRA_WIDTH,0,2.5]} size={1.2}/><Plant position={[-3.3,0,2.6]} size={.95}/>
    <Placement id="feeding">
      <Aquarium dayMode={dayMode} position={LOFT_FURNITURE.feeding} />
    </Placement>
    <Placement id="telescope">
      <group position={LOFT_OBJECTS.telescope.position} rotation-y={LOFT_OBJECTS.telescope.rotation}>
        <FittedModel modelPath={LOFT_OBJECTS.telescope.modelPath} targetSize={LOFT_OBJECTS.telescope.targetSize} name="Meshy_Brass_Telescope"/>
      </group>
    </Placement>
    {/* Slim front edge, deliberately open like the existing cutaway floors. */}
    <Box position={[centerX,-.1,3.98]} size={[8 + EXTRA_WIDTH,.12,.055]} color={walnut}/>
    <mesh position={[centerX,2.8,-3.68 - EXTRA_DEPTH]}><boxGeometry args={[7.4 + EXTRA_WIDTH,.025,.025]}/><meshStandardMaterial color={palette.wall} emissive="#ffd49c" emissiveIntensity={dayMode?0:1.8}/></mesh>
    {!dayMode&&<pointLight position={[centerX,2.4,CENTER_Z - 1]} intensity={5} distance={8} color="#ffe1b4" decay={2}/>}
  </group>;
}
