import {quarterShirt} from './quarter';
import {prepareFirstPerson} from './FirstPerson';
import React, { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import {createPlayer} from './playerRig';
import {personalize,numberShirt} from './playerAppearance';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture } from 'three';
import { players } from '../../config/foosball.js';
import {makeDrivers} from './playerDrivers.js';
import { createMotion } from './athleteMotion.js';

function contactMap() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');
  const fade=ctx.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0,'rgba(0,15,10,.74)');
  fade.addColorStop(.42,'rgba(0,18,12,.42)');
  fade.addColorStop(1,'rgba(0,22,17,0)');
  ctx.fillStyle=fade;
  ctx.fillRect(0,0,64,64);
  return new CanvasTexture(canvas);
}

const models=['argentina','france','argentina-keeper','keeper'].map(name=>'/models/'+name+'.glb');

const quarterModels=['argentina','netherlands','argentina-red-keeper','netherlands-keeper'].map(name=>'/models/'+name+'.glb');
export default function Athletes({playback, motion, quarter=!!motion?.goal?.quarter}) {
  const [arg,fra,argKeeper,fraKeeper]=useGLTF(quarter?quarterModels:models);
  const squads=useMemo(makeDrivers,[]);
  const lineup=useMemo(()=>players.map((player,i)=>{
    const source=player.keeper ? (player.side===1?argKeeper:fraKeeper) : (player.side===1?arg:fra);
    const instance=createPlayer(source.scene,squads.rigs[i],player.keeper);
    const release=personalize(instance.skin,i,player.keeper);
    const pov=i===motion?.eyeIndex;
    if(pov) prepareFirstPerson(instance.skin,player.keeper,motion.id==="martinez",quarter && player.keeper?motion.goal.diveDirection:0);
    const number=pov?null:numberShirt(instance.skin,player,quarter?quarterShirt:undefined);
    return {...instance,number,release,pov};
  }),[arg,fra,argKeeper,fraKeeper,motion?.eyeIndex,motion?.goal?.diveDirection,quarter,squads]);
  useEffect(()=>()=>lineup.forEach(p=>{
    p.number?.dispose();
    p.release();
    p.dispose();
  }),[lineup]);
  const contacts=useMemo(contactMap,[]);
  const animate=useMemo(()=>createMotion(motion),[motion]);
  const shadows=useRef();
  useEffect(()=>()=>contacts.dispose(),[contacts]);
  useFrame(()=>{
    const {goal,seconds}=playback.current;
    if (goal && seconds!=null) {
      animate(squads,shadows.current,goal,seconds);
      for(const player of lineup){
        if(player.pov) player.model.visible=seconds>=0;
        player.number?.update(goal.minute);
        player.update();
      }
    }
  },-1);
  return <group name="Footballers">
    <primitive object={squads.mesh}/>
    {lineup.map(({model})=><primitive key={model.uuid} object={model} dispose={null}/>)}
    <instancedMesh ref={shadows} args={[undefined,undefined,players.length*3]} frustumCulled={false}>
      <planeGeometry args={[1,1]} onUpdate={geometry=>{if(!geometry.userData.flat){geometry.rotateX(-Math.PI/2);geometry.userData.flat=true;}}}/>
      <meshBasicMaterial map={contacts} transparent depthWrite={false} toneMapped={false}/>
    </instancedMesh>
  </group>;
}
