import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { midX, midZ, lapLength, pole, radius, surface, coastAt, longitude } from './planet.js';
import { streetSurface, walkingRadius, waterEdge } from './streetScale.js';
import { fitFootings } from './buildingLots.js';
import { planting } from './planting.js';
import { island, islandRadius, stretch } from './islandLayout.js';

const tau = Math.PI*2;
const mix = (a,b,t)=>a+(b-a)*t;
const fields = 40, ocean = 28;
const columns = 416;
const repeats = Math.round(lapLength/5.6);

// Sample both sides of the equator with a shared coastline. The two poles
// close the globe. Texture coordinates span whole repeats across the seam.
export function landscapeGeometry(street=false) {
  const sample=street ? streetSurface : surface;
  const edge=street ? waterEdge : pole;
  const count=street ? columns*2 : columns;
  const land = [], sea = [], positions=[], color=[], uv=[];
  // Bake contact shade into the grass, including the far side beyond the
  // shadow map. Each sample only visits trees near its longitude.
  const roots = planting(true).roots;
  const shadeByColumn = Array.from({length:columns+1},(_,i)=>{
    const x = midX+(i/columns-.5)*lapLength;
    const nearby = [];
    for (const [tx,,z,,height] of roots) {
      const dx=longitude(tx-x+midX), radius=.6*height;
      if (Math.abs(dx)<radius) nearby.push({z,dx2:dx*dx,r2:radius*radius});
    }
    return nearby;
  });
  const p = new Vector3(), normal=new Vector3();
  const center = new Vector3(midX,street ? -walkingRadius : -radius,midZ);
  for (const side of [-1,1]) {
    const start = positions.length/3;
    for (let i=0;i<=count;i++) {
      const u=(i-count/2)/columns+.5;
      const a = u*tau, x = midX + (u-.5)*lapLength;
      const coast = coastAt(x,side);
      for(let j=0;j<=fields+ocean;j++) {
        const beach = j===fields;
        const water = j>fields;
        const d = water ? mix(coast,edge,((j-fields)/ocean)**(street ? 1.55 : 1))
          : beach ? coast : mix(5.94,coast-.65,j/(fields-1));
        const z = midZ + side*d;
        sample(x,z,p);
        // Tuck the grass under the curb even on the underside of the globe.
        if (d<7) p.addScaledVector(normal.subVectors(p,center).normalize(),-.025);
        fitFootings(p,x,z,street);
        positions.push(p.x,p.y,p.z);
        uv.push(repeats*u,-z/5.6);
        const pass = .055*Math.tanh(3*Math.sin(50*a+.3*Math.cos(z)));
        let shade = .94 + pass + .085*Math.sin(9*a+z*.4) + .035*Math.cos(27*a-z);
        if (!water && !beach) {
          for (const tree of shadeByColumn[(i+columns/2*(street ? 1 : 0))%columns]) {
            const d2=(tree.dx2+(z-tree.z)**2)/tree.r2;
            if (d2<1) shade *= 1-.46*(1-d2)**4;
          }
        }
        const dry = .48+.12*Math.cos(21*a+Math.sin(z))+.06*Math.sin(z*1.2);
        if (water) {
          const reef=street && side>0 ? Math.hypot(longitude(x-island.x+midX)/stretch,z-island.z) : Infinity;
          const foam = Math.max(Math.exp(-(d-coast)*.085),.95*Math.exp(-Math.max(0,reef-islandRadius)*.21))
            *(.88+.12*Math.cos(28*a+z*1.5));
          color.push(.009+.047*foam,.096+.39*foam,.215+.37*foam);
        } else if (beach || j===fields-1) {
          color.push(.81,.68,.43);
        } else color.push(dry*.72*shade,.73*shade,.43*shade);

        if (i && j) {
          const end = start+i*(fields+ocean+1)+j, prev=end-fields-ocean-1;
          const target = water ? sea : land;
          const face = side>0 ? [prev-1,prev,end-1,end-1,prev,end] : [prev-1,end-1,prev,end-1,end,prev];
          target.push(...face);
        }
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setAttribute('color',new Float32BufferAttribute(color,3));
  g.setIndex([...land,...sea]);
  g.addGroup(0,land.length,0);
  g.addGroup(land.length,sea.length,1);
  g.computeVertexNormals();
  if (street) return g;
  // Weld the seam normals but keep separate UVs. Average the fan normals
  // at each pole, where one triangle of every quad collapses to a point.
  const n = g.attributes.normal, rows = fields+ocean+1;
  for (const start of [0,(columns+1)*rows]) {
    for (let j=0;j<rows;j++) {
      const l=start+j, r=l+columns*rows;
      p.fromBufferAttribute(n,l).add(new Vector3().fromBufferAttribute(n,r)).normalize();
      for (const at of [l,r]) n.setXYZ(at,p.x,p.y,p.z);
    }
    for(let i=0;i<=columns;i++) n.setXYZ(start+(i+1)*rows-1,0,0,start===0?-1:1);
  }
  return g;
}
