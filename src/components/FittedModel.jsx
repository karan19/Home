import React, { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

// Fit imported furniture to its configured footprint without changing cached assets.
function FittedModel({ modelPath, modelSize, targetSize, floorOffset = 0, name, tint, thinGlass = false }) {
  const { scene } = useGLTF(modelPath);

  const model = useMemo(() => {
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
        // Only these private static clones opt into the street's distance detail.
        object.isFittedProp = true;
        if (thinGlass && object.material.transmission > 0 && object.material.map) {
          // The car's base texture already carries the window opacity.
          // Use it for the thin panes to avoid rendering the block twice.
          const original = object.material;
          const glass = original.clone();
          glass.transmission = 0;
          glass.transmissionMap = null;
          glass.transparent = true;
          glass.depthWrite = false;
          glass.fullDetail = original;
          object.material = glass;
        } else if (tint) {
          const shade = material => {
            const copy = material.clone();
            copy.color.multiply(new THREE.Color(tint));
            copy.roughness = .53;
            return copy;
          };
          object.material = Array.isArray(object.material) ? object.material.map(shade) : shade(object.material);
        }
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    fitted.add(clone);
    return fitted;
  }, [scene, modelSize, targetSize, name, tint, thinGlass]);

  React.useEffect(() => () => {
    if (tint || thinGlass) model.traverse(object => {
      if (object.isMesh) [object.material].flat().forEach(material => {
        if (tint || material.fullDetail) material.dispose();
      });
    });
  }, [model, tint, thinGlass]);

  // Clones share the loader's cached geometry and textures; preserve those on unmount.
  return <primitive object={model} position={[0, floorOffset, 0]} dispose={null} />;
}

export default FittedModel;
