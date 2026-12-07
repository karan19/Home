import React, { useMemo, useEffect } from 'react';
import { useGLTF } from '@react-three/drei';
import { FEEDING_FORMATION } from './standingActivities';
import { COOKING_RESIDENT } from '../../config/cookingResident';
import { poseHoodie } from './hoodiePoses';
import { addResidentFormation, residentFormationDepth } from './residentFormation';
import ActivityProps from './ActivityProps';

// The kitchen resident is already loaded at the stove. Repose
// only a private geometry copy, sharing the original hoodie and face textures.
export default function HoodieActivity({ pose, amount }) {
  const { scene } = useGLTF(COOKING_RESIDENT.model);
  const model = useMemo(() => {
    const mesh = scene.children[0].clone();
    mesh.geometry = mesh.geometry.clone();
    poseHoodie(mesh.geometry, pose);
    const formation = pose === 'feeding' ? FEEDING_FORMATION : undefined;
    mesh.material = addResidentFormation(mesh.material.clone(), amount, formation);
    mesh.customDepthMaterial = residentFormationDepth(amount, formation);
    mesh.castShadow = true;
    return mesh;
  }, [scene, pose, amount]);
  useEffect(() => () => {
    model.geometry.dispose();
    model.material.dispose();
    model.customDepthMaterial.dispose();
  }, [model]);
  return <>
    <primitive object={model} dispose={null}/>
    <ActivityProps pose={pose} amount={amount}/>
  </>;
}
