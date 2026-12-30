import React, { memo, useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { pillowGeometry, shadeGeometry } from './textiles.js';
import FittedModel from '../components/FittedModel';
import AstronomyPrint from '../shared/AstronomyPrint';
import FloorContacts from '../components/FloorContacts';
import SimReady from '../shared/SimReady';
import { Instances, Parts } from './Parts';
import { floors } from './beachPlan';

const pi=Math.PI, oak='#c38d57', walnut='#815537', linen='#fff1da', sea='#317673',
  sage='#8eb0a0', brass='#bc8a49', clay='#cb764d', iron='#303f3e';
const books=[sea,clay,linen,'#daaa57','#506372'];
const rooms=[
  {
    name:'Ocean lounge and galley',build:living,center:2.64,
    furniture:[
      ['sofa',2.64,4.28,[2.42,.88,1],pi],
      ['chair',4.35,1.87,[.83,.79,.8],-.96],
      ['plant',4.53,4.18,[.84,1.56,.83],-.61],
      ['chair',1.59,6.26,[.64,.87,.68],pi/2],
      ['chair',4.21,6.26,[.64,.87,.68],-pi/2],
    ],
    shades:[[1.08,1.56,4.31,.24,.324],[-2.31,2.17,4.28,.196,.236],[-1.35,2.17,4.28,.196,.236],
      [2.9,2.04,6.26,.37,.242]],
    pillows:[[1.89,.704,4.24,.422,.434,.216,sea,.15,.26,.13],
      [3.38,.714,4.247,.416,.455,.215,sage,-.2,.29,-.14],[3.1,.626,4.082,.441,.277,.197,clay,.07,.36,.06]],
    shadows:[[2.64,4.28,1.64,.77],[2.64,2.67,.91,.49],[4.35,1.87,.76,.63],[4.53,4.18,.4,.38],
      [1.08,4.31,.4,.4],[-1.83,6.87,1.49,.6],[-1.83,4.28,1.43,.7],[-2.33,3.41,.43,.39],[-1.34,3.41,.43,.39],
      [2.9,6.26,1.87,.74],[-.25,6.98,.71,.7]],
  },
  {
    name:'Seaside suite and dressing room',build:suite,center:2.47,
    furniture:[
      ['bed',2.47,6.05,[2.06,1.14,2.36],pi],
      ['chair',3.91,.66,[.92,.84,.88],-2.24],
      ['plant',4.58,3.78,[.91,1.72,.85],.93],
    ],
    shades:[[1.01,1.03,6.73,.172,.232],[3.95,1.03,6.73,.172,.232]],
    pillows:[[2.01,1.006,6.549,.574,.368,.206,sea,.06,.41,.055],
      [2.93,.985,6.552,.57,.388,.213,sea,-.052,.44,-.04],[2.47,.994,6.375,.52,.236,.19,sage,0,.32,0],
      [2.47,.435,4.37,1.42,.48,.16,sage,0,-pi/2]],
    shadows:[[2.47,6.05,1.57,1.8],[1.01,6.65,.51,.46],[3.95,6.65,.51,.46],
      [2.47,4.37,1.03,.43],[3.91,.66,.71,.64],[2.84,.54,.4,.4],[4.58,3.78,.46,.43]],
  },
];

// Rugs and soft contact shadows share a single floor decal. One canvas
// keeps fine woven borders and the fringe from aliasing at street scale.
function textile(c,room) {
  const bedroom=room.build===suite;
  c.scale(c.canvas.width/10.28,c.canvas.height/7.45);
  c.translate(5.14,0);
  c.save();
  c.translate(room.center,bedroom ? 5.23 : 3.188);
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
    shade.addColorStop(0,'rgba(35,17,8,.28)');
    shade.addColorStop(.59,'rgba(51,27,9,.155)');
    shade.addColorStop(1,'rgba(48,29,13,0)');
    c.fillStyle=shade;
    c.fillRect(-1,-1,2,2);
    c.restore();
  }
}

