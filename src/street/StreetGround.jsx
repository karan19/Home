import React, { memo, useEffect, useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import { RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three';
import Lawn from '../components/outside/Lawn';
import { Instances } from './Parts';
import { crossings, road } from './plan';
import { asphaltGeometry, paintGeometry, sidewalkSlabs, tactileStrip } from './roadGeometry';

const paths = ['asphalt','asphalt-normal','paint','concrete','iron'].map(id=>'/street/'+id+'.jpg');
const { left, right, near, far } = road;
const mid = (near+far)/2;
const strips = crossings.flatMap(x=>[-1,1].map(side=>[x,-.002,mid+side*3.76,1,1,1,'#dca748']));
const covers = [-38,-14,5.6,22,43,63].map((x,i)=>
  [x,-.101,mid+(i%2 ? .87 : -.87),.38,.38,1,'#ffffff',.61*i,-Math.PI/2]);

export default memo(function StreetGround() {
  const [asphalt, relief, paint, concrete, iron] = useLoader(TextureLoader,paths);
  asphalt.colorSpace = paint.colorSpace = concrete.colorSpace = iron.colorSpace = SRGBColorSpace;
  for (const map of [asphalt,relief,paint,concrete]) {
    map.wrapS = map.wrapT = RepeatWrapping;
    map.anisotropy = 4;
  }
  const surface = useMemo(asphaltGeometry,[]);
  const lines = useMemo(paintGeometry,[]);
  const slabs = useMemo(sidewalkSlabs,[]);
  const tactile = useMemo(tactileStrip,[]);
  useEffect(()=>()=>{surface.dispose(); lines.dispose(); tactile.dispose();},[surface,lines,tactile]);
  return <group name="Street ground">
    {[near-2.5-41,far+2.5+41].map(z=>
      <Lawn key={z} position={[(left+right)/2,-.02,z]} size={[right-left,0,82]}/>
    )}
    <mesh name="Asphalt and raised crossings" geometry={surface} receiveShadow>
      <meshStandardMaterial map={asphalt} normalMap={relief} normalScale={[.6,.6]} vertexColors roughness={.86}/>
    </mesh>
    <mesh name="Road markings" geometry={lines} receiveShadow>
      <meshStandardMaterial map={paint} vertexColors roughness={.73}/>
    </mesh>
    <Instances items={slabs} material={<meshStandardMaterial map={concrete} roughness={.92}/>}>
      <boxGeometry/>
    </Instances>
    <Instances items={strips} geometry={tactile}/>
    <Instances items={covers} castShadow={false} material={
      <meshStandardMaterial map={iron} bumpMap={iron} bumpScale={.012} roughness={.76} metalness={.22}/>
    }>
      <circleGeometry args={[1,48]}/>
    </Instances>
  </group>;
});
