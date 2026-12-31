import React, { useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { MathUtils } from 'three';
import { soleShadows } from './soleShadows.js';
import { nextStop } from './addresses';
import { wrap, lapLength } from './planet';
import { advancePlanetWalk, createPlanetPose } from './planetMotion';
import { labSite } from './piers.js';
import { labX } from './labPlan.js';
import { labBusy } from './labWork.js';
import { createDeskPose } from './officeActivity.js';
import { advanceFreeWalk } from './freeWalk';
import { waterLabel } from './waterfront';
import { swimLabel } from './swimming.js';
import { islandFloors } from './beachPlan';
import { driverPose } from './driverPose.js';
import { createWalker } from './walker';
import SwimWater from './SwimWater';
import { wetResident } from './wetResident.js';
import { PlacementContext } from '../components/Placement';
import { locationLabel, syncWalkLayout, walkLayout } from './coastalWalk.js';

const files = ['resident', 'walk'].map(id => '/models/lofi-resident-v4/' + id + '.glb');

export default function PlanetWalk({ run, onStep, night, daylight, ready, revealed, showRoof, cutaway }) {
  const [model, walk] = useGLTF(files);
  const offsets=useContext(PlacementContext);
  const layout=useMemo(()=>walkLayout(offsets,showRoof,cutaway),[offsets,showRoof,cutaway]);
  const floor = useRef(), actor = useRef(), marker = useRef(), pose = useRef(), fill = useRef();
  useLayoutEffect(() => {
    const root = actor.current;
    const rig = createWalker(model.scene, walk.animations[0]);
    root.add(rig.scene);
    const sample=createPlanetPose(rig, floor.current, root);
    const wet=wetResident(rig.scene);
    const shadows=soleShadows(rig.scene,floor.current);
    const work=createDeskPose(rig.scene,root);
    const drive=driverPose(rig.scene,root);
    pose.current=(m,car,keys,lift)=>{
      sample(m.driving?{...m,speed:0}:m);
      drive(car,keys);
      if(m.deskTime) work(m.deskTime);
      wet(m);
      shadows.update(m,lift);
    };
    return () => {
      shadows.dispose();
      root.remove(rig.scene);
      rig.dispose();
    };
  }, [model, walk]);
  useEffect(()=>{
    if (!run.manual || !revealed) return;
    // Keep the water moving when standing still on a dock or idling at sea.
    const timer=setInterval(()=>{
      if (run.z>35 && !run.swim && !document.hidden && !run.motion?.speed && !run.boat.speed && !run.boat.route) run.invalidate?.();
    },1000/20);
    return ()=>clearInterval(timer);
  },[run,revealed]);

  useFrame(({ invalidate }, delta) => {
    if (!ready) return;
    run.invalidate = invalidate;
    const playing = revealed && !run.paused && !document.hidden;
    const advance = run.manual ? advanceFreeWalk : advancePlanetWalk;
    const previous=run.distance;
    if (run.manual) syncWalkLayout(run,layout);
    const m = advance(run, playing ? delta : 0,run.follow);
    // The low ceilings in the beach house have their own downlights.
    const inside=run.manual && !m.pilot && run.z>50 ? MathUtils.smoothstep(run.elevation ?? 0,.46,islandFloors[0]) : 0;
    const inLab=run.manual && !m.pilot && !m.water && Math.abs(labX(run.distance))<10 && Math.abs(run.z-labSite.z)<7.4;
    fill.current.position.y=inLab?2.13:2.8-inside*1.15;
    fill.current.intensity=(night ? 4.2 : 1.15)*(1-.76*inside)+(m.water?.submerged ?? 0)*(night?5.6:2.4);
    if(inLab) fill.current.intensity=night?3.17:1.14;
    if(m.driving) fill.current.intensity=night?1.1:.48;
    if (m.footfall) onStep(m.step, inLab);
    const metres = wrap(run.distance);
    if (run.slider) run.slider.value = metres;
    if (run.readout) {
      const label = m.driving ? run.drive.car.spec.name : m.pilot ? (run.boat.route ? 'Autopilot' : 'At the helm')+' · '+Math.round(Math.abs(run.boat.speed)*1.944)+' kn'
        : m.water ? (m.water.depth>.24 ? 'Diving' : m.water.weight<.5 ? 'Wading' : m.speed>.08 ? 'Swimming' : 'Treading water')+' · '+Math.floor(m.water.metres)+' m'
        : run.lab?.seat ? 'Tideline AI Lab'
        : run.manual ? 'Free walk · '+Math.floor(m.gait)+' m'
        : Math.floor(metres)+' / '+Math.round(lapLength)+' m';
      if (run.readout.textContent !== label) run.readout.textContent=label;
    }
    if (run.nextStop) {
      const dx=run.distance-previous;
      if (Math.abs(dx)>.00001 && !m.driving) run.travelDirection=Math.sign(dx);
      if (m.driving && Math.abs(Math.cos(run.yaw))>.22) run.travelDirection=Math.sign(Math.cos(run.yaw));
      const direction=run.travelDirection ?? (Math.cos(run.yaw)>=0 ? 1 : -1);
      const label=m.driving ? nextStop(run.distance,direction) : run.swim ? swimLabel(run) : waterLabel(run) ?? locationLabel(run) ?? nextStop(run.distance,direction);
      if (run.nextStop.textContent!==label) run.nextStop.textContent=label;
    }
    marker.current.visible = !run.follow;
    run.night=night;
    run.updateHelm?.();
    run.drawInstruments?.();
    // The stone path is 17 mm proud of the walkable sand.
    pose.current(m,run.drive,run.keys,inLab && run.elevation===labSite.deck?.012:run.z>50 && run.elevation===.38?.013:0);
    if(playing && run.drive) {
      const d=run.drive;
      if(d.stage!=='driving' || d.stopping || d.steer || d.speed || d.notice || d.impact || d.delay || d.horn || d.bump || d.slip || d.chaseYaw!==d.car.yaw ||
          Math.abs(d.rpm-870)>2 || d.gas>.005 || d.shift ||
          Math.abs(d.acceleration??0)>.01 || run.keys.size) invalidate();
    }
    if (playing && (!run.manual || labBusy(run) || m.speed>0 || m.water || (m.pilot && (run.boat.route || run.boat.speed || run.keys.size)))) invalidate();
  }, -1);
  // The camera retracts to eye level when a wall is immediately behind us.
  useFrame(()=>{actor.current.visible=!run.firstPerson || !!run.drive;},-.4);

  return <group ref={floor} name="Street resident" userData={{lanternReceiver:true,lanternCaster:true}} visible={ready}>
    <group ref={actor}/>
    {run.manual && <SwimWater run={run} actor={actor} daylight={daylight}/>}
    <group ref={marker} userData={{skipExport:true}} position-y={.035} rotation-x={-Math.PI/2}>
      <mesh>
        <ringGeometry args={[.55,.82,48]}/>
        <meshBasicMaterial color="#fff5dd" toneMapped={false}/>
      </mesh>
      <mesh position-z={.004}>
        <ringGeometry args={[.61,.76,48]}/>
        <meshBasicMaterial color="#dc5328" toneMapped={false}/>
      </mesh>
    </group>
    <pointLight ref={fill} position={[-.6,2.8,.85]} color="#ffe4bd" distance={4.5} intensity={night ? 4.2 : 1.15}/>
  </group>;
}
