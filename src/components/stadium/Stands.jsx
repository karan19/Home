import React, { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending, DoubleSide, InstancedBufferAttribute, InstancedMesh,
  MeshBasicMaterial, PlaneGeometry,
} from 'three';
import { buildStands } from './standsGeometry.js';
import { crowdTexture, fasciaTexture, lightTexture } from './standsTextures.js';

function stadium(quarter) {
  // Stable seats and colours on re-entry and across camera changes.
  let seed = 2022;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const { shell, fascia, lamps, matrices, shades, atlas } = buildStands(random,quarter);
  const supporters = crowdTexture(random,quarter);
  const panel = fasciaTexture();
  const halo = lightTexture();
  const time = { value: 0 };
  const seated = new PlaneGeometry(1, 1).translate(0, .5, 0);
  seated.setAttribute('cell', new InstancedBufferAttribute(new Float32Array(atlas), 2));
  const shirts = new MeshBasicMaterial({map:supporters, alphaTest:.45, toneMapped:false});
  shirts.onBeforeCompile = shader => {
    shader.uniforms.standTime = time;
    shader.vertexShader = 'attribute vec2 cell; uniform float standTime;\n' + shader.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (vMapUv + cell) / 8.0;')
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float phase = dot(instanceMatrix[3].xz, vec2(6.35, 11.16));
        transformed.y += position.y * 0.047 * sin(standTime * 3.2 + phase);
        transformed.x += position.y * 0.037 * cos(standTime * 2.1 + phase);
      `);
  };
  const crowd = new InstancedMesh(seated, shirts, matrices.length/16);
  crowd.instanceMatrix.array.set(matrices);
  crowd.instanceColor = new InstancedBufferAttribute(new Float32Array(shades),3);
  crowd.name = 'Supporters';
  return {
    shell, fascia, lamps, panel, halo, crowd, time,
    dispose() {
      for (const resource of [shell, fascia, lamps, panel, halo, crowd, supporters, seated, shirts]) {
        resource.dispose();
      }
    },
  };
}

export default function Stands({quarter}) {
  const bowl = useMemo(()=>stadium(quarter), [quarter]);
  useEffect(() => () => bowl.dispose(), [bowl]);
  useFrame((_, delta) => { bowl.time.value += delta; });
  return <group name="Grandstands">
    <mesh geometry={bowl.shell}>
      <meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false} />
    </mesh>
    <mesh geometry={bowl.fascia}>
      <meshBasicMaterial map={bowl.panel} side={DoubleSide} toneMapped={false} />
    </mesh>
    <primitive object={bowl.crowd} />
    <mesh geometry={bowl.lamps}>
      <meshBasicMaterial map={bowl.halo} transparent depthWrite={false} side={DoubleSide}
        blending={AdditiveBlending} toneMapped={false} forceSinglePass />
    </mesh>
  </group>;
}
