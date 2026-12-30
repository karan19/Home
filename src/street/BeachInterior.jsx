import React, { memo, useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import FittedModel from '../components/FittedModel';
import SimReady from '../shared/SimReady';
import { Instances, Parts } from './Parts';
import { floors } from './beachPlan';

const pi=Math.PI, oak='#c38d57', walnut='#815537', linen='#fff1da', sea='#317673',
  sage='#8eb0a0', brass='#bc8a49', clay='#cb764d', iron='#303f3e';
const books=[sea,clay,linen,'#daaa57','#506372'];
const rooms=[
  {
    name:'Living room and kitchen', build:living, center:-3.03,
    furniture:[
      ['sofa',-3.03,5.88,[2.42,.88,1],pi],
      ['chair',-4.24,3.16,[.83,.79,.8],.84],
      ['plant',-4.48,5.08,[.84,1.56,.83],-.61],
    ],
    shades:[[-1.52,1.56,5.91,.24,.324],[1.72,2.17,4.28,.196,.236],[2.68,2.17,4.28,.196,.236]],
    pillows:[[-3.78,.704,5.84,.422,.434,.216,sea,.15,.26,.13],
      [-2.29,.714,5.847,.416,.455,.215,sage,-.2,.29,-.14],[-2.57,.626,5.682,.441,.277,.197,clay,.07,.36,.06]],
    shadows:[[-3.03,5.88,1.64,.77],[-3.02,4.36,.91,.49],[-4.24,3.16,.76,.63],[-4.48,5.08,.4,.38],
      [-1.52,5.91,.4,.4],[2.2,6.87,1.49,.6],[2.2,4.28,1.43,.7],[1.7,3.41,.43,.39],[2.69,3.41,.43,.39]],
  },
  {
    name:'Seaside suite', build:suite, center:-3.06,
    furniture:[
      ['bed',-3.06,6.05,[2.06,1.14,2.36],pi],
      ['chair',-4.19,1.11,[.795,.78,.77],2.33],
      ['plant',-4.52,3.58,[.91,1.72,.85],.93],
    ],
    shades:[[-4.52,1.03,6.73,.172,.232],[-1.58,1.03,6.73,.172,.232]],
    pillows:[[-3.52,1.006,6.549,.574,.368,.206,sea,.06,.41,.055],
      [-2.6,.985,6.552,.57,.388,.213,sea,-.052,.44,-.04],[-3.06,.994,6.375,.52,.236,.19,sage,0,.32,0],
      [-3.06,.435,4.37,1.42,.151,.48,sage]],
    shadows:[[-3.06,6.05,1.57,1.8],[-4.52,6.65,.51,.46],[-1.58,6.65,.51,.46],
      [-3.06,4.37,1.03,.43],[-4.19,1.11,.71,.64],[-3.22,.98,.4,.4],[-4.52,3.58,.46,.43]],
  },
];

// Rugs and soft contact shadows share a single floor decal. One canvas
// keeps fine woven borders and the fringe from aliasing at street scale.
function textile(c,room) {
  const bedroom=room.build===suite;
  c.scale(c.canvas.width/8.5,c.canvas.height/7.45);
  c.translate(5.14,0);
  c.save();
  c.translate(room.center,bedroom ? 5.23 : 4.342);
  const w=1.718,h=bedroom ? 1.574 : 1.629;
  c.fillStyle=bedroom ? '#d4bc95' : '#d5c5a4';
  c.fillRect(-w,-h,2*w,2*h);
  for(let i=0;i<650;i++) {
    c.fillStyle=i%3===0 ? '#fff8eb47' : '#68462218';
    c.fillRect(-w,-h+2*h*i/650,2*w,.003);
  }
  for(const side of [-1,1]) {
    for(let j=0;j<154;j++) {
      c.fillStyle=j%3===0 ? '#c6ae87' : '#e9d2aa';
      c.fillRect(-w+.02+j*.022,side*h,.012,side*(.062+.014*Math.cos(2*j)));
    }
    for(const [distance,width,color] of [[.064,.026,linen],[.12,.058,sea],[.18,.015,sea],[.26,.036,linen],[.31,.013,walnut]]) {
      c.fillStyle=color;
      c.fillRect(-w,side*(h-distance),2*w,side*width);
    }
  }
  c.rotate(pi/4);
  c.lineWidth=.014;
  for(let i=-5;i<=5;i++) for(let j=-4;j<=4;j++) {
    c.strokeStyle=(i+j)%2 ? '#fff9e570' : '#94735670';
    c.strokeRect((i+j)*.217-.05,(i-j)*.217-.05,.1,.1);
  }
  c.restore();
  for(const [x,z,a,b] of room.shadows) {
    c.save();
    c.translate(x,z);
    c.scale(a,b);
    const shade=c.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'rgba(35,17,8,.52)');
    shade.addColorStop(.59,'rgba(51,27,9,.28)');
    shade.addColorStop(1,'rgba(48,29,13,0)');
    c.fillStyle=shade;
    c.fillRect(-1,-1,2,2);
    c.restore();
  }
}

