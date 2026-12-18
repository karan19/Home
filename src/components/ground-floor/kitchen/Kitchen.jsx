import RepeatedMesh from '../../RepeatedMesh';
import { useFinishes } from '../../../context/Finishes';
import React from 'react';
import FryingPan from './FryingPan';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { KITCHEN } from '../../../config/groundFloorCoordinates';

const tap = new THREE.CatmullRomCurve3([
  [0,0,0],[0,.22,0],[0,.30,.032],[0,.33,.10],[0,.30,.173],[0,.205,.2],
].map(point=>new THREE.Vector3(...point)));

function Kitchen({ position = [0, 0, 0] }) {
  const { stone, veneer, strip } = useFinishes();
  const { materials: mat, cabinetCenter, baseCabinets, countertop, stove, sink, faucet, toaster, backsplash, upperCabinets, rangeHood } = KITCHEN.kitchen;

  return (
    <group position={position} name="Kitchen_Counter">
      {/* BASE CABINETS */}
      <group name="Base_Cabinets" position-x={cabinetCenter}>
        {/* Main cabinet body */}
        <mesh position={[0, baseCabinets.body.positionY, 0]} castShadow receiveShadow>
          <boxGeometry args={[baseCabinets.body.width, baseCabinets.body.height, baseCabinets.body.depth]} />
          <meshStandardMaterial color="#b8aa98" />
        </mesh>

        {/* Separate drawer reveals, recessed plinth and bridge pulls. */}
        <RepeatedMesh args={[baseCabinets.door.width+.021,.337,.021]}
          positions={baseCabinets.door.xPositions.flatMap(x=>[.355,.705].map(y=>[x,y,.31]))}
          material={{color:'#e6decf',roughness:.44}} receiveShadow castShadow/>
        <RepeatedMesh shape="cylinder" args={[.009,.009,.19,16]} rotation-z={Math.PI/2}
          positions={baseCabinets.door.xPositions.flatMap(x=>[.456,.81].map(y=>[y,-x,.352]))}
          material={{color:'#b28a57',metalness:.76,roughness:.3}} castShadow/>
        <RepeatedMesh args={[.014,.014,.034]}
          positions={baseCabinets.door.xPositions.flatMap(x=>[.456,.81].flatMap(y=>[-.078,.078].map(dx=>[x+dx,y,.336])))}
          material={{color:'#a27a4f',metalness:.72,roughness:.34}}/>
        <mesh position={[0,.14,.301]}>
          <boxGeometry args={[baseCabinets.body.width,.08,.005]}/>
          <meshStandardMaterial color="#443326"/>
        </mesh>
      </group>

      {/* COUNTERTOP */}
      <mesh position={[cabinetCenter, countertop.positionY, 0]} castShadow receiveShadow>
        <boxGeometry args={[countertop.width, countertop.height, countertop.depth]} />
        <meshStandardMaterial map={stone} roughness={.28} />
      </mesh>

      {/* STOVE/COOKTOP - Clickable */}
      <group 
        name="Stove" 
        position={[stove.positionX, stove.positionY, 0]}
        onClick={(e) => {
          e.stopPropagation();
          window.open('https://www.gordonramsayrestaurants.com/', '_blank');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'default';
        }}
      >
        {/* Cooktop surface */}
        <mesh castShadow>
          <boxGeometry args={[stove.surface.width, stove.surface.height, stove.surface.depth]} />
          <meshStandardMaterial {...mat.stoveSurface} />
        </mesh>

        {/* 4 Burners */}
        {stove.burner.positions.map(([x, z], i) => (
          <group key={i} position={[x, stove.burner.grate.positionY, z]}>
            {/* Burner grate */}
            <mesh castShadow>
              <cylinderGeometry args={[stove.burner.grate.radius, stove.burner.grate.radius, stove.burner.grate.height, stove.burner.grate.segments]} />
              <meshStandardMaterial {...mat.burnerGrate} />
            </mesh>
            {/* Burner center */}
            <mesh position={[0, stove.burner.center.positionY, 0]}>
              <cylinderGeometry args={[stove.burner.center.radius, stove.burner.center.radius, stove.burner.center.height, stove.burner.center.segments]} />
              <meshStandardMaterial {...mat.burnerCenter} />
            </mesh>
          </group>
        ))}

        <FryingPan />

        {/* Control knobs */}
        {stove.knobs.xPositions.map((x, i) => (
          <mesh key={i} position={[x, 0, stove.knobs.positionZ]} castShadow>
            <cylinderGeometry args={[stove.knobs.radius, stove.knobs.radius, stove.knobs.height, stove.knobs.segments]} />
            <meshStandardMaterial {...mat.controlKnob} />
          </mesh>
        ))}
      </group>

      <group name="Sink" position={[sink.positionX, sink.positionY, .04]}>
        <RoundedBox args={[sink.basin.width,.014,.36]} radius={.006} position-y={.004} receiveShadow>
          <meshStandardMaterial {...mat.sinkBasin}/>
        </RoundedBox>
        <RoundedBox args={[sink.interior.width,.008,.33]} radius={.003} position-y={.009}>
          <meshStandardMaterial color="#383b39" metalness={.52} roughness={.33}/>
        </RoundedBox>
        <mesh position-y={.014}>
          <cylinderGeometry args={[.035,.035,.004,32]}/>
          <meshStandardMaterial {...mat.drain}/>
        </mesh>
      </group>
      <group name="Faucet" position={[faucet.positionX,faucet.positionY,-.168]}>
        <mesh position-y={.04} castShadow>
          <cylinderGeometry args={[.028,.032,.08,32]}/>
          <meshStandardMaterial {...mat.faucet}/>
        </mesh>
        <mesh castShadow>
          <tubeGeometry args={[tap,48,.015,16,false]}/>
          <meshStandardMaterial {...mat.faucet}/>
        </mesh>
        <mesh position={[.048,.064,0]} rotation-z={-1.04} castShadow>
          <cylinderGeometry args={[.008,.012,.094,16]}/>
          <meshStandardMaterial {...mat.faucet}/>
        </mesh>
      </group>

      {/* TOASTER */}
      <group name="Toaster" position={[toaster.positionX, toaster.positionY, 0]}>
        {/* Toaster body */}
        <RoundedBox args={[toaster.body.width, toaster.body.height, toaster.body.depth]} radius={toaster.body.radius} smoothness={toaster.body.smoothness} castShadow>
          <meshStandardMaterial {...mat.toasterBody} />
        </RoundedBox>

        {/* Toaster slots (2 slots) */}
        {toaster.slot.xPositions.map((x, i) => (
          <mesh key={i} position={[x, toaster.slot.positionY, 0]} castShadow>
            <boxGeometry args={[toaster.slot.width, toaster.slot.height, toaster.slot.depth]} />
            <meshStandardMaterial {...mat.toasterSlot} />
          </mesh>
        ))}

        {/* Control dial */}
        <mesh position={[toaster.dial.positionX, 0, 0]} rotation={[0, 0, toaster.dial.rotationZ]} castShadow>
          <cylinderGeometry args={[toaster.dial.radius, toaster.dial.radius, toaster.dial.height, toaster.dial.segments]} />
          <meshStandardMaterial {...mat.controlKnob} />
        </mesh>

        {/* Crumb tray (bottom accent) */}
        <mesh position={[0, toaster.crumbTray.positionY, 0]}>
          <boxGeometry args={[toaster.crumbTray.width, toaster.crumbTray.height, toaster.crumbTray.depth]} />
          <meshStandardMaterial {...mat.controlKnob} />
        </mesh>
      </group>

      {/* BACKSPLASH */}
      <mesh position={[cabinetCenter, 1.237, -.218]} castShadow receiveShadow>
        <boxGeometry args={[backsplash.width, .525, backsplash.depth]} />
        <meshStandardMaterial map={stone} roughness={.4} emissive="#ffce8e" emissiveMap={strip} emissiveIntensity={.86} />
      </mesh>

      <mesh position={[cabinetCenter,1.495,.005]}>
        <boxGeometry args={[backsplash.width-.04,.015,.04]}/>
        <meshStandardMaterial emissive="#ffd6a1" emissiveIntensity={2}/>
      </mesh>
      {/* UPPER CABINETS */}
      <group name="Upper_Cabinets" position={[cabinetCenter, upperCabinets.positionY, upperCabinets.positionZ]}>
        {/* Main cabinet body */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[upperCabinets.body.width, upperCabinets.body.height, upperCabinets.body.depth]} />
          <meshStandardMaterial map={veneer} color="#785438"/>
        </mesh>

        {/* Cabinet doors */}
        {upperCabinets.door.xPositions.map((x, i) => (
          <mesh key={i} position={[x, 0, upperCabinets.door.positionZ]} castShadow>
            <boxGeometry args={[upperCabinets.door.width+.022, upperCabinets.door.height+.048, upperCabinets.door.depth]} />
            <meshStandardMaterial map={veneer} color="#c0926c" roughness={.49} />
          </mesh>
        ))}

        {/* Cabinet handles */}
        {upperCabinets.handle.xPositions.map((x, i) => (
          <mesh key={i} position={[x, upperCabinets.handle.positionY, upperCabinets.handle.positionZ]} castShadow>
            <cylinderGeometry args={[upperCabinets.handle.radius, upperCabinets.handle.radius, upperCabinets.handle.height, upperCabinets.handle.segments]} />
            <meshStandardMaterial color="#ac8252" metalness={.78} roughness={.31} />
          </mesh>
        ))}
      </group>

      {/* RANGE HOOD */}
      <group name="Range_Hood" position={[rangeHood.positionX, rangeHood.positionY, rangeHood.positionZ]}>
        {/* Hood body (trapezoidal shape approximation) */}
        <mesh position={[0, rangeHood.body.positionY, 0]} castShadow>
          <boxGeometry args={[rangeHood.body.width, rangeHood.body.height, rangeHood.body.depth]} />
          <meshStandardMaterial {...mat.rangeHood} />
        </mesh>

        {/* Hood vent (bottom) */}
        <mesh position={[0, 0, rangeHood.vent.positionZ]} castShadow>
          <boxGeometry args={[rangeHood.vent.width, rangeHood.vent.height, rangeHood.vent.depth]} />
          <meshStandardMaterial {...mat.hoodVent} />
        </mesh>

        {/* Hood light */}
        <mesh position={[0, rangeHood.light.positionY, rangeHood.light.positionZ]}>
          <boxGeometry args={[rangeHood.light.width, rangeHood.light.height, rangeHood.light.depth]} />
          <meshStandardMaterial {...mat.hoodLight} />
        </mesh>
      </group>
    </group>
  );
}

export default Kitchen;
