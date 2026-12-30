import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { midX, midZ, depth } from './planet';
import { pavementY } from './plan';

const center = new Vector3(midX,pavementY-depth,midZ);
const frame = () => ({position:new Vector3(), quaternion:new Quaternion(), projectionMatrix:new Matrix4()});
function save(pose, camera) {
  pose.position.copy(camera.position);
  pose.quaternion.copy(camera.quaternion);
  pose.projectionMatrix.copy(camera.projectionMatrix);
}

// Interpolate *around* the planet. A straight eye-position lerp could pass
// through the ground if the user opened the office from the far hemisphere.
export default function PlanetTransition({ globe, active }) {
  const state=useMemo(()=>({
    last:frame(), from:frame(), destination:frame(), inverse:new Quaternion(),
    offset:new Vector3(), progress:1, previous:null,
  }),[]);

  // Give both controllers their own unmodified pose before they advance.
  useFrame(()=>{
    if (state.restore) {
      const prior = state.restore;
      save(prior,state.destination);
      prior.projectionMatrixInverse.copy(prior.projectionMatrix).invert();
      prior.updateMatrixWorld();
    }
    state.restore=null;
  },-10);
  useFrame(({camera,invalidate},dt)=>{
    if(!active) {
      state.progress=1;
      state.previous=null;
      return;
    }
    if (globe ? !camera.isPerspectiveCamera : !camera.isOrthographicCamera) return;
    if (state.previous!==null && state.previous!==globe &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      save(state.from,state.last);
      state.progress=0;
    }
    state.previous=globe;
    if (state.progress<1) {
      const { from, destination, inverse, offset }=state;
      state.progress=Math.min(1,state.progress+Math.min(dt,.055)/.74);
      const k=MathUtils.smoothstep(state.progress,0,1);
      save(destination,camera);
      offset.copy(destination.position).sub(center).applyQuaternion(inverse.copy(destination.quaternion).invert());
      camera.quaternion.slerpQuaternions(from.quaternion,destination.quaternion,k);
      camera.position.copy(from.position).sub(center).applyQuaternion(inverse.copy(from.quaternion).invert());
      // Normalize both projections to w=1 at the center of the planet.
      // A perspective camera's zoom alone can't describe the view here.
      const a=from.projectionMatrix.elements, b=destination.projectionMatrix.elements;
      const wa=a[15]-camera.position.z*a[11], wb=b[15]-offset.z*b[11];
      camera.position.lerp(offset,k).applyQuaternion(camera.quaternion).add(center);
      for (let i=0;i<16;i++) {
        camera.projectionMatrix.elements[i]=MathUtils.lerp(a[i]/wa,b[i]/wb,k);
      }
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      camera.updateMatrixWorld();
      state.restore=camera;
      invalidate();
    }
    save(state.last,camera);
  });
  return null;
}
