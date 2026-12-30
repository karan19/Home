import { BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, Vector3 } from 'three';
import { apronRadius, launchIsland, launchRim as shore, padSite, servicePanels } from './islandLayout.js';
import { radius } from './planet.js';
import { walkingRadius } from './streetScale.js';

const tau=2*Math.PI;
const {sin,cos}=Math;
const drop=(r,R)=>R-Math.sqrt(R*R-r*r);

// Bake a small height field from the same indexed triangles as the
// basalt shelf, including individual rocks. No per-step scene raycast.
const density=12, span=28*density+1, half=(span-1)/2;
let bank;
function sampleBank(geometry) {
  const grid=new Float32Array(span*span).fill(-.13);
  const p=geometry.attributes.position,ix=geometry.index;
  for(let i=0;i<ix.count;i+=3) {
    const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2);
    if (!a || !b || !c) continue;
    const x0=half+density*p.getX(a),z0=half+density*p.getZ(a);
    const dx=density*(p.getX(b)-p.getX(a)),dz=density*(p.getZ(b)-p.getZ(a));
    const ex=density*(p.getX(c)-p.getX(a)),ez=density*(p.getZ(c)-p.getZ(a));
    const det=dx*ez-dz*ex;
    if(Math.abs(det)<1e-7) continue;
    for (let x=Math.ceil(x0+Math.min(0,dx,ex));x<=x0+Math.max(0,dx,ex);x++) {
      for(let z=Math.ceil(z0+Math.min(0,dz,ez));z<=z0+Math.max(0,dz,ez);z++) {
        const u=((x-x0)*ez-(z-z0)*ex)/det,v=((z-z0)*dx-(x-x0)*dz)/det;
        if(u<0 || v<0 || u+v>1) continue;
        grid[z*span+x]=Math.max(grid[z*span+x],(1-u-v)*p.getY(a)+u*p.getY(b)+v*p.getY(c));
      }
    }
  }
  return grid;
}

export function launchFloor(x,z) {
  if (Math.hypot(x,z)<9.42 || (Math.abs(x)<=1.22 && z<=-9)) return .38;
  if (Math.hypot(x+8.5,z-5.27)<.58 || Math.hypot(x+5.9,z-8.04)<.69 ||
      Math.abs(x+2.74)<1.44 && Math.abs(z+9.94)<.38) return null;
  for (const a of servicePanels) {
    if (Math.abs(x*sin(a)+z*cos(a)-10.08)<.63 && Math.abs(x*cos(a)-z*sin(a))<.84) return null;
  }
  if (!bank) launchShore(true).dispose();
  const u=half+x*density,v=half+z*density;
  const i=Math.floor(u),j=Math.floor(v),dx=u-i,dz=v-j;
  // Average over one shoe length to smooth tiny cracks between stones.
  const row=k=>bank[k]*(1-dx)+bank[k+1]*dx;
  const at=k=>row(k)*(1-dz)+row(k+span)*dz;
  const k=j*span+i;
  return Math.max(-.05,.5*at(k)+.125*(at(k-1)+at(k+1)+at(k-span)+at(k+span)));
}
// On the little planet the water curves away by more than two metres
// under the jetty. Meet the moored boat there, keeping the walk level
// in the much larger street projection.
export const pierGrade=street=>street ? 0 :
  drop(Math.hypot(launchIsland.berthX,launchIsland.berthZ),radius)/(-launchIsland.berthZ-padSite.radius);

