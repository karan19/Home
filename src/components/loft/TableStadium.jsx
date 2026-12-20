import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MathUtils } from 'three';
import { fasciaTexture } from '../stadium/standsTextures';
import { buildTableTier } from './tableBowl';
import { makeSupporters } from './tableSupporters';
import { PITCH_Y, stadiumStage } from './goalReplay';

function Tier({ playback, quarter, index }) {
  const root = useRef();
  const { shell, signs, crowd, ribbon } = useMemo(() => {
    const { shell, signs, seats } = buildTableTier(index,quarter);
    return { shell, signs, crowd: makeSupporters(seats,quarter), ribbon: signs && fasciaTexture() };
  }, [index,quarter]);
  useEffect(() => () => {
    shell.dispose();
    signs?.dispose();
    ribbon?.dispose();
    crowd.dispose();
  }, [shell, signs, crowd, ribbon]);

  useFrame(() => {
    const { goal, seconds, blend } = playback.current;
    const amount = stadiumStage(blend, index ? 'upper' : 'lower');
    const group = root.current;
    group.visible = amount > .001;
    if (!group.visible) return;
    // The lower ring clears both goal pockets throughout the lift. The
    // upper ring unfolds from behind it before the score display rises.
    group.scale.set(MathUtils.lerp(index ? .91 : .975, 1, amount), amount,
      MathUtils.lerp(index ? .87 : .955, 1, amount));
    const elapsed = seconds - goal.goalTime;
    const cheer = MathUtils.smoothstep(elapsed, .02, .26) * (1 - MathUtils.smoothstep(elapsed, 1.3, 2.32));
    crowd.update(seconds, cheer, goal.kick ? (goal.scored ? goal.team : -goal.team) : goal.side);
  });

  return <group name={index ? 'Upper_stand' : 'Lower_stand'} ref={root} visible={false}>
    <mesh geometry={shell}>
      <meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false}/>
    </mesh>
    {signs && <mesh geometry={signs}>
      <meshBasicMaterial map={ribbon} side={DoubleSide} toneMapped={false}/>
    </mesh>}
    <primitive object={crowd.object}/>
  </group>;
}

export default function TableStadium({ quarter, playback }) {
  return <group name="Miniature_Lusail" position-y={PITCH_Y}>
    <Tier quarter={quarter} playback={playback} index={0}/>
    <Tier quarter={quarter} playback={playback} index={1}/>
  </group>;
}
