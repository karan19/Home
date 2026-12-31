import React, { memo } from 'react';
import { Glazing, Instances, Parts, Sign } from './Parts';
import { Canopies, Letters } from './ShopCraft.jsx';
import WindowBox from './WindowBox';
import { gymPiers, shopfronts, solarModules } from './shopfronts.js';

export default memo(function Shopfront({id,night,open}) {
  const {position,yaw,panes,build}=shopfronts[id];
  return <group name={id+' exterior'} visible={open!==id && open!=='all'}
    userData={{exportAlways:true}} position={position} rotation-y={yaw}>
    <Parts build={build} night={night} architecture/>
    <Glazing items={panes} opacity={id==='office'?.238:.193}/>
    {id==='cafe' && <>
      <Canopies/>
      <Letters text="Chapter 19" width={3.373} height={.478} slant={.115} color="#ffda93" night={night} position={[0,3.5,.241]}/>
      <Sign text="C O F F E E   &   B A K E R Y" width={1.906} height={.309} face="62px Arial" color="#ffe7bb" position={[0,2.741,.037]}/>
    </>}
    {id==='office' && <Instances items={solarModules} castShadow={false} material={
      <meshStandardMaterial metalness={.186} roughness={.179} userData={{surface:'solarGlass'}}/>
    }><boxGeometry/></Instances>}
    {id==='office' && <WindowBox position={[5.717,.371,.32]} width={3.276} height={.533}/>}
    {id==='office' && <Letters text="Studio" width={1.722} height={.397} spacing={.035} night={night} position={[-4.807,1.69,.565]}/>}
    {id==='gym' && <Instances items={gymPiers} material={
      <meshStandardMaterial roughness={.81} userData={{surface:'clayBrick'}}/>
    }><boxGeometry/></Instances>}
    {id==='gym' && <Letters text="GYM" width={2.127} height={.506} spacing={.126} slant={.175} night={night} position={[0,3.486,.15]}/>}
  </group>;
});
