import React, { useMemo, useEffect } from 'react';
import { CanvasTexture, DoubleSide, SRGBColorSpace } from 'three';
import SimReady from '../shared/SimReady';
import { gymPlants } from './borderPlants.js';
import { Glazing, Instances, Parts, Pool, Sign } from './Parts';
import { belt, gymFinish, mat, mats, platform, platforms, tracks } from './gymPlan';

const ink = '#303a3c', steel = '#889697', chrome = '#dce3e1', rubber = '#242b2e';
const orange = '#cd5431', pine = '#276353', oak = '#c68c5a', cream = '#fff0cb';
const half = Math.PI / 2, sides = [-1, 1];
const benchPadY = .455, benchPadThickness = .105;

function bench({ box,metal,pad,rod }, x, z) {
  for (const d of sides) {
    metal(x,.085,z+d*.54,.54,.07,.12,ink);
    metal(x,.25,z+d*.54,.09,.36,.095,steel);
    for(const sign of sides) {
      pad(x+sign*.24,.083,z+d*.54,.086,.091,.135,rubber);
      rod(x+sign*.05,.277,z+d*.54,.019,.015,chrome,0,0,half);
    }
  }
  box(x,.376,z,.12,.084,1.38,ink);
  for(const [dz,length] of [[-.23,.98],[.51,.43]]) {
    pad(x,benchPadY,z+dz,.37,benchPadThickness,length,'#333a40');
    pad(x,benchPadY-.012,z+dz,.375,.007,length+.005,'#868b88');
    metal(x,benchPadY-.061,z+dz,.293,.03,length-.057,ink);
  }
}

function liftingStation(parts, x, plates) {
  const { box, tube, metal, rod, pad } = parts;
  const z = -7.15;
  box(x,platform.top-.013,platform.z,platform.width,.026,platform.depth,oak);
  for (const d of sides) {
    const post = x+d*.57;
    box(post,.093,z,.115,.088,1.64,ink);
    for (const dz of [-.61,.29]) {
      metal(post,1.18,z+dz,.081,2.21,.081,orange);
      metal(post,.168,z+dz,.096,.154,.096,ink);
      for(let i=0;i<20;i++) tube(post,.35+.09*i,z+dz+.041,.012,.003,'#242c2d',0,half);
      for(const h of [.134,.207,2.149,2.242]) rod(post+.049*d,h,z+dz,.014,.022,chrome,0,0,half);
    }
    pad(post,1.254,z+.396,.084,.03,.167,rubber);
    metal(post,1.255,z+.472,.083,.125,.02,ink);
    box(post,2.25,z-.16,.093,.101,1.02,ink);
    box(post,.74,z-.12,.083,.07,1,ink);
    box(post,1.215,z+.345,.083,.093,.24,steel);
    // A plate stack and collar on each end of the bar.
    for (let i = 0; i < 3; i++) {
      const cx=x+d*(.7+i*.064);
      tube(cx,1.29,z+.38,.226-i*.013,.056,i===2 ? plates : rubber,0,0,half);
      tube(cx+d*.027,1.29,z+.38,.191-i*.013,.006,i===2?'#141d20':ink,0,0,half);
      rod(cx+d*.03,1.29,z+.38,.078,.012,chrome,0,0,half);
    }
    rod(x+d*.879,1.29,z+.38,.061,.045,steel,0,0,half);
    rod(x+d*.33,1.29,z+.38,.022,.195,'#a4aaad',0,0,half);
    rod(x+d*.93,1.29,z+.38,.028,.262,chrome,0,0,half);
  }
  rod(x,1.29,z+.38,.018,2.13,chrome,0,0,half);
  tube(x,2.25,z+.29,.035,1.15,ink,0,0,half);
  bench(parts,x,z+.77);
}

