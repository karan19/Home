import {
  BufferGeometry, Color, CurvePath, CubicBezierCurve3, CylinderGeometry, ExtrudeGeometry,
  Float32BufferAttribute, LatheGeometry, LineCurve3, Path, Shape, TubeGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KITCHEN } from '../../../config/groundFloorCoordinates.js';

const {cabinetCenter,baseCabinets,countertop,upperCabinets,sink}=KITCHEN.kitchen;
const iron='#313636', oak=['#8f6348','#8a5f42','#986e50','#8c6141','#946545'];
const nickel='#c0ac8a',brass='#ab8657',seam='#3e3c35';
const half=Math.PI/2;

function cornerRing(x,z,w,d,r) {
  const points=[];
  for(let i=0;i<4;i++) {
    const px=x+(i===0||i===3?1:-1)*(w/2-r);
    const pz=z+(i<2?1:-1)*(d/2-r);
    for(let j=0;j<=6;j++) {
      const theta=(i+j/6)*half;
      points.push([px+r*Math.cos(theta),pz+r*Math.sin(theta)]);
    }
  }
  return points;
}
const basinOutline=(sink,w,d,r)=>cornerRing(sink.positionX,sink.positionZ,w,d,r);
const toPlane=points=>points.map(([x,z])=>new Vector2(x,-z));

// Both the worktop and the rolled stainless rim use the same outline.
export function stoneCounter({cabinetCenter,countertop,sink}=KITCHEN.kitchen) {
  const {width,depth,height,positionY}=countertop;
  const shape=new Shape(toPlane(cornerRing(cabinetCenter,0,width-.004,depth-.004,.012)));
  const cut=basinOutline(sink,sink.basin.width-.01,sink.basin.depth-.01,.051);
  shape.holes.push(new Path(toPlane(cut).reverse()));
  const slab=new ExtrudeGeometry(shape,{depth:height-.004,bevelEnabled:true,bevelSegments:2,
    bevelThickness:.002,bevelSize:.002,curveSegments:6});
  return slab.rotateX(-half).translate(0,positionY-height/2+.002,0);
}

