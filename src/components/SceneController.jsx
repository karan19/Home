import { OUTSIDE } from '../config/outsideCoordinates';
import { OVERVIEW, loftPoint } from '../config/loft';
import { EXTRA_WIDTH, CENTER_Z } from '../config/footprint';
import { useOffset } from './Placement';
import React, { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { zoomAtCursor } from '../utils/cameraNavigation';
import { useThree } from '@react-three/fiber';
import { exportObjectAsGlb } from '../utils/exportGlb';

const INITIAL_CAMERA_POSITION = OVERVIEW.position;
const INITIAL_CAMERA_TARGET = OVERVIEW.target;

function SceneController({ controlsRef, modelRef, onActionsReady }) {
  const { camera, gl } = useThree();
  const tvView = useRef(false);
  const preview = new URLSearchParams(window.location.search).get('view');
  const furniture = preview === 'final' ? 'foosball' : 'feeding';
  const offset = useOffset(furniture);
  const initialOffset = useRef(offset);

  const resetCamera = useCallback(() => {
    tvView.current = false;
    camera.position.set(...INITIAL_CAMERA_POSITION);
    camera.lookAt(...INITIAL_CAMERA_TARGET);
    camera.updateProjectionMatrix();

    if (controlsRef.current) {
      controlsRef.current.minDistance = .75;
      controlsRef.current.target.set(...INITIAL_CAMERA_TARGET);
      controlsRef.current.update();
    }
  }, [camera, controlsRef]);

  useEffect(() => {
    const setTVView = event => { tvView.current = Boolean(event.detail); };
    const escape = event => {
      if (event.key === 'Escape') resetCamera();
    };
    const scrollOut = event => {
      if (!tvView.current || event.deltaY <= 0) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      resetCamera();
    };
    window.addEventListener('house-tv-view', setTVView);
    window.addEventListener('keydown', escape);
    gl.domElement.addEventListener('wheel', scrollOut, { capture: true, passive: false });
    return () => {
      window.removeEventListener('house-tv-view', setTVView);
      window.removeEventListener('keydown', escape);
      gl.domElement.removeEventListener('wheel', scrollOut, true);
    };
  }, [gl, resetCamera]);

  useEffect(() => {
    if (!['loft', 'aquarium', 'final', 'railing', 'mail'].includes(preview)) return;
    // Only restore the saved layout on entry. Let users move items without
    // dragging the camera along with the furniture.
    const point = (x, y, z) => loftPoint(furniture, x, y, z).map((v, i) => v + initialOffset.current[i]);
    const timer = setTimeout(() => {
      let eye = [-10, 9.4, 14], target = [EXTRA_WIDTH / 2, 7.1, CENTER_Z];
      if (preview === 'mail') {
        const { position: [x, y, z], height } = OUTSIDE.mailbox;
        eye = [x + .88, y + height + .55, z + 1.22];
        target = [x, y + height + .04, z + .12];
      } else if (preview === 'railing') {
        eye = [-13.25, 4.85, 5.8];
        target = [-3.85, 3.55, 1.5];
      } else if (preview === 'aquarium') {
        eye = point(-.73, 1.48, 2.43);
        target = point(0, .91, 0);
      } else if (preview === 'final') {
        // Look across the numbered shirts, keeping the lens below the roof.
        const distance = Math.max(1, 1.44 / camera.aspect);
        eye = point(.95 * distance, 2.05, 1.4 * distance);
        target = point(0, .89, 0);
      }
      camera.position.set(...eye);
      camera.lookAt(...target);
      if (controlsRef.current) { controlsRef.current.target.set(...target); controlsRef.current.update(); }
    }, 400);
    return () => clearTimeout(timer);
  }, [camera, controlsRef, preview, furniture]);

  useEffect(() => {
    // Restore visibility after hot-reloading a version that hid the roof.
    for (const name of ['Roof', 'Roof_Edge_Lighting', 'Roof_Media']) {
      const object = modelRef.current?.getObjectByName(name);
      if (object) object.visible = true;
    }
  });

  useEffect(() => {
    const canvas = gl.domElement;
    const pointerAt = event => {
      const rect = canvas.getBoundingClientRect();
      return new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1, 1-(event.clientY-rect.top)/rect.height*2);
    };
    const wheel = event => {
      const controls = controlsRef.current;
      if (!controls?.enabled || tvView.current && event.deltaY > 0) return;
      event.preventDefault(); event.stopImmediatePropagation();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
      zoomAtCursor(camera,controls,pointerAt(event),event.deltaY*unit);
    };
    const focus = event => {
      const controls = controlsRef.current;
      if (!controls || !modelRef.current || event.button !== 0) return;
      const ray = new THREE.Raycaster(); ray.setFromCamera(pointerAt(event),camera);
      const hit = ray.intersectObject(modelRef.current,true).find(({object}) => {
        let node = object;
        while (node) { if (!node.visible || node.userData.skipExport) return false; node=node.parent; }
        const materials = [object.material].flat();
        return object.isMesh && materials.some(m=>m && m.visible && m.opacity > .1);
      });
      if (!hit) return;
      tvView.current = false;
      const direction = camera.position.clone().sub(controls.target).normalize();
      controls.target.copy(hit.point);
      camera.position.copy(hit.point).addScaledVector(direction,4);
      controls.update();
    };
    canvas.addEventListener('wheel',wheel,{capture:true,passive:false});
    canvas.addEventListener('dblclick',focus);
    return () => { canvas.removeEventListener('wheel',wheel,true); canvas.removeEventListener('dblclick',focus); };
  }, [camera,gl,controlsRef,modelRef]);

  const exportGlb = useCallback(() => {
    return exportObjectAsGlb(modelRef.current, 'modern-house-cutaway.glb');
  }, [modelRef]);

  useEffect(() => {
    onActionsReady({ resetCamera, exportGlb });
    return () => onActionsReady(null);
  }, [exportGlb, onActionsReady, resetCamera]);

  return null;
}

export default SceneController;
