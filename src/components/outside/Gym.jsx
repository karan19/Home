import React, { useEffect } from 'react';
import { useGLTF } from '@react-three/drei';
import { OUTSIDE } from '../../config/outsideCoordinates';
import FittedModel from '../FittedModel';
import { useInteractiveAudio } from '../../hooks/useInteractiveAudio';

export default function Gym() {
  const { toggle } = useInteractiveAudio('pullup');
  useEffect(() => () => { document.body.style.cursor = 'default'; }, []);
  const { position, rotation, targetSize, modelPath } = OUTSIDE.gym;
  // The pull-up bar is the gym's one imported GLB; the click goes on the
  // group itself, the same way the dumbbell rack carries its own click.
  return <group name="Outdoor_Gym" position={position} rotation={[0, rotation, 0]}
    onClick={e => { e.stopPropagation(); void toggle(); }}
    onPointerOver={e => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }}
    onPointerOut={() => { document.body.style.cursor = 'default'; }}>
    <FittedModel modelPath={modelPath} targetSize={targetSize} name="Gym_Model" />
  </group>;
}
useGLTF.preload(OUTSIDE.gym.modelPath);
