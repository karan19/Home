import React from 'react';
import { DoubleSide } from 'three';
import { CENTER_X, CENTER_Z, DEPTH, EAST, FRONT, WEST, WIDTH } from '../config/footprint';
import { OUTSIDE } from '../config/outsideCoordinates';
import RepeatedMesh from './RepeatedMesh';
import { useFinishes } from '.././context/Finishes';

const bronze = {color:'#39332e',roughness:.38,metalness:.53};

// Each bay ends at an actual jamb. No pane, sill or mullion through a doorway.
function Bay({ start, end, bottom, top, z=FRONT, rotation=0 }) {
  const width=end-start, height=top-bottom;
  const count=Math.ceil(width/1.85);
  return <group position={[(start+end)/2,(bottom+top)/2,z]} rotation-y={rotation}>
    <RepeatedMesh positions={Array.from({length:count+1},(_,i)=>[width*(i/count-.5),0,0])}
      args={[.045,height,.075]} material={bronze}/>
    <RepeatedMesh positions={[-1,1].map(sign=>[0,sign*(height-.055)/2,0])}
      args={[width,.055,.08]} material={bronze}/>
    <mesh>
      <planeGeometry args={[width-.045,height-.055]}/>
      <meshStandardMaterial transparent opacity={.05} color="#9db7bf" roughness={.14} depthWrite={false} side={DoubleSide}/>
    </mesh>
  </group>;
}

function Curtain({x,z,bottom,top}) {
  const {linen}=useFinishes();
  return <mesh position={[x,(bottom+top)/2,z]} receiveShadow>
    <planeGeometry args={[.47,top-bottom-.05,64,12]} onUpdate={geometry=>{
      const {position,uv}=geometry.attributes;
      for(let i=0;i<position.count;i++){
        const u=uv.getX(i), v=uv.getY(i);
        position.setX(i,position.getX(i)*(1+.21*(1-v)));
        position.setZ(i,.049*Math.cos(32*u+.35*Math.sin(v*5+u*3))+.009*Math.sin(65*u));
      }
      geometry.computeVertexNormals();
    }}/>
    <meshStandardMaterial map={linen} color="#b69e84" roughness={.96} side={DoubleSide}/>
  </mesh>;
}

export default function WalkWindows({bottom,top}) {
  const ground=bottom<1, balcony=bottom===3;
  const left=ground?-.48:OUTSIDE.balcony.position[0]-OUTSIDE.balcony.floor.width/2;
  const right=ground ? .48 : left+OUTSIDE.balcony.floor.width;
  return <>
    <group position={[WEST,0,CENTER_Z]} rotation-y={Math.PI/2}>
      <Bay start={-DEPTH/2} end={DEPTH/2} bottom={bottom} top={top} z={0}/>
    </group>
    {ground || balcony ? <>
      <Bay start={WEST} end={left} bottom={bottom} top={top}/>
      <Bay start={right} end={EAST} bottom={bottom} top={top}/>
      {ground && <Bay start={left} end={right} bottom={2.1} top={top}/>}
    </> : <Bay start={CENTER_X-WIDTH/2} end={CENTER_X+WIDTH/2} bottom={bottom} top={top}/>}
    <Curtain x={EAST-.57} z={FRONT-.14} bottom={bottom} top={top}/>
    {balcony && <Curtain x={right+.29} z={FRONT-.14} bottom={bottom} top={top}/>}
  </>;
}
