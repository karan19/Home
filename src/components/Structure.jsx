import React, { useMemo, useEffect } from 'react';
import { useRoomFrame } from './useRoomFrame';
import * as THREE from 'three';
import { BACK, EAST, WIDTH, DEPTH, CENTER_X, CENTER_Z, FRONT, WEST, stairwell, SECOND_FLOOR_OUTLINE } from '../config/footprint';
import { ROOF } from '../config/loft';
import { useHousePalette } from '../context/HousePalette';
import { wallTrim } from './homeJoinery.js';
import { roomLighting } from './roomLighting';

// A single slab keeps the office, landing and chess area seamless.
const secondFloor = new THREE.Shape(SECOND_FLOOR_OUTLINE.map(([x, z]) => new THREE.Vector2(x, -z)));
const {rear,front,divider}=stairwell;
const slabOptions = { depth: .3, bevelEnabled: false };

function Structure({ wallShape }) {
  const palette = useHousePalette();
  const trim=useMemo(wallTrim,[]);
  useEffect(()=>()=>{trim.wood.dispose();trim.reveal.dispose();},[trim]);
  const [shell,roomInverse]=useRoomFrame();
  const illuminate=useMemo(()=>shader=>roomLighting(shader,roomInverse),[roomInverse]);
  const materials = useMemo(() => ({
    wall: new THREE.MeshStandardMaterial({
      onBeforeCompile: illuminate,
      color: palette.wall,
      roughness: 0.8,
      metalness: 0.0
    }),
    hardwood: new THREE.MeshStandardMaterial({
      onBeforeCompile: illuminate,
      color: palette.floor,
      userData: {surface:'hardwood'},
      roughness: 0.4,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1
    }),
    roof: new THREE.MeshStandardMaterial({
      onBeforeCompile: illuminate,
      color: palette.roof,
      roughness: 0.7,
      metalness: 0.0
    })
  }), [palette,illuminate]);
  useEffect(() => () => Object.values(materials).forEach(material => material.dispose()), [materials]);

  return (
    <group name="Structure" ref={shell}>
      {/* Walls */}
      <group name="Walls">
        {wallShape ? <mesh name="Window reveals" castShadow receiveShadow geometry={wallShape} material={materials.wall}/> : <>
        {/* Back wall */}
        <mesh position={[CENTER_X, 4.5, BACK + .125]} castShadow receiveShadow material={materials.wall}>
          <boxGeometry args={[WIDTH, 9, .25]} />
        </mesh>

        {/* Right wall */}
        <mesh position={[EAST - .125, 4.5, CENTER_Z + .125]} castShadow receiveShadow material={materials.wall}>
          <boxGeometry args={[.25, 9, DEPTH - .25]} />
        </mesh>
        </>}
      </group>

      <mesh name="Oak baseboards and slab edging" geometry={trim.wood} receiveShadow>
        <meshStandardMaterial color={palette.stairs} roughness={.51}/>
      </mesh>
      <mesh name="Shadow reveal" geometry={trim.reveal} receiveShadow>
        <meshStandardMaterial color="#554338" roughness={.78}/>
      </mesh>
      {/* Floors */}
      <group name="Floors">
        {/* One continuous timber slab from the stair tower to the right wall.
            The top stays at y=.1 and the bottom meets the lawn at y=-.25. */}
        <mesh name="Ground_Floor" position={[CENTER_X, -.075, CENTER_Z]} castShadow receiveShadow material={materials.hardwood}>
          <boxGeometry args={[WIDTH, .35, DEPTH]} />
        </mesh>

        <mesh name="Second_Floor" position-y={2.7} rotation-x={-Math.PI / 2} castShadow receiveShadow material={materials.hardwood}>
          <extrudeGeometry args={[secondFloor, slabOptions]} />
        </mesh>
      </group>

      {/* New floor: solid main slab and a framed, precisely bounded stairwell. */}
      <group name="Third_Floor_And_Stair_Tower">
        <mesh position={[(EAST+divider)/2,5.85,CENTER_Z]} castShadow receiveShadow material={materials.hardwood}>
          <boxGeometry args={[EAST-divider,.3,DEPTH]}/>
        </mesh>
        {[[BACK,rear],[front,FRONT]].map(([start,end])=>
          <mesh key={start} position={[(WEST+divider)/2,5.85,(start+end)/2]} castShadow receiveShadow material={materials.hardwood}>
            <boxGeometry args={[divider-WEST,.3,end-start]}/>
          </mesh>)}
        {[BACK + .3, 3.7].map(z=><mesh key={z} position={[-5.3,4.37,z]} castShadow receiveShadow material={materials.wall}><boxGeometry args={[.2,9.25,.2]}/></mesh>)}
      </group>

      {/* Roof */}
      <group name="Roof">
        <mesh position={ROOF.position} castShadow receiveShadow={false} material={materials.roof}>
          <boxGeometry args={ROOF.size} />
        </mesh>
      </group>
    </group>
  );
}

export default Structure;
