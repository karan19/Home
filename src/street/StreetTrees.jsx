import React, { memo, useEffect, useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import { DoubleSide, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three';
import { Instances } from './Parts';
import { approaches, treeFrame } from './streetScale';
import { surfaceFrame } from './planet';
import { planting } from './planting';
import { hedgeGeometry, rootGeometry, treeGeometry } from './treeGeometry';

const paths = ['ash.png','pine.png','grass.jpg','Bark004_1K-JPG_Color.jpg','Bark004_1K-JPG_NormalGL.jpg']
  .map(file => '/woodland/'+file);

function Foliage({ frame, items, geometry, map }) {
  return <Instances frame={frame} items={items} geometry={geometry} material={
    <meshStandardMaterial map={map} alphaTest={.32} side={DoubleSide} vertexColors roughness={.91}/>
  }/>;
}

export default memo(function StreetTrees({street}) {
  const frame=street ? treeFrame : surfaceFrame;
  const [ash,pine,grass,bark,grain] = useLoader(TextureLoader,paths);
  const { groups, bushes, roots } = useMemo(()=>{
    const layout=planting(true);
    if (street) {
      for (const group of layout.groups) {
        group.wood=approaches(group.wood);
        group.leaves=approaches(group.leaves);
      }
      layout.roots=approaches(layout.roots);
      layout.bushes=approaches(layout.bushes);
    }
    return layout;
  },[street]);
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
        <Instances frame={frame} items={wood} geometry={forms[kind].wood} material={
          <meshStandardMaterial map={bark} normalMap={grain} normalScale={[.58,.58]} vertexColors roughness={.95}/>
        }/>
        <Foliage frame={frame} items={leaves} geometry={forms[kind].leaves} map={kind==='pine' ? pine : ash}/>
      </group>
    )}
    <Foliage frame={frame} items={bushes} geometry={forms.hedge} map={ash}/>
    <Instances frame={frame} items={roots} geometry={forms.root} castShadow={false} material={
      <meshStandardMaterial map={grass} vertexColors transparent depthWrite={false} roughness={1}/>
    }/>
  </group>;
});