// The apron stays on the pad tangent. Below the turf the rock shelf
// drops to the actual waterline of the current globe or walking map.
export function launchShore(street) {
  const R=street ? walkingRadius : radius, grade=pierGrade(street);
  const positions=[],colors=[],indices=[],finishes=[],tone=new Color();
  function vertex(r,a,y,color,factor) {
    const x=r*sin(a), z=r*cos(a);
    if (z< -7.3 && Math.abs(x)<2.25) y=Math.min(y,.31+grade*(z+padSite.radius));
    positions.push(x,y,z);
    tone.set(color).multiplyScalar(factor).toArray(colors,colors.length);
    // Height above the actual waterline, including the curve of the globe.
    finishes.push(y+drop(r,R));
  }
  vertex(0,0,.38,'#81796d',1);
  // Fractured basalt, embedded along a stepped sea wall. Vary the
  // strike and fracture planes before shearing each stone down the bank.
  const rand=randomSequence(19);
  const rockNormals=[],point=new Vector3(),face=new Vector3();
  const palette=['#444f50','#777b74','#505654','#777467','#656660','#626b6c'];
  const axes=[new IcosahedronGeometry(1,1),new IcosahedronGeometry(1,0)];
  const rockStart=positions.length/3;
  for(let i=0;i<343;i++) {
    const small=i>=121, a=i<121 ? tau*(i+rand()*.96)/121 : tau*rand();
    if (cos(a)<0 && Math.abs(sin(a))<.213) continue;
    const band=shore(a)-apronRadius, fraction=small?.35+.68*rand():.58+.46*rand();
    const r=apronRadius+fraction*band,edge=drop(r,R);
    const sea=-edge;
    const base=fraction<.49 ? .31 : fraction<.71 ?
      .26-(fraction-.49)*(.14+edge*.43)/.22 :
      .12-edge*.43-(fraction-.71)*(.23+edge*.57)/.29;
    const w=small?.06+.244*rand():.29+.49*rand(), d=Math.min((.59+.48*rand())*w,r-9.73);
    const h=w*(.48+.58*rand()), y=base-h*(.1+.17*rand());
    const color=palette[Math.floor(rand()*palette.length)];
    const spin=rand()*tau,slope=.43*rand()-.19,cut=.17*rand()-.09;
    const table=axes[small?1:0].attributes.position;
    for(let j=0;j<table.count;j++) {
      point.fromBufferAttribute(table,j);
      const {x,y:v,z}=point;
      const wear=1+.11*sin(7*x+3*v+5*z+spin)+.065*cos(13*x-11*v+7*z);
      const u=Math.max(-.78-cut+.2*v,x*wear);
      const f=Math.min(.82+.18*x-.08*v,z*wear);
      const height=Math.min(.69+slope*x+cut*z,v*wear);
      const along=w*(u*cos(spin)+f*sin(spin));
      const away=d*(f*cos(spin)-u*sin(spin));
      const py=y+h*height-away*(.31+edge*.16);
      const light=(.68+.32*v+.074*sin(31*x+9*z+spin))*(.46+.54*Math.min(1,Math.max(0,(py-sea)*2.6)));
      const id=positions.length/3;
      vertex(r+away,a+along/r,py,color,light);
      indices.push(id);
      const l=x*cos(spin)+z*sin(spin),m=z*cos(spin)-x*sin(spin);
      rockNormals.push(l*cos(a)+m*sin(a),v,m*cos(a)-l*sin(a));
    }
  }
  for(const geometry of axes) geometry.dispose();
  const n=192, firstRing=positions.length/3;
  for(let i=0;i<n;i++) {
    const a=tau*i/n,coast=shore(a),edge=drop(coast,R);
    const rough=.08*sin(31*a)+.06*cos(22*a)+.035*sin(47*a);
    const light=.93+.08*cos(a*16)+.055*sin(39*a);
    const band=coast-apronRadius;
    const begin=positions.length/3;
    vertex(7.96,a,.38,'#777362',light*.62);
    vertex(8.42,a,.38,'#919491',light);
    vertex(9.23,a,.38,'#96958b',light);
    vertex(apronRadius,a,.38,'#73756d',light);
    vertex(apronRadius+.19*band,a,.42+rough,'#565839',light);
    vertex(apronRadius+.37*band,a,.36+.6*rough,'#4b5239',light);
    vertex(apronRadius+.49*band,a,.26+rough,'#807f69',light);
    vertex(apronRadius+.71*band,a,.12+rough-edge*.43,'#505959',light);
    vertex(coast,a,-.11-edge,'#303e42',light);
    vertex(coast+.17,a,-1.8-edge,'#203539',light);
    const rows=positions.length/3-begin;
    const next=i===n-1 ? firstRing : begin+rows;
    indices.push(0,begin,next);
    for(let j=0;j<rows-1;j++) indices.push(begin+j,begin+j+1,next+j,next+j,begin+j+1,next+j+1);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  const shoreType=new Float32Array(finishes.length*2);
  for(let i=0;i<finishes.length;i++) {
    shoreType[i*2]=finishes[i];
    shoreType[i*2+1]=i>=rockStart && i<firstRing ? 1:0;
  }
  geometry.setAttribute('shoreData',new Float32BufferAttribute(shoreType,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normal=geometry.attributes.normal;
  for(let i=0;i<rockNormals.length/3;i++) {
    const k=rockStart+i;
    face.fromBufferAttribute(normal,k).lerp(point.fromArray(rockNormals,i*3),.42).normalize();
    normal.setXYZ(k,face.x,face.y,face.z);
  }
  if (street && !bank) bank=sampleBank(geometry);
  return geometry;
}

function randomSequence(seed) {
  return ()=>((seed=seed*16807%2147483647)/2147483647);
}

// One double-sided mesh for thin geometry. Each tuft starts in the soil
// and curls toward the prevailing wind, in the same direction as the sock.
export function coastalGrass() {
  const rand=randomSequence(3948);
  const positions=[],colors=[],indices=[],tone=new Color();
  function put(x,y,z,color,k) {
    positions.push(x,y,z);
    tone.set(color).multiplyScalar(k).toArray(colors,colors.length);
    return positions.length/3-1;
  }
  const grass=['#7d884f','#667451','#81905a','#999556','#a09a63','#87935a','#687743'];
  for(let i=0;i<285;i++) {
    const a=tau*(i+rand())/285,dx=sin(a),dz=cos(a);
    if (dz<0 && Math.abs(dx)<.231 || sin(5*a+.4)+.5*cos(13*a)<-.68) continue;
    const r=apronRadius+(.086+.216*rand())*(shore(a)-apronRadius);
    const y=.292+.063*sin(31*a)+.048*cos(22*a)+.026*sin(47*a);
    const size=.20+.36*rand()**2+.04*cos(11*a);
    const blades=11+Math.floor(rand()*9);
    for(let j=0;j<blades;j++) {
      const angle=tau*rand(),l=sin(angle),h=cos(angle),s=.11*rand();
      const color=grass[Math.floor(rand()*grass.length)];
      const x=r*dx+l*s,z=r*dz+h*s,width=.009+.014*rand();
      const length=size*(.66+.53*rand()),droop=rand();
      const reach=length*(.21+.57*droop);
      const add=(t,w,brightness)=>{
        const bend=t*t*reach;
        return put(x+l*bend-w*h-.18*t*t*length,y+length*(t-.51*droop*t*t*t),
          z+h*bend+w*l,color,brightness);
      };
      const a0=add(0,width,.24),a1=add(0,-width,.35),b0=add(.63,width*.68,.77),
        b1=add(.63,-width*.68,1.04),tip=add(1,0,1.38);
      indices.push(a0,a1,b0,b0,a1,b1,b0,b1,tip);
    }
  }
  // A stitched, open-ended fabric windsock on the swivel above the pad.
  const sections=35,sides=24;
  for(let j=0;j<=sections;j++) {
    const t=j/sections,r=.235-.135*t;
    const color=Math.floor(Math.min(6.99,7*t))%2===0 ? '#eb5329':'#f3eadc';
    const center=4.42-.281*t*t+.019*sin(8*t);
    for(let k=0;k<sides;k++) {
      const a=tau*k/sides;
      const fold=.041*cos(a*5-7*t)+.032*sin(11*a+8*t)+.04*cos(26*t+2*a);
      const p=r*(1+fold),x=-8.5-.215-1.49*t+.015*sin(7*a)*t;
      const v=put(x,center+p*cos(a),5.27+p*sin(a)+.091*sin(t*4),color,
        (.86+.16*cos(a)+.82*fold)*(j%5===0?.69:1));
      if(!j) continue;
      const q=v+(k===sides-1?1-sides:1);
      indices.push(v-sides,v,q,q,q-sides,v-sides);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
