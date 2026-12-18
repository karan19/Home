import { useFinishes } from '.././context/Finishes';
import React, { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

// Fit imported furniture to its configured footprint without changing cached assets.
function FittedModel({ modelPath, modelSize, targetSize, floorOffset = 0, name }) {
  const { scene } = useGLTF(modelPath);

  const finishes = useFinishes();
  const {model, owned} = useMemo(() => {
    const owned = [];
    const fabric = ['Meshy_Sofa','Meshy_Bed','Meshy_AccentChair','Folded_Sofa_Throw','Meshy_OfficeChair'].includes(name);
    const finish = source => {
      if (!fabric || !finishes || !source?.isMeshStandardMaterial) return source;
      const material = source.clone();
      material.roughness = .87;
      material.metalness = 0;
      if (!material.normalMap) {
        material.bumpMap = finishes.linen;
        material.bumpScale = .0012;
      }
      owned.push(material);
      return material;
    };
    const clone = scene.clone(true);
    const bounds = new THREE.Box3().setFromObject(clone);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());

    const fitted = new THREE.Group();
    fitted.name = name;
    if (targetSize) fitted.scale.setScalar(targetSize / Math.max(size.x, size.y, size.z));
    else fitted.scale.set(...modelSize.map((dimension, index) => dimension / size.getComponent(index)));
    clone.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z));
    clone.traverse((object) => {
      if (object.isMesh) {
        if (object.geometry.attributes.uv) {
          object.material = Array.isArray(object.material) ? object.material.map(finish) : finish(object.material);
        }
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    fitted.add(clone);
    return {model:fitted, owned};
  }, [scene, modelSize, targetSize, name, finishes]);
  useEffect(()=>()=>owned.forEach(m=>m.dispose()),[owned]);

  // Clones share the loader's cached geometry and textures; preserve those on unmount.
  return <primitive object={model} position={[0, floorOffset, 0]} dispose={null} />;
}

export default FittedModel;
