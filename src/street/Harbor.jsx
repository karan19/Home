import React, { memo, useEffect, useMemo } from 'react';
import { useBuildingLights } from './useBuildingLights';
import { Parts, Pool, Sign, Glazing } from './Parts';
import { Letters } from './ShopCraft.jsx';
import { center, back, front, ridge, harborGlass, harborJoinery, dockHardware } from './boathouse.js';

const trim='#f4e9d0', iron='#253937', teak='#775138', green='#315952', brass='#c9a264';
const boards=['#ad825f','#b9926f','#b78e69','#ae805d','#ac8562','#bc9773','#aa8261'];

// The walking surface is .38 above the water. The recessed stringers
// continue over the gaps between individual planks.
function decking({box},left,right,start,end) {
  const count=Math.round((end-start)/.18), pitch=(end-start)/count;
  const x=(left+right)/2, z=(start+end)/2;
  box(x,.21,z,right-left-.04,.18,end-start,'#5c3c2a');
  for (let i=0;i<count;i++) {
    const color=boards[Math.floor(i*3.57+i*i*.72)%boards.length];
    box(x,.34,start+(i+.5)*pitch,right-left,.08,pitch-.009,color);
  }
}

function pier(parts,small) {
  const {box,tube,glow}=parts;
  decking(parts,-1.6,1.6,-4,8);
  for (const side of [-1,1]) {
    const x=side*1.51;
    for (const z of [-3.78,-1.48,.82,3.12,5.42,7.72]) {
      // Leave a level crossing from the walkway to the covered berth.
      const low=side===1 && z>2 || (!small && side===-1 && z>0 && z<7);
      const top=low?.12:1.12;
      tube(x,(top-8)/2,z,.122,top+8,teak);
      if (low) continue;
      for (const y of [.54,1.06]) tube(x,y,z,.13,.049,iron);
      for (let i=0;i<4;i++) tube(x,.87+i*.032,z,.142,.028,'#d9b987');
      tube(x,1.135,z,.133,.06,iron);
      if (z===7.72 || z===.82) {
        glow(x,1.235,z,.155,.155,.155,'#ffdf9d');
        box(x,1.33,z,.21,.044,.21,iron);
      }
    }
    if (!small && side===-1) continue;
    box(x,.394,2,.13,.028,11.98,'#936139');
    for (let i=0;i<34;i++) tube(x,.409,-3.91+i*.357,.014,.006,iron);
  }
  for (const z of [3.4,7.51]) {
    for(const dz of [-.069,.069]) box(1.46,.455,z+dz,.045,.096,.044,iron);
    box(1.46,.513,z,.072,.047,.31,iron);
  }
  if (small) {
    for (const z of [3.12,5.42]) {
      tube(-1.51,1.68,z,.065,1.14,teak);
      tube(-1.51,2.27,z,.078,.049,brass);
    }
    box(-1.51,1.89,4.27,.11,.61,2.48,trim);
    box(-1.51,1.89,4.27,.137,.55,2.42,green);
    box(-1.51,1.36,4.27,.076,.47,.085,teak);
  }
}

// A striped lifebuoy facing the pier. Each curved section shares the
// same cylinder batch as the piles, rope windings and dock hardware.
function lifeRing({tube,box},x,y,z) {
  box(x-.063,y+.32,z,.17,.045,.075,iron);
  for (let i=0;i<32;i++) {
    const a=i*Math.PI/16;
    tube(x,y+.307*Math.sin(a),z+.307*Math.cos(a),.064,.069,
      (i+1)%8<2 ? trim : '#e74b21',0,-a);
  }
}

