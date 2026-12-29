import React, { memo, useEffect, useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import { DoubleSide, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three';
import { Instances } from './Parts';
import { planting } from './planting';
import { hedgeGeometry, rootGeometry, treeGeometry } from './treeGeometry';

const paths = ['ash.png','pine.png','grass.jpg','Bark004_1K-JPG_Color.jpg','Bark004_1K-JPG_NormalGL.jpg']
  .map(file => '/woodland/'+file);

function Foliage({ items, geometry, map }) {
  return <Instances items={items} geometry={geometry} material={
    <meshStandardMaterial map={map} alphaTest={.32} side={DoubleSide} vertexColors roughness={.91}/>
  }/>;
}

export default memo(function StreetTrees() {
  const [ash,pine,grass,bark,grain] = useLoader(TextureLoader,paths);
  const { groups, bushes, roots } = useMemo(planting,[]);
  const forms = useMemo(() => ({
    spreading:treeGeometry('spreading'), upright:treeGeometry('upright'),
    pine:treeGeometry('pine'), hedge:hedgeGeometry(), root:rootGeometry(),
  }),[]);
  useEffect(() => () => {
    for (const kind of ['spreading','upright','pine']) {
      forms[kind].wood.dispose();
      forms[kind].leaves.dispose();
    }
    forms.hedge.dispose();
    forms.root.dispose();
  },[forms]);
  ash.colorSpace = pine.colorSpace = grass.colorSpace = bark.colorSpace = SRGBColorSpace;
  for (const map of [bark,grain]) map.wrapS = map.wrapT = RepeatWrapping;
  return <group name="Street trees and hedges">
    {groups.map(({ key, kind, wood, leaves }) =>
      <group key={key} name={key}>
        <Instances items={wood} geometry={forms[kind].wood} material={
          <meshStandardMaterial map={bark} normalMap={grain} normalScale={[.58,.58]} vertexColors roughness={.95}/>
        }/>
        <Foliage items={leaves} geometry={forms[kind].leaves} map={kind==='pine' ? pine : ash}/>
      </group>
    )}
    <Foliage items={bushes} geometry={forms.hedge} map={ash}/>
    <Instances items={roots} geometry={forms.root} castShadow={false} material={
      <meshStandardMaterial map={grass} vertexColors transparent depthWrite={false} roughness={1}/>
    }/>
  </group>;
});