export function steelBasin({sink}=KITCHEN.kitchen) {
  const {width:w,depth:d,height:h}=sink.basin;
  const rings=[
    [w+.012,d+.012,.061,-.003,.78],[w+.01,d+.01,.06,.003,.88],
    [w,d,.055,.005,1],[w-.017,d-.017,.047,.005,.93],
    [w-.027,d-.027,.042,.001,.87],[w-.031,d-.031,.04,-.009,.71],
    [w-.045,d-.045,.039,-h+.029,.49],[w-.053,d-.053,.038,-h+.016,.42],
    [w-.069,d-.069,.037,-h+.009,.48],[w-.091,d-.091,.036,-h+.005,.63],
    [.12,.12,.059,-h,.62],
  ];
  const pos=[],color=[],index=[];
  let n=0;
  for(const [w,d,r,y,tone] of rings) {
    const base=pos.length/3;
    const outline=basinOutline(sink,w,d,r);
    n=outline.length;
    for(const [i,[x,z]] of outline.entries()) {
      pos.push(x,sink.positionY+y,z);
      color.push(tone*.912,tone*.947,tone);
      if(base===0) continue;
      const a=base+i,b=base+(i+1)%n;
      index.push(a-n,a,b-n, a,b,b-n);
    }
  }
  const center=pos.length/3;
  pos.push(sink.positionX,sink.positionY-h-.003,sink.positionZ);
  color.push(.32,.35,.38);
  for(let i=0;i<n;i++) index.push(center,center-n+(i+1)%n,center-n+i);
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setAttribute('color',new Float32BufferAttribute(color,3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// A single draw for the tap, valve, spout, strainer and its slots.
export function plumbing({sink,faucet}=KITCHEN.kitchen) {
  const shapes=[];
  function add(shape,colour) {
    const g=shape.index?shape.toNonIndexed():shape;
    const c=new Color(colour),attr=g.attributes.position;
    const tones=new Float32Array(attr.count*3);
    for(let i=0;i<attr.count;i++) c.toArray(tones,3*i);
    g.setAttribute('color',new Float32BufferAttribute(tones,3));
    shapes.push(g);
    if(shape!==g) shape.dispose();
  }
  const {positionX:x,positionY:y,positionZ:z}=faucet;
  const steel='#d8d9d4';
  const v=(dy,dz)=>new Vector3(x,y+dy,z+dz);
  const curve=new CurvePath();
  curve.add(new LineCurve3(v(.097,0),v(.261,0)));
  curve.add(new CubicBezierCurve3(v(.261,0),v(.421,0),v(.421,.227),v(.261,.227)));
  curve.add(new LineCurve3(v(.261,.227),v(.217,.227)));
  add(new TubeGeometry(curve,44,.0127,16,false),steel);
  const profile=[[.037,0],[.037,.006],[.034,.009],[.025,.012],[.025,.126],[.021,.132],
    [.014,.132],[.014,.158],[.012,.161]];
  add(new LatheGeometry(profile.map(p=>new Vector2(...p)),28).translate(x,y,z),steel);
  for(const [r,dy,h,c] of [[.016,.208,.041,steel],[.0167,.196,.005,iron],[.012,.186,.006,iron]])
    add(new CylinderGeometry(r,r,h,22).translate(x,y+dy,z+.227),c);
  add(new CylinderGeometry(.022,.022,.049,18).rotateZ(half).translate(x+.035,y+.075,z),steel);
  add(new CylinderGeometry(.006,.007,.102,12).rotateX(.132).translate(x+.054,y+.123,z+.007),steel);
  const bx=sink.positionX,by=sink.positionY-sink.basin.height,bz=sink.positionZ;
  for(const [r,dy,h,c] of [[.055,0,.004,steel],[.043,.002,.003,iron],[.036,.004,.003,'#959b9f'],[.009,.006,.004,steel]])
    add(new CylinderGeometry(r,r,h,32).translate(bx,by+dy,bz),c);
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    add(new CylinderGeometry(.0036,.0036,.002,8).translate(bx+.024*Math.cos(a),by+.005,bz+.024*Math.sin(a)),iron);
  }
  const hardware=mergeGeometries(shapes);
  for(const g of shapes) g.dispose();
  return hardware;
}

// Local to the cabinet run. Both the aluminium carriers and the night
// lighting use this position, including the wall layout offset.
const [hx,hy,hz]=KITCHEN.kitchen.rangeHood.position;
export const cabinetLights=[
  ...upperCabinets.body.sections.map(({x,width})=>[
    cabinetCenter+x,1.483,upperCabinets.positionZ+.089,width-.063,1.73,
  ]),
  [hx,hy-.011,hz+.122,.479,1.904],
];

export function cupboards({box,pad,rod,glow}) {
  const {body,door}=baseCabinets;
  const cx=cabinetCenter,top=countertop.positionY-countertop.height/2;
  // Carcass is open above the sink. The rear rail, plinth and side
  // cheeks stop just short of the drawer fronts.
  box(cx,.147,-.016,body.width-.065,.094,.518,iron);
  box(cx,.393,-.013,body.width,.4,.571,seam);
  box(cx,(top+.593)/2,-.203,body.width,top-.593,.069,seam);
  box(cx,(top+.593)/2,.29,body.width,top-.593,.02,seam);
  for(const s of [-1,1]) box(cx+s*(body.width/2-.008),(top+.19)/2,.031,.016,top-.19,.535,oak[0]);
  function pull(x,y,z,span) {
    rod(x,y,z+.031,.0068,span,nickel,0,0,half);
    for(const s of [-1,1]) rod(x+s*(span/2-.021),y,z+.014,.006,.034,nickel,0,half);
  }
  for(const [i,dx] of door.xPositions.entries()) {
    const x=cx+dx,w=door.widths[i]+.031;
    let low=.193;
    const sinkUnit=Math.abs(x-sink.positionX)<w/2;
    for(const high of sinkUnit?[.904]:[.465,.727,.904]) {
      box(x,(low+high)/2,.311,w,high-low-.004,.022,oak[i]);
      pull(x,high-.048,.322,Math.min(.324,w*.58));
      low=high;
    }
  }
  const {body:uppers,positionZ:z,positionY:y}=upperCabinets;
  for(const {x,width:w} of uppers.sections) {
    box(cx+x,y,z,w,.696,uppers.depth,'#8e8777');
    box(cx+x,1.5,z,w,.016,.293,seam);
    box(cx+x,1.491,z+.089,w-.042,.014,.049,brass);
  }
  // A shallow light bar and removable grease filters sit flush with
  // the underside of the stainless hood.
  box(hx,hy-.002,hz+.122,.55,.013,.067,iron);
  for(const side of [-1,1]) {
    const fx=hx+side*.167;
    box(fx,hy-.002,hz-.029,.315,.007,.209,'#535452');
    for(let i=-5;i<=5;i++) box(fx,hy-.007,hz-.029+i*.017,.297,.004,.007,'#959b97');
    box(fx,hy-.01,hz+.052,.057,.009,.026,iron);
  }
  for(const [x,y,z,w] of cabinetLights) glow(x,y,z,w,.007,.032,'#ffe0b5');
  for(const [i,dx] of door.xPositions.entries()) {
    if(i===upperCabinets.door.hoodIndex) continue;
    const count=door.widths[i]>.68?2:1,w=(door.widths[i]+.035)/count;
    for(let k=0;k<count;k++) {
      const x=cx+dx+(k-(count-1)/2)*w;
      pad(x,y,.061,w-.004,.69,.023,'#d6cfbd');
      box(x,1.518,.077,w-.027,.012,.014,brass);
      for(const s of [-1,1]) {
        pad(x+s*(w/2-.022),y,.075,.038,.69,.009,'#e1dacb');
        pad(x,y+s*.322,.075,w-.08,.046,.009,'#e1dacb');
      }
    }
  }
}

export function islandWood({box,rod}) {
  const {width:w,depth:d}=KITCHEN.kitchenIsland.base;
  box(0,.146,-.053,w-.097,.092,d-.179,iron);
  box(0,.546,-.036,w-.025,.709,d-.089,seam);
  for(let i=0;i<32;i++) box((i-15.5)*.046,.547,.345,.038,.703,.048,oak[i%5]);
  for(const s of [-1,1]) {
    for(let i=0;i<3;i++) {
      const y=.31+i*.234;
      box(s*.372,y,-.395,.738,.229,.022,oak[(i+2)%5]);
      rod(s*.372,y+.071,-.436,.007,.284,nickel,0,0,half);
      for(const k of [-1,1]) rod(s*.372+k*.113,y+.071,-.421,.006,.034,nickel,0,half);
    }
  }
  // Suspended spun metal shades, centred over the movable stone counter.
  for(const x of [-.467,.467]) {
    rod(x,2.691,0,.067,.019,iron);
    rod(x,2.494,0,.004,.396,iron);
    rod(x,2.292,0,.028,.067,brass);
    rod(x,2.257,0,.043,.025,iron);
  }
}
export const pendantProfile=[[.022,2.259],[.041,2.252],[.066,2.238],[.094,2.208],
  [.112,2.176],[.123,2.153],[.125,2.147],[.121,2.143],[.117,2.144],
  [.11,2.163],[.082,2.205],[.054,2.218],[.014,2.218]].reverse().map(p=>new Vector2(...p));
