import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { homeOverview } from './facadeView.js';
import { MOUSE, TOUCH, MathUtils, PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three';
import { useOffset } from '../components/Placement';
import { ENTERTAINMENT } from '../config/groundFloorCoordinates';
import { useTVPlayback } from '../context/TVPlaybackContext';
import { zoomAtCursor } from '../utils/cameraNavigation';
import { mediaManager } from '../utils/mediaManager';

// The street and all its other rooms remain mounted. Only house props can
// receive events here. Exclude the cooktop's external restaurant link.
function houseHits(hits) {
  for (const hit of hits) {
    for (let node = hit.object; node; node = node.parent) {
      // Hidden groups (including the roof's refresh button) must not
      // intercept a click. Some visible props use invisible hit meshes.
      if (node.isGroup && !node.visible) break;
      if (node.name === 'Stove') return [];
      if (node.name === 'Home') return [hit];
    }
  }
  return [];
}

const center = new Vector3(.2, 3.65, .4);
const direction = new Vector3(-.38, .31, 1).normalize();

function frame(camera, controls, point, distance) {
  window.dispatchEvent(new Event('house-view-reset'));
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  controls.target.copy(point);
  camera.position.copy(point).addScaledVector(direction, distance);
  controls.update();
}

// Books and the foosball match share the house's perspective camera and
// OrbitControls API. Keep the street's orthographic camera intact on exit.
export default function HomeCamera({ pan, shot, modelRef }) {
  const camera = useMemo(() => new PerspectiveCamera(50, 1, .035, 240), []);
  const orbit = useRef(), previousShot = useRef();
  const { get, set, setEvents, gl, size } = useThree();
  const overview=useMemo(()=>homeOverview(size.width,size.height),[size.width,size.height]);
  useFrame(()=>{
    const controls=orbit.current;
    if(!controls) return;
    // Return to a centred lens for the TV, books, table replay and
    // close inspection. The orbit still revolves around the house.
    const shift=overview.offset*MathUtils.smoothstep(camera.position.distanceTo(controls.target),7,16);
    const view=camera.view;
    if(shift<.01) {
      if(view?.enabled) camera.clearViewOffset();
    } else if(!view?.enabled || Math.abs(view.offsetY-shift)>.01 ||
        view.width!==size.width || view.height!==size.height) {
      camera.setViewOffset(size.width,size.height,0,shift,size.width,size.height);
    }
  });

  useLayoutEffect(() => {
    const state = get();
    set({ camera, controls: orbit.current });
    return () => {
      set({ camera: state.camera, controls: state.controls });
      window.dispatchEvent(new Event('house-view-reset'));
      mediaManager.stopCurrent();
      document.body.style.cursor = '';
    };
  }, [camera, get, set]);

  useLayoutEffect(() => {
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
    const controls = orbit.current;
    // Refitting after a resize must not pull the camera out of a replay.
    if (previousShot.current === shot && !controls.target.equals(center)) return;
    previousShot.current = shot;
    if (shot.focus) frame(camera, controls, new Vector3(...shot.focus), 4);
    else frame(camera, controls, center, overview.distance);
  }, [camera, shot, size.width, size.height, overview]);

  useEffect(() => {
    // Canvas.onCreated initializes the street layer in its layout effect.
    const { raycaster, events: previous } = get();
    const mask = raycaster.layers.mask;
    raycaster.layers.set(0);
    setEvents({ filter: houseHits });
    const canvas = gl.domElement;
    const controls = orbit.current;
    let start, dragged = false, watching = false;
    const down = e => { start = e; dragged = !e.isPrimary; };
    const move = e => {
      if (start && e.buttons && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 4) dragged = true;
    };
    const guard = e => { if (dragged) e.stopImmediatePropagation(); };
    const pointer = e => {
      const box = canvas.getBoundingClientRect();
      return new Vector2(2 * (e.clientX - box.left) / box.width - 1, 1 - 2 * (e.clientY - box.top) / box.height);
    };
    const tv = e => { watching = !!e.detail; };
    const reset = () => { watching = false; };
    const wheel = e => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (watching && e.deltaY > 0) {
        frame(camera, controls, center, homeOverview(canvas.clientWidth,canvas.clientHeight).distance);
        return;
      }
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1;
      zoomAtCursor(camera, controls, pointer(e), e.deltaY * unit);
    };
    const inspect = e => {
      const home = modelRef.current?.getObjectByName('Home');
      if (!home || dragged || e.button !== 0) return;
      const ray = new Raycaster();
      ray.setFromCamera(pointer(e), camera);
      const hit = ray.intersectObject(home, true).find(({ object }) => {
        for (let node = object; node; node = node.parent) {
          if (!node.visible || node.userData.skipExport) return false;
        }
        return object.isMesh && [object.material].flat().some(m => m?.visible && m.opacity > .1);
      });
      if (hit && hit.object.name !== 'Bookshelf_Books') frame(camera, controls, hit.point, 4);
    };
    const events = { pointerdown: down, pointermove: move, click: guard, dblclick: inspect, wheel };
    for (const [name, fn] of Object.entries(events)) canvas.addEventListener(name, fn, { capture: true, passive: false });
    window.addEventListener('house-tv-view', tv);
    window.addEventListener('house-view-reset', reset);
    return () => {
      raycaster.layers.mask = mask;
      setEvents({ filter: previous.filter });
      for (const [name, fn] of Object.entries(events)) canvas.removeEventListener(name, fn, true);
      window.removeEventListener('house-tv-view', tv);
      window.removeEventListener('house-view-reset', reset);
    };
  }, [camera, get, gl, modelRef, setEvents]);

  return <OrbitControls ref={orbit} camera={camera} domElement={gl.domElement} minDistance={.32} maxDistance={85}
    maxPolarAngle={Math.PI / 2} screenSpacePanning dampingFactor={.05}
    mouseButtons={{ LEFT: pan ? MOUSE.PAN : MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: pan ? MOUSE.ROTATE : MOUSE.PAN }}
    touches={{ ONE: pan ? TOUCH.PAN : TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }}/>;
}

// The street has one resident, so focus the television without mounting the
// house's second resident controller or interfering with a walk in progress.
export function TVFocus() {
  const { camera, controls } = useThree();
  const { active } = useTVPlayback();
  const offset = useOffset('sofa');
  useEffect(() => {
    if (!camera.isPerspectiveCamera || !controls?.target) return;
    const focus = () => {
      window.dispatchEvent(new CustomEvent('house-tv-view', { detail: true }));
      controls.target.fromArray(ENTERTAINMENT.tv.position).add(new Vector3(...offset));
      camera.position.copy(controls.target).add(new Vector3(0, .275, -1.92));
      camera.zoom = Math.min(1, camera.aspect / .78);
      camera.updateProjectionMatrix();
      controls.update();
    };
    if (active) focus();
    window.addEventListener('house-tv-focus', focus);
    return () => window.removeEventListener('house-tv-focus', focus);
  }, [active, camera, controls, offset]);
  return null;
}
