import { BoxGeometry, Color, CylinderGeometry, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { crossings, road } from './plan.js';
import { parkingLines } from './parkedCars.js';

const { left, right, near, far } = road;
const mid = (near+far)/2;
const width = right-left;
const halfCrossing = 1.5, ramp = .71, drop = .105;

export function crossingHeight(x,locations=crossings) {
  const distance = Math.min(...locations.map(at=>Math.abs(x-at)));
  return -drop*Math.min(1,Math.max(0,(distance-halfCrossing)/ramp));
}

// One continuous surface including the raised crossings. Insert both ends of
// every ramp in the mesh so the wheel and walking heights stay exact.
export function asphaltGeometry() {
  const stations = new Set([left,right]);
  for(let x=left+1; x<right; x++) stations.add(x);
  for(const at of crossings) for(const sign of [-1,1]) {
    stations.add(at+sign*halfCrossing);
    stations.add(at+sign*(halfCrossing+ramp));
  }
  const xs=[...stations].sort((a,b)=>a-b);
  const base = new BoxGeometry(width,.25,far-near,xs.length-1,1,14);
  const { position,uv } = base.attributes;
  const colors = [];
  for (let i=0; i<position.count; i++) {
    const x = xs[Math.round((position.getX(i)/width+.5)*(xs.length-1))];
    const z = mid+position.getZ(i);
    const y = crossingHeight(x);
    const raised = 1+y/drop;
    position.setXYZ(i,x,position.getY(i)>0 ? y : -.355,z);
    uv.setXY(i,x/14,(far-z)/7);
    const mottling = .91+.052*Math.sin(x*.77+z*.63)+.035*Math.cos(x*2.45-z*1.43);
    colors.push(mottling+.38*raised,mottling+.3*raised,mottling+.2*raised);
  }
  base.setAttribute('color',new Float32BufferAttribute(colors,3));
  base.computeVertexNormals();
  return base;
}

// Shared UV scale on everything from narrow parking ticks to broad zebra
// bars keeps the size of the paint chips consistent.
export function paintGeometry() {
  const pieces = [];
  function stripe(x,y,z,w,h,d,tint='#f7f5e9') {
    const part = new BoxGeometry(w,h,d).translate(x,y,z);
    const { position,uv } = part.attributes;
    const color = new Color(tint), colors = [];
    for(let i=0; i<position.count; i++) {
      uv.setXY(i,position.getX(i)/1.85,-position.getZ(i)/1.85);
      colors.push(color.r,color.g,color.b);
    }
    part.setAttribute('color',new Float32BufferAttribute(colors,3));
    pieces.push(part);
  }
  for(let x=left+1.5;x<right;x+=2.8) {
    if (crossings.every(at=>Math.abs(x-at)>halfCrossing+ramp+.725)) stripe(x,-.099,mid,1.45,.012,.092);
  }
  for(const x of crossings) {
    for(let i=0;i<9;i++) stripe(x,.008,near+.5+i*.75,2.58,.015,.39);
  }
  parkingLines(stripe);
  return mergeGeometries(pieces);
}

export function sidewalkSlabs() {
  const slabs=[];
  for (const z of [near-1.25,far+1.25]) {
    for(let i=0;i<width;i++) {
      const x=left+i+.5;
      for(const side of [-1,1]) {
        // Keep a small palette when the exporter expands the instances.
        const tone = .91+.023*Math.round(2*Math.sin(8.5*x+side*z));
        slabs.push([x,-.035,z+side*.57,.985,.07,1.12,new Color(tone,tone*.95,tone*.86),i%2*Math.PI]);
        slabs.push([x,-.05,z+side*1.2,.991,.117,.1,'#e2ded4']);
      }
    }
  }
  return slabs;
}

// Bake one strip of tactile paving, then reuse it at the four curb cuts.
export function tactileStrip() {
  const parts = [new BoxGeometry(2.55,.022,.32)];
  const stud = new CylinderGeometry(.012,.019,.007,8);
  for (let i=-17;i<=17;i++) for (let j=0;j<4;j++) {
    parts.push(stud.clone().translate(i*.072,.0145,(j-1.5)*.075));
  }
  return mergeGeometries(parts);
}
