import React from 'react';

import { ROOF } from '../../config/loft';

const [x, y, z] = ROOF.position;
const [width, height, depth] = ROOF.size;
const stripY = y + height / 2 - .06;
const EDGES = [-1, 1].flatMap(side => [
  { position: [x, stripY, z + side * (depth / 2 + .006)], size: [width - .02, .025, .014] },
  { position: [x + side * (width / 2 + .006), stripY, z], size: [.014, .025, depth - .02] },
]);

export default function RoofEdgeLighting({ active = false }) {
  return <group name="Roof_Edge_Lighting">
    {EDGES.map(({position,size},i)=><mesh key={i} position={position} raycast={() => null}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={active ? '#ffdfae' : '#9b9a90'} emissive="#ffd197"
        emissiveIntensity={active ? 2.2 : 0} roughness={.6} toneMapped={!active} />
    </mesh>)}
  </group>;
}