// Two original coastal screen prints in the same palette as the textiles.
function print(c,room) {
  const bedroom=room.build===suite;
  c.fillStyle=bedroom ? '#d8e3df' : '#efc79e';
  c.fillRect(0,0,768,384);
  c.fillStyle=bedroom ? '#fff2ce' : '#c9623f';
  c.beginPath();
  c.arc(bedroom ? 480 : 280,127,69,0,2*pi);
  c.fill();
  const coast=(color,height,amplitude,phase,slope)=>{
    c.fillStyle=color;
    c.beginPath();
    c.moveTo(-1,384);
    for(let x=0;x<=768;x+=3) {
      c.lineTo(x,height+amplitude*(Math.sin(x*.009+phase)+.22*Math.sin(x*.032+phase))+slope*x);
    }
    c.lineTo(768,384);
    c.fill();
  };
  coast(bedroom ? '#729b9b' : '#c8875e',163,34,2,-.026);
  coast('#4a7977',128,29,-.8,.21);
  coast('#234e55',329,36,2.6,-.294);
  coast(bedroom ? '#6e9ea1' : '#76aaa5',216,1.6,0,0);
  for(let j=0;j<43;j++) {
    c.fillStyle='#ffedca9e';
    c.fillRect((bedroom ? 480 : 280)+Math.sin(4*j)*j-18,218+j*3,18+Math.sin(j)*12,1.7);
  }
  coast('#417779',305,11,.52,-.02);
  coast('#fff0cb',346,18,.41,-.025);
  coast('#d6a470',356,18,.42,-.024);
  c.translate(bedroom ? 310 : 468,256);
  c.fillStyle='#fff6df';
  c.beginPath();
  c.moveTo(0,-7); c.lineTo(0,-77); c.lineTo(-42,-7);
  c.moveTo(6,-7); c.lineTo(6,-61); c.lineTo(35,-7);
  c.fill();
  c.fillStyle='#283f49';
  c.beginPath();
  c.moveTo(-49,0); c.lineTo(48,0); c.lineTo(33,12); c.lineTo(-36,12);
  c.fill();
}

function Finish({room,ground=false}) {
  const texture=useMemo(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=ground ? 1024 : 768;
    canvas.height=ground ? 896 : 384;
    (ground ? textile : print)(canvas.getContext('2d'),room);
    const map=new CanvasTexture(canvas);
    map.colorSpace=SRGBColorSpace;
    map.anisotropy=4;
    return map;
  },[room,ground]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return <mesh position={ground ? [-.89,.009,3.725] : [room.center,1.929,7.391]}
    rotation={ground ? [-pi/2,0,0] : [0,pi,0]} receiveShadow>
    <planeGeometry args={ground ? [8.5,7.45] : [1.882,.941]}/>
    <meshStandardMaterial map={texture} roughness={.88} transparent={ground} depthWrite={!ground}/>
  </mesh>;
}

