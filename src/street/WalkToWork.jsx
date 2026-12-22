import React, { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import Office from '../studio/Office';
import { Contact } from '../shared/Furniture';
import { blend, commuteAt, commuteDuration, officeCenter } from './commute';
import { createWalker } from './walker';

const files = ['resident', 'walk'].map(id => '/models/lofi-resident-v4/' + id + '.glb');

// Follow the same continuous take from outside the front door, round the
// corner while the resident checks for traffic, then settle behind reception.
function follow(camera, size, m) {
  const leaving = blend(1.7, 6, m.t);
  const approaching = blend(14, 20, m.z);
  const angle = -.26 + .46 * leaving + 2.26 * m.turn + .65 * approaching - .45 * m.inside;
  const slope = .23 + .57 * leaving + .34 * Math.sin(m.turn * Math.PI)
    - .19 * m.turn - .37 * approaching + .36 * m.inside;
  const width = 5.2 + 2.1 * leaving + Math.sin(m.turn * Math.PI) * 2.7
    - 2.1 * approaching + .79 * m.inside;
  const x = m.x + .8 * Math.sin(m.heading) * (1 - m.inside);
  const y = .98 + .41 * m.turn - .34 * approaching;
  const z = m.z + 1.22 * m.turn * (1 - approaching) + .84 * m.inside;
  camera.position.set(x + 36 * Math.sin(angle), y + 36 * slope, z + 36 * Math.cos(angle));
  camera.lookAt(x, y, z);
  camera.zoom = Math.min(size.width / (width * .88), size.height / width);
  camera.updateProjectionMatrix();
}

export default function WalkToWork({ journey, onStage, night }) {
  const [model, walk] = useGLTF(files);
  const actor = useRef(), walker = useRef(), office = useRef();
  const keyLight = useRef(), lobbyLight = useRef();
  useLayoutEffect(() => {
    const root = actor.current;
    const rig = createWalker(model.scene, walk.animations[0]);
    walker.current = rig;
    root.add(rig.scene);
    return () => {
      root.remove(rig.scene);
      rig.dispose();
    };
  }, [model, walk]);

  useFrame(({ camera, size, invalidate }, delta) => {
    const run = journey.current;
    if (!run) return;
    run.invalidate = invalidate;
    const playing = !run.paused && !document.hidden;
    // Don't consume the time spent fetching models, seeking or in another tab.
    const dt = playing && run.motion && !run.seek ? Math.min(delta, .1) * run.rate : 0;
    const m = commuteAt(run.elapsed + dt);
    run.seek = false;
    const finished = m.t >= commuteDuration;
    if (finished) run.paused = true;
    if (m.stage !== run.motion?.stage || finished !== run.finished) onStage(m.stage, finished);
    run.finished = finished;
    run.motion = m;
    run.elapsed = m.t;
    if (run.slider) run.slider.value = m.t;

    actor.current.position.set(m.x, m.y, m.z);
    actor.current.rotation.y = m.heading;
    walker.current.pose(m);
    office.current.visible = m.officeDoor > 0;
    lobbyLight.current.intensity = m.officeDoor * (night ? 1.65 : .6);
    keyLight.current.position.set(m.x - .6, m.y + 2.8, m.z + .85);
    keyLight.current.intensity = night ? 4.2 : 1.15;
    follow(camera, size, m);
    if (!run.paused) invalidate();
  }, -1);

  return <>
    <group ref={actor} name="Street resident">
      <Contact x={0} y={.012} z={0} w={.84} d={.72}/>
    </group>
    <pointLight ref={keyLight} color="#ffe4bd" distance={4.5}/>
    <group ref={office} position={officeCenter} rotation-y={Math.PI} visible={false}>
      <hemisphereLight ref={lobbyLight} color="#fff7ed" groundColor="#f1ceaf"/>
      <Office view="Reception" live={false}/>
    </group>
  </>;
}
