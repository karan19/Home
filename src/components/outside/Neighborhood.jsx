import Street from './Street.jsx';
import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useLoader, useThree } from '@react-three/fiber';
import { TextureLoader, RepeatWrapping, Color, DoubleSide, Fog, Object3D, SRGBColorSpace } from 'three';
import { planting, terrainGeometry } from './streets';


import { crownGeometry } from './vegetation';

const paths=['ash.png','pine.png','grass.jpg','dirt_normal.jpg',
  'Bark004_1K-JPG_Color.jpg','Bark004_1K-JPG_NormalGL.jpg'].map(f=>'/woodland/'+f);

export function useWoodland() {
  const textures=useLoader(TextureLoader,paths);
  return useMemo(()=>{
    const [ash,pine,grass,soil,bark,grain]=textures;
    for(const map of [ash,pine,grass,bark]) map.colorSpace=SRGBColorSpace;
    for(const map of [grass,soil,bark,grain]){
      map.wrapS=map.wrapT=RepeatWrapping;
      map.anisotropy=4;
    }
    for(const map of [bark,grain]) map.repeat.set(1,5);
    return {ash,pine,grass,soil,bark,grain};
  },[textures]);
}

export function Batch({items,children,shadow=false,name}) {
  const ref=useRef();
  useLayoutEffect(()=>{
    const obj=new Object3D(), c=new Color();
    items.forEach(({x,y,z,w,h,d,yaw,color},i)=>{
      obj.position.set(x,y,z);
      obj.scale.set(w,h,d);
      obj.rotation.set(0,yaw,0);
      if(items[i].direction) obj.quaternion.setFromUnitVectors(obj.up,items[i].direction);
      obj.updateMatrix();
      ref.current.setMatrixAt(i,obj.matrix);
      ref.current.setColorAt(i,c.set(color));
    });
    ref.current.instanceMatrix.needsUpdate=true;
    ref.current.instanceColor.needsUpdate=true;
    ref.current.computeBoundingSphere();
  },[items]);
  return <instancedMesh name={name} ref={ref} args={[null,null,items.length]} castShadow={shadow} receiveShadow={shadow}>
    {children}
  </instancedMesh>;
}

export function Crown({pine=false,items,map}) {
  const geometry=useMemo(()=>crownGeometry(pine),[pine]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <Batch name={pine?'needles':'leaves'} items={items} shadow={!pine}>
    <primitive object={geometry} attach="geometry"/>
    <meshLambertMaterial map={map} vertexColors side={DoubleSide} alphaTest={.31}/>
  </Batch>;
}

export function anchorAtBase(g) {
  if(g.userData.anchored) return;
  g.translate(0,.5,0);
  g.userData.anchored=true;
}

export default function Neighborhood({dayMode,walking}) {
  const maps=useWoodland();
  const scene=useThree(s=>s.scene);
  const ground=useMemo(terrainGeometry,[]);
  const {pines,trunks,branches,clusters,shrubs}=useMemo(planting,[]);
  const leaves=useMemo(()=>clusters.concat(shrubs),[clusters,shrubs]);
  const stems=useMemo(()=>pines.map(p=>({...p,h:p.h*.84,color:'#534131'})),[pines]);
  useEffect(()=>()=>ground.dispose(),[ground]);
  useLayoutEffect(()=>{
    const previous=scene.fog;
    scene.fog=new Fog(dayMode?'#c0d4e1':'#283853',walking ? 12 : 36,walking ? 95 : 110);
    return ()=>{scene.fog=previous;};
  },[scene,dayMode,walking]);
  return <group name="Neighborhood" userData={{skipExport:true}}>
    <mesh geometry={ground} receiveShadow>
      <meshStandardMaterial vertexColors map={maps.grass} normalMap={maps.soil} normalScale={[.36,.36]} roughness={1}/>
    </mesh>
    <Street dayMode={dayMode} walking={walking}/>
    <Batch items={stems}>
      <cylinderGeometry args={[.005,.023,1,5]} onUpdate={anchorAtBase}/>
      <meshLambertMaterial/>
    </Batch>
    <Crown pine items={pines} map={maps.pine}/>
    <Batch items={branches}>
      <cylinderGeometry args={[.23,.68,1,6]} onUpdate={anchorAtBase}/>
      <meshLambertMaterial/>
    </Batch>

    <Crown map={maps.ash} items={leaves}/>
    <Batch items={trunks} shadow>
      <cylinderGeometry args={[.25,.68,1,10]} onUpdate={anchorAtBase}/>
      <meshStandardMaterial map={maps.bark} normalMap={maps.grain} roughness={.94}/>
    </Batch>
  </group>;
}
