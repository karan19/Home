import { Box3, Matrix4 } from 'three';

// All floor maps use metres in their own building, even when the parent
// follows a curved road or moves from one lap to the next.
export function contactCasters(root,{x,y,z,width,depth,sources}) {
  const byGeometry=new Map();
  const bounds=new Box3(), local=new Matrix4(), instance=new Matrix4();
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert();
  function add(geometry,matrix) {
    if(!geometry.boundingBox) geometry.computeBoundingBox();
    bounds.copy(geometry.boundingBox).applyMatrix4(matrix);
    const {min,max}=bounds;
    if(min.y<y-.13 || min.y>y+.88 || max.y<y+.052 ||
        min.x>x+width/2 || max.x<x-width/2 || min.z>z+depth/2 || max.z<z-depth/2) return;
    if(sources && y<0 && min.y>=0) return;
    let list=byGeometry.get(geometry);
    if(!list) byGeometry.set(geometry,list=[]);
    list.push(matrix.clone());
  }
  function visit(mesh) {
    if(!mesh.isMesh || !mesh.castShadow || mesh.isSkinnedMesh ||
       mesh.userData.skipExport || mesh.material?.opacity<.25) return;
    local.multiplyMatrices(inverse,mesh.matrixWorld);
    if(mesh.isInstancedMesh) {
      for(let i=0;i<mesh.count;i++) {
        mesh.getMatrixAt(i,instance);
        add(mesh.geometry,instance.premultiply(local));
      }
    } else add(mesh.geometry,local);
  }
  if(sources) {
    for(const name of sources) root.getObjectByName(name)?.traverseVisible(visit);
  } else root.traverseVisible(visit);
  return byGeometry;
}