function stack({box},x,y,z) {
  for(let j=0;j<3;j++) {
    const h=y+.043*j;
    box(x,h+.022,z,.279,.042,.196,books[j],j*.14);
    box(x,h+.022,z,.28,.028,.198,linen,j*.14);
  }
}

function vase({tube,leaf},x,y,z) {
  leaf(x,y+.084,z,.087,.099,.087,sage);
  tube(x,y+.168,z,.039,.068,sage);
  for(let i=0;i<8;i++) {
    const a=i*2.4, r=i%2 ? .095 : .073;
    leaf(x+Math.sin(a)*r,y+.262+.03*Math.sin(i),z+r*Math.cos(a),.038,.022,.126,
      i%2 ? '#618458' : '#396844',a,-.58);
  }
}

function kitchen(parts) {
  const {box,tube,leaf,glow}=parts;
  // Stone-topped cabinetry, a tiled splashback and two open oak shelves.
  box(2.2,.457,6.98,1.94,.89,.89,walnut);
  box(2.2,.928,6.98,2,.068,.96,linen);
  for(let i=0;i<3;i++) {
    const x=1.555+i*.645;
    box(x,.487,6.52,.635,.789,.042,sea);
    box(x,.796,6.48,.198,.018,.04,brass);
  }
  box(2.2,1.712,7.448,2,1.51,.06,linen);
  for(let i=0;i<11;i++) for(let j=0;j<5;j++) {
    box(1.296+i*.181,1.116+j*.299,7.409,.174,.29,.037,[sage,'#aec3ad','#9ab8aa'][(i*i+j)%3]);
  }
  for(const y of [1.577,2.04]) box(2.2,y,7.232,2,.055,.409,oak);
  glow(2.2,1.539,7.087,1.898,.016,.024,'#ffe4ac');
  for(const x of [1.484,1.764,2.042]) {
    tube(x,2.191,7.213,.097,.25,linen);
    tube(x,2.324,7.213,.102,.026,oak);
  }
  vase(parts,2.921,2.08,7.21);
  for(let i=0;i<8;i++) tube(1.541,1.622+i*.028,7.212,.159,.021,linen);
  for(const x of [2.22,2.438,2.656,2.874]) {
    tube(x,1.684,7.201,.073,.158,x>2.5 ? clay : linen);
    tube(x,1.766,7.201,.06,.007,walnut);
  }
  // Recessed sink with a brass gooseneck faucet and an induction hob.
  box(1.706,.969,6.86,.582,.019,.461,iron);
  box(1.706,.981,6.86,.517,.01,.394,'#718d8a');
  tube(1.661,1.115,7.154,.022,.316,brass);
  tube(1.661,1.261,7.035,.021,.253,brass,0,pi/2);
  tube(1.661,1.224,6.918,.022,.081,brass);
  box(2.391,.974,6.834,.409,.027,.517,iron);
  for(const z of [6.715,6.956]) tube(2.391,.99,z,.096,.011,'#607172');
  // Fluted breakfast counter and two upholstered stools.
  box(2.2,.482,4.28,1.766,.924,.64,walnut);
  for(let i=0;i<31;i++) box(1.333+i*.0578,.501,3.941,.047,.88,.052,oak);
  box(2.2,.977,4.28,1.92,.072,.86,linen);
  tube(2.391,1.053,4.278,.193,.089,sea);
  for(let i=0;i<6;i++) leaf(2.391+.097*Math.sin(i*1.2),1.123,4.278+.097*Math.cos(i*1.2),
    .056,.048,.064,i%2 ? '#e2b347' : '#de7637');
  for(const x of [1.7,2.69]) {
    for(const dx of [-.121,.121]) {
      for(const dz of [-.121,.121]) tube(x+dx,.323,3.41+dz,.023,.646,walnut);
      box(x+dx,.232,3.41,.029,.031,.251,brass);
    }
    box(x,.232,3.289,.262,.031,.029,brass);
    tube(x,.66,3.41,.213,.064,oak);
    tube(x,.726,3.41,.225,.083,sea);
  }
}

