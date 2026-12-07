import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { FITNESS } from '../../../config/upperFloorCoordinates';
import { useInteractiveAudio } from '../../../hooks/useInteractiveAudio';

function PunchingBag({ position = [0, 3, 0] }) {
  const { toggle } = useInteractiveAudio('ali');
  const { materials: mat, chain, bag, animation } = FITNESS.punchingBag;
  const bagRef = useRef();
  const pivotY = chain.positionY + chain.height / 2;

  const handleClick = async (e) => {
    e.stopPropagation();
    await toggle();
  };

  useFrame((state) => {
    if (bagRef.current) {
      const swing = Math.sin(state.clock.elapsedTime * animation.speed) * animation.swingAmplitude;
      bagRef.current.rotation.z = swing;
    }
  });

  return (
    <group 
      ref={bagRef} 
      position={[position[0], position[1] + pivotY, position[2]]}
      onClick={handleClick}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }}
      onPointerOut={(e) => { e.stopPropagation(); document.body.style.cursor = 'default'; }}
    >
      {/* The chain swings from the underside of the loft slab. */}
      <mesh position={[0, -chain.height / 2, 0]} castShadow>
        <cylinderGeometry args={[chain.radius, chain.radius, chain.height, chain.segments]} />
        <meshStandardMaterial {...mat.chain} />
      </mesh>

      {/* Main bag body with curved edges - smooth cylinder */}
      <mesh position={[0, bag.positionY - pivotY, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[bag.radius, bag.length, bag.capSegments, bag.radialSegments]} />
        <meshStandardMaterial {...mat.bag} />
      </mesh>
    </group>
  );
}

export default PunchingBag;
