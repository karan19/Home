import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat } from 'three';
import { cabana, forkZ, loungers, palms, pathLights, signpost } from './islandGarden.js';
import { houseSite } from './islandLayout.js';
import { back, front, halfWidth } from './beachPlan.js';
import { curtainGeometry } from './textiles.js';

const [cx,cz,cw,cd]=cabana,[lx,lz]=loungers;
const side=40;
export const beachUV=(x,z)=>[.5+x/side,.5+z/side];

// Small objects would need a very dense sand mesh to shade their feet.
// Bake the fixed ground contacts into a single, one-channel AO map.
// The top-left texel stays white for the other parts of the island mesh.
export function sandContacts(n=768) {
  const values=new Uint8Array(n*n).fill(255),unit=side/n;
  function foot(x,z,w,d,r,weight) {
    const u=x/unit+n/2,v=z/unit+n/2,a=(w+2*r)/unit,b=(d+2*r)/unit;
    const i0=Math.max(0,Math.floor(u-a)),i1=Math.min(n,Math.ceil(u+a));
    const j0=Math.max(0,Math.floor(v-b)),j1=Math.min(n,Math.ceil(v+b));
    for(let j=j0;j<j1;j++) for(let i=i0;i<i1;i++) {
      const dx=Math.max(0,Math.abs((i+.5-u)*unit)-w),dz=Math.max(0,Math.abs((j+.5-v)*unit)-d);
      values[j*n+i]=Math.round(values[j*n+i]*(1-weight*Math.exp(-2.75*(dx*dx+dz*dz)/(r*r))));
    }
  }
  const {x,z,scale}=houseSite;
  const base=(front+back)*.5,depth=(back-front)*.5;
  foot(x,z+scale*base,halfWidth*scale,depth*scale,.98,.45);
  foot(x,z+scale*base,(halfWidth-.095)*scale,(depth-.09)*scale,.37,.72);
  foot(x,z+scale*(front-.48),2.14*scale,.48*scale,.238,.87);
  foot(cx,cz,cw,cd,.51,.73);
  foot(cx,cz,cw,cd,1.37,.21);
  for(const [px,pz] of palms) foot(px,pz,.11,.11,.48,.77);
  for(const [px,pz] of [...pathLights,signpost]) {
    foot(px,pz,.067,.067,.26,.81);
    foot(px,pz,.123,.123,.56,.16);
  }
  for(const s of [-1,1]) {
    const px=lx+s*1.02;
    foot(px,lz,.38,.91,.55,.68);
    for(const dx of [-.36,.36]) for(const dz of [-.78,.56])
      foot(px+dx,lz+dz,.033,.033,.18,.74);
  }
  foot(lx,lz+.04,.11,.11,.39,.68);
  foot(x,(forkZ+z+scale*(front-.96))*.5,.83,(z+scale*(front-.96)-forkZ)*.5,.074,.46);
  foot(x*.5,forkZ,.83-x*.5,.83,.074,.46);
  foot(0,(forkZ-10)*.5,.83,(forkZ+10)*.5,.074,.46);
  const map=new DataTexture(values,n,n,RedFormat);
  map.generateMipmaps=true;
  map.minFilter=LinearMipmapLinearFilter;
  map.magFilter=LinearFilter;
  map.needsUpdate=true;
  return map;
}

// Courses of bundled palm fibre. The lighter outer ends overlap the next
// course, with a darker underside and a fringe at the perimeter.
export function thatch(vertex,quad) {
  let seed=798;
  const random=()=>(seed=48271*seed%2147483647)/2147483647;
  const shades=['#9c774e','#a58057','#b18c5d','#b49468','#96744d','#ba995f','#9c7d56'];
  for(let side=0;side<4;side++) {
    const a=side*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
    function layer(j,t,h,tone,value) {
      const d=2.38*t,x=(j*2-1)*d;
      return vertex(cx+c*x+s*d,4.74-1.48*t+h,cz-s*x+c*d,tone,value);
    }
    quad(layer(0,0,-.045,'#715335',.87),layer(0,1,-.045,'#604731',.91),
      layer(1,0,-.045,'#715335',.87),layer(1,1,-.045,'#604731',.91));
    for(let row=0;row<7;row++) {
      const end=(row+1)/7,begin=Math.max(.002,end-.17),count=29+row*21;
      for(let i=0;i<count;i++) {
        const tone=shades[Math.floor(shades.length*random())];
        const t=end+.03*(random()-.23);
        const h=.028+.026*random(),drop=row===6?.083+.066*random():.035+.036*random();
        const u0=i/count,u1=(i+1.034)/count;
        const left=layer(u0,t,h,tone,.85),right=layer(u1,t,h-.009,tone,1.046);
        quad(layer(u0,begin,-.025,tone,.52),left,layer(u1,begin,-.033,tone,.62),right);
        quad(left,layer(u0,t+.01,h-drop,tone,.62),right,layer(u1,t+.008,h-drop-.01,tone,.74));
        if(row===6) {
          const v=u0+random()*.45/count;
          const tip=t+.025*random(),u=v+.28/count;
          quad(layer(v,t,.024,tone,.68),layer(v,tip,-drop-.045,tone,.75),
            layer(u,t,.026,tone,.83),layer(u,tip,-drop-.038,tone,1.061));
        }
      }
    }
  }
}

// Gather pleats around the centre tie, leaving a little drape at the hem.
export function gatheredLinen() {
  const shape=curtainGeometry(),p=shape.attributes.position;
  for(let i=0;i<p.count;i++) {
    const t=p.getY(i),scale=1-.818*Math.exp(-57*(t-.446)**2);
    p.setX(i,p.getX(i)*(.43+.57*scale)+.044*Math.sin(2*Math.PI*t));
    p.setZ(i,p.getZ(i)*scale);
  }
  shape.computeVertexNormals();
  return shape;
}
