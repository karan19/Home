import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { AnimationMixer, MeshStandardMaterial } from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { JUGGLER, BALL_RADIUS } from '../../config/soccerJuggle';
import { CHARACTER_REVIEW_MODE } from '../../config/characterReview';
import { useResident } from '../../context/ResidentContext';
import { footballGeometry } from '../../utils/footballGeometry';
import { prepareJuggleClip, sampleJuggle } from './juggleMotion';
import { addResidentFormation, residentFormationDepth } from './residentFormation';

// The clip's planted shoe is 18 mm above its local origin.
const soleOffset = -.018;
const ballFormation = { field: '(vResidentPosition.y + .32) / 1.78' };

export default function SoccerJuggler() {
  const { scene, animations } = useGLTF(JUGGLER.model);
  const resident = useResident();
  const root = useRef(), ball = useRef(), elapsed = useRef(0);
  const amount = useMemo(() => ({ value: 0 }), []);
  const reducedMotion = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const { actor, body, mixer, geometry, material, depth } = useMemo(() => {
    const actor = cloneSkeleton(scene);
    const body = actor.getObjectByName('CompanionBody');
    body.material = addResidentFormation(body.material.clone(), amount);
    body.material.roughness = .9;
    body.material.metalness = 0;
    body.customDepthMaterial = residentFormationDepth(amount);
    body.castShadow = true;
    body.frustumCulled = false;
    return {
      actor, body, mixer: new AnimationMixer(actor),
      geometry: footballGeometry(BALL_RADIUS, true),
      material: addResidentFormation(new MeshStandardMaterial({ vertexColors: true, roughness: .7 }), amount, ballFormation),
      depth: residentFormationDepth(amount, ballFormation),
    };
  }, [scene, amount]);

  useEffect(() => {
    const source = animations.find(clip => clip.name === 'SoccerJuggle');
    mixer.clipAction(prepareJuggleClip(source)).play();
    mixer.setTime(0);
    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(actor);
      body.material.dispose();
      body.customDepthMaterial.dispose();
      body.skeleton.dispose();
      geometry.dispose();
      material.dispose();
      depth.dispose();
    };
  }, [actor, animations, body, mixer, geometry, material, depth]);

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
    const t = elapsed.current;
    mixer.setTime(sampleJuggle(t, ball.current.position));
    ball.current.rotation.set(4 * t, 1.3 * t, .6 * t);
  });

  return <group ref={root} name="Lawn_Juggler" visible={false} position={JUGGLER.position}
    rotation-y={JUGGLER.heading} dispose={null} userData={{ skipExport: true }}>
    <group position-y={soleOffset}>
      <primitive object={actor} />
      <mesh ref={ball} name="Practice_Ball" geometry={geometry} material={material}
        customDepthMaterial={depth} castShadow />
    </group>
  </group>;
}
useGLTF.preload(JUGGLER.model);
