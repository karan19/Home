import { modelUrl } from '../../shared/streetModels.js';
import React, { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { Box3, BufferAttribute, BufferGeometry, Vector3 } from 'three';

// This Meshy asset is one indexed mesh. Fit it before cutting, so the walnut
// legs keep their original footprint and meet the new cabinet at y=.877.
function walnutBase(source) {
  const { position } = source.attributes;
  const bounds = new Box3().setFromBufferAttribute(position);
  const center = bounds.getCenter(new Vector3());
  const scale = 1.75 / (bounds.max.x - bounds.min.x);
  const cut = bounds.min.y + (.883 - .04) / scale;
  const remap = new Int32Array(position.count).fill(-1);
  const vertices = [], indices = [];
  const index = source.index.array;
  for (let i = 0; i < index.length; i += 3) {
    if (position.getY(index[i]) > cut || position.getY(index[i + 1]) > cut ||
        position.getY(index[i + 2]) > cut) continue;
    for (let j = i; j < i + 3; j++) {
      const id = index[j];
      if (remap[id] === -1) {
        remap[id] = vertices.length;
        vertices.push(id);
      }
      indices.push(remap[id]);
    }
  }

  // Copy just the referenced vertices, including the interleaved UVs and
  // normals. No hidden tabletop geometry gets uploaded or exported.
  const geometry = new BufferGeometry().setIndex(indices);
  for (const [name, attr] of Object.entries(source.attributes)) {
    const values = new Float32Array(vertices.length * attr.itemSize);
    let offset = 0;
    for (const id of vertices) {
      for (let i = 0; i < attr.itemSize; i++) values[offset++] = attr.getComponent(id, i);
    }
    geometry.setAttribute(name, new BufferAttribute(values, attr.itemSize));
  }
  geometry.translate(-center.x, -bounds.min.y, -center.z);
  geometry.scale(scale, scale, scale);
  return geometry.translate(0, .04, 0);
}

export default function FoosballBase() {
  const { scene } = useGLTF(modelUrl('loft-foosball/foosball'));
  const source = scene.children[0];
  const geometry = useMemo(() => walnutBase(source.geometry), [source]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  // The material and textures belong to the loader cache.
  return <mesh name="Walnut_Foosball_Legs" geometry={geometry} material={source.material}
    castShadow receiveShadow dispose={null} />;
}
