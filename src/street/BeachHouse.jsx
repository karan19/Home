import React, { memo, Suspense, useMemo } from 'react';
import { Color, Object3D } from 'three';
import { useHousePalette } from '../context/HousePalette';
import { LOFT_OBJECTS } from '../config/loft';
import FittedModel from '../components/FittedModel';
import { Parts, Instances } from './Parts';
import { back, flights, floors, front, halfWidth, housePosition, houseScale, rise, risers, tread, verandaSteps } from './beachPlan';
import BeachInterior from './BeachInterior';

const cream='#f4efdc', oak='#b8824d', cedar='#86502f', charcoal='#31433e';
const bronze='#a17547', canvas='#e9e0c6', jade='#307876';

function planter({box,leaf},x,y,z,width) {
  box(x,y+.16,z,width,.32,.42,cream);
  box(x,y+.32,z,width-.06,.04,.36,'#584031');
  for (let i=0;i<width*6;i++) {
    const dx=x-width*.44+i*.15;
    const h=.24+.14*Math.sin(i*13.4);
    leaf(dx,y+.34+h*.32,z,.085,h,.13,i%2?'#417147':'#759447',i*2.4,Math.sin(i),.65*Math.cos(4*i));
    if (i%3===0) leaf(dx,y+.48,z-.16,.075,.065,.085,'#db815b');
  }
}

