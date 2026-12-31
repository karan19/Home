import React, { memo, useEffect, useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import { CircleGeometry, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three';
import { Instances } from './Parts';
import { streetCrossings as crossings } from './addresses';
import { midZ, streetFrame } from './planet';
import { approaches, furnitureFrame } from './streetScale';
import { planetRoadGeometry } from './planetRoad.js';
import { tactileStrip } from './roadGeometry';
import { postContact } from './lanternLight';

const paths = ['asphalt','asphalt-normal','paint','concrete','iron'].map(id=>'/street/'+id+'.jpg');
const strips = crossings.flatMap(x=>[-1,1].map(side=>[x,-.002,midZ+side*3.76,1,1,1,'#dca748']));
const streetStrips=approaches(strips);
const covers = crossings.flatMap(x=>[x-14,x+7,x+29,x+50]).map((x,i)=>
  [x,-.101,midZ+(i%2 ? -.87 : .87),1,1,1,'#ffffff']);
const streetCovers = approaches(covers);

export default memo(function PlanetRoad({street}) {
  const [asphalt,relief,paint,concrete,iron] = useLoader(TextureLoader,paths);
  asphalt.colorSpace = paint.colorSpace = concrete.colorSpace = iron.colorSpace = SRGBColorSpace;
  for (const map of [asphalt,relief,paint,concrete]) {
    map.wrapS = map.wrapT = RepeatWrapping;
    map.anisotropy = 4;
  }
  const geometry = useMemo(()=>({
    ...planetRoadGeometry(street),
    strip:tactileStrip(),
    cover:new CircleGeometry(.38,40).rotateX(-Math.PI/2),
  }),[street]);
  useEffect(()=>()=>Object.values(geometry).forEach(g=>g.dispose()),[geometry]);
  return <group name="Street 19 loop" userData={{lanternReceiver:true,lanternPaving:true}}>
    <mesh name="Asphalt and raised crossings" geometry={geometry.asphalt} receiveShadow>
      <meshStandardMaterial map={asphalt} normalMap={relief} normalScale={[.6,.6]} vertexColors roughness={.86}/>
    </mesh>
    <mesh name="Sidewalks and curbs" geometry={geometry.concrete} receiveShadow>
      <meshStandardMaterial map={concrete} vertexColors roughness={.92} onBeforeCompile={postContact}/>
    </mesh>
    <mesh name="Road markings" geometry={geometry.paint} receiveShadow>
      <meshStandardMaterial map={paint} vertexColors roughness={.73}/>
    </mesh>
    <Instances frame={street ? furnitureFrame : streetFrame} items={street ? streetStrips : strips} geometry={geometry.strip}/>
    <Instances frame={street ? furnitureFrame : streetFrame} items={street ? streetCovers : covers} geometry={geometry.cover} castShadow={false} material={
      <meshStandardMaterial map={iron} bumpMap={iron} bumpScale={.012} roughness={.76} metalness={.22}/>
    }/>
  </group>;
});
