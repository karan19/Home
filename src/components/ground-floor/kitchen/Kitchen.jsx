import React from 'react';
import FryingPan from './FryingPan';
import SimReady from '../../../shared/SimReady';
import { Parts } from '../../../street/Parts';
import { KITCHEN } from '../../../config/groundFloorCoordinates';
import { cupboards } from './millwork.js';
import Countertop from './Countertop';

function Kitchen({ position = [0, 0, 0], night=false }) {
  const { materials: mat, cabinetCenter, stove, toaster, backsplash, rangeHood } = KITCHEN.kitchen;
  return (
    <group position={position} name="Kitchen_Counter">
      <group name="Fitted cabinets">
        <Parts build={cupboards} night={night} architecture/>
      </group>
      <Countertop/>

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
          <mesh key={i} position={[x, -.028, .334]} rotation-x={Math.PI/2} castShadow>
            <cylinderGeometry args={[stove.knobs.radius, stove.knobs.radius, stove.knobs.height, stove.knobs.segments]} />
            <meshStandardMaterial {...mat.controlKnob} />
          </mesh>
        ))}
      </group>

      <group name="Toaster" position={[toaster.positionX, toaster.positionY, 0]}>
        <SimReady id="toaster" position={[0, 0, 0]} size={toaster.modelSize} />
      </group>

      {/* BACKSPLASH */}
      <mesh position={[cabinetCenter, backsplash.positionY, backsplash.positionZ]} castShadow receiveShadow>
        <boxGeometry args={[backsplash.width, backsplash.height, backsplash.depth]} />
        <meshStandardMaterial color="#6b827b" roughness={.24} userData={{surface:'glazedTile'}}/>
      </mesh>

      <group name="Range_Hood" position={rangeHood.position}>
        <SimReady id="hood" position={[0, 0, 0]} size={rangeHood.modelSize} />
      </group>
    </group>
  );
}

export default Kitchen;