// Each slab wraps only its own stair opening, so both landings and
// the full-length veranda stay continuous.
function structure(parts,palette) {
  const {box,tube,glow,night}=parts;
  const width=2*halfWidth;
  const grains=[.85,.78,.91,.83,.8,.86,.89].map(tone=>new Color(palette.floor).multiplyScalar(tone));
  function slab(x1,x2,z1,z2,y) {
    box((x1+x2)/2,y-.14,(z1+z2)/2,x2-x1,.25,z2-z1,cream);
    const rows=Math.round((z2-z1)/.19), d=(z2-z1)/rows;
    for(let i=0;i<rows;i++) {
      box((x1+x2)/2,y-.016,z1+(i+.5)*d,x2-x1,.032,d-.003,grains[i%grains.length]);
    }
  }
  box(0,.46,3.21,width-.24,.58,back-front-.22,'#a49a82');
  slab(-halfWidth,halfWidth,front,back,floors[0]);
  verandaSteps.forEach((y,i)=>{
    const z=front-(2.5-i)*.32;
    box(0,(y+.35)/2,z,4.2-.1*i,y-.35,.32,cedar);
    box(0,y-.033,z-.018,4.25-.1*i,.066,.35,oak);
    glow(0,y-.076,z-.18,3.78,.015,.012,night?'#ffe3b5':cedar);
  });
  for (const [index,y] of floors.entries()) {
    if (index>0) {
      const {x}=flights[index-1];
      slab(-halfWidth,halfWidth,front,1,y);
      slab(-halfWidth,x-.85,1,5.8,y);
      if (index===2) slab(x+.85,halfWidth,1,5.8,y);
      slab(-halfWidth,halfWidth,5.8,back,y);
    }
    // Deep fascias, narrow timber shadow gaps, recessed eave lighting.
    box(0,y-.136,front-.045,width+.2,.257,.102,cream);
    box(0,y-.058,front-.103,width+.22,.054,.025,cedar);
    if(index>0) glow(0,y-.274,front+.18,width-.36,.018,.042,night?'#ffe4ad':cream);
    if(index===2) continue;
    // Keep a view of open water through the middle of each room.
    box(0,y+.325,7.59,2,.65,.22,palette.wall);
    box(0,y+2.68,7.59,2,.34,.22,palette.wall);
    box(0,y+.65,7.59,2.16,.085,.38,oak);
    box(0,y+1.58,7.59,.045,1.86,.06,charcoal);
    box(0,y+.067,7.46,width-.32,.134,.043,oak);
    box(-.68,y+2.79,3.57,.59,.085,.59,bronze);
    glow(-.68,y+2.74,3.57,.51,.04,.51,night?'#ffedc1':cream);
    for(const sign of [-1,1]) {
      box(sign*(halfWidth+1)/2,y+1.425,7.59,halfWidth-1,2.85,.22,palette.wall);
      box(sign*.985,y+1.58,7.59,.05,1.86,.235,charcoal);
      const edge=sign*5.25;
      box(edge,y+1.425,-1.11,.22,2.85,.22,cream);
      // Bands of casement windows along the garden elevations.
      box(edge,y+.45,4.1,.2,.9,6.8,palette.wall);
      box(edge,y+2.68,4.1,.2,.32,6.8,palette.wall);
      for(const z of [.78,3.02,5.24,7.43]) box(edge,y+1.72,z,.21,1.72,.16,cream);
      for(const z of [1.9,4.13,6.34]) box(edge,y+1.72,z,.065,1.72,.045,charcoal);
      box(edge,y+.914,4.1,.29,.07,6.8,oak);
      for(let i=0;i<9;i++) box(edge,y+1.42,-.86+i*.176,.12,2.84,.072,cedar,.3*sign);
      // Front shutters fold away beside the open living space.
      for(let i=0;i<5;i++) box(sign*(5.03-i*.115),y+1.425,.32,.065,2.85,.44,oak,sign*.35);
      for(const x of [1.55,4.22]) {
        box(sign*x,y+2.806,.12,.19,.07,.19,charcoal);
        glow(sign*x,y+2.762,.12,.155,.025,.155,'#ffe5b4');
      }
    }
  }
  // Open oak steps, warm tread lights and rails along each flight.
  for (const f of flights) {
    for (let i=0;i<risers;i++) {
      const z=f.z+f.dir*(i+.5)*tread,y=f.y+(i+1)*rise;
      box(f.x,y-.065,z,1.61,.13,tread+.004,i%2 ? cedar : palette.stairs);
      box(f.x,y-.017,z-f.dir*.014,1.64,.034,tread+.018,oak);
      if (i%2===0) glow(f.x,y-.05,z-f.dir*.154,1.38,.021,.014,night?'#ffdc99':cedar);
      if (i%3===0) for (const side of [-1,1]) {
        tube(f.x+side*.775,y+.43,z,.024,.9,charcoal);
      }
    }
    const tilt=-f.dir*Math.atan2(3.1,4.8);
    for (const side of [-1,1]) {
      const x=f.x+side*.775;
      box(x,f.y+2.53,3.4,.073,.072,5.72,cedar,0,tilt);
      box(x,f.y+1.436,3.4,.08,.158,5.72,charcoal,0,tilt);
    }
  }
  // Guard the two sides of the stairwell at the upper landing.
  for (const [x,y] of [[3.52,3.93],[1.82,7.03],[3.47,7.03]]) {
    box(x,y+.98,3.4,.07,.075,4.85,cedar);
    for(let j=0;j<5;j++) tube(x,y+.49,1+j*1.2,.018,.98,charcoal);
  }
  for (const [x,y,z] of [[4.35,3.93,1],[2.65,7.03,5.8]]) {
    box(x,y+.98,z,1.68,.075,.07,cedar);
    for(const dx of [-.8,.8]) tube(x+dx,y+.49,z,.023,.98,charcoal);
  }
  for (const y of floors.slice(1)) {
    box(0,y+.97,-1.16,width,.064,.085,cedar);
    for (let i=-4;i<=4;i++) tube(i*1.313,y+.49,-1.16,.023,.98,charcoal);
  }
  for (const side of [-1,1]) {
    planter(parts,side*3.59,.83,-1.03,2.77);
    planter(parts,side*4.16,3.93,-1.245,2);
    box(side*5.23,7.51,3.23,.085,.96,8.88,cream);
  }
  box(0,7.51,7.58,width,.96,.12,cream);
}

