import { MathUtils, Plane, Raycaster, Vector2, Vector3 } from 'three';

// Dolly both eye and orbit target toward the same cursor anchor. Moving both
// preserves orientation and keeps off-centre details under the pointer.
export function zoomAtCursor(camera, controls, pointer, delta) {
  const distance = camera.position.distanceTo(controls.target);
  if (!Number.isFinite(delta) || distance < 1e-6) return;
  const scale = MathUtils.clamp(Math.exp(MathUtils.clamp(delta,-200,200)*.002),
    controls.minDistance/distance, controls.maxDistance/distance);
  const ray = new Raycaster();
  ray.setFromCamera(new Vector2(pointer.x,pointer.y),camera);
  const plane = new Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new Vector3()), controls.target);
  const anchor = ray.ray.intersectPlane(plane,new Vector3());
  if (!anchor) return;
  camera.position.sub(anchor).multiplyScalar(scale).add(anchor);
  controls.target.sub(anchor).multiplyScalar(scale).add(anchor);
  camera.updateMatrixWorld();
  controls.update();
}
