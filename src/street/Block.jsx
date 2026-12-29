import React from 'react';
import AssetBoundary from '../components/AssetBoundary';
import { Parts, Pool } from './Parts';
import StreetTrees from './StreetTrees';
import StreetGround from './StreetGround';
import ParkedVehicles from './ParkedVehicles';
import { crossings, pavementY, places, road } from './plan';

const iron = '#293d39';
// Keep the path in front of the driveway and the view into reception clear.
const lamps = [[-28,10],[-18,18],[-12,10],[33,18],[39,10],[46,18],[-5,10],[5.3,8.2],[22,10],[4,18],[9.2,18],[25,18]];

function landscape(parts) {
  const { box, tube, glow, night } = parts;
  const { left, right, near, far } = road;
  const width = right-left, center = (right+left)/2, mid = (near+far)/2;
  for(const side of [-1,1]) {
    const start=mid+side*6;
    const pathZ=side>0?35:-11;
    box(center,-.034,pathZ,width,.068,2.26,'#d3c5a8');
    for(const endX of [-12.7,29]) {
      box(endX,-.035,(start+pathZ)/2,1.85,.065,Math.abs(pathZ-start),'#d3c5a8');
    }
  }
  for (const z of [near-1.25,far+1.25]) {
    box(center,-.14,z,width,.22,2.49,'#82796c');
  }
  // Narrow gutter seams, drain grates and drainage channels.
  for(const side of [-1,1]) {
    const edge=mid+side*(far-near)/2;
    box(center,-.103,edge-side*.085,width,.015,.17,'#464c50');
    for(let x=left+4; x<right; x+=8) {
      if (crossings.some(at=>Math.abs(at-x)<2.5)) continue;
      box(x,-.094,edge-side*.195,.6,.015,.33,'#343b3d');
      for(let i=-3;i<=3;i++) box(x+i*.077,-.083,edge-side*.195,.022,.015,.31,'#71716c');
    }
  }
  // Outdoor café terrace, gym forecourt and the office entrance.
  box(17,-.015,6.8,13,.04,2.4,'#cbb89b');
  box(center,-.015,20.35,34,.04,.7,'#d9cfb9');
  // Match the office threshold and the raised finish of the gym floor.
  const [doorX, doorZ] = places.office.door;
  box(places.gym.door[0],.03,places.gym.door[1]-.26,2.6,.06,.52,'#bdad94');
  box(doorX,.055,doorZ-.31,2.22,.11,.62,'#bdad94');
  box(7.28,-.003,2.3,3.45,.04,11.4,'#bcb9ac');
  for (let i=0;i<12;i++) box(7.28,.018,-2.55+i*.89,3.4,.012,.87,'#d2cdbc');

  for(const [x,z] of lamps) {
    const dir=z<mid?1:-1;
    tube(x,2.08,z,.064,4.16,iron);
    tube(x,.3,z,.13,.6,iron);
    box(x,4.12,z+dir*.52,.14,.14,1.2,iron);
    box(x,4.1,z+dir*1.05,.39,.12,.74,iron);
    glow(x,4.02,z+dir*1.05,.33,.05,.65,night?'#ffe6ac':'#fff7d1');
  }
  for (const [x,z] of [[-3.5,8.34],[4,8.34],[10.1,19.6],[21,19.6]]) {
    const d=z<mid?-1:1;
    for (const dx of [-.73,.73]) box(x+dx,.25,z,.095,.5,.51,iron);
    for(let i=-1;i<=1;i++) {
      box(x,.49,z+i*.18,1.94,.07,.165,'#b47243');
      box(x,.79+i*.135,z+d*.26,1.94,.118,.067,'#b47243');
    }
    for(const dx of [-.73,.73]) box(x+dx,.7,z+d*.3,.065,.5,.065,iron);
  }
}

export default function Block({ night, onReady }) {
  return <group position-y={pavementY}>
    <Parts build={landscape} night={night}/>
    <AssetBoundary id="ground" onReady={onReady}><StreetGround/></AssetBoundary>
    <AssetBoundary id="trees" onReady={onReady}><StreetTrees/></AssetBoundary>
    <AssetBoundary id="parked cars" onReady={onReady}><ParkedVehicles night={night}/></AssetBoundary>
    {night && lamps.map(([x,z])=><Pool key={x} x={x} z={z+(z<14?1:-1)} width={6.7} depth={6.4} y={.022} opacity={.29}/>)}
  </group>;
}
