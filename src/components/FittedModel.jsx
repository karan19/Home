import React, { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

// A loader scene is an immutable template. The same chairs, plants and lamps
// turn up in several rooms. Measure each template once in its own space.
const measurements = new WeakMap(), preciseMeasurements = new WeakMap();
function measure(scene,precise) {
  // Only the two outdoor assemblies need exact contact. Measuring the
  // transformed vertices keeps tilted child meshes from inflating the box.
  const cache=precise ? preciseMeasurements : measurements;
  if (!cache.has(scene)) {
    const bounds = new THREE.Box3().setFromObject(scene,precise);
    const anchor = bounds.getCenter(new THREE.Vector3());
    anchor.y = bounds.min.y;
    cache.set(scene, { anchor, size: bounds.getSize(new THREE.Vector3()) });
  }
  return cache.get(scene);
}

// Fit imported furniture to its configured footprint without changing cached assets.
function FittedModel({ modelPath, modelSize, targetSize, floorOffset = 0, name, tint, thinGlass = false, precise = false }) {
  const { scene } = useGLTF(modelPath);
  const [width, height, depth] = modelSize ?? [];

  const model = useMemo(() => {
    const { anchor, size } = measure(scene,precise);
    const clone = scene.clone(true);

    const fitted = new THREE.Group();
    fitted.name = name;
    if (targetSize) fitted.scale.setScalar(targetSize / Math.max(size.x, size.y, size.z));
    else fitted.scale.set(width / size.x, height / size.y, depth / size.z);
    clone.position.sub(anchor);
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
  }, [scene, width, height, depth, targetSize, name, tint, thinGlass, precise]);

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
