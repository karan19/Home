import React, { memo } from 'react';
import { Glazing, Parts, Sign } from './Parts';
import { shopfronts } from './shopfronts.js';

export default memo(function Shopfront({id,night,open}) {
  const {position,yaw,panes,build}=shopfronts[id];
  return <group name={id+' exterior'} visible={open!==id && open!=='all'}
    userData={{exportAlways:true}} position={position} rotation-y={yaw}>
    <Parts build={build} night={night}/>
    <Glazing items={panes} opacity={.156}/>
    {id==='cafe' && <>
      <Sign text="Chapter 19" width={3.48} height={.699} face="italic 131px Georgia" color="#ffe7bb" position={[0,3.509,.246]}/>
      <Sign text="C O F F E E   &   B A K E R Y" width={1.906} height={.309} face="62px Arial" color="#ffe7bb" position={[0,2.741,.037]}/>
    </>}
    {id==='office' && <Sign text="Studio 19" width={2.481} height={.661} face="bold 113px Arial" position={[-5.011,1.69,.56]}/>}
    {id==='gym' && <Sign text="GYM 19" width={3.86} height={.783} face="bold italic 139px Arial" position={[0,3.461,.145]}/>}
  </group>;
});
