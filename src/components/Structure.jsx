import InteriorFinish from './InteriorFinish';
import { oakTexture, floorUV } from '../utils/oak';
import React, { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { BACK, EAST, WIDTH, DEPTH, CENTER_X, CENTER_Z, SECOND_FLOOR_OUTLINE } from '../config/footprint';
import { ROOF } from '../config/loft';
import { useHousePalette } from '../context/HousePalette';

// A single slab keeps the office, landing and chess area seamless.
const secondFloor = new THREE.Shape(SECOND_FLOOR_OUTLINE.map(([x, z]) => new THREE.Vector2(x, -z)));
const slabOptions = { depth: .3, bevelEnabled: false };

// Approximate the cove's diffuse wall wash and occlusion at slab junctions.
// World coordinates keep the falloff in metres across all three storeys.
function plaster(shader,dayMode) {
  shader.vertexShader = 'varying vec3 vRoom;\n' + shader.vertexShader.replace(
    '#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRoom=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.fragmentShader = 'varying vec3 vRoom;\n' + shader.fragmentShader.replace(
    '#include <opaque_fragment>', `
      float base = min(6.,floor(vRoom.y/3.)*3.);
      float above = vRoom.y - max(base,.1);
      float below = base + (base>5. ? 3. : 2.7) - vRoom.y;
      float corner = length(vRoom.xz-vec2(${EAST-.25},${BACK+.25}));
      float edge = min(min(above,below),corner);
      outgoingLight *= .62+.38*smoothstep(.0,.44,edge);
      float wash = exp(-max(0.,below-.14)*3.3)*smoothstep(.12,.17,below);
      outgoingLight += vec3(.45,.245,.105)*${dayMode ? '0.08' : '1.0'}*wash*smoothstep(${EAST-.45},${EAST-.25},vRoom.x);
      #include <opaque_fragment>
    `);
}

function Structure({ walking, dayMode }) {
  const oak = useMemo(oakTexture, []);
  useEffect(() => () => oak.dispose(), [oak]);
  const palette = useHousePalette();
  // Memoize materials to prevent recreation on every render
  const materials = useMemo(() => ({
    wall: new THREE.MeshStandardMaterial({
      color: palette.wall,
      onBeforeCompile: shader => plaster(shader, dayMode),
      customProgramCacheKey: () => dayMode ? 'plaster-day' : 'plaster-evening',
      roughness: 0.8,
      metalness: 0.0
    }),
    hardwood: new THREE.MeshStandardMaterial({
      color: palette.floor, map: oak,
      roughness: 0.4,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1
    }),
    roof: new THREE.MeshStandardMaterial({
      color: palette.roof,
      roughness: 0.7,
      metalness: 0.0
    })
  }), [palette, oak, dayMode]);
  useEffect(() => () => Object.values(materials).forEach(material => material.dispose()), [materials]);

  return (
    <group name="Structure">
      <InteriorFinish walking={walking} dayMode={dayMode} />
      {/* Walls */}
      <group name="Walls">
        {/* Back wall */}
        <mesh position={[CENTER_X, 4.5, BACK + .125]} castShadow receiveShadow material={materials.wall}>
          <boxGeometry args={[WIDTH, 9, .25]} />
        </mesh>

        {/* Right wall */}
        <mesh position={[EAST - .125, 4.5, CENTER_Z + .125]} castShadow receiveShadow material={materials.wall}>
          <boxGeometry args={[.25, 9, DEPTH - .25]} />
        </mesh>
      </group>

      {/* Floors */}
      <group name="Floors">
        {/* One continuous timber slab from the stair tower to the right wall.
            The top stays at y=.1 and the bottom meets the lawn at y=-.25. */}
        <mesh name="Ground_Floor" position={[CENTER_X, -.075, CENTER_Z]} castShadow receiveShadow material={materials.hardwood}>
          <boxGeometry onUpdate={floorUV} args={[WIDTH, .35, DEPTH]} />
        </mesh>

        <mesh name="Second_Floor" position-y={2.7} rotation-x={-Math.PI / 2} castShadow receiveShadow material={materials.hardwood}>
          <extrudeGeometry onUpdate={floorUV} args={[secondFloor, slabOptions]} />
        </mesh>
      </group>

      {/* New floor: solid main slab and a framed, precisely bounded stairwell. */}
      <group name="Third_Floor_And_Stair_Tower">
        <mesh position={[(EAST - 4) / 2,5.85,CENTER_Z]} castShadow receiveShadow material={materials.hardwood}><boxGeometry onUpdate={floorUV} args={[EAST + 4,.3,DEPTH]}/></mesh>
        <mesh position={[-4.7,5.85,BACK / 2]} castShadow receiveShadow material={materials.hardwood}><boxGeometry onUpdate={floorUV} args={[1.4,.3,-BACK]}/></mesh>
        <mesh position={[-4.7,5.85,3.5]} castShadow receiveShadow material={materials.hardwood}><boxGeometry onUpdate={floorUV} args={[1.4,.3,1]}/></mesh>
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