function weights({ box, tube, rod, metal, pad }) {
  const x = -3.72;
  for (const d of sides) {
    box(x+d*1.63,.082,-3.36,.1,.08,.75,ink);
    box(x+d*1.63,.53,-3.36,.074,.96,.082,steel,0,-.33);
  }
  for (let row = 0; row < 3; row++) {
    const y = .31+row*.31, z = -3.22-row*.11;
    metal(x,y,z,3.44,.064,.29,ink);
    metal(x,y-.008,z+.149,3.44,.056,.017,steel);
    pad(x,y+.023,z+.141,3.34,.024,.027,rubber);
    for (let i = 0; i < 8; i++) {
      if (row === 2 && (i === 3 || i === 4)) continue; // Working pair in gymActivity.
      const cx = x+(i-3.5)*.407, r = .108-row*.014;
      rod(cx,y+r+.03,z,.018,.31,chrome,0,0,half);
      for (const d of sides) {
        tube(cx+d*.12,y+r+.03,z,r,.114,rubber,0,0,half);
        tube(cx+d*.178,y+r+.03,z,r*.84,.005,'#414b4c',0,0,half);
        tube(cx+d*.182,y+r+.03,z,.04,.012,orange,0,0,half);
        rod(cx+d*.19,y+r+.03,z,.014,.007,chrome,0,0,half);
      }
    }
  }
}

const consolePitch=-.52;

// Recessed LCDs share a single unlit texture and instanced plane.
function Consoles() {
  const display=useMemo(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=640;canvas.height=256;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#101f27';ctx.fillRect(0,0,640,256);
    ctx.fillStyle='#92acb4';
    ctx.font='600 21px system-ui';
    for(const [i,title] of ['KM/H','TIME','KM'].entries()) ctx.fillText(title,32+203*i,43);
    ctx.fillStyle='#e7f7ef';ctx.font='56px monospace';
    for(const [i,value] of ['0.0','00:00','0.00'].entries()) ctx.fillText(value,28+203*i,113);
    for(let i=0;i<54;i++) {
      ctx.fillStyle=i<6?'#ec9068':'#84bfb2';
      ctx.fillRect(27+i*11,219,7,-(12+42*Math.sin(i*.135)**2));
    }
    const texture=new CanvasTexture(canvas);
    texture.colorSpace=SRGBColorSpace;
    texture.anisotropy=4;
    return texture;
  },[]);
  useEffect(()=>()=>display.dispose(),[display]);
  const items=useMemo(()=>tracks.map(x=>[x,1.416,-6.963,.45,.18,1,'#ffffff',0,consolePitch]),[]);
  return <Instances items={items} luminous material={<meshBasicMaterial map={display} toneMapped={false}/>}>
    <planeGeometry/>
  </Instances>;
}

function treadmill({ box, metal, pad, rod, tube }, x) {
  const z=belt.z;
  metal(x,.134,z,.95,.158,2.09,ink);
  pad(x,belt.top-.023,z,belt.width,.046,belt.depth,'#43494a');
  pad(x,.273,z-.84,.94,.205,.449,steel);
  // Belt texture, hood vents and recessed rollers.
  for(let i=0;i<42;i++) box(x,belt.top,z-.612+.038*i,.67,.0016,.003,'#343939');
  rod(x,.158,z+1.01,.082,.78,steel,0,0,half);
  for(let i=-7;i<=7;i++) box(x+i*.033,.375,z-.889,.012,.003,.159,ink);
  for(const d of sides) {
    const edge=x+d*.413;
    metal(edge,.209,z,.139,.078,2.094,steel);
    pad(edge,.25,z,.095,.009,1.92,rubber);
    box(edge+d*.04,.255,z,.011,.003,1.88,orange);
    for(const dz of [-.81,.81]) pad(edge,.071,z+dz,.116,.086,.15,rubber);
    metal(edge,.756,z-.617,.076,1.179,.108,ink,0,.219);
    metal(edge,.762,z-.56,.052,1.163,.037,steel,0,.219);
    rod(edge,1.087,z-.215,.037,.781,steel,0,half+.112);
    tube(edge,1.062,z+.035,.041,.345,rubber,0,half+.112);
    rod(edge,1.083,z-.142,.042,.071,chrome,0,half+.112);
    // Recessed bottle pockets and incline keys.
    pad(x+d*.351,1.245,z-.392,.17,.067,.195,ink);
    tube(x+d*.351,1.281,z-.391,.065,.014,'#1a2528');
    for(let i=0;i<3;i++) pad(x+d*(.155+i*.047),1.241,z-.379,.032,.021,.034,i===0?orange:steel);
  }
  metal(x,1.224,z-.436,.873,.105,.28,ink);
  pad(x,1.376,z-.543,.628,.293,.111,'#21292a',0,consolePitch);
  pad(x,1.409,z-.496,.505,.224,.023,'#536366',0,consolePitch);
  tube(x,1.292,z-.365,.043,.03,'#b14835',0,.28);
}

