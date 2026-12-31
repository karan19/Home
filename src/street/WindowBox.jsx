import React, { useMemo, useEffect } from 'react';
import { DoubleSide } from 'three';
import { Instances } from './Parts';
import { bladeGeometry } from './islandFoliage';

const herbs=['#446137','#607834','#425938','#879357','#577543','#829363','#4a6447'];

// A single instanced draw, with the oldest leaves arching down over
// the planter and small new leaves in the middle of each crown.
export default function WindowBox({position,width,height=.41}) {
  const blade=useMemo(bladeGeometry,[]);
  useEffect(()=>()=>blade.dispose(),[blade]);
  const leaves=useMemo(()=>{
    const items=[];
    const count=Math.ceil(width/.172);
    for(let i=0;i<count;i++) {
      const x=(i+.5-count/2)*(width-.073)/count;
      const size=height*(.79+.18*Math.cos(i*7.36)+.18*Math.sin(i*13.71));
      for(let k=0;k<14;k++) {
        const a=i*.78+k*2.39996,young=k/14;
        const h=size*(.74+.34*young+.12*Math.sin(a*3.16));
        const hang=k<3 && Math.cos(a)>.4;
        items.push([x+Math.sin(a)*.037,-.011,.052*Math.cos(2.103*i)+.039*Math.cos(a),
          .042+.028*Math.sin(a*4.18)**2,h,.16*(1-young)+.068,
          herbs[(i*3+k)%herbs.length],a,hang?.91:.49-.61*young,.09*Math.cos(7*a)]);
      }
    }
    return items;
  },[width,height]);
  return <group position={position}>
    <Instances items={leaves} geometry={blade} material={
      <meshStandardMaterial side={DoubleSide} roughness={.63} vertexColors userData={{surface:'leaf'}}/>
    }/>
  </group>;
}
