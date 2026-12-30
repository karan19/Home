import { AnimationMixer, MathUtils, Matrix4, Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { inPlaceClip } from '../components/character/residentClips.js';
import { stabilizeResidentWaist } from '../components/character/residentWaist.js';
import { applyRelaxedArms, captureBonePose, restoreBonePose } from '../components/character/bookReachPose.js';

// Measured from the planted part of the resident's gait, heel strike to
// heel strike of the same foot. The toe swings farther during lift-off.
export const stride = 1.42;
// Heel strikes in the authored clip occur just before the half-cycle marks.
export const stepAt = distance => Math.floor(2 * (distance / stride + .055));

export function createWalker(body, walking) {
  const scene = clone(body);
  const owned = stabilizeResidentWaist(scene);
  const shoes = [];
  const point = new Vector3();
  const toGround = new Matrix4(), local = new Matrix4();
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
  const sampled = captureBonePose(scene);
  const basePosition = scene.position.clone(), baseRotation = scene.quaternion.clone();
  const hips = scene.getObjectByName('Hips');
  function pose({ distance, t, speed, glance }) {
    // The mixer skips unchanged keys. Strip off *all* previous IK edits
    // before sampling, including hips lowered onto a chair and bent knees.
    restoreBonePose(sampled);
    scene.position.copy(basePosition);
    scene.quaternion.copy(baseRotation);
    const weight = MathUtils.smoothstep(speed, .03, .89);
    walk.time = (distance / stride + .29) % 1 * walkClip.duration;
    walk.setEffectiveWeight(weight);
    mixer.update(0);
    for (const {bone, position, quaternion} of sampled) {
      position.copy(bone.position);
      quaternion.copy(bone.quaternion);
    }
    hips.rotateY(-.024 * weight * Math.sin(2 * Math.PI * distance / stride));
    chest.rotateX((1 - weight) * .014 * Math.sin(3.1 * t));
    chest.rotateY(glance * .23);
    head.rotateY(glance * .84);
    ground();
  }

  function ground() {
    scene.position.y = 0;
    scene.parent?.updateWorldMatrix(true, false);
    scene.updateMatrixWorld(true);
    // The parent is the local pavement frame. On the far side of a globe
    // world Y points into the ground, so measure the soles in this frame.
    if (scene.parent) toGround.copy(scene.parent.matrixWorld).invert();
    else toGround.identity();
    let bottom = Infinity;
    for (const { mesh, indices } of shoes) {
      local.multiplyMatrices(toGround, mesh.matrixWorld);
      for (const i of indices) {
        const vertex = mesh.getVertexPosition(i, point).applyMatrix4(local);
        bottom = Math.min(bottom, vertex.y);
      }
    }
    if (Number.isFinite(bottom)) scene.position.y = -bottom;
    scene.updateMatrixWorld(true);
  }
  return { scene, pose, ground, dispose() {
    mixer.stopAllAction();
    mixer.uncacheRoot(scene);
    owned.forEach(item => item.dispose());
  } };
}
