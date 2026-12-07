import React, { useEffect } from 'react';
import { OUTSIDE } from '../../config/outsideCoordinates';
import { useInteractiveAudio } from '../../hooks/useInteractiveAudio';

export default function DumbbellHotspot() {
  const { toggle } = useInteractiveAudio('dumbbells');
  const [x, , z] = OUTSIDE.gym.position;
  useEffect(() => () => { document.body.style.cursor = 'default'; }, []);
  // The gym is one imported GLB. Raycasting still reaches this transparent
  // mesh, without drawing duplicate equipment or exporting a hit box.
  return <mesh name="Dumbbells_Audio_Hotspot" position={[x, 0.55, z]}
    userData={{ skipExport: true }}
    onClick={async e => { e.stopPropagation(); await toggle(); }}
    onPointerOver={e => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }}
    onPointerOut={e => { e.stopPropagation(); document.body.style.cursor = 'default'; }}>
    <boxGeometry args={[2.4, 1.6, 1.4]} />
    <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
  </mesh>;
}
