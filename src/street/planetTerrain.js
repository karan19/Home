import { Box3, BufferGeometry, Float32BufferAttribute, Frustum, Matrix4, Vector3 } from 'three';
import { midX, midZ, lapLength, pole, radius, surface, coastAt, longitude, streetFrame } from './planet.js';
import { streetSurface, walkingRadius, waterEdge } from './streetScale.js';
import { fitFootings } from './buildingLots.js';
import { planting } from './planting.js';
import { island, islandRadius, launchIsland, launchRadius, stretch } from './islandLayout.js';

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
  // Tint shallow water in the same local metres as each island mesh.
  // Near the pole a degree of longitude is much narrower than at the street.
  const reefs=[island,launchIsland].map(site=>({site,inverse:streetFrame(site.x,site.z).invert()}));
  const sampleReef=new Vector3();
  function reefDistance(x,z) {
    let nearest=Infinity;
    for (const {site,inverse} of reefs) {
      if (street) sampleReef.set(longitude(x-site.x+midX),0,z-site.z);
      else sampleReef.copy(p).applyMatrix4(inverse);
      const {x:u,y:v,z:w}=sampleReef;
      const distance=site===island ? Math.hypot(u/stretch,v,w)-islandRadius : Math.hypot(u,v,w)-launchRadius;
      nearest=Math.min(nearest,distance);
    }
    return nearest;
  }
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
        const contact=fitFootings(p,x,z,street);
        positions.push(p.x,p.y,p.z);
        uv.push(repeats*u,-z/5.6);
        const pass = .055*Math.tanh(3*Math.sin(50*a+.3*Math.cos(z)));
        let shade = contact*(.94 + pass + .085*Math.sin(9*a+z*.4) + .035*Math.cos(27*a-z));
        if (!water && !beach) {
          for (const tree of shadeByColumn[(i+columns/2*(street ? 1 : 0))%columns]) {
            const d2=(tree.dx2+(z-tree.z)**2)/tree.r2;
            if (d2<1) shade *= 1-.46*(1-d2)**4;
          }
        }
        const dry = .48+.12*Math.cos(21*a+Math.sin(z))+.06*Math.sin(z*1.2);
        if (water) {
          const reef=side>0 ? reefDistance(x,z) : Infinity;
          const foam = Math.max(Math.exp(-(d-coast)*.085),.95*Math.exp(-Math.max(0,reef)*.21))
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
  if (street) {
    // Each verge runs the length of both approaches. Let the walk camera
    // select a contiguous section of each without crossing the road.
    for(const i of [0,1]) g.addGroup(i*land.length/2,land.length/2,0);
    for(const i of [0,1]) g.addGroup(land.length+i*sea.length/2,sea.length/2,1);
  } else {
    g.addGroup(0,land.length,0);
    g.addGroup(land.length,sea.length,1);
  }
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

// Exact bounds for short strips of the walking terrain. The renderer
// draws the span from the first to the last intersecting box, at the
// original density. Keep ray tests, normals and export on the whole mesh.
export function walkTerrainRanges(ground) {
  const frustum=new Frustum(), clip=new Matrix4(), point=new Vector3();
  const bands=new Map();
  for (const group of ground.groups) {
    const step=group.count/(columns*2)*16, boxes=[];
    for(let start=group.start;start<group.start+group.count;start+=step) {
      const box=new Box3();
      for(let i=start;i<start+step;i++) {
        box.expandByPoint(point.fromBufferAttribute(ground.attributes.position,ground.index.getX(i)));
      }
      boxes.push(box);
    }
    bands.set(group,{boxes,step});
  }
  return {
    onBeforeRender(_renderer,_scene,camera,geometry,_material,group) {
      const band=bands.get(group);
      if(!band) return;
      const {boxes,step}=band;
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(this.matrixWorld);
      frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth);
      let first=0,end=boxes.length;
      while(first<end && !frustum.intersectsBox(boxes[first])) first++;
      while(end>first && !frustum.intersectsBox(boxes[end-1])) end--;
      geometry.setDrawRange(group.start+first*step,(end-first)*step);
    },
    onAfterRender() { ground.setDrawRange(0,Infinity); },
  };
}
