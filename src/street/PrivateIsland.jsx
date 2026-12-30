import React, { memo, useEffect, useMemo } from 'react';
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute } from 'three';
import { Parts, Pool, Sign } from './Parts';
import { cabana, forkZ, loungers, palms, pathLights, signpost } from './islandGarden.js';
import { houseSite, islandRadius, padSite, sandRadius, stretch } from './islandLayout.js';
import { radius } from './planet.js';

const tau=2*Math.PI;
const [cx,cz,cw,cd]=cabana, [lx,lz]=loungers;
const [sx,sz]=signpost;
const teak=['#b88152','#c28e60','#c4915e','#b97c4a','#c99a6a'];
const linen='#fff1d6', cedar='#7b482d', iron='#263d3c', jade='#187d79';

// The beach, palms and fabric canopies share one static vertex-coloured mesh.
function shoreDrop(x,z,progress) {
  // The water falls away quickly at the edge of the miniature globe.
  return (radius-Math.sqrt(radius**2-x*x-z*z))*progress**1.6;
}

function islandGeometry(street) {
  const positions=[], colors=[], indices=[];
  const tint=new Color();
  function vertex(x,y,z,color,shade=1) {
    const i=positions.length/3;
    positions.push(x,y,z);
    tint.set(color).multiplyScalar(shade).toArray(colors,3*i);
    return i;
  }
  function quad(a,b,c,d) {
    indices.push(a,b,c,c,b,d);
  }
  // The walkable part stays level. Below the wet sand, turn the shore
  // down far enough to meet the sea even in the more curved globe view.
  const center=vertex(0,.38,0,'#f5dfb3'), segments=112, rings=28;
  const slope=[.35,.28,.18,.07,-.06];
  for(let ring=1;ring<=rings+slope.length+1;ring++) {
    const shore=ring-rings;
    for(let i=0;i<segments;i++) {
      const a=tau*i/segments;
      const coast=islandRadius+.35*Math.sin(3*a)+.19*Math.cos(5*a)+.09*Math.sin(11*a);
      const r=shore<1 ? sandRadius*ring/rings : sandRadius+(coast-sandRadius)*Math.min(shore/slope.length,1);
      const x=r*stretch*Math.cos(a), z=r*Math.sin(a);
      const drop=street || shore<1 ? 0 : shoreDrop(x,z,Math.min(1,shore/slope.length));
      const y=shore<1 ? .38 : (slope[shore-1] ?? -1)-drop;
      let tone=.97+.035*Math.sin(i*7+ring*41)+.028*Math.sin(x*3+z*.7);
      for(const [px,pz] of palms) tone*=1-.48*Math.exp(-((px-x)**2+(pz-z)**2));
      tone*=1-.38*Math.exp(-((x-cx)**4+(z-cz)**4)/15);
      tone*=1-.22*Math.exp(-((x-lx)**2+(z-lz)**2)/2);
      const rim=Math.hypot(x-padSite.x,z-padSite.z)-padSite.radius;
      tone*=1-.31*Math.exp(-Math.max(0,rim)*3.8);
      const k=vertex(x,y,z,shore>=4 ? '#c29967' : '#f3ddb3',tone);
      const next=i===segments-1 ? k+1-segments : k+1;
      if (ring===1) indices.push(center,next,k);
      else quad(k-segments,next-segments,k,next);
    }
  }

  for(const [x,z,h,dx,dz] of palms) {
    // Slight rings along a bent, tapered trunk.
    const levels=Math.round(h*6);
    for(let i=0;i<=levels;i++) {
      const t=i/levels, lean=t*(1.85-.85*t);
      const r=.115+.085*(1-t)**3+.052*(1-t)**28+.024*(i%2);
      for(let j=0;j<10;j++) {
        const a=tau*j/10;
        const k=vertex(x+dx*lean+r*Math.cos(a),.32+(h-.32)*t,z+dz*lean+r*Math.sin(a),
          i%2 ? '#96704c' : '#7c5a3c',.93+.1*Math.sin(i+j));
        const next=j===9 ? k-9 : k+1;
        if (i) quad(k-10,k,next-10,next);
      }
    }
    // Each frond has a continuous narrow spine and individually split,
    // downturned blades so the crown reads against both sky and water.
    for(let f=0;f<16;f++) {
      const angle=f*2.4+x, c=Math.cos(angle), s=Math.sin(angle);
      const length=(1.87+.4*Math.sin(f*2.7+z)+.08*h)*(1-.44*(f/16)**4);
      const color=['#4c813c','#749037','#367041','#668636'][f%4];
      function frond(t,offset,drop) {
        const d=length*t;
        const rise=t*(1.52+.17*f)-t*t*(2.79-.048*f);
        return vertex(x+dx+d*c-offset*s,h+rise-drop,z+dz+d*s+offset*c,color,.53+.6*t);
      }
      for(let j=0;j<15;j++) {
        const t=j/15, end=(j+1)/15;
        quad(frond(t,-.024,0),frond(t,.024,0),frond(end,-.023,0),frond(end,.023,0));
        for(const side of [-1,1]) {
          const w=.37*Math.sin((t+.05)*Math.PI)**.6*(.91+.12*Math.cos(f+j*7+side));
          const tip=t+.11*Math.sin(Math.PI*t);
          quad(frond(t,0,0),frond(end,0,0),frond(tip,w*side,.54*w),frond(tip+.039,w*side,.63*w));
        }
      }
    }
  }
  // Hipped roof of overlapping reed panels, with uneven ends at the eaves.
  for(let side=0;side<4;side++) {
    const a=side*Math.PI/2, c=Math.cos(a), s=Math.sin(a);
    for(let i=0;i<65;i++) {
      const color=['#b38249','#c89553','#bb8d57','#ab7841'][i%4];
      function reed(j,t,drop=0) {
        const across=(2*j/65-1)*2.38*t;
        return vertex(cx+c*across+s*2.38*t,4.74-1.48*t-drop,cz-s*across+c*2.38*t,color);
      }
      const length=1+.024*Math.sin(31*i+side);
      quad(reed(i,.01),reed(i,length),reed(i+1,.01),reed(i+1,length));
      quad(reed(i,length),reed(i,length+.01,.15),reed(i+1,length),reed(i+1,length+.01,.15));
    }
  }
  // Sewn parasol panels and a scalloped contrasting valance.
  for(let i=0;i<12;i++) {
    const color=i%2 ? '#bf6041' : linen;
    const panel=(j,r,y)=>vertex(lx+r*Math.cos(tau*j/12),y,lz+.58+r*Math.sin(tau*j/12),color);
    indices.push(panel(i,0,3.07),panel(i+1,1.65,2.52),panel(i,1.65,2.52));
    for(let j=i;j<i+1;j+=.5) {
      const radius=j===i ? [1.65,1.594] : [1.594,1.65];
      quad(panel(j,radius[0],2.52),panel(j+.5,radius[1],2.52),
        panel(j,radius[0],j===i ? 2.44 : 2.37),panel(j+.5,radius[1],j===i ? 2.37 : 2.44));
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Limestone pavers turn at two square landings. The pad side ends under
// the raised rim, with inset blue guide lights along the last few slabs.
function paths({box,glow}) {
  const paving=['#d6c4a4','#e1cfb3','#dac9ad','#dbbf9e'];
  const width=1.72, half=width/2;
  const pave=(x,z,w,d,i)=>box(x,.366,z,w-.045,.062,d-.045,paving[i%paving.length]);
  function strip(x,start,end,guide=false) {
    const count=Math.round((end-start)/.55), step=(end-start)/count;
    for (let i=0;i<count;i++) {
      const z=start+(i+.5)*step;
      pave(x,z,width,step,i);
      if (guide && i%2===0) {
        box(x-.68,.399,z,.083,.01,.29,iron);
        glow(x-.68,.406,z,.042,.009,.24,'#bff3fa');
      }
    }
  }
  strip(0,-10,forkZ-half);
  for(const x of [0,houseSite.x]) pave(x,forkZ,width,width,1);
  const step=(-houseSite.x-width)/8;
  for(let i=0;i<8;i++) pave(-half-(i+.5)*step,forkZ,step,width,i);
  strip(houseSite.x,forkZ+half,houseSite.z-2.21*houseSite.scale);
  strip(0,forkZ+half,padSite.z+half,true);

  // Bronze-edged enamel signs face guests arriving from the pier.
  box(sx,1.21,sz,.13,1.66,.13,cedar);
  for (const y of [1.42,1.85]) {
    box(sx,y,sz-.06,2,.4,.077,'#bc9156');
    box(sx,y,sz-.104,1.955,.355,.02,iron);
  }
  box(sx,2.076,sz-.068,2.08,.068,.25,cedar);
  glow(sx,2.036,sz-.155,1.96,.018,.055,'#ffdc96');
}

function furnishings({ box,tube,leaf,glow },street) {
  // Landward end is slightly proud of the sand. Leave the starboard
  // side of the berth open for boarding.
  for(let i=0;i<40;i++) box(0,.332,-17.9+i*.2,3.2,.104,.192,teak[(i*7)%5]);
  for(const x of [-1.48,1.48]) {
    box(x,.19,-14,.15,.19,8,cedar);
    for(const z of [-17.82,-15.3,-12.75,-10.2]) {
      tube(x,-1.6,z,.102,4.2,cedar);
      tube(x,.50,z,.107,.05,iron);
      if (x>0 && z<-13) continue;
      box(x,.65,z,.14,.27,.14,iron);
      glow(x,.82,z,.14,.13,.14,'#ffdb8e');
      box(x,.9,z,.18,.04,.18,iron);
    }
  }
  paths({box,glow});
  for(const [x,z] of pathLights) {
    box(x,.52,z,.135,.29,.135,iron);
    glow(x,.725,z,.135,.12,.135,'#ffe2ab');
    box(x,.804,z,.17,.04,.17,iron);
  }

  // An open cedar pavilion, with slatted privacy screens and a daybed.
  box(cx,.46,cz,2*cw,.18,2*cd,cedar);
  for(let i=0;i<20;i++) box(cx-cw+.1+i*.2,.57,cz,.193,.05,2*cd,teak[i%5]);
  for(const x of [cx-1.82,cx+1.82]) {
    box(x,3.21,cz,.17,.19,4.42,cedar);
    for(const z of [cz-1.72,cz+1.72]) {
      box(x,1.89,z,.17,2.68,.17,cedar);
      box(x,.76,z,.21,.36,.21,iron);
    }
  }
  for(const z of [cz-1.72,cz+1.72]) box(cx,3.21,z,4.43,.2,.17,cedar);
  for(let i=0;i<18;i++) {
    box(cx,1.04+i*.115,cz+1.71,3.6,.072,.06,teak[i%5]);
    box(cx-1.83,1.04+i*.115,cz+.56,.06,.072,2.3,teak[i%5]);
  }
  box(cx,.8,cz+.53,3.05,.38,1.82,cedar);
  box(cx,1.1,cz+.53,3.07,.24,1.83,linen);
  for(const x of [cx-.72,cx+.72]) box(x,1.47,cz+1.17,1.37,.59,.26,linen,0,-.22);
  for(const x of [cx-1.07,cx+1.07]) box(x,1.42,cz+.84,.55,.47,.24,jade,.1,-.28,.12);
  box(cx,1.235,cz-.01,3.09,.035,.59,jade);
  tube(cx,4.75,cz,.079,.19,cedar);
  tube(cx,3.48,cz-.78,.018,1.68,iron);
  glow(cx,2.64,cz-.78,.35,.38,.35,'#ffcf82');
  for(let i=0;i<12;i++) tube(cx+.25*Math.cos(tau*i/12),2.64,cz-.78+.25*Math.sin(tau*i/12),.014,.45,cedar);
  for(const y of [2.41,2.87]) tube(cx,y,cz-.78,.27,.035,cedar);

  tube(lx,1.72,lz+.58,.042,2.75,cedar);
  tube(lx,.64,lz+.04,.058,.52,cedar);
  tube(lx,.91,lz+.04,.36,.058,teak[0]);
  for(const x of [lx-1.02,lx+1.02]) {
    for(const dx of [-.36,.36]) for(const z of [lz-.78,lz+.56]) box(x+dx,.53,z,.07,.3,.07,cedar);
    box(x,.69,lz-.32,.93,.08,1.49,teak[0]);
    box(x,.79,lz-.32,.86,.14,1.47,linen);
    box(x,1.04,lz+.73,.93,.08,.92,teak[0],0,-.78);
    box(x,1.11,lz+.66,.86,.14,.91,linen,0,-.78);
    box(x,1.28,lz+.68,.6,.13,.24,jade,0,-.78);
    box(x,.872,lz-.63,.89,.026,.34,jade);
  }
  for(const [x,z,h,dx,dz] of palms) {
    for(let i=0;i<5;i++) leaf(x+dx+.17*Math.sin(i*2.4),h-.15,z+dz+.17*Math.cos(i*2.4),.11,.135,.11,'#736028');
    for(let i=0;i<10;i++) {
      const a=i*2.4;
      leaf(x+.39*Math.sin(a),.56,z+.39*Math.cos(a),.12,.045,.36,i%2?'#3f7139':'#63813c',a,-.5-.21*Math.sin(i));
    }
  }
  for(const a of [.23,.37,.46,1.9,2.05,2.98,3.13,3.21,4.12,5.78]) {
    const r=islandRadius-1, x=r*stretch*Math.cos(a), z=r*Math.sin(a);
    const y=street ? .25 : .25-shoreDrop(x,z,.5);
    leaf(x,y,z,.57,.38+.19*Math.sin(13*a),.68,'#9b927e',a,.28,a);
  }
}

export default memo(function PrivateIsland({night,street}) {
  const geometry=useMemo(()=>islandGeometry(street),[street]);
  const build=useMemo(()=>parts=>furnishings(parts,street),[street]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <group name="Private island">
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial side={DoubleSide} vertexColors roughness={.94}/>
    </mesh>
    <Parts build={build} night={night}/>
    <Sign text="↑  Launch pad" width={1.73} height={.285} position={[sx,1.85,sz-.121]} yaw={Math.PI} color="#c5f3ff"/>
    <Sign text="Beach house  →" width={1.73} height={.285} position={[sx,1.42,sz-.121]} yaw={Math.PI}/>
    {night && pathLights.map(([x,z])=><Pool key={x+':'+z} x={x} z={z} y={.401} width={3.5} depth={3.9} opacity={.36}/>)}
    {night && <Pool x={cx} z={cz-.78} y={.6} width={2*cw} depth={2*cd} opacity={.35}/>}
  </group>;
});
