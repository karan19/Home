import React, { memo, useEffect, useMemo } from 'react';
import { DoubleSide } from 'three';
import { beacons } from './lunarWalk.js';
import { hardSurfaceBatch } from './spaceplaneGeometry.js';
import { flightFinish } from './flightFinish.js';

// Low perimeter strobes sit on three splayed anchors. The collision
// solver imports the same positions as the visible hardware.
function lamps() {
  const body=hardSurfaceBatch(), bulb=hardSurfaceBatch();
  const steel='#969998', graphite='#45474a', rubber='#202123', white='#d9d5c8';
  beacons.forEach(([x,z],i)=>{
    const up=y=>[x,y,z];
    for(let k=0;k<3;k++) {
      const a=k*Math.PI*2/3+i,dx=.171*Math.cos(a),dz=.171*Math.sin(a);
      body.rod(up(.122),[x+dx,.023,z+dz],.014,steel,.009,6);
      body.rod([x+dx,-.013,z+dz],[x+dx,.024,z+dz],.039,graphite,.03,8);
    }
    body.rod(up(.004),up(.087),.091,graphite,.084);
    body.rod(up(.087),up(.14),.084,white,.056);
    body.rod(up(.14),up(.247),.032,steel);
    body.rod(up(.15),up(.192),.039,'#be632f');
    body.rod(up(.231),up(.253),.065,rubber,.06);
    bulb.rod(up(.253),up(.301),.046,i%3===0?'#ffbc70':'#effaff',.04);
    body.rod(up(.301),up(.309),.046,steel,.035);
    for(let k=0;k<4;k++) {
      const dx=.045*Math.cos(k*Math.PI/2),dz=.045*Math.sin(k*Math.PI/2);
      body.rod([x+dx,.249,z+dz],[x+dx,.303,z+dz],.004,graphite,.004,4);
    }
  });
  return {housing:body.finish(),lights:bulb.finish()};
}

export default memo(function LandingLights({solar}) {
  const {housing,lights}=useMemo(lamps,[]);
  const finish=useMemo(()=>flightFinish(solar,'gear',{side:DoubleSide,roughness:.44,metalness:.55}),[solar]);
  useEffect(()=>()=>{housing.dispose();lights.dispose();finish.dispose();},[housing,lights,finish]);
  return <>
    <mesh geometry={housing} material={finish} userData={{sunCaster:'moon'}}/>
    <mesh geometry={lights}><meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false}/></mesh>
  </>;
});