function roof({box,tube}) {
  const pitch=Math.atan(.52), span=3.75/Math.cos(pitch);
  for (const side of [-1,1]) {
    const x=center+side*1.875, tilt=-side*pitch;
    box(x,4.31,ridge,span,.14,8.54,'#55766c',0,0,tilt);
    for (let i=0;i<=19;i++) {
      box(x,4.39,ridge-4.18+i*.44,span,.046,.025,'#728f85',0,0,tilt);
    }
    box(center+side*3.73,3.266,ridge,.13,.21,8.54,trim);
    for (const z of [back-.47,front+.47]) {
      box(x,4.266,z,span+.06,.245,.13,trim,0,0,tilt);
      box(x,4.413,z,span+.098,.044,.17,'#41665d',0,0,tilt);
      box(x,4.143,z,span+.039,.044,.094,'#988160',0,0,tilt);
    }
  }
  tube(center,5.296,ridge,.093,8.72,green,0,Math.PI/2);
  // Louvered lantern over the ridge, with a small brass finial.
  box(center,5.46,ridge,1.1,1,1.1,trim);
  for(let i=0;i<5;i++) {
    for(const side of [-1,1]) {
      box(center+side*.56,5.46+i*.092,ridge,.04,.047,.85,iron);
      box(center,5.46+i*.092,ridge+side*.56,.85,.047,.04,iron);
    }
  }
  box(center,6,ridge,1.31,.102,1.31,trim);
  box(center,6.066,ridge,1.512,.043,1.512,green);
  tube(center,6.62,ridge,.034,.51,brass);
}

function walls({box,glow}) {
  for (const z of [back,front]) {
    for (let i=0;i<13;i++) {
      box(center,3.467+i*.133,z,6.57-i*.51,.134,.13,i%2 ? '#9f6a4c' : '#9b6443');
    }
    box(center,3.34,z,6.86,.24,.24,trim);
    box(center,4.23,z,.16,1.7,.22,trim);
    for (const dx of [-3.3,-1.96,1.96,3.3]) box(center+dx,1.85,z,.19,3.1,.19,trim);
    box(center,3.856,z,3.35,.695,.25,trim);
    box(center,3.856,z,3.27,.615,.275,green);
  }
  // The pier elevation is a single open span with knee braces at its ends.
  const open=center+3.3;
  box(open,3.318,ridge,.22,.31,7.64,trim);
  box(open+.43,2.93,ridge,.09,.56,3.09,trim);
  box(open+.48,2.93,ridge,.04,.488,3.01,green);
  for(const side of [-1,1]) {
    box(open,2.855,ridge+side*3.41,.156,1.025,.143,trim,0,-side*Math.PI/4);
    // Cross-braced sliding doors on the landward elevation.
    const door=center+side*.93;
    for(const dx of [-.86,.86]) box(door+dx,1.74,back-.17,.11,2.72,.074,trim);
    for(const y of [.473,1.98,3.03]) box(door,y,back-.17,1.82,.104,.074,trim);
    box(door,1.224,back-.17,2.14,.105,.066,trim,0,0,side*.71);
    const jamb=center+side*2.63;
    box(jamb,1.85,front,1.19,2.9,.135,'#996643');
    for (let i=0;i<5;i++) box(jamb-.42+i*.21,1.85,front+.082,.042,2.89,.05,teak);
    box(jamb,2.56,front+.165,.22,.48,.12,iron);
    glow(jamb,2.53,front+.264,.174,.318,.134,'#ffdd96');
    box(jamb,2.74,front+.248,.29,.086,.25,iron);
  }
}

