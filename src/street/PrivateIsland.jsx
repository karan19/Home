import React, { memo, useEffect, useMemo } from 'react';
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Instances, Parts, Pool, Sign } from './Parts';
import { beachUV, gatheredLinen, sandContacts, thatch } from './islandFinishes.js';
import { pillowGeometry, shadeGeometry } from './textiles.js';
import { cabana, forkZ, loungers, palms, pathLights, signpost } from './islandGarden.js';
import { beachRim, beachSlope, houseSite, islandRadius, sandRadius, stretch } from './islandLayout.js';
import { drawPalms } from './islandFoliage.js';
import { radius } from './planet.js';

const tau=2*Math.PI;
const [cx,cz,cw,cd]=cabana, [lx,lz]=loungers;
const [sx,sz]=signpost;
const teak=['#a37653','#ac8059','#b1875f','#ad7851','#ba9066'];
const linen='#f2e6ce', cedar='#744d35', iron='#283c3b', jade='#24716a';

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
  const slope=beachSlope;
  for(let ring=1;ring<=rings+slope.length+1;ring++) {
    const shore=ring-rings;
    for(let i=0;i<segments;i++) {
      const a=tau*i/segments;
      const coast=beachRim(a);
      const r=shore<1 ? sandRadius*ring/rings : sandRadius+(coast-sandRadius)*Math.min(shore/slope.length,1);
      const x=r*stretch*Math.cos(a), z=r*Math.sin(a);
      const drop=street || shore<1 ? 0 : shoreDrop(x,z,Math.min(1,shore/slope.length));
      const y=shore<1 ? .38 : (slope[shore-1] ?? -1)-drop;
      let tone=.97+.035*Math.sin(i*7+ring*41)+.028*Math.sin(x*3+z*.7);
      for(const [px,pz] of palms) tone*=1-.48*Math.exp(-((px-x)**2+(pz-z)**2));
      tone*=1-.38*Math.exp(-((x-cx)**4+(z-cz)**4)/15);
      tone*=1-.22*Math.exp(-((x-lx)**2+(z-lz)**2)/2);
      const k=vertex(x,y,z,shore>=4 ? '#c29967' : '#f3ddb3',tone);
      const next=i===segments-1 ? k+1-segments : k+1;
      if (ring===1) indices.push(center,next,k);
      else quad(k-segments,next-segments,k,next);
    }
  }

  const terrainCount=positions.length/3;
  drawPalms(vertex,quad);
  thatch(vertex,quad);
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
  const uv=new Float32Array(2*positions.length/3);
  for(let i=0;i<terrainCount;i++) uv.set(beachUV(positions[3*i],positions[3*i+2]),i*2);
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Limestone pavers lead from the pier to the veranda. The other side of
// the fork opens directly onto the sand.
function paths({box,glow}) {
  const paving=['#d6c4a4','#e1cfb3','#dac9ad','#dbbf9e'];
  const width=1.72, half=width/2;
  const pave=(x,z,w,d,i)=>box(x,.366,z,w-.045,.062,d-.045,paving[i%paving.length]);
  function strip(x,start,end) {
    const count=Math.round((end-start)/.55), step=(end-start)/count;
    for (let i=0;i<count;i++) {
      const z=start+(i+.5)*step;
      pave(x,z,width,step,i);
    }
  }
  strip(0,-10,forkZ-half);
  for(const x of [0,houseSite.x]) pave(x,forkZ,width,width,1);
  const step=(-houseSite.x-width)/8;
  for(let i=0;i<8;i++) pave(-half-(i+.5)*step,forkZ,step,width,i);
  strip(houseSite.x,forkZ+half,houseSite.z-2.21*houseSite.scale);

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
      tube(x,-3.75,z,.102,8.5,cedar);
      tube(x,.50,z,.107,.05,iron);
      if (x>0 && z<-13) continue;
      box(x,.65,z,.14,.27,.14,iron);
      glow(x,.82,z,.14,.13,.14,'#ffdb8e');
      box(x,.9,z,.18,.04,.18,iron);
    }
  }
  paths({box,glow});
  for(const [x,z] of pathLights) {
    tube(x,.417,z,.129,.077,'#575049');
    tube(x,.551,z,.08,.239,iron);
    tube(x,.676,z,.084,.027,'#bc945c');
    glow(x,.737,z,.109,.103,.109,'#ffe2ab');
    for(const s of [-1,1]) box(x+s*.063,.736,z,.018,.136,.076,iron);
    tube(x,.804,z,.099,.039,iron);
  }

  // Loungers on the sand share their cushions with the pavilion.
  tube(lx,1.72,lz+.58,.042,2.75,cedar);
  tube(lx,.64,lz+.04,.058,.52,cedar);
  tube(lx,.91,lz+.04,.36,.058,teak[0]);
  for(const x of [lx-1.02,lx+1.02]) {
    for(const dx of [-.36,.36]) for(const z of [lz-.78,lz+.56]) box(x+dx,.53,z,.07,.3,.07,cedar);
    box(x,.69,lz-.32,.93,.08,1.49,teak[0]);
    box(x,1.04,lz+.73,.93,.08,.92,teak[0],0,-.78);
  }
  for(const [x,z,h,dx,dz] of palms) {
    for(let i=0;i<5;i++) leaf(x+dx+.17*Math.sin(i*2.4),h-.15,z+dz+.17*Math.cos(i*2.4),.11,.135,.11,'#736028');

  }
  for(const a of [.23,.37,.46,1.9,2.05,2.98,3.13,3.21,4.12,5.78]) {
    const r=islandRadius-1, x=r*stretch*Math.cos(a), z=r*Math.sin(a);
    const y=street ? .25 : .25-shoreDrop(x,z,.5);
    leaf(x,y,z,.57,.38+.19*Math.sin(13*a),.68,'#9b927e',a,.28,a);
  }
}

