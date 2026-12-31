import React, { memo, useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, Color, LatheGeometry, SRGBColorSpace, Vector2 } from 'three';
import { Box, RoomSurface } from '../shared/Furniture';
import Countertop from '../components/ground-floor/kitchen/Countertop';
import { galleyPottery, washBasin } from './shorePottery.js';
import { pillowGeometry, shadeGeometry } from './textiles.js';
import FittedModel from '../components/FittedModel';
import AstronomyPrint from '../shared/AstronomyPrint';
import FloorContacts from '../components/FloorContacts';
import SimReady from '../shared/SimReady';
import { Instances, Parts } from './Parts';
import { beachKitchen, diningChairs, diningX, diningZ, floors, inHouse, placeSettings, suiteBed, tops } from './beachPlan';

const pi=Math.PI, oak='#c38d57', walnut='#815537', linen='#fff1da', sea='#317673',
  sage='#8eb0a0', brass='#bc8a49', clay='#cb764d', iron='#303f3e';
const books=[sea,clay,linen,'#daaa57','#506372'];
const {bar,dining,dressing,galley}=tops;
const {x:bedX,z:bedZ,size:bedSize,benchZ}=suiteBed;
const bedDepth=bedSize[2];
const rooms=[
  {
    name:'Ocean lounge and galley',build:living,center:2.64,
    furniture:[
      ['sofa',2.64,4.28,[2.42,.88,1],pi],
      ['chair',4.35,1.87,[.83,.79,.8],-.96],
      ['plant',4.53,4.18,[.84,1.56,.83],-.61],
      ...diningChairs.xs.map((x,i)=>['chair',x,diningZ,diningChairs.size,i?-pi/2:pi/2]),
    ],
    shades:[[1.08,1.56,4.31,.24,.324],[-2.31,bar+1.157,4.28,.196,.236],[-1.35,bar+1.157,4.28,.196,.236],
      [diningX,dining+1.26,diningZ,.37,.242]],
    pillows:[[1.89,.681,4.24,.443,.435,.239,'#557e76',.15,.308,.121],
      [3.38,.689,4.247,.457,.452,.246,sage,-.2,.34,-.12],[3.1,.621,4.082,.463,.283,.224,'#ba7250',.07,.388,.04]],
    shadows:[[2.64,4.28,1.64,.77],[2.64,2.67,.91,.49],[4.35,1.87,.76,.63],[4.53,4.18,.4,.38],
      [1.08,4.31,.4,.4],[-1.83,6.87,1.49,.6],[-1.83,4.28,1.43,.7],[-2.33,3.41,.43,.39],[-1.34,3.41,.43,.39],
      [diningX,diningZ,1.87,.74],[-.25,6.98,.71,.7]],
  },
  {
    name:'Seaside suite and dressing room',build:suite,center:2.47,
    furniture:[
      ['bed',bedX,bedZ,bedSize,pi],
      ['chair',3.91,.66,[.92,.84,.88],-2.24],
      ['plant',4.58,3.78,[.91,1.72,.85],.93],
    ],
    shades:[[1.01,1.03,6.73,.172,.232],[3.95,1.03,6.73,.172,.232]],
    pillows:[[2.01,1.006,bedZ+bedDepth*.212,.574,.368,.206,sea,.06,.41,.055],
      [2.93,.985,bedZ+bedDepth*.213,.57,.388,.213,sea,-.052,.44,-.04],[bedX,.994,bedZ+bedDepth*.138,.52,.236,.19,sage,0,.32,0],
      [bedX,.435,benchZ,1.42,.48,.16,sage,0,-pi/2]],
    shadows:[[bedX,bedZ,1.57,bedDepth*.76],[1.01,6.65,.51,.46],[3.95,6.65,.51,.46],
      [bedX,benchZ,1.03,.43],[3.91,.66,.71,.64],[2.84,.54,.4,.4],[4.58,3.78,.46,.43]],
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

function kitchen({box,tube,rod,metal,glow,pad}) {
  // Open under the stainless basin. Seat the sides and back on a
  // recessed plinth and run the pull rails across the framed fronts.
  const floor=galley-.061, side=galley-.189;
  box(-1.83,.067,7.002,1.883,.134,.74,'#513c32');
  box(-1.83,.409,6.98,1.94,.561,.89,walnut);
  box(-1.83,(floor+.68)/2,7.401,1.94,floor-.68,.041,walnut);
  for (const x of [-2.789,-2.161,-1.5,-.871]) box(x,(floor+.68)/2,6.98,.02,floor-.68,.883,walnut);
  for(let i=0;i<3;i++) {
    const x=-2.475+i*.645;
    box(x,.128+side/2,6.543,.641,side,.043,'#44766e');
    for(const s of [-1,1]) {
      box(x+.291*s,.128+side/2,6.51,.055,side,.026,sea);
      box(x,.128+side/2+s*(side/2-.033),6.51,.528,.066,.026,sea);
      rod(x+s*.092,galley-.181,6.473,.009,.061,brass,0,pi/2);
    }
    rod(x,galley-.181,6.442,.009,.223,brass,0,0,pi/2);
  }
  for(const y of [1.577,2.04]) {
    box(-1.83,y,7.232,2,.055,.409,oak);
    for(const x of [-2.689,-.97]) {
      box(x,y-.132,7.359,.036,.216,.028,'#875b3b');
      box(x,y-.041,7.232,.034,.026,.345,'#875b3b');
      rod(x,y-.141,7.216,.009,.31,brass,0,-.944);
    }
  }
  box(-1.83,1.546,7.087,1.738,.012,.047,'#644d36');
  glow(-1.83,1.538,7.087,1.691,.006,.032,'#ffe4ac');
  // A two-zone induction surface with ceramic rings and recessed controls.
  pad(-1.639,galley+.008,6.834,.409,.016,.517,'#171f22');
  for(const z of [6.746,6.957]) {
    for(const [r,y,c] of [[.094,.017,'#89908f'],[.092,.018,'#242a2a'],
      [.063,.019,'#646966'],[.0615,.020,'#252928']])
      rod(-1.639,galley+y,z,r,.0013,c);
  }
  for(const x of [-1.73,-1.66,-1.59,-1.544]) rod(x,galley+.017,6.605,.008,.002,'#b5aaa0');
  box(-1.62,galley+.017,6.607,.019,.002,.003,'#b15134');

  // Fluted breakfast counter and two brass-trimmed upholstered stools.
  box(-1.83,.05,4.28,1.725,.1,.584,'#503825');
  box(-1.83,(bar+.04)/2,4.28,1.766,bar-.104,.64,walnut);
  for(let i=0;i<31;i++) box(-2.697+i*.0578,bar/2+.024,3.941,.047,bar-.132,.052,oak);
  for(const x of [-2.33,-1.34]) {
    for(const dx of [-.126,.126]) {
      for(const dz of [-.126,.126]) {
        tube(x+dx,.329,3.41+dz,.021,.644,walnut,0,-dz*.58,dx*.58);
        rod(x+1.17*dx,.026,3.41+1.17*dz,.022,.049,brass);
      }
      metal(x+dx,.232,3.41,.019,.024,.283,brass);
    }
    rod(x,.232,3.279,.012,.277,brass,0,0,pi/2);
    tube(x,.656,3.41,.21,.043,oak);
    rod(x,.676,3.41,.214,.011,brass);
  }
}

function living(parts) {
  const {box,tube,metal,rod,pad,glow}=parts;
  kitchen(parts);
  // A food cupboard ends the galley run next to the integrated fridge.
  box(.515,1.199,7.04,.654,2.398,.838,walnut);
  for(let i=0;i<2;i++) {
    box(.352+i*.33,1.221,6.608,.313,2.325,.046,oak);
    box(.477+i*.08,1.12,6.569,.018,.394,.031,brass);
  }
  rod(1.08,.019,4.31,.191,.018,'#46362f');
  rod(1.08,.036,4.31,.184,.023,brass);
  rod(1.08,.051,4.31,.166,.014,'#69523f');
  rod(1.08,.066,4.31,.061,.025,brass);
  rod(1.08,.792,4.31,.014,1.442,'#936437');
  rod(1.08,1.374,4.31,.037,.081,brass);
  rod(1.08,1.332,4.31,.032,.013,'#533928');
  stack(parts,2.878,.433,2.674);
  // Bookmatched dining table, tapered pedestal and stoneware for two.
  tube(diningX,.04,diningZ,.388,.08,iron);
  tube(diningX,(dining-.053)/2,diningZ,.137,dining-.18,walnut);
  box(diningX,dining-.087,diningZ,1.72,.068,.871,walnut);
  box(diningX,dining-.0265,diningZ,1.803,.053,.963,oak);
  box(diningX,dining+.0045,diningZ,.398,.009,.94,sage);
  for(const x of placeSettings) {
    const sign=Math.sign(x-diningX);
    pad(x,dining+.0085,diningZ-.258,.253,.017,.071,linen);
    // A satin brass fork on a folded napkin. Lay the knife opposite.
    metal(x+.026*sign,dining+.0205,diningZ-.258,.146,.007,.015,brass);
    metal(x-.058*sign,dining+.0205,diningZ-.258,.026,.006,.026,brass);
    for(let j=-1;j<=1;j++) metal(x-.09*sign,dining+.021,diningZ-.258+.011*j,.043,.005,.005,brass);
    metal(x+.045*sign,dining+.0055,diningZ+.251,.128,.011,.016,walnut);
    metal(x-.061*sign,dining+.006,diningZ+.251,.099,.006,.018,'#cad5ce');
  }
  glow(diningX,dining+1.155,diningZ,.209,.023,.209,'#ffe9be');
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
  for(const dx of [-.561,.561]) for(const dz of [-.159,.159]) tube(bedX+dx,.185,benchZ+dz,.032,.37,walnut);
  box(bedX,.337,benchZ,1.391,.072,.451,oak);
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
  box(-1.25,(dressing-.048)/2,2.84,1.39,dressing-.048,.665,walnut);
  box(-1.25,dressing-.024,2.84,1.416,.048,.692,linen);
  box(-.946,.492,4.64,.71,.653,1.39,walnut);
  box(-.946,.855,4.64,.766,.085,1.437,linen);
  rod(-.731,.905,4.78,.039,.018,brass);
  rod(-.731,1.054,4.78,.024,.292,brass);
  metal(-.873,1.183,4.78,.296,.035,.042,brass);
  rod(-1.008,1.155,4.78,.018,.044,brass);
  rod(-.731,1.217,4.78,.014,.041,brass);
  rod(-.731,1.234,4.731,.008,.116,brass,0,pi/2);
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

// Keep the shadow directly under a cup or bowl, including when the
// directional light is below the horizon. One draw covers both storeys.
const contactRows=[
  [0,-1.639,bar,4.278,.534,.538,.7],
  [0,-1.113,galley,6.931,.488,.263,.57],
  [0,-2.489,1.605,7.212,.421,.38,.51],
  ...[-2.546,-2.266,-1.988].map(x=>[0,x,2.068,7.213,.271,.273,.53]),
  ...[-1.865,-1.654,-1.443,-1.232].map(x=>[0,x,1.605,7.193+.027*Math.sin(x*5),.191,.184,.55]),
  [0,-1.109,2.068,7.21,.256,.235,.55],
  ...placeSettings.flatMap(x=>[[0,x,dining,diningZ,.495,.473,.54],[0,x,dining,diningZ+.338,.141,.141,.46]]),
  [0,diningX,dining+.009,diningZ,.273,.253,.52],
  [0,1.08,.013,4.31,.573,.573,.57],
  [0,2.365,.431,2.69,.27,.237,.61],[0,2.878,.431,2.674,.469,.316,.49],
  [0,1.89,.516,4.196,.723,.382,.56],[0,3.38,.516,4.197,.73,.354,.52],[0,3.1,.516,4.049,.726,.401,.51],
  [1,-1.02,.8975,4.78,.631,.634,.52],[1,-1.51,dressing,2.798,.702,.508,.52],
  [1,-.864,dressing,2.84,.389,.314,.46],[1,2.84,.54,.54,.413,.304,.49],
  ...[1.01,3.95].map(x=>[1,x,.621,6.73,.304,.284,.53]),
].map(([floor,x,y,z,w,d,a])=>[x,y+floors[floor]+.002,z,w,d,1,new Color(a,a,a),0,-pi/2]);

function TableContacts() {
  return <group userData={{skipExport:true}}>
    <Instances items={contactRows} castShadow={false} material={
      <shaderMaterial transparent depthWrite={false}
        vertexShader={`
          varying vec2 disc;
          varying float amount;
          void main() {
            disc=position.xy*2.;
            amount=instanceColor.r;
            gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
          }`}
        fragmentShader={`
          varying vec2 disc;
          varying float amount;
          void main(){
            float r2=dot(disc,disc);
            float shade=.67*exp(-4.3*r2)+.33*(1.-smoothstep(.06,.94,r2));
            gl_FragColor=vec4(.031,.016,.009,shade*amount);
          }`}/>
    }><planeGeometry/></Instances>
  </group>;
}

const levels=floors.map(y=>({x:0,y,z:3.225,width:10.58,depth:8.91,lift:.012}));
export default memo(function BeachInterior({night,children}) {
  const interior=useRef();
  const dishes=useMemo(()=>[galleyPottery(),washBasin()],[]);
  const stool=useMemo(()=>new LatheGeometry([[0,.678],[.191,.678],[.21,.687],[.221,.703],
    [.221,.71],[.225,.713],[.225,.717],[.221,.719],[.219,.737],[.205,.752],
    [.177,.759],[.096,.763],[0,.762]].map(p=>new Vector2(...p)),36),[]);
  useEffect(()=>()=>{dishes.forEach(g=>g.dispose());stool.dispose();},[dishes,stool]);
  const cushion=useMemo(pillowGeometry,[]),shade=useMemo(shadeGeometry,[]);
  useEffect(()=>()=>{cushion.dispose();shade.dispose();},[cushion,shade]);
  return <group ref={interior}>
    {children}
    <TableContacts/>
    <FloorContacts house={interior} levels={levels} strength={.89}/>
    {rooms.map((room,i)=><group key={room.name} name={room.name} position-y={floors[i]}>
    <Parts build={builders[i]} night={night} architecture/>
    <mesh name={i?'Porcelain washstand':'Stoneware and fresh citrus'} geometry={dishes[i]} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={i?.224:.343} userData={{surface:'glaze'}}/>
    </mesh>
    <Finish room={room} ground/>
    {i===1 ? <AstronomyPrint name="lunar-studies" position={[room.center,1.929,7.391]}
      rotation-y={pi} size={[1.882,.941]}/> : <Finish room={room}/>}
    <Instances items={room.pillows} geometry={cushion} material={
      <meshStandardMaterial vertexColors roughness={.92} userData={{surface:'cushion'}}/>
    }/>
    <Instances geometry={shade} luminous={night}
      items={room.shades.map(([x,y,z,r,h])=>[x,y,z,r,h,r,night ? '#ffe4b1' : linen])}
      material={night ? <meshBasicMaterial vertexColors toneMapped={false}/> :
      <meshStandardMaterial vertexColors roughness={.88} userData={{surface:'linen'}}/>}/>
    {room.furniture.map(([id,x,z,size,yaw])=><group key={id+x} position={[x,0,z]} rotation-y={yaw}>
      <FittedModel modelPath={'/models/'+id+'/'+id+'.glb'} modelSize={size} name={id}/>
    </group>)}
    {i===0 ? <>
      <group position={beachKitchen.position} rotation-y={pi}>
        <Countertop layout={beachKitchen} metal="#e4b47b" stone="#e9dfce"/>
      </group>
      <Box p={[-1.83,bar-.036,4.28]} s={[1.92,.072,.86]} r={.009} c="#e9dfce" finish="quartz"/>
      <RoomSurface kind="glazedTile" color="#88a599" rot={pi} p={[-1.83,(2.47+galley)/2,7.392]} s={[2,2.47-galley]}/>
      <Instances geometry={stool} items={[-2.33,-1.34].map(x=>[x,0,3.41,1,1,1,sea])} material={
        <meshStandardMaterial userData={{surface:'linen'}} roughness={.816}/>
      }/>
      <SimReady id="toaster" position={[-1.113,galley+.001,6.931]} size={inHouse(.306,.179,.155)} yaw={pi}/>
      <SimReady id="fridge" position={[-.303,0,6.975]} size={[.921,2.203,.926]} yaw={pi}/>
      <SimReady id="coffee-table" position={[2.64,0,2.67]} size={[1.304,.431,.721]}/>
    </> : <>
      <SimReady id="towel-stack" position={[-1.51,dressing+.001,2.798]} size={[.512,.193,.387]}/>
      <SimReady id="notebook" position={[-.864,dressing+.001,2.84]} size={inHouse(.23,.012,.17)} yaw={-.41}/>
    </>}
    </group>)}
  </group>;
});
