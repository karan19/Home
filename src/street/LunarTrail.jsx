import React, { useLayoutEffect, useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, Matrix4, Vector3 } from 'three';
import { moon, moonRotation } from './spaceMap.js';
import { basaltGeometry, nearbyStones, stamp, stoneField, stoneTypes } from './lunarStones.js';

import { flightFinish } from './flightFinish.js';

const toLocal=new Matrix4().makeRotationFromQuaternion(moonRotation).setPosition(moon).invert();
const printLimit=160;
const observer=new Vector3();
function tread(geometry) {
  // Eight bars match the boot sole. Chamfer the tips and squeeze in the
  // instep. A thin shoulder of disturbed dust surrounds each indentation.
  const vertices=[],colors=[];
  function triangle(a,b,c,tint) {
    vertices.push(...a,...b,...c);
    for(let i=0;i<3;i++) colors.push(tint,tint,tint);
  }
  for (let i=0;i<8;i++) {
    const w=i===0 || i===7 ? .052 : i===3 ? .047 : .063;
    const z=i*.032-.114;
    const rim=[[-w+.007,0,z-.011],[-w,0,z-.005],[-w,0,z+.006],[-w+.007,0,z+.011],
      [w-.007,0,z+.011],[w,0,z+.006],[w,0,z-.005],[w-.007,0,z-.011]];
    const lip=rim.map(([x,,p])=>[x*1.07,.001,z+(p-z)*1.29]);
    for(let j=0;j<rim.length;j++) {
      const k=(j+1)%rim.length;
      triangle([0,0,z],rim[j],rim[k],.025);
      const tint=j<4?.34:.085;
      triangle(lip[j],lip[k],rim[k],tint);
      triangle(rim[j],lip[j],rim[k],tint);
    }
  }
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
}

// Keep the contact darkening attached to the same footprint as each stone.
// Sharing the transform with its rock costs no second instance upload.
function Outcrop({geometry,walk,flight,stone,type}) {
  const rocks=useRef(), contact=useRef(), field=useRef();
  const last=useMemo(()=>new Vector3(Infinity,0,0),[]);
  const shape=useMemo(()=>basaltGeometry(type),[type]);
  const {count,range}=stoneTypes[type];
  useLayoutEffect(()=>{
    const m=rocks.current;
    m.count=0;
    m.instanceColor??=new InstancedBufferAttribute(new Float32Array(count*3),3);
    m.instanceColor.setUsage(DynamicDrawUsage);
    m.instanceMatrix.setUsage(DynamicDrawUsage);
    if(contact.current) {
      contact.current.count=0;
      contact.current.instanceMatrix=m.instanceMatrix;
    }
    field.current=null;
    last.x=Infinity;
  },[geometry,type,count,last]);
  useEffect(()=>()=>shape.dispose(),[shape]);
  useFrame(()=>{
    const mesh=rocks.current;
    observer.setFromMatrixPosition(walk?.frame ?? flight.frame).applyMatrix4(toLocal);
    if(observer.distanceToSquared(last)<.21**2) return;
    if(!walk && Math.abs(observer.length()-geometry.parameters.radius)>range+2) {
      mesh.count=0;
      if(contact.current) contact.current.count=0;
      last.x=Infinity;
      return;
    }
    last.copy(observer);
    field.current??=stoneField(geometry,type);
    mesh.count=nearbyStones(field.current,observer,mesh.instanceMatrix.array,mesh.instanceColor.array);
    for(const attr of [mesh.instanceMatrix,mesh.instanceColor]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,mesh.count*attr.itemSize);
      attr.needsUpdate=true;
    }
    if(contact.current) contact.current.count=mesh.count;
  },-.5);
  return <>
    <instancedMesh ref={rocks} args={[shape,stone,count]} frustumCulled={false}
      name="Lunar basalt" userData={{sunCaster:'moon'}}/>
    {type<2 && <instancedMesh ref={contact} args={[undefined,undefined,count]}
      frustumCulled={false} name="Basalt contact">
      <planeGeometry args={[3.1,3.1]}/>
      <shaderMaterial transparent depthWrite={false}
        vertexShader="varying vec2 p; void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position.x,0.,-position.y,1.);}"
        fragmentShader="varying vec2 p;void main(){gl_FragColor=vec4(.016,.021,.027,.42*(1.-smoothstep(.31,1.,length(p))));}"/>
    </instancedMesh>}
  </>;
}

export default function LunarTrail({geometry,walk,flight,solar}) {
  const stone=useMemo(()=>flightFinish(solar,'rock',{roughness:.98}),[solar]);
  useEffect(()=>()=>stone.dispose(),[stone]);
  const prints=useRef(), last=useRef();
  useLayoutEffect(()=>{
    if (!walk) return;
    tread(prints.current.geometry);
    prints.current.count=0;
    last.current={step:0,landings:0,count:0};
  },[geometry,walk]);

  useFrame(()=>{
    if (!walk) return;
    const {steps,side,speed,stance,contact}=walk.stride;
    const history=last.current;
    const landed=walk.landings!==history.landings;
    if (walk.jump || (!landed && steps===history.step)) return;
    history.step=steps;
    history.landings=walk.landings;
    const trail=prints.current;
    const frame=new Matrix4().makeRotationY(walk.heading).premultiply(walk.frame).premultiply(toLocal);
    const forward=new Vector3().setFromMatrixColumn(frame,2);
    const imprint=(x,z)=>{
      const sole=new Vector3(x,0,z).applyMatrix4(frame);
      trail.setMatrixAt(history.count++%printLimit,stamp(geometry,sole,forward));
    };
    if (landed) {
      imprint(-.14,.06);
      imprint(.14,.06);
    } else imprint(side*.105,speed*stance*(.5-contact)+.036);
    trail.count=Math.min(history.count,printLimit);
    trail.instanceMatrix.needsUpdate=true;
  });

  return <>
    {stoneTypes.map((_,type)=><Outcrop key={type} type={type} geometry={geometry}
      walk={walk} flight={flight} stone={stone}/>)}
    {walk && <instancedMesh ref={prints} args={[undefined,undefined,printLimit]} frustumCulled={false} name="Boot prints">
      <bufferGeometry/>
      <meshBasicMaterial vertexColors transparent opacity={.68} depthWrite={false} toneMapped={false}/>
    </instancedMesh>}
  </>;
}