function fittings(parts) {
  const {tube,box,glow}=parts;
  // Two varnished oars hang horizontally on brass pegs across the back.
  for (const x of [center-1.12,center+1.12]) {
    box(x,1.93,back+.092,.118,.93,.07,'#70452e');
    for (const y of [1.58,2.055]) tube(x,y,back+.18,.021,.17,brass,0,Math.PI/2);
  }
  for (const side of [-1,1]) {
    const y=1.863+side*.2375, z=back+.18;
    tube(center,y,z,.034,3.08,'#dfad6e',0,0,Math.PI/2);
    tube(center-side*1.56,y,z,.061,.12,green,0,0,Math.PI/2);
    box(center+side*1.79,y,z,.69,.206,.057,'#e1ae70');
    box(center+side*1.93,y,z,.116,.21,.063,green);
    box(center+side*2.037,y,z,.054,.21,.063,trim);
  }
  // A locker below the middle window, with a pair of brass latches.
  box(-8.49,.732,ridge,.454,.704,2.04,green);
  box(-8.49,1.113,ridge,.493,.079,2.12,'#c18651');
  for (const dz of [-.78,.78]) box(-8.24,.999,ridge+dz,.042,.154,.079,brass);
  lifeRing(parts,-8.67,1.904,ridge-1.26);
  lifeRing(parts,-2.08,1.77,front);
  // Timber collar ties and a single brass-trimmed pendant.
  for (const z of [1,3.6,5.8]) box(center,4.172,z,3.94,.163,.152,'#965832');
  tube(center,3.943,3.6,.031,.38,iron);
  tube(center,3.751,3.6,.139,.082,green);
  tube(center,3.675,3.6,.277,.074,green);
  tube(center,3.627,3.6,.293,.028,brass);
  glow(center,3.566,3.6,.285,.126,.285,'#ffeabf');
}

function marina(parts) {
  const {tube,box}=parts;
  pier(parts,false);
  // The launch sits bow-out with the outboard clear of the rear pontoon.
  decking(parts,-9.24,-1.6,-1.32,.47);
  for (const side of [-1,1]) {
    const x=center+side*1.86;
    decking(parts,side<0 ? -9.24 : x,side<0 ? x : -1.6,.47,7.27);
    for (const dx of [1.99,3.49]) {
      for (const z of [-1.1,1.63,4.34,7.05]) tube(center+side*dx,-3.925,z,.137,8.15,teak);
    }
    box(x,.19,3.87,.08,.24,6.8,iron);
  }
  walls(parts);
  harborJoinery(parts);
  roof(parts);
  fittings(parts);
}

function cafe(parts) {
  pier(parts,true);
  lifeRing(parts,-1.41,1.03,4.27);
}

function MarineHardware() {
  const shape=useMemo(dockHardware,[]);
  useEffect(()=>()=>shape.dispose(),[shape]);
  return <mesh name="Mooring lines, fenders, cleats and cupola" geometry={shape} castShadow receiveShadow>
    <meshStandardMaterial vertexColors roughness={.47} metalness={.132}/>
  </mesh>;
}

export default memo(function Harbor({night,small=false}) {
  const [ref,rig]=useBuildingLights(small?null:'marina',night);
  return <group ref={ref} userData={rig} name={small ? 'Café pier' : 'Marina and boathouse'}>
    <Parts build={small ? cafe : marina} night={night} architecture/>
    {small ? <Sign text="Café Pier" position={[-1.433,1.89,4.27]} yaw={Math.PI/2} width={1.86} height={.44}/> : <>
      <MarineHardware/>
      <Glazing items={harborGlass} opacity={.206} coastal/>
      <Letters text="MARINA" position={[center,3.856,front+.14]} width={2.41} height={.34} spacing={.36} night={night}/>
      <Letters text="MARINA" position={[center+3.805,2.93,ridge]} yaw={Math.PI/2} width={2.06} height={.268} spacing={.36} night={night}/>
      <Sign text="S T R E E T   1 9" position={[center,3.856,front-.146]} yaw={Math.PI} width={2.95} height={.47}/>
      <Letters text="BOATHOUSE" position={[center,3.856,back-.14]} width={2.88} height={.318} spacing={.11} night={night} yaw={Math.PI}/>
      <pointLight position={[center,3.4,3.6]} color="#ffe1b5" intensity={night ? 13 : 8} distance={6.3}/>
    </>}
    {night && <>
      <Pool x={-.83} z={7.26} y={.385} width={3.1} depth={3.62} opacity={.39}/>
      <Pool x={0} z={.82} y={.385} width={3.58} depth={4.8} opacity={.36}/>
      {!small && <Pool x={-2.46} z={6.32} y={.385} width={3.34} depth={2.88} opacity={.42}/>}
    </>}
  </group>;
});
