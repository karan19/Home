import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Vector3 } from 'three';
import { Pool } from './Parts';
import { createWalker } from './walker';
import { createPlanetPose } from './planetMotion';
import { createLunarPose } from './lunarPose';
import { createLunarStridePose } from './lunarStridePose';
import { createStationFloatPose } from './stationFloatPose';
import { equipSuit } from './spaceSuit';

const files=['resident','walk'].map(id=>'/models/lofi-resident-v4/'+id+'.glb');
const suitedFiles=['/models/lofi-resident-v4/flight-rig.glb',files[1]];
const up=new Vector3(0,1,0);

export default function SpaceTraveler({walk,solar}) {
  const anchor=useRef(),floor=useRef(),actor=useRef(),pose=useRef();
  const shadow=useRef(), surface=useRef(), lunarPose=useRef(), stridePose=useRef();
  const moon=walk.area==='moon';
  const eva=walk.area==='eva';
  const exterior=moon || walk.area==='berth' || eva;
  const [model,clip]=useGLTF(exterior ? suitedFiles : files);
  const floating=!!walk.float;
  const floatPose=useRef();
  const invalidate=useThree(s=>s.invalidate);
  useEffect(()=>{
    // The unsuited resident is only visible after crossing the airlock.
    if(walk.area==='berth') useGLTF.preload(files);
  },[walk.area]);
  useEffect(()=>{
    if (!floating || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Only the visible floating resident needs a gentle idle animation.
    const timer=setInterval(()=>{
      if (!document.hidden && !walk.hideActor && !walk.float.moving) invalidate();
    },1000/24);
    return ()=>clearInterval(timer);
  },[walk,floating,invalidate]);
  useLayoutEffect(()=>{
    const root=actor.current;
    const rig=createWalker(model.scene,clip.animations[0]);
    const removeSuit=exterior ? equipSuit(rig,{eva,solar}) : null;
    root.add(rig.scene);
    pose.current=createPlanetPose(rig,floor.current,root);
    lunarPose.current=moon ? createLunarPose(rig) : null;
    stridePose.current=moon ? createLunarStridePose(rig) : null;
    floatPose.current=floating ? createStationFloatPose(rig) : null;
    return ()=>{
      root.remove(rig.scene);
      removeSuit?.();
      rig.dispose();
    };
  },[model,clip,exterior,moon,floating,eva,solar]);
  useLayoutEffect(()=>{
    walk.modelReady=true;
    invalidate();
    return ()=>{delete walk.modelReady;};
  },[walk,invalidate]);

  // Start each airborne pose from the neutral rig so the walk clip
  // never plants a boot during a glide.
  useFrame(()=>{
    anchor.current.matrix.copy(walk.frame);
    anchor.current.matrixWorldNeedsUpdate=true;
    surface.current.quaternion.setFromUnitVectors(up,walk.groundNormal ?? up);
    const height=walk.height ?? 0;
    if (!eva) {
      shadow.current.scale.setScalar(1+.32*height);
      shadow.current.material.opacity=.7/(1+.72*height);
    }
    floor.current.position.y=height;
    actor.current.visible=!walk.hideActor;
    if (walk.hideActor) return;
    pose.current({manual:true,x:0,y:height,z:0,latitude:0,angle:0,heading:walk.heading,
      gait:moon || floating ? 0 : walk.gait,speed:moon || floating ? 0 : walk.speed,t:walk.time});
    if (floating) floatPose.current(walk.float);
    if (moon) stridePose.current(walk.stride,walk.groundNormal);
    if (walk.jump || walk.landing) lunarPose.current(walk);
  },-.4);

  return <group name="Explorer" ref={anchor} matrixAutoUpdate={false}>
    <group ref={surface} visible={!eva && !moon}>
      <Pool ref={shadow} x={0} y={.018} z={0} width={1.35} depth={1.06} color="#090d19" opacity={.7}/>
    </group>
    <group ref={floor}>
      <group ref={actor}/>
      <pointLight position={[-1,2.8,-1.25]} color={exterior?'#e7f2ff':'#ffead4'}
        distance={5} intensity={exterior ? 6 : 8}/>
    </group>
  </group>;
}
