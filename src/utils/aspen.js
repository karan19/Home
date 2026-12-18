import data from '../config/aspen.json' with {type:'json'};
import {seeded} from '../components/outside/streets.js';
import {OUTSIDE} from '../config/outsideCoordinates.js';

export const aspen=typeof window!=='undefined' && new URLSearchParams(window.location.search).get('neighborhood')==='aspen';
export const {paths,homes,peaks}=data;
export function height(x,z){
  const u=x/10+40,v=z/10+40,i=Math.floor(u),j=Math.floor(v),k=i+81*j;
  const row=n=>data.heights[n]*(1-u+i)+data.heights[n+1]*(u-i);
  // Blend in the existing garden's flat foundation.
  const t=Math.min(1,Math.max(0,(Math.max(Math.abs(x),Math.abs(z))-11)/13));
  return -.25+t*t*(3-2*t)*(row(k)*(1-v+j)+row(k+81)*(v-j));
}
export function inside(x,z,ring){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) hit=!hit;
  }
  return hit;
}
const byCell=new Map();
const key=(x,z)=>Math.floor(x/10)+100*Math.floor(z/10);
for(const [,rings] of homes){
  const xs=rings[0].map(p=>p[0]),zs=rings[0].map(p=>p[1]);
  for(let x=Math.min(...xs)-1;x<=Math.max(...xs)+11;x+=10)
    for(let z=Math.min(...zs)-1;z<=Math.max(...zs)+11;z+=10){
      const id=key(x,z);
      if(!byCell.has(id)) byCell.set(id,[]);
      byCell.get(id).push(rings);
    }
}
function occupied(x,z){
  return byCell.get(key(x,z))?.some(rings=>inside(x,z,rings[0])&&!rings.slice(1).some(h=>inside(x,z,h)));
}
export const width=name=>name==='ALLEY'?3.6:name.includes('MAIN')?13:8;
const segments=paths.flatMap(([name,line])=>line.slice(1).map(([c,d],i)=>{
  const [a,b]=line[i],dx=c-a,dz=d-b;
  return {a,b,dx,dz,w:width(name)/2};
}));
const random=seeded(103);
export const aspens=[],pines=[];
export const signs=[[-58.6,9.5,'W BLEEKER ST','N 5TH ST'],[47.7,9.5,'W BLEEKER ST','N 4TH ST'],[47.5,-80.3,'W HALLAM ST','N 4TH ST'],[45,101,'W MAIN ST','N 4TH ST']];
function plant(x,z,deciduous){
  if(signs.some(([a,b])=>Math.hypot(a-x,b-z)<4))return;
  if(x>197&&x<212&&z>89&&z<100)return;
  if(Math.max(Math.abs(x),Math.abs(z))<12 || occupied(x,z)) return;
  if(segments.some(({a,b,dx,dz,w})=>{
    const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
    return (x-a-t*dx)**2+(z-b-t*dz)**2<(w+2.5)**2;
  })) return;
  const h=7+random()*9;
  const tree={x,z,y:height(x,z)-.15,w:h*.83,d:h*.83,h,yaw:random()*6,color:random()>.5?'#8eb198':'#b4c699'};
  (deciduous?aspens:pines).push(tree);
}
for(const [name,line] of paths){
  if(name==='ALLEY') continue;
  const [x,z]=line[0],[u,v]=line.at(-1),l=Math.hypot(u-x,v-z);
  for(let t=10;t<l-7;t+=12+random()*5) for(const s of [-7,7]){
    const a=x+((u-x)*t-(v-z)*s)/l,b=z+((v-z)*t+(u-x)*s)/l;
    plant(a,b,Math.hypot(a,b)<100 && random()>.38);
  }
}
for(let i=0;i<670;i++) plant(random()*510-255,random()*510-255,false);

const obstacles=[...aspens,...pines].map(t=>[t.x,t.z,.42]).concat(signs.map(([x,z])=>[x,z,.3]),OUTSIDE.yard.lamps.map(([x,z])=>[x,z,.28]));
export function aspenSurface(x,z){
  if(x < -180 || x>224 || Math.abs(z)>180 || obstacles.some(([a,b,r])=>(a-x)**2+(b-z)**2<r*r)) return null;
  for(const d of [-.2,.2]) for(const e of [-.2,.2]) if(occupied(x+d,z+e)) return null;
  return height(x,z);
}
export const aspenStops=[
  ['West Bleeker',0,10,-1.76],['North 4th',41,10,-1.84],['West Hallam',40,-79,-1.69],['West Main',34,102,-1.61],
  ['501 W Bleeker',36,18,Math.PI-.21,.015],['Mesa Store',32,118,-.34,.15],['Smith-Elisha House',198,107,-.35,.16]
].map(([name,x,z,yaw,pitch=.045])=>({name,x,z,yaw,y:height(x,z),pitch}));
