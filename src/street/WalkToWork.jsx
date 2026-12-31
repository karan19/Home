import React, { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { soleShadows } from './soleShadows.js';
import { Vector3 } from 'three';
import { buildingLots, tripMatrix } from './buildingLots';
import { blend } from './commute';
import { entryPose } from './entryWalk.js';
import { createWalker, stepAt } from './walker';
import { createStations, streetTrips as trips } from './activities';

const files = ['resident', 'walk'].map(id => '/models/lofi-resident-v4/' + id + '.glb');
useGLTF.preload(files);
const mix = (from,to,t) => from + (to-from)*t;

function followResident(camera, size, m, trip, matrix) {
  const { view, id } = trip;
  const leaving = blend(1.7, 6, m.t);
  // Stay outside the building looking through its open face. Ease around
  // to a side or shoulder view for the actual hand and prop contacts.
  const approach = m.approach;
  // Look straight down the narrow office aisle until he passes the
  // server rack. The side angle works better in the two open rooms.
  const angle = -.26 + .46 * leaving + 2.26 * m.turn +
    (id === 'cafe' ? .21 : .65) * approach + (id === 'office' ? .07 : -.45) * m.inside;
  const shot = angle + Math.atan2(Math.sin(view.angle-angle), Math.cos(view.angle-angle)) * m.focus;
  // Rise above the lamp on the gym sidewalk as he turns towards the rack.
  const slope = .23 + .57 * leaving + .34 * Math.sin(m.turn * Math.PI)
    - .19 * m.turn - .3 * approach + (id === 'gym' ? 1.12 : .47) * m.inside;
  const width = 5.2 + 2.1 * leaving + Math.sin(m.turn * Math.PI) * 2.7
    - 2.1 * approach + .79 * m.inside;
  const span = mix(width,view.width,m.focus);
  const x = m.x + mix(.8 * Math.sin(m.heading) * (1 - m.inside),view.dx ?? 0,m.focus);
  const y = mix(.98 + .41 * m.turn - .34 * approach,m.y + view.height,m.focus);
  const z = m.z + mix(1.22 * m.turn * (1 - approach) + .84 * m.inside,view.dz ?? 0,m.focus);
  camera.position.set(x + 36 * Math.sin(shot), y + 36 * mix(slope,view.slope,m.focus), z + 36 * Math.cos(shot));
  camera.position.applyMatrix4(matrix);
  // Keep each room upright on screen, including the far side of the street.
  camera.up.setFromMatrixColumn(matrix,1);
  camera.lookAt(new Vector3(x,y,z).applyMatrix4(matrix));
  camera.up.set(0,1,0);
  camera.zoom = Math.min(size.width / (span * .88), size.height / span);
  camera.updateProjectionMatrix();
}

export default function WalkToWork({ street, journey, onStage, onStep, night, follow, walking, ready, revealed }) {
  const [model, walk] = useGLTF(files);
  const floor = useRef(), shadows=useRef();
  const actor = useRef(), walker = useRef(), keyLight = useRef(), stations = useRef(), props = useRef();
  useLayoutEffect(() => {
    const root = actor.current, world = props.current;
    const rig = createWalker(model.scene, walk.animations[0]);
    walker.current = rig;
    root.add(rig.scene);
    const contact=shadows.current=soleShadows(rig.scene,root);
    const sets = createStations(rig.scene,model.scene);
    stations.current = sets;
    world.add(sets.group);
    return () => {
      contact.dispose();
      root.remove(rig.scene);
      world.remove(sets.group);
      sets.dispose();
      rig.dispose();
    };
  }, [model, walk]);

  useLayoutEffect(() => {
    if (!walking) pose(trips.office.sample(0));
  }, [street,walking,model,walk]);

  function pose(m, destination) {
    // The joints and their targets share a coordinate system while solving
    // the pose. Then place the actor and each station on its own foundation.
    const frame=floor.current;
    frame.matrix.identity();
    frame.updateWorldMatrix(true,false);
    stations.current.align(null);
    const localX=m.activityTime == null ? m.x : m.x-trips[destination].offset;
    actor.current.position.set(localX, m.y, m.z);
    actor.current.rotation.y = m.heading;
    walker.current.pose(m);
    stations.current.pose(destination,m.activityTime);
    // IK targets use the furnished room's original coordinates. Restore the
    // sidewalk distance before applying the street's tangent frame.
    actor.current.position.x=m.x;
    frame.matrix.copy(tripMatrix(m.x,m.z,street));
    frame.matrixWorldNeedsUpdate=true;
    stations.current.align(buildingLots(street));
    shadows.current.update(m);
    keyLight.current.position.set(m.x - .6, m.y + 2.8, m.z + .85);
  }

  useFrame(({ camera, size, invalidate }, delta) => {
    const run = journey.current;
    // The planet loop owns the shared journey during the React handoff.
    if (!run?.destination || !ready) return;
    run.invalidate = invalidate;
    // Frame a direct walk link under the cover, then start its clock.
    const playing = revealed && !run.paused && !document.hidden;
    const trip = trips[run.destination];
    // Do not advance through loading, a seek or time spent in another tab.
    const dt = playing && run.motion && !run.seek ? Math.min(delta, .1) * run.rate : 0;
    const m = entryPose(trip,run.elapsed + dt,run.entry);
    if (dt && stepAt(m.distance) !== stepAt(run.motion.distance)) onStep(stepAt(m.distance), m.t > trip.enter);
    run.seek = false;
    const finished = m.t >= trip.duration;
    if (finished) run.paused = true;
    if (m.stage !== run.motion?.stage || finished !== run.finished ||
      (m.activityTime !== null) !== (run.motion?.activityTime !== null)) {
      onStage(m.stage, finished, m.activityTime !== null);
    }
    run.finished = finished;
    run.elapsed = m.t;
    if (run.slider) run.slider.value = m.t;
    pose(m,run.destination);
    const position=actor.current.position.clone().applyMatrix4(floor.current.matrix);
    run.motion = { ...m, streetX:m.x, streetZ:m.z, x:position.x, y:position.y, z:position.z };
    if (follow && camera.isOrthographicCamera) followResident(camera, size, m, trip, floor.current.matrix);
    if (!run.paused) invalidate();
  }, -1);

  return <>
    <group ref={props} visible={ready}/>
    <group ref={floor} matrixAutoUpdate={false}>
      <group ref={actor} name="Street resident" userData={{lanternReceiver:true,lanternCaster:true}}>
        {walking && !follow && <group userData={{skipExport:true}} position-y={.035} rotation-x={-Math.PI/2}>
          <mesh>
            <ringGeometry args={[.55,.82,48]}/>
            <meshBasicMaterial color="#fff5dd" toneMapped={false}/>
          </mesh>
          <mesh position-z={.004}>
            <ringGeometry args={[.61,.76,48]}/>
            <meshBasicMaterial color="#dc5328" toneMapped={false}/>
          </mesh>
        </group>}
      </group>
      <pointLight ref={keyLight} color="#ffe4bd" distance={4.5} intensity={night ? 4.2 : 1.15}/>
    </group>
  </>;
}