function pavilion({box,tube,rod}) {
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
  const brass='#b69764';
  for(const s of [-1,1]) {
    const x=cx+s*1.82;
    for(const z of [cz-1.72,cz+1.72]) {
      box(x,.602,z,.245,.038,.245,iron);
      for(const y of [.726,.864,3.009,3.106])
        rod(x,y,z-.109,.017,.02,brass,0,Math.PI/2);
      box(x,3.065,z,.202,.187,.201,iron);
      box(x-s*.216,2.947,z,.108,.635,.113,teak[0],0,0,s*Math.PI/4);
      box(x,2.947,z+Math.sign(cz-z)*.207,.107,.635,.117,teak[0],0,Math.sign(cz-z)*Math.PI/4);
    }
    // Tiebacks on the two seaward posts.
    tube(cx+s*1.598,1.703,cz-1.557,.091,.094,brass);
    rod(cx+s*1.598,1.668,cz-1.635,.01,.275,'#a38046');
    rod(cx+s*1.598,1.528,cz-1.635,.024,.083,brass);
    // Cushion platform has a fine vented reveal and a brass foot rail.
    box(cx+s*1.523,.81,cz+.53,.043,.109,1.863,iron);
  }
  for(let k=0;k<23;k++) box(cx-1.423+k*.1293,.792,cz-.406,.102,.284,.06,teak[k%5]);
  box(cx,.936,cz-.436,3.087,.028,.019,brass);
  for(const y of [.984,2.997]) box(cx,y,cz+1.708,3.575,.052,.086,cedar);
  for(let j=0;j<4;j++) {
    const yaw=j*Math.PI*.5;
    for(const t of [-.81,0,.81]) {
      const start=Math.abs(t)+.048,end=2.277,mid=(start+end)/2;
      const pitch=Math.atan2(1.48,2.38);
      box(cx+Math.cos(yaw)*t+Math.sin(yaw)*mid,4.629-mid*Math.tan(pitch),
        cz+Math.cos(yaw)*mid-Math.sin(yaw)*t,.079,.097,(end-start)/Math.cos(pitch),teak[j],yaw,pitch);
    }
    box(cx+1.136*Math.sign(Math.sin(yaw+.785)),3.911,cz+1.136*Math.sign(Math.cos(yaw+.785)),
      .099,.119,3.528,cedar,yaw+Math.PI*.25,Math.atan2(1.48,2.38*Math.SQRT2));
  }
  rod(cx,4.743,cz,.081,.197,brass);
  tube(cx,3.48,cz-.78,.012,1.68,iron);
  for(const y of [2.417,2.865]) rod(cx,y,cz-.78,y<2.5?.276:.216,.02,brass);
}
const cushions=[
  [cx,1.101,cz+.53,3.066,.251,1.847,linen],
  [cx,1.24,cz-.005,3.062,.029,.557,jade],
  ...[-1,1].flatMap(s=>[
    [lx+s*1.02,.79,lz-.32,.862,.144,1.47,linen],
    [lx+s*1.02,1.11,lz+.66,.862,.144,.91,linen,0,-.78],
    [lx+s*1.02,.87,lz-.63,.848,.028,.34,jade],
  ]),
];
const pillows=[-1,1].flatMap(s=>[
  [cx+s*.739,1.494,cz+1.17,1.504,.65,.352,linen,.021*s,.227,.016*s],
  [cx+s*1.052,1.451,cz+.858,.607,.51,.279,jade,-.198*s,.286,-.126*s],
  [lx+s*1.02,1.279,lz+.697,.589,.256,.192,jade,0,.79],
]);

