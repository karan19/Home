import React, { memo, useEffect, useMemo } from 'react';
import { DoubleSide, Float32BufferAttribute, LatheGeometry, Vector2 } from 'three';
import { Instances } from './Parts';
import { diningX, diningZ, floors, placeSettings, suiteBed, tops } from './beachPlan.js';
import { bladeGeometry } from './islandFoliage.js';
import { runnerGeometry, curtainGeometry } from './textiles.js';

const [ground,suite]=floors;
export const planters=[
  [-3.675,ground,-1.11,2.66],[3.675,ground,-1.11,2.66],[-4.092,suite,-.944,1.92],
];
const vases=[[-1.109,2.069,7.21],[2.365,.434,2.69],[diningX,tops.dining+.01,diningZ]];
const ceramics=[
  ...vases.map(([x,y,z])=>[x,ground+y,z,.087,.197,.087,'#96b8af']),
  ...[1.01,3.95].map(x=>[x,suite+.641,6.73,.113,.243,.113,'#337871']),
];
const glasses=placeSettings.map(x=>[x,ground+tops.dining+.001,diningZ+.338,1,1,1,'#b7d7d1']);
const palette=['#315c43','#527944','#7b8539','#608a58','#82954e'];

function plantLeaves() {
  const leaves=[];
  for(const [x,y,z,w] of planters) {
    const n=Math.round(w/.214);
    for(let i=0;i<n;i++) {
      const root=x+(i-(n-1)*.5)*(w-.29)/(n-1);
      const size=.37+.137*Math.cos(i*12.9+x*1.4);
      for(let j=0;j<13;j++) {
        const a=j*2.4+i*7, s=.77+.18*Math.cos(2*a);
        const h=size*s*(1-.39*j/13);
        leaves.push([root+.04*Math.sin(a),y+.339,z+.061*Math.cos(8*i),
          .029+.021*(j%3)/2,h,.098+.069*s,palette[j%5],a,-.165+.063*j,.092*Math.sin(a)]);
      }
    }
  }
  for(const [x,y,z] of vases) {
    for(let j=0;j<13;j++) {
      const a=j*2.4+x;
      const h=(.152+.057*Math.sin(7*j))*(1-.26*j/13);
      leaves.push([x,ground+y+.169,z,.034,h,.098,palette[j%5],a,.715*j/13,.15*Math.sin(3*a)]);
    }
  }
  return leaves;
}

const plants=plantLeaves();
function pottery() {
  const rows=[[0,0],[.57,0],[.606,.024],[.598,.049],[.683,.064],[.794,.118],[.933,.222],
    [1,.347],[.976,.46],[.877,.56],[.651,.687],[.515,.736],[.46,.819],[.438,.942],
    [.487,.963],[.477,.994],[.44,1],[.355,.996],[.344,.979],[.355,.801],[0,.798]];
  const g=new LatheGeometry(rows.map(([r,h])=>new Vector2(r,h)),40);
  const color=[],p=g.attributes.position;
  for(let j=0;j<p.count;j++) {
    const i=j%rows.length;
    const light=i<4?.33:i<7?.64:i<13?.96:i===15?.58:i<18?1.14:.2;
    const value=light*(1+.098*Math.sin(69*p.getY(j))+.039*Math.cos(31*p.getX(j)));
    color.push(value,value,value);
  }
  g.setAttribute('color',new Float32BufferAttribute(color,3));
  return g;
}

export default memo(function BeachDetails() {
  const shapes=useMemo(()=>({
    ceramic:pottery(),blade:bladeGeometry(),runner:runnerGeometry(),curtain:curtainGeometry(),
    glass:new LatheGeometry([[0,0],[.037,0],[.039,.005],[.043,.138],[.043,.146],
      [.04,.146],[.038,.143],[.035,.018],[.032,.012],[0,.012]].map(([x,y])=>new Vector2(x,y)),32),
  }),[]);
  useEffect(()=>()=>Object.values(shapes).forEach(g=>g.dispose()),[shapes]);
  return <group name="Terrace planting and suite finishes">
    <Instances geometry={shapes.ceramic} items={ceramics} material={
      <meshStandardMaterial roughness={.274} vertexColors userData={{surface:'glaze'}}/>
    }/>
    <Instances geometry={shapes.blade} items={plants} material={
      <meshStandardMaterial vertexColors roughness={.59} side={DoubleSide} userData={{surface:'leaf'}}/>
    }/>
    <Instances geometry={shapes.glass} items={glasses} castShadow={false} material={
      <meshStandardMaterial metalness={.16} roughness={.13} transparent opacity={.32}
        side={DoubleSide} depthWrite={false} forceSinglePass/>
    }/>
    <mesh name="Handwoven bed runner" geometry={shapes.runner} position={[suiteBed.x,suite,suiteBed.z]} scale-z={suiteBed.size[2]/2.36} castShadow receiveShadow>
      <meshStandardMaterial vertexColors side={DoubleSide} roughness={.94} userData={{surface:'linen'}}/>
    </mesh>
    <Instances geometry={shapes.curtain}
      items={[
        [5.017,suite+.037,6.048,1,2.778,1,'#ffefd8'],[5.02,ground+.044,6.044,1,2.65,1,'#f7e9ce'],
        [4.794,ground+.041,.976,.99,2.733,1.41,'#faeedb',Math.PI/2],
        [4.736,suite+.039,2.595,1,2.735,1.62,'#f9efdd',Math.PI/2],
      ]}
      material={<meshStandardMaterial vertexColors side={DoubleSide} roughness={.9} userData={{surface:'linen'}}/>}/>
  </group>;
});
