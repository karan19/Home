import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Shadow, useGLTF } from '@react-three/drei';
import { MeshStandardMaterial } from 'three';
import { JUGGLER, BALL_RADIUS, WALL_CONTACT_Z } from '../../config/soccerJuggle';
import { CHARACTER_REVIEW_MODE } from '../../config/characterReview';
import { useResident } from '../../context/ResidentContext';
import { footballGeometry } from '../../utils/footballGeometry';
import { rigPasser, samplePass } from './juggleMotion';
import { addResidentFormation, residentFormationDepth } from './residentFormation';

const ballFormation = { field: '(vResidentPosition.y + .32) / 1.78' };

export default function SoccerJuggler() {
  const { scene } = useGLTF(JUGGLER.model);
  const resident = useResident();
  const root = useRef(), ball = useRef(), elapsed = useRef(0);
  const wallShade = useRef(), grassShade = useRef(), playerShade = useRef();
  const amount = useMemo(() => ({ value: 0 }), []);
  const reducedMotion = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const { body, pose, geometry, material, depth } = useMemo(() => {
    const { body, pose } = rigPasser(scene.children[0]);
    addResidentFormation(body.material, amount);
    body.customDepthMaterial = residentFormationDepth(amount);
    body.castShadow = true;
    return {
      body, pose,
      geometry: footballGeometry(BALL_RADIUS, true),
      material: addResidentFormation(new MeshStandardMaterial({ vertexColors: true, roughness: .7 }), amount, ballFormation),
      depth: residentFormationDepth(amount, ballFormation),
    };
  }, [scene, amount]);

  useEffect(() => {
    return () => {
      body.geometry.dispose();
      body.material.dispose();
      body.customDepthMaterial.dispose();
      body.skeleton.dispose();
      geometry.dispose();
      material.dispose();
      depth.dispose();
    };
  }, [body, geometry, material, depth]);

  useFrame((_, delta) => {
    const state = resident.current;
    amount.value = CHARACTER_REVIEW_MODE ? 1 : state.formation ?? 0;
    root.current.visible = CHARACTER_REVIEW_MODE || (state.location === 'juggle' && !state.hidden);
    if (!root.current.visible) {
      elapsed.current = 0;
      return;
    }
    // Form at first contact. Once the visit starts, keep moving through the fade.
    if (!reducedMotion && (elapsed.current > 0 || amount.value >= .999)) {
      elapsed.current += Math.min(delta, .1);
    }
    const hips = pose(samplePass(elapsed.current, ball.current));
    const { x, y, z } = ball.current.position;

    // Contact cues in the shade of the house, where sunlight doesn't reach.
    const gap = WALL_CONTACT_Z - z;
    wallShade.current.position.set(x, y, WALL_CONTACT_Z + BALL_RADIUS - .003);
    wallShade.current.material.opacity = .48 * Math.max(0, 1 - gap / .5) ** 2 * amount.value;
    grassShade.current.position.set(x, .003, z);
    grassShade.current.material.opacity = .46 * amount.value;
    playerShade.current.position.set(hips.x, .002, hips.z);
    playerShade.current.material.opacity = .24 * amount.value;
  });

  return <group ref={root} name="Lawn_Juggler" visible={false} position={JUGGLER.position}
    rotation-y={JUGGLER.heading} dispose={null} userData={{ skipExport: true }}>
    <Shadow ref={grassShade} scale={.32} />
    <Shadow ref={playerShade} scale={[.92, .59, 1]} position={[0, .002, -.08]} />
    <Shadow ref={wallShade} rotation-x={0} scale={.26} />
    <primitive object={body} />
    <mesh ref={ball} name="Practice_Ball" geometry={geometry} material={material}
      customDepthMaterial={depth} castShadow />
  </group>;
}
useGLTF.preload(JUGGLER.model);
