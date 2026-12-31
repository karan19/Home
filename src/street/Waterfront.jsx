import React, { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { wrappedX } from './addresses';
import { radius, streetFrame } from './planet';
import { pavementY } from './plan';
import { approaches, furnitureFrame, streetArc } from './streetScale';
import { createBoat, island, mainland, nearestX, pathHeight, pathStart } from './waterfront';
import { Parts, Sign } from './Parts';
import AiLab, { LabMarker } from './AiLab';
import { labSite } from './piers';
import Harbor from './Harbor';
import Motorboat from './Motorboat';
import PrivateIsland from './PrivateIsland';
import LaunchIsland from './LaunchIsland';
import BeachHouse from './BeachHouse';
import { Shuttle } from './Shuttle';
import { launchIsland, padSite } from './islandLayout';

const atRest=createBoat();
const boards=['#b48259','#ba8e64','#b48761','#c4976c','#b1835b'];
function boardwalks({box,glow,night},street=false) {
  for (const port of mainland) {
    const paths=street ? approaches([[port.x]]) : [[port.x]];
    const length=port.z-4-pathStart, count=Math.ceil(length/.19), step=length/count;
    for (const [x] of paths) {
      for (let i=0;i<count;i++) {
        const z=pathStart+(i+.5)*step;
        box(x,pathHeight(z)-.045,z,3.2,.09,step-.006,boards[(i*3+Math.floor(i/4))%boards.length]);
      }
      for (const side of [-1,1]) {
        const edge=x+side*1.51;
        for (let z=pathStart+.35;z<port.z-4.8;z+=3.9) {
          const top=pathHeight(z)+.65;
          box(edge,top/2-.06,z,.16,top+.12,.16,'#534635');
          box(edge,top,z,.178,.18,.178,'#243637');
          glow(edge,top+.1,z,.16,.093,.16,night ? '#ffe7b2' : '#f8e1ba');
          box(edge,top+.16,z,.18,.034,.18,'#243637');
        }
      }
    }
  }
}
const streetPaths=parts=>boardwalks(parts,true);

// Place each port on its own tangent. The approach to the same port from
// the next lap uses the very same meshes, moved only beyond the horizon.
function Anchor({port,street,run,children}) {
  const ref=useRef();
  const projections=useMemo(()=>{
    const primary=(street?furnitureFrame:streetFrame)(port.x,port.z);
    const records=new Map([[port.x,primary]]);
    return x=>{
      if (!records.has(x)) records.set(x,furnitureFrame(x,port.z));
      return records.get(x);
    };
  },[port.x,port.z,street]);
  useFrame(()=>{
    const x=street ? nearestX(port.x,wrappedX(run?.distance ?? 0)) : port.x;
    const root=ref.current;
    const frame=projections(x);
    if (root.matrix.equals(frame)) return;
    root.matrix.copy(frame);
    root.matrixWorldNeedsUpdate=true;
  },-.75);
  return <group ref={ref} matrixAutoUpdate={false} matrix={projections(port.x)}>
    {children}
  </group>;
}

function Launch({run,street,night}) {
  const ref=useRef(), yaw=useRef();
  useFrame(()=>{
    const boat=run?.boat ?? atRest;
    const root=ref.current;
    if (street) {
      const frame=streetArc(nearestX(boat.x,wrappedX(run?.distance ?? 0)),boat.z);
      root.position.set(frame.x,frame.y,frame.z);
      root.rotation.set(frame.latitude,0,frame.angle,'ZXY');
    } else {
      // Longitude contracts toward the pole, keep the berth the same width.
      const port=boat.moored ?? atRest.moored;
      const frame=streetFrame(port.x,port.z);
      const y=Math.sqrt(radius**2-port.berthX**2-port.berthZ**2)-radius;
      root.position.set(port.berthX,y,port.berthZ).applyMatrix4(frame);
      root.quaternion.setFromRotationMatrix(frame);
    }
    yaw.current.rotation.y=boat.heading;
  },-.75);
  return <group ref={ref}><group ref={yaw}><Motorboat run={run} night={night}/></group></group>;
}

export default memo(function Waterfront({street,run,night,flight,walk,saturn,loadGround=true,onReady}) {
  return <group name="Waterfront" position-y={pavementY}>
    {loadGround && <>
    <Parts build={street ? streetPaths : boardwalks} frame={street ? furnitureFrame : streetFrame} night={night}/>
    {mainland.map(port=><React.Fragment key={port.id}>
      <Anchor port={port} street={street} run={run}>
        <Harbor night={night} small={port.id==='cafe'}/>
      </Anchor>
      <Anchor port={{x:port.x,z:pathStart+1.8}} street={street} run={run}>
        <group position={[2.28,0,0]}>
          <mesh castShadow position-y={.73}><boxGeometry args={[.095,1.6,.095]}/><meshStandardMaterial color="#7c522c"/></mesh>
          <mesh castShadow position-y={1.4}><boxGeometry args={[1.26,.44,.09]}/><meshStandardMaterial color="#194537"/></mesh>
          <Sign text={port.name} width={1.07} height={.32} position={[0,1.4,-.047]} yaw={Math.PI}/>
        </group>
      </Anchor>
    </React.Fragment>)}
    <Anchor port={labSite} street={street} run={run}>
      <AiLab street={street} run={run} night={night} onReady={onReady}/>
    </Anchor>
    <Anchor port={{x:labSite.x,z:pathStart+1.45}} street={street} run={run}>
      <LabMarker night={night}/>
    </Anchor>
    <Anchor port={island} street={street} run={run}>
      <PrivateIsland night={night} street={street}/>
      <BeachHouse night={night} onReady={onReady}/>
    </Anchor>
    </>}
    <Anchor port={launchIsland} street={street} run={run}>
      <LaunchIsland night={night} street={street}/>
      <group position={[padSite.x,0,padSite.z]}>
        <Shuttle flight={flight} night={night} walk={walk} saturn={saturn}/>
      </group>
    </Anchor>
    {loadGround && <Launch run={flight?.previous ?? run} street={street} night={night}/>}
  </group>;
});
