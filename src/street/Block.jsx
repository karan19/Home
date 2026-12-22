import React from 'react';
import { Parts, Pool } from './Parts';
import { parkedCars } from './parkedCars';
import { crossings, pavementY, places, road } from './plan';

const iron = '#293d39', paint = '#fcf1d6';
// Keep the path in front of the driveway and the view into reception clear.
const lamps = [[-28,10],[-18,18],[-12,10],[33,18],[39,10],[46,18],[-5,10],[5.3,8.2],[22,10],[4,18],[9.2,18],[25,18]];
const trees = [
  [-8.9,-6,5.3],[-9,1,4.3],[-10.8,6.7,3.9],[-4,-8,5],[4,-8,4.2],
  [9.2,-6,6.1],[9.67,5.75,3.8],[14,-6.8,4.3],[20,-6,6],[25.7,-3,5.4],
  [27.4,5.6,4.6],[-10.8,20,4.2],[-8.9,29.5,5.9],[7.7,20.8,3.65],[7.45,30.5,4.3],
  [27.1,21.1,4.3],[27.2,29,4.9],[4.8,32.8,3.5],[12,33,3.4],
];

// Continue the street through planted verges beyond the four occupied lots.
for (let i=0;i<7;i++) {
  for (const x of [-15-i*5,31+i*5]) {
    trees.push([x,6-i%3,4.6+i%3*.63], [x+1,22+i%3,5.4-i%2*.8]);
    trees.push([x-1,-4+i%2,6.3-i%3*.67],[x-1,29+i%2,5.8-i%3*.7]);
  }
}

// A public footpath runs behind each row, connected to the sidewalks
// at both ends of the block. Vary the canopy along the paths.
for (const z of [-15, 39]) {
  for (let i=-6; i<=10; i++) {
    trees.push([i*4.8 + Math.sin(i), z+Math.cos(i), 4.8+Math.sin(i*1.7)]);
  }
}

function landscape(parts) {
  const { box, tube, leaf, glow, night } = parts;
  const { left, right, near, far } = road;
  const width = right-left, center = (right+left)/2, mid = (near+far)/2;
  for(const side of [-1,1]) {
    const start=mid+side*6;
    box(center,-.2,start+side*41,width,.36,82,side>0?'#8fa972':'#93ae78');
    for(let i=0; i<width; i+=4) {
      box(left+i+1,-.02,start+side*22,2,.007,44,side>0?'#93ac74':'#97b17a');
    }
    const pathZ=side>0?35:-11;
    box(center,-.034,pathZ,width,.068,2.26,'#d3c5a8');
    for(const endX of [-12.7,29]) {
      box(endX,-.035,(start+pathZ)/2,1.85,.065,Math.abs(pathZ-start),'#d3c5a8');
    }
  }
  box(center,-.23,mid,width,.25,far-near,'#565c61');
  for (const z of [near-1.25,far+1.25]) {
    box(center,-.14,z,width,.22,2.5,'#a19786');
    for(let i=0;i<width;i++) {
      for(const dz of [-.57,.57]) box(left+i+.5,-.035,z+dz,.985,.07,1.12,i%4?'#dfd7c4':'#d8d0bd');
      for(const dz of [-1.2,1.2]) box(left+i+.5,-.05,z+dz,.991,.117,.1,paint);
    }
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
  for(let x=left+1.5;x<right;x+=2.8) {
    if(crossings.every(at=>Math.abs(x-at)>2.5)) box(x,-.099,mid,1.45,.012,.092,paint);
  }
  for(const x of crossings) {
    box(x,-.05,mid,3,.1,far-near,'#84837d');
    for (let i=0;i<9;i++) box(x,.008,near+.5+i*.75,2.58,.015,.39,paint);
    for(const dir of [-1,1]) {
      box(x+dir*1.85,-.108,mid,.72,.11,far-near,'#817f78',0,0,-dir*.15);
      box(x,.014,mid+dir*3.76,2.55,.022,.32,'#d4a34c');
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
  for (const [x,z,h] of trees) {
    const greens = x===9.67 || x===27.1 || x===-9 ? ['#b76030','#e29240','#f0aa46'] :
      z>22 || x<0 ? ['#346044','#497849','#739953'] : ['#5d8039','#8da439','#b1bd50'];
    tube(x,.004,z,.61,.02,'#766446');
    tube(x,h*.29,z,.14,h*.6,'#76513b');
    for(let i=0;i<10;i++) {
      const a=i*2.4, r=i<6?h*.14:h*.085, s=h*(i<6?.19:.21);
      leaf(x+r*Math.cos(a),h*(i<6?.61:.79)+Math.sin(2*a)*.17,z+r*Math.sin(a),s,s*1.09,s,greens[i<6?i%2:1+i%2],a);
    }
    for(const d of [-1,1]) tube(x+d*.29,h*.42,z,.077,h*.32,'#76513b',0,0,-d*.6);
  }
  for(const [x,z,w] of [[-5,7.74,4.7],[3.55,7.74,4.25],[17,-5,15],[.2,30.25,12],[16.8,32.3,14]]) {
    box(x,.29,z,w,.62,.52,'#506c42');
    for(let i=0;i<w*2;i++) leaf(x-w/2+.25+i*.5,.56,z,.41,.26,.31,i%2?'#678442':'#779747',i);
  }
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
  parkedCars(parts);
}

export default function Block({ night }) {
  return <group position-y={pavementY}>
    <Parts build={landscape} night={night}/>
    {night && lamps.map(([x,z])=><Pool key={x} x={x} z={z+(z<14?1:-1)} width={6.7} depth={6.4} y={.022} opacity={.29}/>)}
  </group>;
}