// A screen print in the same palette as the lounge textiles.
function print(c) {
  c.fillStyle='#efc79e';
  c.fillRect(0,0,768,384);
  c.fillStyle='#c9623f';
  c.beginPath();
  c.arc(280,127,69,0,2*pi);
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
  coast('#c8875e',163,34,2,-.026);
  coast('#4a7977',128,29,-.8,.21);
  coast('#234e55',329,36,2.6,-.294);
  coast('#76aaa5',216,1.6,0,0);
  for(let j=0;j<43;j++) {
    c.fillStyle='#ffedca9e';
    c.fillRect((280)+Math.sin(4*j)*j-18,218+j*3,18+Math.sin(j)*12,1.7);
  }
  coast('#417779',305,11,.52,-.02);
  coast('#fff0cb',346,18,.41,-.025);
  coast('#d6a470',356,18,.42,-.024);
  c.translate(468,256);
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
    canvas.width=ground ? 1536 : 768;
    canvas.height=ground ? 1152 : 384;
    (ground ? textile : print)(canvas.getContext('2d'),room);
    const map=new CanvasTexture(canvas);
    map.colorSpace=SRGBColorSpace;
    map.anisotropy=8;
    return map;
  },[room,ground]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return <mesh position={ground ? [0,.009,3.725] : [room.center,1.929,7.391]}
    rotation={ground ? [-pi/2,0,0] : [0,pi,0]} renderOrder={ground?-2:0} receiveShadow>
    <planeGeometry args={ground ? [10.28,7.45] : [1.882,.941]}/>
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

