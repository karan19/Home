import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3, Raycaster, Vector2, Plane } from 'three';
import { zoomAtCursor } from '../src/utils/cameraNavigation.js';
function setup(){
 const camera=new PerspectiveCamera(50,1.6,.1,1000);
 camera.position.set(-10,9,14); const target=new Vector3(0,7,0);
 camera.lookAt(target);camera.updateMatrixWorld();
 return {camera,controls:{target,minDistance:.75,maxDistance:50,update(){camera.lookAt(this.target);camera.updateMatrixWorld();}}};
}
test('cursor zoom preserves off-centre anchor and orientation',()=>{
 const {camera,controls}=setup();const pointer=new Vector2(.7,.4);
 const ray=new Raycaster();ray.setFromCamera(pointer,camera);
 const anchor=ray.ray.intersectPlane(new Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new Vector3()),controls.target),new Vector3());
 const direction=camera.getWorldDirection(new Vector3());
 const before=camera.position.distanceTo(controls.target);
 zoomAtCursor(camera,controls,pointer,-100);
 const projected=anchor.clone().project(camera);
 assert.ok(Math.abs(projected.x-pointer.x)<1e-6);
 assert.ok(Math.abs(projected.y-pointer.y)<1e-6);
 assert.ok(camera.getWorldDirection(new Vector3()).distanceTo(direction)<1e-6);
 assert.ok(camera.position.distanceTo(controls.target)<before);
});
test('zoom respects near and far limits without crossing target',()=>{
 const {camera,controls}=setup();
 for(let i=0;i<100;i++)zoomAtCursor(camera,controls,{x:.5,y:.3},-200);
 assert.ok(Math.abs(camera.position.distanceTo(controls.target)-.75)<1e-6);
 for(let i=0;i<100;i++)zoomAtCursor(camera,controls,{x:.5,y:.3},200);
 assert.ok(Math.abs(camera.position.distanceTo(controls.target)-50)<1e-6);
});
