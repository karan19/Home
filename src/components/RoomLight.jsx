import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Color, PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Prefilter one small studio room. The large emitters on -X and +Z match
// our glazing. Use the same probe for diffuse bounce and glossy reflections.
export default function RoomLight({ dayMode }) {
  const { gl, scene } = useThree();
  useLayoutEffect(() => {
    const room = new RoomEnvironment();
    room.traverse(obj => {
      if (obj.isPointLight) obj.color.set('#ffdfba');
      if (!obj.isMesh) return;
      if (obj.material.emissiveIntensity > 1) {
        const window = obj.position.x < -14 || obj.position.z > 14;
        obj.material.emissive.copy(new Color(window ? '#d5e5ff' : '#ffcd94'));
      } else obj.material.color.set(obj.isInstancedMesh ? '#a27854' : '#f4e4cf');
    });
    const generator = new PMREMGenerator(gl);
    const probe = generator.fromScene(room, .035, .1, 60, {size:128});
    generator.dispose();
    room.dispose();
    const previous = scene.environment;
    scene.environment = probe.texture;
    return () => {
      scene.environment = previous;
      probe.dispose();
    };
  }, [gl, scene]);
  useLayoutEffect(() => {
    const previous = scene.environmentIntensity;
    scene.environmentIntensity = dayMode ? .21 : .16;
    return () => { scene.environmentIntensity = previous; };
  }, [scene, dayMode]);
  return null;
}
