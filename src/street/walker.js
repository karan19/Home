import { AnimationMixer, MathUtils, Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { inPlaceClip } from '../components/character/residentClips.js';
import { stabilizeResidentWaist } from '../components/character/residentWaist.js';
import { applyRelaxedArms } from '../components/character/bookReachPose.js';

// Measured from the planted part of the resident's gait, heel strike to
// heel strike of the same foot. The toe swings farther during lift-off.
export const stride = 1.42;

export function createWalker(body, walking) {
  const scene = clone(body);
  const owned = stabilizeResidentWaist(scene);
  const shoes = [];
  const point = new Vector3();
  scene.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.material = mesh.material.clone();
    mesh.material.roughness = .84;
    mesh.material.metalness = 0;
    owned.push(mesh.material, mesh.skeleton);
    // Retain only the bottom of each shoe for the live ground contact check.
    const indices = [];
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      if (mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld).y < .065) indices.push(i);
    }
    shoes.push({ mesh, indices });
  });

  // walk.glb contains just rotations and hip motion from v2/walking.glb.
  // Keep the v4 bone lengths. Remove the empty first frame on the loop.
  const walkClip = inPlaceClip(walking, scene, 'commute');
  for (const track of walkClip.tracks) track.shift(-track.times[0]);
  walkClip.resetDuration();
  // Fade back to a neutral stance, with the feet planted and shoulders relaxed.
  applyRelaxedArms(scene, scene);
  const mixer = new AnimationMixer(scene);
  const walk = mixer.clipAction(walkClip).play();
  const head = scene.getObjectByName('Head');
  const chest = scene.getObjectByName('Spine');
  const sampledHead = head.quaternion.clone();
  const sampledChest = chest.quaternion.clone();
  function pose({ distance, t, speed, glance }) {
    // AnimationMixer skips unchanged keys while paused. Undo the previous
    // head turn before sampling so a paused glance cannot accumulate.
    head.quaternion.copy(sampledHead);
    chest.quaternion.copy(sampledChest);
    const weight = MathUtils.smoothstep(speed, .03, .89);
    walk.time = (distance / stride + .29) % 1 * walkClip.duration;
    walk.setEffectiveWeight(weight);
    mixer.update(0);
    sampledHead.copy(head.quaternion);
    sampledChest.copy(chest.quaternion);
    chest.rotateX((1 - weight) * .014 * Math.sin(3.1 * t));
    chest.rotateY(glance * .23);
    head.rotateY(glance * .84);

    scene.position.y = 0;
    scene.parent?.updateWorldMatrix(true, false);
    scene.updateMatrixWorld(true);
    let bottom = Infinity;
    for (const { mesh, indices } of shoes) {
      for (const i of indices) {
        const vertex = mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
        bottom = Math.min(bottom, vertex.y);
      }
    }
    if (Number.isFinite(bottom)) scene.position.y = scene.matrixWorld.elements[13] - bottom;
  }
  return { scene, pose, dispose() {
    mixer.stopAllAction();
    mixer.uncacheRoot(scene);
    owned.forEach(item => item.dispose());
  } };
}