function planter({ tube }, x, z) {
  tube(x,.212,z,.235,.401,cream);
  tube(x,.079,z,.237,.042,'#9b9588');
  tube(x,.415,z,.246,.046,'#d6c4a3');
  tube(x,.436,z,.219,.024,'#594333');
}

const rubberTiles=Array.from({length:45},(_,n)=>{
  const i=n%5,j=Math.floor(n/5);
  return [-5.87+i*1.06,.015,-.5-j,1.056,.03,.996,(i+j)%2 ? '#676b68' : '#626664'];
});

function gym(parts) {
  const { box, glow, tube, ball, pad, rod } = parts;
  // Local +Z leads onto the sidewalk. Keep both sides and the front open.
  box(0,-.16,-4.53,12.78,.32,9.04,ink);
  box(0,-.076,-4.53,12.8,.028,9.06,orange);
  for (let i = 0; i < 24; i++) {
    box(1.21+i*.22,.015,-4.5,.216,.03,9,['#d8b58c','#d9af7f','#d2a879'][i%3]);
  }
  // A turf lane marks the entrance and leaves the full route clear.
  for (const d of sides) {
    box(d*.98,.033,-4.49,.046,.005,8.97,cream);
    for (let i = 0; i < 16; i++) {
      const w = i%2 ? .15 : .34;
      box(d*(.98-w/2),.033,-.43-i*.5,w,.005,.043,cream);
    }
    for (let j = 0; j < 3; j++) box(d*.17,.034,-1.27-j*.32,.403,.006,.085,cream,-d*.5);
  }

  // A timber screen and double-sided marquees keep the gym identifiable
  // when the camera rotates to the far side of the street.
  box(0,1.5,-8.942,4.78,3,.206,ink);
  for (let i = -15; i <= 15; i++) box(i*.148,.84,-8.8,.078,1.68,.105,oak);
  box(0,2.39,-8.79,4.79,1.12,.116,ink);
  glow(0,1.81,-8.727,4.76,.052,.056,orange);
  for (const d of sides) {
    box(d*4.395,.23,-8.954,4,.46,.191,steel);
    for (let i = 0; i < 4; i++) box(d*(3.39+i*.977),1.6,-8.954,.072,2.77,.097,ink);
    box(d*4.395,.455,-8.846,4.02,.046,.286,'#938d83');
    box(d*4.395,2.29,-8.935,4.02,.049,.105,ink);
    box(d*6.317,1.475,-8.932,.126,2.96,.166,ink);
    box(d*4.395,2.836,-8.87,4,.203,.24,ink);
    glow(d*4.395,2.727,-8.779,3.84,.049,.094,cream);
    planter(parts,d*.965,-8.45);
    planter(parts,d*5.95,-.54);
  }
  box(0,3.013,-8.873,12.8,.162,.34,ink);
  glow(0,2.89,-9.051,4.71,.058,.018,orange);

  platforms.forEach((x,i)=>liftingStation(parts,x,i?'#407eb8':orange));
  weights(parts);
  for (const x of [-4.66,-2.78]) bench(parts,x,-1.64);
  for (const x of tracks) treadmill(parts,x);
  // Stretching mats, foam rollers and balance balls.
  for (const [x,c] of mats) {
    pad(x,gymFinish+mat.thickness/2,mat.z,mat.width,mat.thickness,mat.depth,c);
    tube(x,.127,-3.28,.083,.81,c,0,0,half);
    for(const d of sides) {
      box(x+d*.361,.0704,-2.31,.008,.001,1.842,'#d9cbb5');
      tube(x+d*.406,.127,-3.28,.052,.003,rubber,0,0,half);
    }
  }
  for (const d of sides) {
    const shade=d===1?'#829fa6':'#bd6948', az=-2.88+d*.405;
    ball(5.19,.405,az,.379,shade);
    for(let j=-9;j<=9;j++) {
      const dy=.036*j;
      tube(5.19,.405+dy,az,.38*Math.sqrt(1-(dy/.379)**2),.004,d===1?'#638489':'#994a36');
    }
    tube(5.21+d*.16,.366,-1.47,.125,.67,ink);
    tube(5.21+d*.16,.708,-1.47,.097,.017,orange);
    rod(5.21+d*.16,.718,-1.47,.063,.009,ink);
  }
}

