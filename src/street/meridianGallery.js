import { BufferGeometry, Float32BufferAttribute } from 'three';
import { earthDiameterKm, moonDiameterKm } from './missionScale.js';
import { exhibits } from './stationWalk.js';

// Both spheres have one physical scale. Only their separation is arbitrary.
export const exhibitKmPerMetre=10000;
export const globes=exhibits.map(([x,z],i)=>{
  const km=i?moonDiameterKm:earthDiameterKm;
  return {x,z,km,radius:km/(2*exhibitKmPerMetre),name:i?'Moon':'Earth'};
});

// The atlas is two rows of four panels. Flip the winding on the second
// wall so both rows read from left to right when viewed from the aisle.
export function galleryPanels() {
  const points=[],uv=[],indices=[];
  for (let i=0;i<8;i++) {
    const side=i<4 ? -1 : 1, bay=i%4, z=(bay-1.5)*4.5;
    const x=side*4.402, l=z-side*1.817, r=z+side*1.817;
    const u=bay/4,v=side>0 ? 0 : .5;
    points.push(x,.89,l,x,.89,r,x,2.69,r,x,2.69,l);
    uv.push(u+.001,v+.004,u+.249,v+.004,u+.249,v+.496,u+.001,v+.496);
    indices.push(i*4,i*4+1,i*4+2,i*4+2,i*4+3,i*4);
  }
  const panels=new BufferGeometry();
  panels.setAttribute('position',new Float32BufferAttribute(points,3));
  panels.setAttribute('uv',new Float32BufferAttribute(uv,2));
  panels.setIndex(indices);
  return panels;
}
