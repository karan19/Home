import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { FITNESS } from '../../../config/upperFloorCoordinates';
import { useInteractiveAudio } from '../../../hooks/useInteractiveAudio';
import { heavyBag } from './heavyBag.js';

function PunchingBag({ position = [0, 3, 0] }) {
  const { toggle } = useInteractiveAudio('ali');
  const { materials: mat, chain, animation } = FITNESS.punchingBag;
  const {shell,metal}=useMemo(()=>heavyBag(FITNESS.punchingBag),[]);
  useEffect(()=>()=>{shell.dispose();metal.dispose();},[shell,metal]);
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
    <group name="Hanging leather heavy bag"
      position={[position[0], position[1] + pivotY, position[2]]}
      onClick={handleClick}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }}
      onPointerOut={(e) => { e.stopPropagation(); document.body.style.cursor = 'default'; }}
    >
      <mesh position-y={.004} castShadow>
        <cylinderGeometry args={[.084,.065,.028,24]}/>
        <meshStandardMaterial {...mat.chain} />
      </mesh>
      <group ref={bagRef}>
        <mesh geometry={metal} castShadow receiveShadow>
          <meshStandardMaterial vertexColors metalness={mat.chain.metalness} roughness={mat.chain.roughness}/>
        </mesh>
        <mesh geometry={shell} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={mat.bag.roughness} metalness={mat.bag.metalness}
            userData={{surface:'leather'}}/>
        </mesh>
      </group>
    </group>
  );
}

export default PunchingBag;