function kitchen(parts) {
  const {box,tube,leaf,rod,glow}=parts;
  // Stone-topped cabinetry, a tiled splashback and two open oak shelves.
  box(-1.83,.457,6.98,1.94,.89,.89,walnut);
  box(-1.83,.928,6.98,2,.068,.96,linen);
  for(let i=0;i<3;i++) {
    const x=-2.475+i*.645;
    box(x,.487,6.52,.635,.789,.042,sea);
    box(x,.796,6.48,.198,.018,.04,brass);
  }
  box(-1.83,1.712,7.448,2,1.51,.06,linen);
  for(let i=0;i<11;i++) for(let j=0;j<5;j++) {
    box(-2.734+i*.181,1.116+j*.299,7.409,.174,.29,.037,[sage,'#aec3ad','#9ab8aa'][(i*i+j)%3]);
  }
  for(const y of [1.577,2.04]) box(-1.83,y,7.232,2,.055,.409,oak);
  glow(-1.83,1.539,7.087,1.898,.016,.024,'#ffe4ac');
  for(const x of [-2.546,-2.266,-1.988]) {
    tube(x,2.191,7.213,.097,.25,linen);
    tube(x,2.324,7.213,.102,.026,oak);
  }
  for(let i=0;i<8;i++) tube(-2.489,1.622+i*.028,7.212,.159,.021,linen);
  for(const x of [-1.81,-1.592,-1.374,-1.156]) {
    tube(x,1.684,7.201,.073,.158,x> -1.53 ? clay : linen);
    tube(x,1.766,7.201,.06,.007,walnut);
  }
  // Recessed sink with a brass gooseneck faucet and an induction hob.
  box(-2.324,.969,6.86,.582,.019,.461,iron);
  box(-2.324,.981,6.86,.517,.01,.394,'#718d8a');
  rod(-2.369,1.115,7.154,.022,.316,brass);
  rod(-2.369,1.261,7.035,.021,.253,brass,0,pi/2);
  rod(-2.369,1.224,6.918,.022,.081,brass);
  box(-1.639,.974,6.834,.409,.027,.517,iron);
  for(const z of [6.715,6.956]) tube(-1.639,.99,z,.096,.011,'#607172');
  // Fluted breakfast counter and two upholstered stools.
  box(-1.83,.482,4.28,1.766,.924,.64,walnut);
  for(let i=0;i<31;i++) box(-2.697+i*.0578,.501,3.941,.047,.88,.052,oak);
  box(-1.83,.977,4.28,1.92,.072,.86,linen);
  tube(-1.639,1.053,4.278,.193,.089,sea);
  for(let i=0;i<6;i++) leaf(-1.639+.097*Math.sin(i*1.2),1.123,4.278+.097*Math.cos(i*1.2),
    .056,.048,.064,i%2 ? '#e2b347' : '#de7637');
  for(const x of [-2.33,-1.34]) {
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
  const {box,tube,metal,pad,glow}=parts;
  kitchen(parts);
  // A food cupboard ends the galley run next to the integrated fridge.
  box(.515,1.199,7.04,.654,2.398,.838,walnut);
  for(let i=0;i<2;i++) {
    box(.352+i*.33,1.221,6.608,.313,2.325,.046,oak);
    box(.477+i*.08,1.12,6.569,.018,.394,.031,brass);
  }
  tube(1.08,.022,4.31,.192,.044,walnut);
  tube(1.08,.794,4.31,.018,1.54,brass);
  stack(parts,2.878,.433,2.674);
  // Bookmatched dining table, tapered pedestal and stoneware for two.
  tube(2.9,.053,6.26,.388,.079,iron);
  tube(2.9,.379,6.26,.137,.683,walnut);
  box(2.9,.703,6.26,1.72,.068,.871,walnut);
  box(2.9,.753,6.26,1.803,.053,.963,oak);
  box(2.9,.785,6.26,.398,.009,.94,sage);
  for(const x of [2.34,3.46]) {
    tube(x,.79,6.26,.212,.016,linen);
    tube(x,.808,6.26,.177,.024,sea);
    tube(x,.822,6.26,.158,.009,linen);
    const sign=Math.sign(x-2.9);
    pad(x,.791,6.002,.253,.017,.071,linen);
    // A satin brass fork on a folded napkin. Lay the knife opposite.
    metal(x+.026*sign,.803,6.002,.146,.007,.015,brass);
    metal(x-.058*sign,.803,6.002,.026,.006,.026,brass);
    for(let j=-1;j<=1;j++) metal(x-.09*sign,.804,6.002+.011*j,.043,.005,.005,brass);
    metal(x+.045*sign,.793,6.511,.128,.011,.016,walnut);
    metal(x-.061*sign,.794,6.511,.099,.006,.018,'#cad5ce');
  }
  glow(2.9,1.935,6.26,.209,.023,.209,'#ffe9be');
}

function suite(parts) {
  const {box,tube,metal,rod,glow}=parts;
  for(const x of [1.01,3.95]) {
    for(const dx of [-.245,.245]) for(const dz of [-.23,.23]) tube(x+dx,.099,6.65+dz,.026,.198,walnut);
    box(x,.366,6.65,.621,.441,.616,'#533829');
    box(x,.595,6.65,.66,.052,.64,oak);
    box(x,.367,6.947,.631,.438,.062,walnut);
    for(const s of [-1,1]) box(x+.303*s,.366,6.65,.031,.44,.61,walnut);
    for(const y of [.266,.475]) {
      box(x,y,6.337,.574,.19,.052,oak);
      metal(x,y+.015,6.273,.142,.014,.017,brass);
      for(const s of [-1,1]) metal(x+.052*s,y+.013,6.295,.012,.016,.043,brass);
    }
    rod(x,.632,6.73,.084,.02,brass);
    rod(x,.885,6.73,.053,.016,brass);
    rod(x,.926,6.73,.032,.078,brass);
    rod(x,1.157,6.73,.02,.027,brass);
  }
  // Padded end-of-bed bench and a window reading spot.
  for(const dx of [-.561,.561]) for(const dz of [-.159,.159]) tube(2.47+dx,.185,4.37+dz,.032,.37,walnut);
  box(2.47,.337,4.37,1.391,.072,.451,oak);
  tube(2.84,.038,.54,.207,.068,walnut);
  tube(2.84,.246,.54,.033,.471,brass);
  tube(2.84,.508,.54,.25,.064,oak);
  stack(parts,2.84,.54,.54);
  stack(parts,1.163,.623,6.521);
  // A louvred wardrobe separates the landing from the washstand.
  box(-2.969,1.305,4.4,.707,2.608,2.779,walnut);
  for(let i=0;i<4;i++) {
    const z=3.363+i*.691;
    box(-2.61,1.32,z,.046,2.539,.68,oak);
    for(let j=0;j<19;j++) box(-2.564,1.53+j*.053,z,.051,.028,.577,walnut,0,0,-.35);
    box(-2.55,1.191,z+(i%2?-.223:.223),.059,.39,.029,brass);
  }
  box(-1.25,.416,2.84,1.39,.813,.665,walnut);
  box(-1.25,.832,2.84,1.416,.048,.692,linen);
  box(-.946,.492,4.64,.71,.653,1.39,walnut);
  box(-.946,.855,4.64,.766,.085,1.437,linen);
  tube(-1.02,.961,4.78,.235,.148,'#fbfaf0');
  tube(-1.02,1.039,4.78,.209,.012,'#bfc8bf');
  tube(-.739,1.035,4.78,.021,.28,brass);
  box(-.857,1.163,4.78,.232,.026,.037,brass);
  box(-.561,1.728,4.78,.054,1.094,1.006,brass);
  box(-.596,1.728,4.78,.028,1.052,.97,'#a8bab9');
  for(const z of [4.23,5.34]) glow(-.621,1.745,z,.037,1.07,.036,'#fff1ce');
  for(const x of [.245,.446,.641,4.311,4.512,4.713]) box(x,1.41,7.421,.119,2.804,.057,walnut);
}

function furnish(room) {
  return parts=>{
    const {box,tube,rod,metal}=parts;
    // A slim rail anchored beside the corner glazing. Keep the fabric
    // gathered just clear of the panels which slide into the wall.
    const railY=room.build===suite?2.817:2.701;
    rod(5.015,railY,4.45,.016,3.887,brass,0,pi/2);
    for (const z of [2.55,4.322,6.32]) metal(5.083,railY,z,.138,.021,.028,brass);
    for (const z of [2.48,6.42]) rod(5.015,railY,z,.028,.034,brass,0,pi/2);
    box(room.center,1.929,7.452,2.219,1.246,.072,walnut);
    box(room.center,1.929,7.411,2.155,1.181,.027,linen);
    for(const [x,y,z,r,h] of room.shades) {
      if (y>2) {
        tube(x,2.793,z,.072,.033,iron);
        tube(x,(2.786+y)/2,z,.006,2.786-y,iron);
        tube(x,y+h/2+.028,z,.036,.073,brass);
        for(let i=0;i<12;i++) {
          const a=i*pi/6;
          tube(x+.882*r*Math.sin(a),y,z+.882*r*Math.cos(a),.004,h*1.024,oak,
            a,-Math.atan2(r*.23,h));
        }
      }
    }
    room.build(parts);
  };
}

const builders=rooms.map(furnish);

const levels=floors.map(y=>({x:0,y,z:3.225,width:10.58,depth:8.91,lift:.012}));
export default memo(function BeachInterior({night,children}) {
  const interior=useRef();
  const cushion=useMemo(pillowGeometry,[]),shade=useMemo(shadeGeometry,[]);
  useEffect(()=>()=>{cushion.dispose();shade.dispose();},[cushion,shade]);
  return <group ref={interior}>
    {children}
    <FloorContacts house={interior} levels={levels} strength={.89}/>
    {rooms.map((room,i)=><group key={room.name} name={room.name} position-y={floors[i]}>
    <Parts build={builders[i]} night={night}/>
    <Finish room={room} ground/>
    {i===1 ? <AstronomyPrint name="lunar-studies" position={[room.center,1.929,7.391]}
      rotation-y={pi} size={[1.882,.941]}/> : <Finish room={room}/>}
    <Instances items={room.pillows} geometry={cushion} material={
      <meshStandardMaterial vertexColors roughness={.92} userData={{surface:'linen'}}/>
    }/>
    <Instances geometry={shade} luminous={night}
      items={room.shades.map(([x,y,z,r,h])=>[x,y,z,r,h,r,night ? '#ffe4b1' : linen])}
      material={night ? <meshBasicMaterial vertexColors toneMapped={false}/> :
      <meshStandardMaterial vertexColors roughness={.88} userData={{surface:'linen'}}/>}/>
    {room.furniture.map(([id,x,z,size,yaw])=><group key={id+x} position={[x,0,z]} rotation-y={yaw}>
      <FittedModel modelPath={'/models/'+id+'/'+id+'.glb'} modelSize={size} name={id}/>
    </group>)}
    {i===0 ? <>
      <SimReady id="toaster" position={[-1.113,.966,6.931]} size={[.298,.234,.218]} yaw={pi}/>
      <SimReady id="fridge" position={[-.303,0,6.975]} size={[.921,2.203,.926]} yaw={pi}/>
      <SimReady id="coffee-table" position={[2.64,0,2.67]} size={[1.304,.431,.721]}/>
    </> : <>
      <SimReady id="towel-stack" position={[-1.35,.862,2.798]} size={[.512,.193,.387]}/>
      <SimReady id="notebook" position={[-1.042,.905,4.145]} size={[.233,.024,.259]} yaw={-.41}/>
    </>}
    </group>)}
  </group>;
});