export default function OpenGym({ night }) {
  const plants=useMemo(gymPlants,[]);
  useEffect(()=>()=>plants.dispose(),[plants]);
  // The 3 cm floor finish meets the entrance at local y=0.
  return <group name="Gym" position-y={-gymFinish}>
    <Parts build={gym} night={night}/>
    <mesh geometry={plants} name="Gym planting" castShadow receiveShadow>
      <meshStandardMaterial vertexColors side={DoubleSide} roughness={.652} userData={{surface:'leaf'}}/>
    </mesh>
    <Instances items={rubberTiles} material={
      <meshStandardMaterial roughness={.86} userData={{surface:'gymMat'}}/>
    }><boxGeometry/></Instances>
    <mesh position={[0,.015,-4.5]} receiveShadow>
      <boxGeometry args={[2.2,.03,9]}/>
      <meshStandardMaterial color={pine} roughness={.89} userData={{surface:'turf'}}/>
    </mesh>
    <Consoles/>
    <Glazing items={sides.map(d=>[d*4.395,1.617,-8.959,3.91,2.34,1,'#8faeb5'])}/>
    {/* Set the lockers beside the treadmills so there’s room to step off each belt. */}
    <group position={[5.65,.03,-8.36]}>
      <SimReady id="lockers" position={[0,0,0]} size={[1.08,2.1,.7]}/>
      {/* Scale the model's bench seat with the locker unit. */}
      <SimReady id="towel-stack" position={[-.27,.423*2.1/2.09,.25*.7/.83]} size={[.44,.15,.27]}/>
    </group>
    <SimReady id="cooler" position={[5.97,.03,-5.49]} size={[.4,1.6,.35]} yaw={-.48}/>
    <SimReady id="thermos" position={[-4.64,benchPadY+benchPadThickness/2,-2.08]}
      size={[.1,.26,.08]} yaw={-.22}/>
    {mats.map(([x,,yaw]) => <SimReady key={x} id="towel" position={[x,gymFinish+mat.thickness,-1.55]}
      size={[.409,.017,.209]} yaw={yaw}/>)}
    <Sign text="←  STRENGTH      /      CARDIO  →" position={[0,2.39,-8.721]} width={4.24} height={.5} face="bold 78px Arial"/>
    <Sign text="GYM" position={[0,2.17,-9.052]} width={4.26} height={1.16} face="bold italic 139px Arial" yaw={Math.PI}/>
    {night && [-3.7,3.7].map(x => <Pool key={x} x={x} z={-6.53} y={.062}
      width={5.17} depth={5.05} color="#ffcd8b" opacity={.32}/>)}
  </group>;
}
