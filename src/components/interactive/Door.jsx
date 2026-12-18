import { useFinishes } from '../../context/Finishes';
import React, { useState, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Interactive Door Component
 * 
 * Features:
 * - Click to open/close with smooth animation
 * - Hover effect (cursor change)
 * - Configurable position, size, and swing direction
 * - Door handle with realistic placement
 */

function Door({ 
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 0.9,
  height = 2.1,
  depth = 0.05,
  swingDirection = 'left', // 'left' or 'right'
  doorColor = 0x8B7355,
  handleColor = 0xC0C0C0,
  automatic = false,
  id = 'door'
}) {
  const { veneer } = useFinishes();
  const [isOpen, setIsOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const doorRef = useRef();
  const targetRotation = useRef(0);
  const currentRotation = useRef(0);

  // Smooth door animation
  useFrame(({camera},delta) => {
    if (!doorRef.current) return;
    const p=camera.position;
    const near=p.y<2.6 && Math.abs(p.x-position[0])<1.32 && Math.abs(p.z-position[2])<2.2;
    const openAngle=(swingDirection==='left'?-1:1)*Math.PI/2;
    const target=automatic ? (near ? openAngle : 0) : targetRotation.current;
    currentRotation.current=THREE.MathUtils.damp(currentRotation.current,target,automatic?12:6,delta);
    doorRef.current.rotation.y=currentRotation.current;
  });

  const handleClick = (e) => {
    e.stopPropagation();
    
    const newState = !isOpen;
    setIsOpen(newState);
    
    // Calculate target rotation based on swing direction
    const maxRotation = Math.PI / 2; // 90 degrees
    targetRotation.current = newState 
      ? (swingDirection === 'left' ? -maxRotation : maxRotation)
      : 0;
  };

  const handlePointerOver = (e) => {
    e.stopPropagation();
    setIsHovered(true);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = (e) => {
    e.stopPropagation();
    setIsHovered(false);
    document.body.style.cursor = 'default';
  };

  // Handle position based on swing direction
  const hingeOffset = swingDirection === 'left' ? -width / 2 : width / 2;

  return (
    <group position={position} rotation={rotation} name={`Door_${id}`}>
      {/* Door pivot point (hinge) */}
      <group position={[hingeOffset, 0, 0]}>
        <group ref={doorRef}>
          {/* Door panel */}
          <RoundedBox
            args={[width, height, depth]}
            radius={0.02}
            smoothness={4}
            position={[-hingeOffset, height / 2, 0]}
            castShadow
            receiveShadow
            onClick={handleClick}
            onPointerOver={handlePointerOver}
            onPointerOut={handlePointerOut}
          >
            <meshStandardMaterial
              map={veneer}
              color={isHovered ? new THREE.Color(doorColor).multiplyScalar(1.1) : doorColor}
              roughness={0.6}
              metalness={0.1}
            />
          </RoundedBox>

          {[-1,1].map(side=><group key={side}
            position={[(swingDirection==='left'?1:-1)*(width-.105),height/2,side*depth/2]}>
            <mesh position-z={side*.012} rotation-x={Math.PI/2}>
              <cylinderGeometry args={[.038,.038,.024,32]}/>
              <meshStandardMaterial color={handleColor} roughness={.32} metalness={.84}/>
            </mesh>
            <mesh position-z={side*.038} rotation-x={Math.PI/2}>
              <cylinderGeometry args={[.013,.013,.054,20]}/>
              <meshStandardMaterial color={handleColor} roughness={.32} metalness={.84}/>
            </mesh>
            <RoundedBox args={[.14,.024,.028]} radius={.008}
              position={[swingDirection==='left'?-.057:.057,0,side*.065]}>
              <meshStandardMaterial color={handleColor} roughness={.29} metalness={.84}/>
            </RoundedBox>
          </group>)}

          {/* Door panels (decorative) */}
          {[
            [-hingeOffset, height * 0.3, depth / 2 + 0.001],
            [-hingeOffset, height * 0.7, depth / 2 + 0.001]
          ].map((pos, i) => (
            <mesh key={i} position={pos}>
              <boxGeometry args={[width * 0.7, height * 0.3, 0.01]} />
              <meshStandardMaterial
                map={veneer} color={new THREE.Color(doorColor).multiplyScalar(0.95)}
                roughness={0.7}
                metalness={0.05}
              />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

export default Door;
