import { OVERVIEW } from '../config/loft';
import React, { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Box3, MathUtils, Vector3 } from 'three';
import { advanceWalker, stops } from '../utils/walk';

function furnitureBounds(house) {
  const bounds = [];
  house.updateWorldMatrix(true, true);
  for (const name of ['Furniture', 'Creative_Loft']) {
    house.getObjectByName(name)?.traverseVisible(mesh => {
      if (!mesh.isMesh || mesh.userData.skipExport || mesh.material?.transparent && mesh.material.opacity < .1) return;
      const { geometry } = mesh;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const box = geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
      const size = box.getSize(new Vector3());
      if (Math.max(size.x, size.z) < .24 && size.y < .4) return;
      bounds.push(box.expandByVector(new Vector3(.19, 0, .19)));
    });
  }
  for(const name of ['Outdoor_Car','Outdoor_Gym','Garden_Bench','Dumbbell_Rack']){
    const object=house.getObjectByName(name);
    if(object) bounds.push(new Box3().setFromObject(object,true).expandByScalar(.19));
  }
  return bounds;
}

export function WalkCamera({ input, house }) {
  const camera = useThree(s => s.camera);
  const obstacles = useRef([]);
  useLayoutEffect(() => {
    const { fov, near, zoom } = camera;
    const order = camera.rotation.order;
    obstacles.current = furnitureBounds(house.current);
    Object.assign(camera, { fov: 70, near: .035, zoom: 1 });
    camera.updateProjectionMatrix();
    return () => {
      // Reset after the final walk frame, before OrbitControls resumes.
      camera.rotation.order = order;
      camera.position.set(...OVERVIEW.position);
      camera.lookAt(...OVERVIEW.target);
      Object.assign(camera, { fov, near, zoom });
      camera.updateProjectionMatrix();
    };
  }, [camera, house]);
  const traffic=useRef(null);
  useFrame(({scene}, dt) => {
    const p = input.current;
    if(!traffic.current?.parent) traffic.current=scene.getObjectByName('Street_Traffic');
    advanceWalker(p,dt,obstacles.current,traffic.current?.children);
    camera.position.set(p.x, p.y + 1.57, p.z);
    camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
  }, -.5);
  return null;
}

export const startWalk = (stop = stops[0]) => ({
  pitch: -.19, ...stop, keys: new Set(), stickX: 0, stickY: 0,
});

export function WalkPanel({ input, exit }) {
  const look = useRef(null);
  const stick = useRef(null);
  useLayoutEffect(() => {
    const down = e => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'SELECT') return;
      if (/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)) {
        e.preventDefault();
        input.current.keys.add(e.code);
      }
    };
    const up = e => input.current.keys.delete(e.code);
    const clear = () => {
      input.current.keys.clear();
      input.current.stickX = input.current.stickY = 0;
      look.current = null;
      stick.current.style.transform = '';
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, [input]);

  function steer(e) {
    const pad = e.currentTarget;
    if (!pad.hasPointerCapture(e.pointerId)) return;
    const rect = pad.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width/2, y = e.clientY - rect.top - rect.height/2;
    const scale = Math.max(30, Math.hypot(x,y));
    input.current.stickX = x/scale;
    input.current.stickY = y/scale;
    stick.current.style.transform = `translate(${30*x/scale}px,${30*y/scale}px)`;
  }

  return <div className="walk-panel">
    <div className="walk-look" onPointerDown={e => {
      if (look.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      look.current = e;
    }} onPointerMove={e => {
      const last = look.current;
      if (last?.pointerId !== e.pointerId) return;
      const p = input.current;
      p.yaw -= (e.clientX-last.clientX)*.005;
      p.pitch = MathUtils.clamp(p.pitch-(e.clientY-last.clientY)*.005, -1.38, 1.38);
      look.current = e;
    }} onLostPointerCapture={() => { look.current = null; }} />
    <div className="walk-pad" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); steer(e); }}
      onPointerMove={steer} onLostPointerCapture={() => {
        input.current.stickX = input.current.stickY = 0;
        stick.current.style.transform = '';
      }}><span ref={stick}/></div>
    <div className="walk-bar">
      <select aria-label="Go to room" value="" onChange={e => {
        input.current = startWalk(stops[Number(e.target.value)]);
        e.target.blur();
      }}>
        <option value="" disabled>Go to…</option>
        {stops.map(({name}, i) => <option key={name} value={i}>{name}</option>)}
      </select>
      <span>WASD to walk · Arrows or drag to look · Esc to exit</span>
      <button onClick={exit}>Exit walk</button>
    </div>
  </div>;
}
