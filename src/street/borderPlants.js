import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { lawnY } from '../config/outsideCoordinates.js';

export const beds=[[-3.351,3.966],[3.412,3.468]];
const hedges=['#265032','#497038','#65793e','#576e38','#7f9045'];
const rushes=['#9c9d4a','#7d963c','#5c7b39','#7d8f49'];
const flowers=['#e4d9b4','#eee8c6','#aaa1c3','#978ab0'];

// One seeded batch of leaf ribbons. Old foliage arches away from the
// crown while the tight centre leaves point up towards the daylight.
export function foliage(populate) {
  let seed=8191;
  const pts=[],colors=[],indices=[],color=new Color();
  const random=()=>(seed=seed*48271%2147483647)/2147483647;
  function point(x,y,z,light) {
    pts.push(x,y,z);
    colors.push(color.r*light,color.g*light,color.b*light);
    return pts.length/3-1;
  }
  function crown(x,y,z,height,spread,width,count,palette,form=0) {
    const twist=random()*6.28;
    for(let k=0;k<count;k++) {
      const a=k*2.4+twist+random()*.24,age=(k+1)/count;
      const c=Math.cos(a),s=Math.sin(a),length=spread*(.21+age)*(.79+random()*.28);
      const rise=height*(1.12-age*.39)*(.72+random()*.31);
      color.set(palette[Math.floor(random()*palette.length)]);
      const n=form===2?8:4;
      const tilt=.24*random()-.12;
      for(let i=0;i<=n;i++) {
        const t=i/n;
        const span=width*(.02+Math.sin(Math.PI*t**(form===1?.53:1.39))**.81);
        const d=length*(.21*t+.79*t**1.68);
        const px=x+c*d,py=y+rise*t*(1.32-.49*age*t*t),pz=z+s*d;
        const tone=.255+t*.787;
        const m=point(px-s*span,py+tilt*span,pz+c*span,tone*.87);
        point(px,py+.24*span,pz,tone*1.18);
        point(px+s*span,py-tilt*span,pz-c*span,tone);
        if(i) indices.push(m-3,m,m-2,m,m+1,m-2,m-2,m+1,m-1,m+1,m+2,m-1);
      }
    }
  }
  function bloom(x,y,z,h) {
    const a=random()*6.28,c=Math.cos(a),s=Math.sin(a);
    const dx=.059*s,dz=.059*c;
    color.set('#6e763a');
    const k=point(x-.003,y,z-.003,.45);
    point(x+.003,y,z+.003,.45);
    point(x+dx-.003,y+h,z+dz-.003,1);
    point(x+dx+.003,y+h,z+dz+.003,1);
    indices.push(k,k+1,k+2,k+2,k+1,k+3);
    color.set(flowers[Math.floor(random()*flowers.length)]);
    for(let i=0;i<6;i++) {
      const u=i*2.4,t=1-i*.031,rad=.007+.008*i/6;
      const px=x+dx*t+Math.sin(u)*.012,py=y+h*t,pz=z+dz*t+Math.cos(u)*.012;
      const m=point(px-rad,py,pz,1);
      point(px+rad,py,pz,.76);point(px,py+.019,pz,1.05);point(px,py-.006,pz+rad,.42);
      indices.push(m,m+1,m+2,m,m+3,m+2,m+2,m+1,m+3);
    }
  }
  populate(crown,bloom,random);
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(pts,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function borderPlants() {
  return foliage((crown,bloom,rnd)=>{
    const y=lawnY+.065;
    for(const [x,w] of beds) {
      const n=Math.floor(w*4.5);
      for(let j=0;j<n;j++) {
        const u=x-w/2+(j+.5)*w/n;
        const size=.69+.33*rnd();
        if(j%3===1) crown(u,y,4.397,.46*size,.193,.012,31,rushes,1);
        else crown(u,y,4.411,.388*size,.198,.048,21,hedges);
        crown(u+.041,y,4.655,.214*size,.149,.022,15,j%2?hedges:rushes,j%2);
        if(j%4===0) for(let i=0;i<7;i++) bloom(u-.092+rnd()*.184,y,4.531+rnd()*.166,.26+rnd()*.137);
      }
    }
  });
}

export function gymPlants() {
  return foliage(crown=>{
    for(const s of [-1,1]) for(const [x,z] of [[.965,-8.45],[5.95,-.54]]) {
      crown(x*s,.44,z,.697,.287,.062,28,['#336145','#41834e','#366e44','#608351'],2);
      crown(x*s,.44,z,.392,.269,.061,14,hedges,2);
    }
  });
}

// Pair of clipped bay trees for the two ends of the café terrace.
// The branch forks, folded leaves and turned terracotta pots all share
// one indexed mesh and the table contact map.
export function bayTrees(pots) {
  let seed=211;
  const random=()=>(seed=seed*48271%2147483647)/2147483647;
  const pts=[],colors=[],indices=[],tone=new Color();
  function point(x,y,z,light) {
    pts.push(x,y,z);
    colors.push(tone.r*light,tone.g*light,tone.b*light);
    return pts.length/3-1;
  }
  function loft(points,n) {
    for(const [j,[x,y,z,r,c]] of points.entries()) {
      tone.set(c);
      const start=pts.length/3;
      for(let i=0;i<n;i++) {
        const a=i*2*Math.PI/n;
        const u=point(x+Math.cos(a)*r,y,z+Math.sin(a)*r,.94+.119*random());
        const v=start+(i+1)%n;
        if(j) indices.push(u-n,u,v-n,v-n,u,v);
      }
    }
  }
  const foliage=['#677646','#677b47','#404f29','#3f572e','#385836','#667946','#889257'];
  for(const [x,z] of pots) {
    const clay='#ae6445',edge='#b77653',base='#653e28',wood='#5f4b37';
    loft([[.017,.167,base],[.041,.185,clay],[.055,.193,edge],[.072,.187,base],
      [.091,.196,clay],[.345,.241,clay],[.352,.251,edge],[.367,.253,clay],
      [.374,.245,base],[.406,.253,clay],[.415,.271,edge],[.43,.278,clay],
      [.483,.278,edge],[.496,.269,'#c78d68'],[.498,.244,edge],[.477,.238,base],
      [.45,.232,base],[.455,0,'#342b23']].map(([y,r,c])=>[x,y,z,r,c]),32);
    const lean=random()*.079-.04;
    loft([[x,.45,z,.058,'#483528'],[x-.017,.557,z+.012,.039,wood],[x+lean,.96,z,.026,wood],
      [x,1.27,z-.025,.021,wood],[x,1.65,z,.006,wood]],9);
    for(let i=0;i<24;i++) {
      const turn=i*2.4,level=i/24;
      const r=.27*Math.sin(Math.PI*(.17+.83*level))**.66;
      const px=x+Math.cos(turn)*r,pz=z+Math.sin(turn)*r;
      const py=1.115+.627*level+.026*random();
      loft([[x+lean*(1-level),.854+level*.613,z,.014,wood],
        [px,py,pz,.004,'#776452']],5);
      for(let j=0;j<33;j++) {
        const a=j*2.4+turn,cs=Math.cos(a),sn=Math.sin(a);
        const radial=random()*.127;
        const ox=px+radial*cs,oy=py+(random()-.5)*.243,oz=pz+radial*sn;
        const len=.068+random()*.067,width=.012+random()*.017;
        const dy=(random()-.31)*.118;
        const shadow=.54+level*.26+radial*1.35;
        tone.set(foliage[Math.floor(random()*foliage.length)]);
        const k=point(ox,oy,oz,.51*shadow);
        point(ox+cs*len*.45-sn*width,oy+.5*dy,oz+sn*len*.45+cs*width,shadow);
        point(ox+cs*len*.52,oy+.51*dy+.014,oz+sn*len*.52,shadow*1.19);
        point(ox+cs*len*.45+sn*width,oy+.44*dy,oz+sn*len*.45-cs*width,shadow*.94);
        point(ox+cs*len,oy+dy,oz+sn*len,1.1*shadow);
        indices.push(k,k+1,k+2,k,k+2,k+3,k+2,k+1,k+4,k+3,k+2,k+4);
      }
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(pts,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
