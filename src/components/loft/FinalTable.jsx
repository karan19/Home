import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { Matrix4 } from 'three';
import { players } from '../../config/foosball';
import FoosballBase from './FoosballBase';
import FoosballPitch from './FoosballPitch';
import { paintedHead, tableParts } from './foosballParts';
import { jerseyAtlas, matchPlate } from './foosballFinish';

export default function FinalTable() {
  const { scene } = useGLTF('/models/loft-foosball/wooden-player.glb');
  const heads = useRef();
  const parts = useMemo(() => ({
    ...tableParts(), head: paintedHead(scene.children[0].geometry),
    jerseys: jerseyAtlas(), plate: matchPlate(),
  }), [scene]);
  useEffect(() => () => Object.values(parts).forEach(part => part.dispose()), [parts]);
  useLayoutEffect(() => {
    const transform = new Matrix4();
    players.forEach(({ x, z, side }, i) => {
      transform.makeRotationY(side * Math.PI / 2).setPosition(x, 1.045, z);
      heads.current.setMatrixAt(i, transform);
    });
    heads.current.instanceMatrix.needsUpdate = true;
    heads.current.computeBoundingSphere();
  }, []);

  return <group name="Lusail_2022">
    <pointLight position={[.08, 1.97, .21]} intensity={2.8} distance={1.75} color="#fff3dd" />
    <FoosballBase />
    <FoosballPitch />
    <mesh geometry={parts.body} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={.53}/>
    </mesh>
    <mesh geometry={parts.metal}>
      <meshStandardMaterial vertexColors metalness={.34} roughness={.28}/>
    </mesh>
    <mesh geometry={parts.shirts}>
      <meshStandardMaterial map={parts.jerseys} emissiveMap={parts.jerseys} emissive="white" emissiveIntensity={.35} roughness={.58}/>
    </mesh>
    <instancedMesh ref={heads} args={[parts.head, undefined, players.length]} name="Carved_Players">
      <meshStandardMaterial vertexColors roughness={.64}/>
    </instancedMesh>
    {[-1, 1].map(side => <mesh key={side} position={[0, .934, side * .4455]} rotation-y={side < 0 ? Math.PI : 0}>
      <planeGeometry args={[.42, .045]}/>
      <meshStandardMaterial map={parts.plate} emissiveMap={parts.plate} emissive="white" emissiveIntensity={.45} roughness={.48}/>
    </mesh>)}
  </group>;
}
