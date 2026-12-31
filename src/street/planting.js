import { Color } from 'three';
import { lapLength, midZ, coastAt } from './planet.js';
import { addresses, nearestAddress } from './addresses.js';
import { labSite, nearestX } from './piers.js';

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

const hedges = [[-5,7.74,4.7],[3.55,7.74,4.25],[17,-5,15],[.2,30.25,12],[16.8,32.3,14]];

// Multipliers for the photographed leaves in linear colour space.
const ash = [new Color(.78,1,1.12), new Color(1.32,1.18,.9), new Color(.64,.84,1.22)];
const copper = new Color(3.7,.53,.62);
const needles = new Color(.56,.92,1.45);
const bark = '#b9a996';

// Leave sightlines across the road and along both approaches to each door.
// Each row has its own spacing and phase so the forest varies around the loop.
function woodlands() {
  const positions=[];
  for (const [side,ids] of [[-1,['home','cafe']],[1,['office','gym']]]) {
    const opposite=side<0 ? ['office','gym'] : ['home','cafe'];
    for (const id of ids) {
      const x=addresses[id];
      // A low ash on the approach and a copper crown on the far corner.
      positions.push([x-12.2,midZ+side*10.8,4.3], [x+12.5,midZ+side*9.4,4.7,copper]);
    }
    for (const [depth,interval] of [[9.6,5.7],[16.5,5.4],[23.4,5.25]]) {
      const count=Math.round(lapLength/interval);
      for (let i=0;i<count;i++) {
        const phase=i*2.43+side*depth;
        const x=i*lapLength/count+1.12*Math.sin(phase)+side*depth*.61;
        const d=depth+1.44*Math.cos(phase);
        const inFront=ids.some(id=>Math.abs(x-nearestAddress(id,x))<15.6);
        if (inFront && d<20) continue;
        if (inFront && Math.abs(x-nearestAddress('home',x))<13 && d<26) continue;
        if (d<12 && opposite.some(id=>Math.abs(x-nearestAddress(id,x))<10)) continue;
        if (side===1 && opposite.some(id=>Math.abs(x-nearestAddress(id,x))<4.6)) continue;
        if (side===1 && Math.abs(x-nearestX(labSite.x,x))<3.82) continue;
        if (d>coastAt(x,side)-1.25) continue;
        const height=(inFront ? 3.6 : 5.1)+Math.sin(2*phase);
        positions.push([x,midZ+side*d,height]);
      }
    }
  }
  return positions;
}

const gardens = [
  [addresses.home-5,7.74,4.7],[addresses.home+3.55,7.74,4.25],
  [addresses.cafe,-5,15],[addresses.gym,30.6,12],[addresses.office,32.55,14],
];

export function planting(planet=false) {
  const groups = new Map(), bushes = [], roots = [];
  const positions = planet ? woodlands() : trees;
  positions.forEach(([x,z,h,accent], i) => {
    const edge = planet ? Math.abs(z-midZ)>12 : z < -10 || z > 34 || x < -14 || x > 30;
    const pine = edge && Math.sin(i*8.27) > .55;
    const kind = pine ? 'pine' : Math.cos(i*13.8) > 0 ? 'spreading' : 'upright';
    // Cull the outer rows independently of the four inhabited lots.
    const row = edge ? (z < 10 ? 'north' : 'south') : 'central';
    const key = row + '-' + kind;
    if (!groups.has(key)) groups.set(key, { key, kind, wood:[], leaves:[] });
    const group = groups.get(key);
    const landmark = planet ? accent : [9.67,27.1,-9].includes(x) && copper;
    const tint = pine ? needles : landmark || ash[i % ash.length];
    const yaw = i*2.4;
    const spread = planet ? (edge ? 1.42 : 1.2) : 1;
    const size = [x,0,z,spread*h*(.94+.1*Math.sin(i*3)),h,spread*h*(.94+.1*Math.cos(i*5))];
    group.wood.push([...size,bark,yaw]);
    group.leaves.push([...size,tint,yaw]);
    roots.push([...size,'#ffffff',yaw]);
  });
  for (const [x,z,width] of planet ? gardens : hedges) {
    const count = Math.ceil(width/.39);
    for (let i=0; i<count; i++) {
      bushes.push([x+width*((i+.5)/count-.5),0,z+.04*Math.sin(i*3.7),
        .84,.74+.06*Math.sin(i*4),.84,ash[i%2],i*2.4]);
    }
  }
  return { groups:[...groups.values()], bushes, roots };
}
