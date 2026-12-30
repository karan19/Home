import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, CanvasTexture, Vector3 } from 'three';
import AssetBoundary from '../components/AssetBoundary';
import { Parts, Pool } from './Parts';
import StreetTrees from './StreetTrees';
import PlanetGround from './PlanetGround';
import { depth, midX, midZ, radius, streetFrame } from './planet';
import ParkedVehicles from './ParkedVehicles';
import { approaches, furnitureFrame } from './streetScale';
import { lamps, benches } from './streetFurniture';
import { pavementY } from './plan';

const center = new Vector3(midX,pavementY-depth,midZ);
const iron = '#293d39';

const avenue=approaches(lamps);
const streetLandscape=parts=>landscape(parts,avenue,approaches(benches));
function landscape(parts,lights=lamps,seats=benches) {
  const { box, tube, glow, night } = parts;
  const mid=midZ;
  for(const [x,z] of lights) {
    const dir=z<mid?1:-1;
    tube(x,2.08,z,.064,4.16,iron);
    tube(x,.3,z,.13,.6,iron);
    box(x,4.12,z+dir*.52,.14,.14,1.2,iron);
    box(x,4.1,z+dir*1.05,.39,.12,.74,iron);
    glow(x,4.02,z+dir*1.05,.33,.05,.65,night?'#ffe6ac':'#fff7d1');
  }
  for (const [x,z] of seats) {
    const d=z<mid?-1:1;
    for (const dx of [-.73,.73]) box(x+dx,.25,z,.095,.5,.51,iron);
    for(let i=-1;i<=1;i++) {
      box(x,.49,z+i*.18,1.94,.07,.165,'#b47243');
      box(x,.79+i*.135,z+d*.26,1.94,.118,.067,'#b47243');
    }
    for(const dx of [-.73,.73]) box(x+dx,.7,z+d*.3,.065,.5,.065,iron);
  }
}

// Billboards share a single draw for the small halos above the warm pools.
const bulbs=(lights,frame)=>new Float32Array(lights.flatMap(([x,z])=>{
  return new Vector3(0,4.19,z<midZ ? 1.05 : -1.05).applyMatrix4(frame(x,z)).toArray();
}));
const mapBulbs=bulbs(lamps,streetFrame), walkBulbs=bulbs(avenue,furnitureFrame);
function LampHalos({street}) {
  const material=useRef();
  const texture=useMemo(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=64;
    const ctx=canvas.getContext('2d');
    const g=ctx.createRadialGradient(32,32,0,32,32,32);
    for (const [at,a] of [[0,1],[.12,.88],[.23,.32],[.5,.09],[1,0]]) {
      g.addColorStop(at,'rgba(255,255,255,'+a+')');
    }
    ctx.fillStyle=g;
    ctx.fillRect(0,0,64,64);
    return new CanvasTexture(canvas);
  },[]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  useFrame(({camera,size})=>{
    // In orbit, the perspective camera changes its focal length instead
    // of its zoom property. Scale the glows at the nearest lamp depth.
    const pixels=camera.isPerspectiveCamera && camera.view?.enabled
      ? 2.4*size.height*camera.projectionMatrix.elements[5]/(2*Math.max(1,camera.position.distanceTo(center)-radius))
      : camera.zoom*1.25;
    material.current.size=Math.min(72,Math.max(12,pixels));
  });
  return <points userData={{skipExport:true}} raycast={()=>null}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[street ? walkBulbs : mapBulbs,3]}/></bufferGeometry>
    <pointsMaterial ref={material} map={texture} transparent depthWrite={false} sizeAttenuation={false}
      blending={AdditiveBlending} toneMapped={false} color="#ffce81"/>
  </points>;
}

export default function Block({ night, daylight, onReady, street, run }) {
  return <group position-y={pavementY}>
    <Parts frame={street ? furnitureFrame : streetFrame} build={street ? streetLandscape : landscape} night={night}/>
    <AssetBoundary id="ground" onReady={onReady}><PlanetGround street={street} daylight={daylight} run={run}/></AssetBoundary>
    <AssetBoundary id="trees" onReady={onReady}><StreetTrees street={street}/></AssetBoundary>
    <AssetBoundary id="parked cars" onReady={onReady}><ParkedVehicles street={street} night={night}/></AssetBoundary>
    {night && <LampHalos street={street}/>}
    {night && (street ? avenue : lamps).map(([x,z])=>{
      const frame=street ? furnitureFrame : streetFrame;
      return <group key={x} matrixAutoUpdate={false} matrix={frame(x,z)}>
        <Pool x={0} z={z<midZ?1:-1} width={6.7} depth={6.4} y={.022} opacity={.29}/>
      </group>;
    })}
  </group>;
}
