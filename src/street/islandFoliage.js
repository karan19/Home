import { BufferGeometry, Float32BufferAttribute } from 'three';
import { palms } from './islandGarden.js';

const tau=2*Math.PI;
const foliage=['#37582e','#527336','#4c6d28','#78883a','#345b2e','#617537'];

// Ring scars along the leaning trunk, a tapered rachis down the centre
// of each leaf, and folded pairs of leaflets hanging from it. The older
// outer fronds droop farther and have some dry tips.
export function drawPalms(vertex,quad) {
  let seed=817;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for (const [x,z,h,dx,dz] of palms) {
    const rings=Math.round(h*6.8), sides=14;
    const turn=random()*tau, breeze=.065+.15*random();
    let last;
    for(let i=0;i<=rings;i++) {
      const age=i/rings;
      const tone=['#876b51','#867057','#705841','#88745b'][i%4];
      for(const [offset,bulge,shade] of [[0,0,.66],[.23,.009,1],[.9,.004,.94]]) {
        if(i===rings && offset) break;
        const t=(i+offset)/rings,lean=t*(1.76-.76*t);
        const radius=.099+.066*(1-t)**2+.113*(1-t)**33+.063*t**19+bulge;
        const row=[];
        for(let j=0;j<sides;j++) {
          const a=tau*j/sides+.019*Math.sin(7*t);
          const r=radius*(1+.035*Math.cos(3*a+turn)+.019*Math.sin(a*8+6*t));
          row.push(vertex(x+dx*lean+r*Math.cos(a),.31+(h-.31)*t+.012*Math.sin(a*2+age*7),
            z+dz*lean+r*Math.sin(a),tone,shade*(.84+random()*.22)*(1-.36*t**6)));
        }
        if(last) for(let j=0;j<sides;j++) {
          const k=(j+1)%sides;
          quad(last[j],row[j],last[k],row[k]);
        }
        last=row;
      }
    }
    const count=15+Math.floor(random()*4);
    for(let f=0;f<count;f++) {
      const v=f/(count-1),angle=turn+2.39996*f+.24*random();
      const c=Math.cos(angle),s=Math.sin(angle);
      const length=(1.88+.089*h+random()*.52)*(1-.63*v**4);
      const rise=1.13+v*2.47+.34*random();
      const bend=2.65-.97*v+.42*random();
      const sweep=.51*(random()-.5);
      const origin=h-.22+.33*v;
      const color=f<2 ? ['#867239','#707734'][f] : foliage[(f*3+Math.floor(random()*5))%foliage.length];
      const along=t=>length*t*(1.23-.23*t);
      const high=t=>origin+t*(rise-t*bend);
      function leafPoint(d,y,w,t,tone,shade) {
        const b=w+sweep*t*t;
        return vertex(x+dx+d*c-b*s+breeze*t*t,y,z+dz+d*s+b*c,tone,shade);
      }
      const n=21;
      let before;
      for(let j=0;j<=n;j++) {
        const t=j/n, r=.031*(1-.92*t);
        const row=[-1,1].map(side=>leafPoint(along(t),high(t),r*side,t,'#9b914c',.38+.5*t));
        if(j) quad(before[0],before[1],row[0],row[1]);
        before=row;
      }
      for(const side of [-1,1]) for(let j=2;j<n;j++) {
        const t=(j+.29*random())/n;
        const width=(.039+.018*random())*(1-.65*t**3);
        const span=(.335+.195*random())*Math.sin(t*Math.PI)**.68;
        const reach=.19+.13*random()+.16*t, pitch=(rise-2*t*bend)/(length*(1.23-.46*t));
        const fall=(.19+.49*random())*Math.sin(t*Math.PI)**.49*(1.19-.37*v);
        const shade=(.63+.47*random())*(.6+.35*t+.17*v);
        const dry=(f<5 && random()<.24);
        let previous;
        for(let k=0;k<=4;k++) {
          const u=k/4;
          const d=along(t)+reach*u;
          const y=high(t)+pitch*reach*u*.69+.042*Math.sin(Math.PI*u)-fall*u**1.7;
          const offset=side*span*u*(1.34-.34*u);
          const edge=width*(1-.968*u**2);
          const row=[];
          for(let b=-1;b<=1;b++) {
            row.push(leafPoint(d+edge*b,y+(b?-.011:.006)*(1-u)+b*edge*(pitch-.28*u*side),
              offset-side*b*edge*.36,t+u*.136,dry && k===4?'#a98b43':color,
              shade*(b<0?.72:b>0?.87:1.1)));
          }
          if(previous) for(let b=0;b<2;b++) quad(previous[b],previous[b+1],row[b],row[b+1]);
          previous=row;
        }
      }
    }
    // Ground-level rosettes break up the join between roots and sand.
    for(let j=0;j<29;j++) {
      const a=turn+j*2.4, r=.33+.53*random(), h=.19+random()*.43;
      const color=foliage[j%foliage.length];
      let before;
      for(let k=0;k<=5;k++) {
        const t=k/5, width=(.043+.019*Math.cos(j))*(1-.976*t**3);
        const d=.095+r*t;
        const row=[-1,0,1].map(b=>vertex(x+d*Math.cos(a)-b*width*Math.sin(a),
          .358+h*(1.86-t*1.27)*t+(b?0:.021*(1-t)),z+d*Math.sin(a)+b*width*Math.cos(a),
          color,(.39+.69*t)*(b?.9:1.12)));
        if(before) for(let b=0;b<2;b++) quad(before[b],before[b+1],row[b],row[b+1]);
        before=row;
      }
    }
  }
}

// A single folded blade with a raised vein, used in the veranda planters
// and at smaller scales in the handmade vases.
export function bladeGeometry() {
  const positions=[],colors=[],indices=[];
  for(let j=0;j<=10;j++) {
    const t=j/10, r=.003+Math.sin(Math.PI*t**.91)**.69;
    for(let k=-2;k<=2;k++) {
      positions.push(k*r*.5,t,.88*t*t+.012*r*(2-Math.abs(k)));
      const shade=(.38+.74*t)*(k===0?1.12:k<0?.81:.95);
      colors.push(shade,shade,shade);
      if(j && k>-2) {
        const i=positions.length/3-1;
        indices.push(i-6,i-5,i,i-6,i,i-1);
      }
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