function living(parts) {
  const {box,tube}=parts;
  kitchen(parts);
  tube(-1.52,.022,5.91,.192,.044,walnut);
  tube(-1.52,.794,5.91,.018,1.54,brass);
  tube(-3.02,.188,4.36,.199,.36,oak);
  box(-3.02,.356,4.36,1.038,.079,.534,walnut);
  box(-3.02,.408,4.36,1.24,.054,.7,oak);
  stack(parts,-2.747,.435,4.305);
  vase(parts,-3.371,.451,4.442);
}

function suite(parts) {
  const {box,tube,leaf}=parts;
  for(const x of [-4.52,-1.58]) {
    for(const dx of [-.245,.245]) for(const dz of [-.23,.23]) tube(x+dx,.099,6.65+dz,.026,.198,walnut);
    box(x,.366,6.65,.621,.441,.616,walnut);
    box(x,.595,6.65,.66,.052,.64,oak);
    for(const y of [.266,.475]) {
      box(x,y,6.337,.601,.194,.052,oak);
      box(x,y,6.292,.126,.016,.052,brass);
    }
    leaf(x,.75,6.73,.105,.141,.105,sea);
    tube(x,.88,6.73,.026,.15,brass);
  }
  // Padded end-of-bed bench and a window reading spot.
  for(const dx of [-.561,.561]) for(const dz of [-.159,.159]) tube(-3.06+dx,.185,4.37+dz,.032,.37,walnut);
  box(-3.06,.337,4.37,1.391,.072,.451,oak);
  tube(-3.22,.038,.98,.207,.068,walnut);
  tube(-3.22,.246,.98,.033,.471,brass);
  tube(-3.22,.508,.98,.25,.064,oak);
  stack(parts,-3.22,.54,.98);
}

function furnish(room) {
  return parts=>{
    const {box,tube}=parts;
    box(room.center,1.929,7.452,2.219,1.246,.072,walnut);
    box(room.center,1.929,7.411,2.155,1.181,.027,linen);
    for(const [x,y,z,r,h] of room.shades) {
      for(const side of [-1,1]) tube(x,y+side*h/2,z,r+.004,.013,oak);
      if (y>2) {
        tube(x,2.851,z,.072,.048,iron);
        tube(x,2.5,z,.009,.682,iron);
        for(let i=0;i<16;i++) tube(x+r*Math.sin(i*pi/8),y,z+r*Math.cos(i*pi/8),.006,h,oak);
      }
    }
    room.build(parts);
  };
}

const builders=rooms.map(furnish);

export default memo(function BeachInterior({night}) {
  const cushion=useMemo(()=>new RoundedBoxGeometry(1,1,1,2,.245),[]);
  useEffect(()=>()=>cushion.dispose(),[cushion]);
  return rooms.map((room,i)=><group key={room.name} name={room.name} position-y={floors[i]}>
    <Parts build={builders[i]} night={night}/>
    <Finish room={room} ground/>
    <Finish room={room}/>
    <Instances items={room.pillows} geometry={cushion}/>
    <Instances luminous={night} items={room.shades.map(([x,y,z,r,h])=>[x,y,z,r,h,r,night ? '#ffe4b1' : linen])}>
      <cylinderGeometry args={[1,1,1,28]}/>
    </Instances>
    {room.furniture.map(([id,x,z,size,yaw])=><group key={id} position={[x,0,z]} rotation-y={yaw}>
      <FittedModel modelPath={'/models/'+id+'/'+id+'.glb'} modelSize={size} name={id}/>
    </group>)}
    {i===0 && <SimReady id="toaster" position={[2.917,.966,6.931]} size={[.298,.234,.218]} yaw={pi}/>}
  </group>);
});