// A slatted shade roof leaves an unobstructed strip of sky for the telescope.
function terrace(parts) {
  const {box,tube,leaf,glow}=parts;
  const y=floors[2];
  for (const x of [-4.92,-.42]) {
    for (const z of [3.05,7.1]) box(x,y+1.34,z,.155,2.68,.155,cedar);
    box(x,y+2.68,5.04,.18,.23,4.75,cedar);
  }
  for (let i=0;i<17;i++) box(-2.68,y+2.856,2.85+i*.275,5.25,.13,.127,oak);
  for(const z of [3.05,7.1]) box(-2.68,y+2.57,z,4.63,.17,.14,cedar);
  // Flush fixtures leave headroom beneath the smaller pergola.
  for (const x of [-4.36,-.98]) {
    tube(x,y+2.44,3.08,.174,.1,bronze);
    glow(x,y+2.37,3.08,.21,.05,.21,'#ffe1a5');
  }
  for (let i=0;i<3;i++) {
    const x=-3.66+i;
    box(x,y+.21,5.95,.99,.42,.99,cedar);
    box(x,y+.48,5.93,.965,.16,.93,canvas);
    box(x,y+.81,6.3,.965,.63,.19,canvas,-.04,-.1);
    box(x+.18,y+.765,6.08,.415,.45,.18,i===1?'#cf7452':jade,0,-.2,.13);
  }
  box(-4.37,y+.27,5,.82,.54,2.41,canvas);
  box(-4.69,y+.76,5,.2,.65,2.44,canvas);
  tube(-2.65,y+.27,4.45,.28,.54,cedar);
  tube(-2.65,y+.57,4.45,.64,.078,oak);
  tube(-2.65,y+.717,4.45,.117,.239,jade);
  for(let i=0;i<7;i++) leaf(-2.65+.08*Math.sin(i),y+.89,4.45+.08*Math.cos(i),.052,.198,.042,'#62845a',i,.57);
  planter(parts,2.61,7.03,7.2,4.27);
  planter(parts,-4,7.03,-1.06,2.18);
}

const glass=[];
for (const y of floors.slice(0,2)) {
  for (const x of [-5.25,5.25]) glass.push([x,y+1.7,4.1,.012,1.61,6.64,'#8ab6bb']);
  glass.push([0,y+1.58,7.59,2,1.86,.012,'#8ab6bb']);
  glass.push([0,y+3.59,-1.16,10.46,.895,.018,'#95cace']);
}

function Downlight({y,night}) {
  const target=useMemo(()=>new Object3D(),[]);
  return <group position={[-.68,y,3.57]}>
    <primitive object={target}/>
    <spotLight position-y={2.67} target={target} angle={1.46} penumbra={.42}
      intensity={(night?24:13)*houseScale**1.85} distance={7.8*houseScale} decay={1.85} color={night?'#ffcb8b':'#fff0ce'}/>
  </group>;
}

export default memo(function BeachHouse({night}) {
  const palette=useHousePalette();
  const build=useMemo(()=>parts=>{structure(parts,palette);terrace(parts);},[palette]);
  const scope=LOFT_OBJECTS.telescope;
  return <group name="Beach house" position={housePosition} scale={houseScale}>
    <Parts build={build} night={night}/>
    <Instances items={glass} castShadow={false} material={
      <meshStandardMaterial transparent opacity={.16} depthWrite={false} roughness={.21}/>
    }><boxGeometry/></Instances>
    <Suspense fallback={null}>
      <group position={[-3.43,7.03,.36]} rotation-y={-2.35}>
        <FittedModel modelPath={scope.modelPath} targetSize={scope.targetSize} name="Terrace telescope"/>
      </group>
    </Suspense>
    <Suspense fallback={null}><BeachInterior night={night}/></Suspense>
    {floors.slice(0,2).map(y=><Downlight key={y} y={y} night={night}/>)}
  </group>;
});
