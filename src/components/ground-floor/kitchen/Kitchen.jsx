import React from 'react';
import FryingPan from './FryingPan';
import SimReady from '../../../shared/SimReady';
import { KITCHEN } from '../../../config/groundFloorCoordinates';

function Kitchen({ position = [0, 0, 0] }) {
  const { materials: mat, cabinetCenter, baseCabinets, countertop, stove, sink, faucet, toaster, backsplash, upperCabinets, rangeHood } = KITCHEN.kitchen;

  return (
    <group position={position} name="Kitchen_Counter">
      {/* BASE CABINETS */}
      <group name="Base_Cabinets" position-x={cabinetCenter}>
        {/* Main cabinet body */}
        <mesh position={[0, baseCabinets.body.positionY, 0]} castShadow receiveShadow>
          <boxGeometry args={[baseCabinets.body.width, baseCabinets.body.height, baseCabinets.body.depth]} />
          <meshStandardMaterial {...mat.cabinetWhite} />
        </mesh>

        {/* Cabinet doors */}
        {baseCabinets.door.xPositions.map((x, i) => (
          <mesh key={i} position={[x, baseCabinets.door.positionY, baseCabinets.door.positionZ]} castShadow>
            <boxGeometry args={[baseCabinets.door.widths[i], baseCabinets.door.height, baseCabinets.door.depth]} />
            <meshStandardMaterial {...mat.cabinetDoor} />
          </mesh>
        ))}

        {/* Cabinet handles */}
        {baseCabinets.handle.xPositions.map((x, i) => (
          <React.Fragment key={i}>
            {baseCabinets.handle.yPositions.map((y, j) => (
              <mesh key={j} position={[x, y, baseCabinets.handle.positionZ]} castShadow>
                <cylinderGeometry args={[baseCabinets.handle.radius, baseCabinets.handle.radius, baseCabinets.handle.height, baseCabinets.handle.segments]} />
                <meshStandardMaterial {...mat.handle} />
              </mesh>
            ))}
          </React.Fragment>
        ))}
      </group>

      {/* COUNTERTOP */}
      <mesh position={[cabinetCenter, countertop.positionY, 0]} castShadow receiveShadow>
        <boxGeometry args={[countertop.width, countertop.height, countertop.depth]} />
        <meshStandardMaterial {...mat.countertop} />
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

      {/* SINK */}
      <group name="Sink" position={[sink.positionX, sink.positionY, sink.positionZ]}>
        {/* Sink basin */}
        <mesh position={[0, sink.basin.positionY, 0]} castShadow receiveShadow>
          <boxGeometry args={[sink.basin.width, sink.basin.height, sink.basin.depth]} />
          <meshStandardMaterial 
            {...mat.sinkBasin}
            polygonOffset={true}
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
        
        {/* Sink interior (darker) */}
        <mesh position={[0, sink.interior.positionY, 0]}>
          <boxGeometry args={[sink.interior.width, sink.interior.height, sink.interior.depth]} />
          <meshStandardMaterial 
            {...mat.sinkInterior}
            polygonOffset={true}
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
          />
        </mesh>

        {/* Drain */}
        <mesh position={[0, sink.drain.positionY, 0]}>
          <cylinderGeometry args={[sink.drain.radius, sink.drain.radius, sink.drain.height, sink.drain.segments]} />
          <meshStandardMaterial {...mat.drain} />
        </mesh>
      </group>

      {/* FAUCET */}
      <group name="Faucet" position={[faucet.positionX, faucet.positionY, faucet.positionZ]}>
        {/* Faucet base */}
        <mesh position={[0, faucet.base.positionY, 0]} castShadow>
          <cylinderGeometry args={[faucet.base.radiusTop, faucet.base.radiusBottom, faucet.base.height, faucet.base.segments]} />
          <meshStandardMaterial {...mat.faucet} />
        </mesh>

        {/* Faucet neck (curved) */}
        <mesh position={[0, faucet.neck.positionY, 0]} rotation={[0, 0, 0]} castShadow>
          <cylinderGeometry args={[faucet.neck.radius, faucet.neck.radius, faucet.neck.height, faucet.neck.segments]} />
          <meshStandardMaterial {...mat.faucet} />
        </mesh>

        {/* Faucet spout */}
        <mesh position={[0, faucet.spout.positionY, faucet.spout.positionZ]} rotation={[faucet.spout.rotationX, 0, 0]} castShadow>
          <cylinderGeometry args={[faucet.spout.radiusTop, faucet.spout.radiusBottom, faucet.spout.height, faucet.spout.segments]} />
          <meshStandardMaterial {...mat.faucet} />
        </mesh>

        {/* Faucet handle */}
        <mesh position={[faucet.handle.positionX, faucet.handle.positionY, 0]} rotation={[0, 0, faucet.handle.rotationZ]} castShadow>
          <cylinderGeometry args={[faucet.handle.radius, faucet.handle.radius, faucet.handle.height, faucet.handle.segments]} />
          <meshStandardMaterial {...mat.faucet} />
        </mesh>
      </group>

      <group name="Toaster" position={[toaster.positionX, toaster.positionY, 0]}>
        <SimReady id="toaster" position={[0, 0, 0]} size={toaster.modelSize} />
      </group>

      {/* BACKSPLASH */}
      <mesh position={[cabinetCenter, backsplash.positionY, backsplash.positionZ]} castShadow receiveShadow>
        <boxGeometry args={[backsplash.width, backsplash.height, backsplash.depth]} />
        <meshStandardMaterial {...mat.backsplash} />
      </mesh>

      {/* UPPER CABINETS */}
      <group name="Upper_Cabinets" position={[cabinetCenter, upperCabinets.positionY, upperCabinets.positionZ]}>
        {upperCabinets.body.sections.map(({ x, width }) => (
          <mesh key={x} position-x={x} castShadow receiveShadow>
            <boxGeometry args={[width, upperCabinets.body.height, upperCabinets.body.depth]} />
            <meshStandardMaterial {...mat.cabinetWhite} />
          </mesh>
        ))}

        {upperCabinets.door.xPositions.map((x, i) => i === upperCabinets.door.hoodIndex ? null : (
          <group key={x} position-x={x}>
            <mesh position-z={upperCabinets.door.positionZ} castShadow>
              <boxGeometry args={[upperCabinets.door.widths[i], upperCabinets.door.height, upperCabinets.door.depth]} />
              <meshStandardMaterial {...mat.cabinetDoor} />
            </mesh>
            <mesh position={[0, upperCabinets.handle.positionY, upperCabinets.handle.positionZ]} castShadow>
              <cylinderGeometry args={[upperCabinets.handle.radius, upperCabinets.handle.radius, upperCabinets.handle.height, upperCabinets.handle.segments]} />
              <meshStandardMaterial {...mat.handle} />
            </mesh>
          </group>
        ))}
      </group>

      <group name="Range_Hood" position={rangeHood.position}>
        <SimReady id="hood" position={[0, 0, 0]} size={rangeHood.modelSize} />
      </group>
    </group>
  );
}

export default Kitchen;