function PavilionTextiles({night}) {
  const shapes=useMemo(()=>({
    pillow:pillowGeometry(18),cover:new RoundedBoxGeometry(1,1,1,3,.086),
    curtains:gatheredLinen(),shade:shadeGeometry(),
  }),[]);
  useEffect(()=>()=>Object.values(shapes).forEach(g=>g.dispose()),[shapes]);
  return <group name="Linen, cushions and pleated lantern">
    <Instances items={cushions} geometry={shapes.cover}
      material={<meshStandardMaterial roughness={.91} userData={{surface:'linen'}}/>}/>
    <Instances items={pillows} geometry={shapes.pillow}
      material={<meshStandardMaterial vertexColors roughness={.94} userData={{surface:'linen'}}/>}/>
    <Instances items={[-1,1].map(s=>[cx+s*1.598,.626,cz-1.557,.896,2.414,1.461,linen,Math.PI/2])}
      geometry={shapes.curtains} material={<meshStandardMaterial vertexColors side={DoubleSide}
        roughness={.92} userData={{surface:'linen'}}/>}/>
    <mesh position={[cx,2.64,cz-.78]} scale={[.271,.447,.271]} geometry={shapes.shade} castShadow>
      <meshStandardMaterial vertexColors color="#ffd693" side={DoubleSide} roughness={.83}
        emissive="#ffb663" emissiveIntensity={night?1.69:0}/>
    </mesh>
  </group>;
}

export default memo(function PrivateIsland({night,street}) {
  const geometry=useMemo(()=>islandGeometry(street),[street]);
  const occlusion=useMemo(()=>sandContacts(),[]);
  useEffect(()=>()=>occlusion.dispose(),[occlusion]);
  const build=useMemo(()=>parts=>furnishings(parts,street),[street]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <group name="Private island">
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial side={DoubleSide} aoMap={occlusion} userData={{surface:'coast'}} vertexColors roughness={.94}/>
    </mesh>
    <Parts build={build} night={night} architecture/>
    <Parts build={pavilion} architecture/>
    <PavilionTextiles night={night}/>
    <Sign text="←  Sun loungers" width={1.73} height={.285} position={[sx,1.85,sz-.121]} yaw={Math.PI}/>
    <Sign text="Beach house  →" width={1.73} height={.285} position={[sx,1.42,sz-.121]} yaw={Math.PI}/>
    {night && pathLights.map(([x,z])=><Pool key={x+':'+z} x={x} z={z} y={.401} width={3.5} depth={3.9} opacity={.36}/>)}
    {night && <Pool x={cx} z={cz-.78} y={.6} width={2*cw} depth={2*cd} opacity={.35}/>}
  </group>;
});
