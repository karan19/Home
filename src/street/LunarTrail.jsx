import React, { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Float32BufferAttribute, Matrix4, Quaternion, Vector3 } from 'three';
import { moon, moonRadius, moonRotation, sunDirection } from './spaceMap.js';
import { lunarRadiusAt } from './lunarWalk.js';

const toLocal=new Matrix4().makeRotationFromQuaternion(moonRotation).setPosition(moon).invert();
const printLimit=160, stoneCount=4800;
const centre=new Vector3(), east=new Vector3(), north=new Vector3(), up=new Vector3();
const at=new Vector3(), axes=new Matrix4(), scale=new Vector3(), turn=new Quaternion();

// Rest a mark on the local slope, including triangles at the edge of the
// level landing zone. Sample a footprint-sized patch to bridge seams.
function ground(geometry,p) {
  p.normalize().multiplyScalar(lunarRadiusAt(geometry,p));
  return p;
}
function stamp(geometry,point,forward) {
  ground(geometry,centre.copy(point));
  east.crossVectors(centre,forward).normalize();
  north.crossVectors(east,centre).normalize();
  ground(geometry,at.copy(centre).addScaledVector(east,.095));
  east.subVectors(at,centre).normalize();
  ground(geometry,at.copy(centre).addScaledVector(north,.15));
  north.subVectors(at,centre).normalize();
  up.crossVectors(north,east).normalize();
  north.crossVectors(east,up);
  return axes.makeBasis(east,up,north).setPosition(centre.addScaledVector(up,.009));
}

function tread(geometry) {
  const vertices=[];
  for (let i=0;i<9;i++) {
    const w=i===0 || i===8 ? .052 : i===3 ? .049 : .068;
    const z=i*.034-.15;
    vertices.push(-w,0,z,-w,0,z+.025,w,0,z+.025,-w,0,z,w,0,z+.025,w,0,z);
  }
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
}

// Bake the sunlight into each stone once. The scatter costs a single
// draw call, even on the far side of the Moon.
function scatter(mesh,geometry) {
  let seed=19;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const color=new Color(), position=new Vector3(), forward=new Vector3();
  const vertices=mesh.geometry.attributes.position;
  const shades=[];
  for (let i=0;i<vertices.count;i++) {
    position.fromBufferAttribute(vertices,i).normalize();
    const factor=1+.23*Math.sin(14*position.x+21*position.y+8*position.z);
    vertices.setXYZ(i,position.x*factor,position.y*factor,position.z*factor);
    const shade=.44+.44*position.y+.22*random();
    shades.push(shade,shade,shade);
  }
  mesh.geometry.setAttribute('color',new Float32BufferAttribute(shades,3));
  for (let i=0;i<stoneCount;i++) {
    const angle=random()*2*Math.PI;
    const arc=i<850 ? (6.8+random()*32)/moonRadius : Math.acos(1.996*random()-1);
    const r=Math.sin(arc);
    position.set(r*Math.cos(angle),r*Math.sin(angle),Math.cos(arc));
    const size=.022+.277*random()**3;
    forward.set(-Math.sin(angle),Math.cos(angle),0);
    forward.applyQuaternion(turn.setFromAxisAngle(position,random()*Math.PI));
    const m=stamp(geometry,position,forward);
    m.scale(scale.set(size,size*(.38+.52*random()),size*(.64+.73*random())));
    mesh.setMatrixAt(i,m);
    const daylight=Math.max(0,position.dot(sunDirection));
    color.setRGB(.035+daylight,.042+daylight,.064+daylight);
    mesh.setColorAt(i,color.multiplyScalar(.12+.29*random()));
  }
  mesh.instanceMatrix.needsUpdate=true;
  mesh.instanceColor.needsUpdate=true;
  mesh.computeBoundingSphere();
}

export default function LunarTrail({geometry,walk}) {
  const rocks=useRef(), prints=useRef(), last=useRef();
  useLayoutEffect(()=>{
    scatter(rocks.current,geometry);
    tread(prints.current.geometry);
    prints.current.count=0;
    last.current={step:0,landings:0,count:0};
  },[geometry,walk]);

  useFrame(()=>{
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
    <instancedMesh ref={rocks} args={[undefined,undefined,stoneCount]} name="Lunar rocks">
      <icosahedronGeometry args={[1,0]}/>
      <meshBasicMaterial vertexColors toneMapped={false}/>
    </instancedMesh>
    <instancedMesh ref={prints} args={[undefined,undefined,printLimit]} frustumCulled={false} name="Boot prints">
      <bufferGeometry/>
      <meshBasicMaterial color="#0d111e" transparent opacity={.52} depthWrite={false} toneMapped={false}/>
    </instancedMesh>
  </>;
}
