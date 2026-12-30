import {Frustum,Matrix4,Sphere} from 'three';
import {shadowTile} from './streetShadowCache.js';

// Three tests one sphere for an entire instanced draw. A tree row spans
// two approaches to the street, so that sphere contains most of the map.
// Pack visible instances at the front of the same draw. Leave the others
// at the back for shadows, raycasts, triangle counts and GLB export.
export function streetBatches() {
  const entries=new Set(),view=new Matrix4(),clip=new Matrix4(),pose=new Matrix4();
  const frustum=new Frustum();
  const caster=new Sphere();
  function add(mesh) {
    const {geometry,count,instanceMatrix,instanceColor}=mesh;
    if(count<2) return;
    if(!geometry.boundingSphere) geometry.computeBoundingSphere();
    const full=instanceMatrix.clone(),colours=instanceColor?.clone();
    const bounds=Array.from({length:count},(_,i)=>{
      mesh.getMatrixAt(i,pose);
      return new Sphere().copy(geometry.boundingSphere).applyMatrix4(pose);
    });
    const shown=new Uint8Array(count).fill(1);
    const order=Uint32Array.from(bounds,(_,i)=>i);
    const entry={mesh,bounds,shown,full,colours,order,visible:count,last:new Matrix4(),camera:null};
    entries.add(entry);
    const {onBeforeRender,onAfterRender,onBeforeShadow,onAfterShadow}=mesh;
    // Renderer uploads the complete buffers before these callbacks. A
    // different camera sees the entire row, including offscreen casters.
    mesh.onBeforeRender=(_renderer,_scene,camera)=>{
      if(camera===entry.camera) mesh.count=entry.visible;
    };
    mesh.onAfterRender=()=>{mesh.count=count;};
    mesh.onBeforeShadow=(_renderer,_object,_camera,light)=>{
      const tile=shadowTile(light);
      const shadow=tile ?? frustum.setFromProjectionMatrix(clip.multiplyMatrices(
        light.projectionMatrix,light.matrixWorldInverse),light.coordinateSystem,light.reversedDepth);
      // Discard only the suffix which cannot cast into this exact tile.
      let end=count;
      while(end && !shadow.intersectsSphere(caster.copy(bounds[order[end-1]]).applyMatrix4(mesh.matrixWorld))) end--;
      mesh.count=end;
    };
    mesh.onAfterShadow=mesh.onAfterRender;
    return ()=>{
      entries.delete(entry);
      Object.assign(mesh,{onBeforeRender,onAfterRender,onBeforeShadow,onAfterShadow,count});
      instanceMatrix.copyArray(full.array);
      instanceMatrix.needsUpdate=true;
      if(colours) {
        instanceColor.copyArray(colours.array);
        instanceColor.needsUpdate=true;
      }
    };
  }
  function update(camera) {
    camera.updateWorldMatrix(true,false);
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    for(const entry of entries) {
      const {mesh,bounds,shown,full,colours,last}=entry;
      if(!mesh.layers.test(camera.layers)) continue;
      mesh.updateWorldMatrix(true,false);
      clip.multiplyMatrices(view,mesh.matrixWorld);
      if(camera===entry.camera && last.equals(clip)) continue;
      entry.camera=camera;
      last.copy(clip);
      frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth);
      let count=0,changed=false;
      for(let i=0;i<bounds.length;i++) {
        const keep=frustum.intersectsSphere(bounds[i])?1:0;
        if(shown[i]!==keep) changed=true;
        shown[i]=keep;
        count+=keep;
      }
      if(!changed) continue;
      entry.visible=count;
      // Preserve the original order within each set, including paint tints
      // and the alpha-blended windows on parked cars.
      let front=0,back=count;
      for(let i=0;i<bounds.length;i++) {
        const slot=shown[i] ? front++ : back++;
        entry.order[slot]=i;
        mesh.instanceMatrix.copyAt(slot,full,i);
        if(colours) mesh.instanceColor.copyAt(slot,colours,i);
      }
      mesh.instanceMatrix.needsUpdate=true;
      if(colours) mesh.instanceColor.needsUpdate=true;
    }
  }
  return {add,update};
}
