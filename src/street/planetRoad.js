import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { streetCrossings as crossings } from './addresses.js';
import { road } from './plan.js';
import { lantern } from './streetFurniture.js';
import { parkingLines, streetVehicles } from './parkedCars.js';
import { crossingHeight } from './roadGeometry.js';
import { extent, streetArc } from './streetScale.js';
import { lapLength, midX, midZ, roadFrame } from './planet.js';

const start = midX - lapLength/2, end = start + lapLength;
const slabs = Math.round(lapLength);
const repeats = Math.round(lapLength/14);
const { near, far } = road;

// Shared ramp corners keep curbs and asphalt flush. The large walking
// radius needs fewer segments per metre than the more curved map.
function stations(street) {
  const cuts = new Set([start,end]);
  const segments=Math.ceil(lapLength/(street ? 1.75 : .75));
  const step = lapLength/segments;
  for (let i=1; i<segments; i++) cuts.add(start+i*step);
  for (const x of crossings) for (const d of [-2.21,-1.855,-1.5,0,1.5,1.855,2.21]) cuts.add(x+d);
  return [...cuts].sort((a,b)=>a-b);
}

// Sweep a cross section along the arc. Each material gets one indexed mesh,
// including disconnected surfaces such as all the paint on the entire loop.
function ribbons(street,sidewalk=false) {
  const positions = [], colors = [], uvs = [], indices = [], postOffsets=[];
  const seams = [];
  const sample = street ? streetArc : roadFrame;
  function add(xs, section, reverse=false) {
    for (const shift of street ? [-lapLength,0,lapLength] : [0]) {
      if (xs[0]+shift>midX+extent || xs.at(-1)+shift<midX-extent) continue;
      sweep(xs,section,reverse,shift);
    }
  }
  function sweep(xs,section,reverse,shift) {
    const first = positions.length/3;
    for (const x of xs) {
      if (Math.abs(x+shift-midX)>extent) continue;
      const at = !street && x===end ? start : x+shift;
      const row = positions.length/3;
      section(x,(z,y,u,v,r,g,b)=>{
        const p=sample(at,z,y);
        positions.push(p.x,p.y,p.z);
        uvs.push(u,v);
        colors.push(r,g,b);
        // Preserve unwrapped distances through each slab, even at the seam.
        if (sidewalk) {
          const row=z<midZ ? 0 : 1;
          postOffsets.push(x-lantern.offset-row*lantern.interval,z-lantern.rows[row]);
        }
      });
      if (row===first) continue;
      const count = positions.length/3-row;
      for (let i=row; i<row+count-1; i++) {
        const j = i-count;
        if (reverse) indices.push(j,i,j+1, j+1,i,i+1);
        else indices.push(j,j+1,i, j+1,i+1,i);
      }
      if (!street && x===end && xs[0]===start) seams.push([first,row,count]);
    }
  }
  function finish() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new Float32BufferAttribute(uvs,2));
    geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
    if (sidewalk) geometry.setAttribute('postOffset',new Float32BufferAttribute(postOffsets,2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    // The UV wrap needs separate vertices, but lighting should be continuous.
    const {normal} = geometry.attributes;
    for (const [a,b,count] of seams) for (let i=0; i<count; i++) {
      const x = normal.getX(a+i)+normal.getX(b+i);
      const y = normal.getY(a+i)+normal.getY(b+i);
      const z = normal.getZ(a+i)+normal.getZ(b+i);
      const length = Math.hypot(x,y,z);
      normal.setXYZ(a+i,x/length,y/length,z/length);
      normal.copyAt(b+i,normal,a+i);
    }
    return geometry;
  }
  return {add,finish};
}

function roadway(xs,street) {
  const mesh = ribbons(street);
  mesh.add(xs,(x,point)=>{
    const u = (x-start)/lapLength, y = crossingHeight(x,crossings);
    const raised = 1+y/.105;
    // Sample under every zebra bar so the paint stays flush on the sphere.
    for (let i=0; i<=10; i++) {
      const z = i===0 ? near : i===10 ? far : near+.5+(i-1)*.75;
      const tone = .91+.052*Math.sin(2*Math.PI*24*u+z*.63)+.035*Math.cos(2*Math.PI*76*u-z*1.43);
      point(z,y,u*repeats,(far-z)/(far-near),tone+.38*raised,tone+.3*raised,tone+.2*raised);
    }
  });
  return mesh.finish();
}

function sidewalks(xs,street) {
  const mesh = ribbons(street,true);
  for (const side of [-1,1]) {
    const edge = side<0 ? near : far;
    // Separate vertical faces keep the slab edges sharp. Drop the curb lip
    // into the roadway except where a raised crossing meets it at grade.
    const lip = x=>Math.max(-.018,crossingHeight(x,crossings));
    mesh.add(xs,(x,point)=>{
      const u = (x-start)/lapLength*slabs;
      point(edge,-.12,u,0,.47,.45,.42);
      point(edge,lip(x),u,.15,.8,.78,.72);
    },side<0);
    mesh.add(xs,(x,point)=>{
      const u = (x-start)/lapLength*slabs;
      const tone = .91+.037*Math.sin(2*Math.PI*37*u/slabs+side);
      function slab(offset,y,v,shade=1) {
        const c = tone*shade;
        point(edge+side*offset,y,u,v,c,c*.95,c*.86);
      }
      slab(0,lip(x),0,.81);
      slab(.024,0,.12);
      // Narrow scored joints divide the two paving courses from the edging.
      for (const [offset,v] of [[.16,1],[1.27,2],[2.38,3]]) {
        slab(offset-.011,0,v-.012);
        slab(offset,-.003,v,.57);
        slab(offset+.011,0,v+.012);
      }
      slab(2.485,0,3.9);
      slab(2.5,-.01,4,.86);
    },side<0);
    mesh.add(xs,(x,point)=>{
      const u = (x-start)/lapLength*slabs;
      point(edge+side*2.5,-.01,u,0,.82,.8,.76);
      point(edge+side*2.5,-.12,u,.12,.56,.53,.48);
    },side<0);
  }
  return mesh.finish();
}

function markings(xs,street) {
  const mesh = ribbons(street);
  function stripe(x,y,z,w,h,d,tint='#f7f5e9') {
    const {r,g,b} = new Color(tint);
    const a = x-w/2, end = x+w/2;
    const cuts = [a,...xs.filter(t=>t>a && t<end),end];
    mesh.add(cuts,(t,point)=>{
      // The long parking ticks need intermediate vertices across the slope.
      const n=d>.7 ? 4 : d>.3 ? 2 : 1;
      for (let i=0;i<=n;i++) {
        const edge=z+d*(i/n-.5);
        point(edge,y+h/2,t/1.85,-edge/1.85,r,g,b);
      }
    });
  }
  const count = Math.round(lapLength/2.8);
  for (let i=0; i<count; i++) {
    const x = start+(i+.5)*lapLength/count;
    if (crossings.every(at=>Math.abs(x-at)>2.21+.725)) stripe(x,-.099,midZ,1.45,.012,.092);
  }
  for (const x of crossings) for (let i=0; i<9; i++) stripe(x,.008,near+.5+i*.75,2.58,.015,.39);
  parkingLines(stripe,streetVehicles);
  return mesh.finish();
}

export function planetRoadGeometry(street=false) {
  const xs = stations(street);
  return {asphalt:roadway(xs,street),concrete:sidewalks(xs,street),paint:markings(xs,street)};
}
