import {
  Color, DoubleSide, LinearMipmapLinearFilter, MathUtils, Matrix4, MeshBasicMaterial,
  PerspectiveCamera, Scene, Vector3, Vector4, WebGLRenderTarget,
} from 'three';
import { lamps, lantern } from './streetFurniture.js';
import { streetFrame } from './planet.js';
import { pavementY } from './plan.js';
import { approaches, furnitureFrame } from './streetScale.js';

function sources(posts,frame) {
  return posts.map(([x,z])=>{
    const p=new Vector3(0,lantern.bulbY,0).applyMatrix4(frame(x,z));
    p.y+=pavementY;
    return p;
  });
}
const globe=sources(lamps,streetFrame), avenue=sources(approaches(lamps),furnitureFrame);

// The light is already faint halfway between two lamp posts. Fade the
// silhouette to zero before the nearest lamp changes sides.
export function shadowSource(feet,street,out) {
  let best=48;
  for(const p of street ? avenue : globe) {
    const d2=feet.distanceToSquared(p);
    if(d2>=best) continue;
    best=d2;
    out.set(p.x,p.y,p.z,1-MathUtils.smoothstep(d2,26,48));
  }
  if(best===48) out.w=0;
  return out.w>0;
}

// One small silhouette of the live, skinned resident. The camera sits
// inside the bulb, so the feet, arm swing and direction stay in register
// on sloping asphalt, raised crossings and curbs. No scenery is redrawn.
export function lanternShadow() {
  const source=new Vector4(0,0,0,0), transform=new Matrix4();
  const feet=new Vector3(), target=new Vector3();
  const camera=new PerspectiveCamera(45,1,.1,12);
  const scene=new Scene();
  scene.background=new Color(0);
  const material=new MeshBasicMaterial({side:DoubleSide,toneMapped:false,depthTest:false,depthWrite:false});
  const mask=new WebGLRenderTarget(128,128,{
    minFilter:LinearMipmapLinearFilter,generateMipmaps:true,depthBuffer:false,
  });
  let actor=null;
  const uniforms={shadowBulb:{value:source},bulbView:{value:transform},residentMask:{value:mask.texture}};
  return {
    bind(root) {
      // React can reattach a fresh rig to an existing group during loading.
      const skin=root?.getObjectByProperty('isSkinnedMesh',true);
      if(actor===root && skin===scene.children[0]?.sourceMesh) return;
      scene.clear();
      actor=root;
      actor?.traverse(mesh=>{
        if(!mesh.isSkinnedMesh) return;
        const copy=mesh.clone(false);
        copy.material=material;
        copy.frustumCulled=false;
        copy.matrixAutoUpdate=false;
        copy.castShadow=false;
        copy.sourceMesh=mesh;
        scene.add(copy);
      });
    },
    install(shader) {
      Object.assign(shader.uniforms,uniforms);
      shader.fragmentShader=`#define LANTERN_SHADOW
        uniform vec4 shadowBulb;
        uniform mat4 bulbView;
        uniform sampler2D residentMask;
      `+shader.fragmentShader;
    },
    render(gl,street,active) {
      source.w=0;
      if(!active || !actor || !scene.children.length) return;
      actor.getWorldPosition(feet);
      if(!shadowSource(feet,street,source)) return;
      actor.updateWorldMatrix(false,true);
      for(const copy of scene.children) {
        copy.matrix.copy(copy.sourceMesh.matrixWorld);
        copy.matrixWorldNeedsUpdate=true;
      }
      target.setFromMatrixColumn(actor.matrixWorld,1).normalize().multiplyScalar(.9).add(feet);
      camera.position.copy(source);
      camera.up.set(0,0,1);
      camera.lookAt(target);
      camera.fov=2*MathUtils.radToDeg(Math.asin(1.17/Math.max(1.3,target.distanceTo(camera.position))));
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      transform.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      const previous=gl.getRenderTarget();
      try {
        gl.setRenderTarget(mask);
        gl.render(scene,camera);
      } finally {
        gl.setRenderTarget(previous);
      }
    },
    dispose() {
      this.bind(null);
      material.dispose();
      mask.dispose();
    },
  };
}
