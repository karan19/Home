import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Matrix4, Vector3 } from 'three';
import { street, halfRoad, grade, roads, bend, rise, isCafe, gateZ } from './streets.js';

// Bake the small architectural details into one vertex-coloured mesh per
// material. Local +Z faces the road and X runs along the street.
function buildingBlocks() {
  const box=new BoxGeometry();
  const {position,normal}=box.attributes;
  const positions=[], normals=[], colors=[], index=[];
  const transform=new Matrix4(), point=new Vector3(), tint=new Color();
  function face(a,b,c,color) {
    const start=positions.length/3;
    tint.set(color);
    const normal=new Vector3().subVectors(b,a).cross(new Vector3().subVectors(c,a)).normalize();
    for(const v of [a,b,c]){
      positions.push(v.x,v.y,v.z);
      normals.push(normal.x,normal.y,normal.z);
      colors.push(tint.r,tint.g,tint.b);
    }
    index.push(start,start+1,start+2);
  }
  function add(x,y,z,w,h,d,color,tilt=0) {
    transform.makeRotationZ(tilt).setPosition(x,y,z);
    tint.set(color);
    const base=positions.length/3;
    for(let i=0;i<position.count;i++){
      point.set(w*position.getX(i),h*position.getY(i),d*position.getZ(i)).applyMatrix4(transform);
      positions.push(point.x,point.y,point.z);
      point.fromBufferAttribute(normal,i).transformDirection(transform);
      normals.push(point.x,point.y,point.z);
      colors.push(tint.r,tint.g,tint.b);
    }
    for(const i of box.index.array) index.push(base+i);
  }
  function finish() {
    box.dispose();
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new Float32BufferAttribute(normals,3));
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    g.setIndex(index);
    return g;
  }
  return {add,face,finish};
}

const trim='#f4e9d4', frame='#292e2b', oak='#905333', paving='#b5ac97';
const paints=['#debf95','#e6dcc6','#b26647','#ded6c7','#b39673','#e8d5b8'];

export function homeGeometry(lot){
  const {id}=lot, walls=buildingBlocks(), glass=buildingBlocks();
  const put=walls.add, pane=glass.add;
  const color=paints[id%paints.length], m=id%2?1:-1;
  const stone=['#72574b','#997963','#584d46'][id%3];
  const gate=gateZ(lot), drive=-m*4.25;
  const floors=id%3===1?3:2;
  const h=floors*3.24;
  function bay(x,y,z,w){
    put(x,y,z,w+.28,2.35,.2,frame);
    pane(x,y,z+.11,w,2.12,.05,'#ffc476');
    for(let j=-1;j<=1;j++) put(x+w*j*.25,y,z+.16,.055,2.13,.06,frame);
    put(x,y+.66,z+.16,w,.05,.06,frame);
  }
  if(isCafe(lot)){
    put(0,1.44,1,11,4.6,7,'#d39a52');
    put(0,3.85,1,11.6,.24,7.6,trim);
    put(0,1.51,4.55,10.1,2.85,.15,'#184c46');
    put(0,1.65,4.7,8,2.36,.13,'#3d2319');
    put(4.53,1.34,4.85,.91,2.44,.47,frame);
    pane(4.53,1.34,5.1,.78,2.23,.04,'#ffca81');
    for(const y of [.65,1.14,1.63,2.12]) put(4.53,y,5.14,.79,.04,.045,trim);
    put(0,.53,5.67,8.6,1.08,1.42,'#157464');
    put(0,1.1,5.67,8.9,.11,1.55,'#e6cba1');
    for(let i=-12;i<=12;i++) {
      const fabric=i%2===0?'#992d20':'#fff1c7';
      put(i*.43,2.99,5.87,.43,.12,2.86,fabric);
      put(i*.43,2.84,7.26,.43,.29,.08,fabric);
    }
    for(const x of [-5,5]) put(x,1.48,7,.09,3,.09,frame);
    for(const y of [1.42,1.98,2.56]){
      put(0,y,4.92,7.76,.06,.44,oak);
      for(let j=0;j<23;j++) put(-3.6+j*.32,y+.18,4.98,.19,.32,.16,paints[(j*7)%6]);
    }
    put(0,-.07,5.8,12,.24,6,paving);
    return {walls:walls.finish(),glass:glass.finish()};
  }
  // A deep carport, setback upper floors, stone stair core and shaded balconies.
  put(0,-.37,0,14.4,1.12,9.1,stone);
  put(0,1.73,-1,14,3.18,7,color);
  put(m*3.06,1.72,3.42,7.86,3.12,1.82,color);
  put(drive,-.41,5.29,5.2,1.18,6.15,paving);
  put(m*.32,1.53,4.34,1.52,2.71,.22,oak);
  for(const s of [-1,1]) put(drive+s*2.36,1.64,5.08,.35,3.23,.4,stone);
  bay(m*4,1.78,4.32,3.53);
  for(let f=1;f<floors;f++){
    const y=f*3.24, depth=id%4===0?3.25:4.15;
    put(0,y,0,14.92,.28,11.68,trim);
    put(0,y+1.6,0,14,3.2,depth*2,color);
    for(const x of [-3.8,3.8]) bay(x,y+1.46,depth,4.64);
    for(const s of [-1,1]) {
      for(const z of [-2,1.6]){
        put(s*7,y+1.48,z,.14,1.84,1.72,frame);
        put(s*7.1,y+1.48,z,.08,1.67,1.5,'#40555a');
        put(s*7.16,y+1.48,z,.08,.06,1.55,trim);
      }
      bay(3.5*s,y+1.52,-depth-.17,3.1);
    }
    put(0,y+1.08,5.71,14.62,.08,.08,frame);
    if(id%3===2) put(0,y+.45,5.66,14.45,.89,.2,trim);
    else for(let j=-24;j<=24;j++) put(.3*j,y+.55,5.71,.033,1.04,.05,frame);
    for(const side of [-1,1]){
      put(side*7.23,y+1.08,4.43,.08,.08,2.66,frame);
      put(side*7.22,y+1.6,5.56,.22,3.28,.27,trim);
    }
    for(let j=0;j<10;j++) put(m*(6.7-j*.19),y+1.62,5.42,.09,3.21,.24,id%3?oak:frame);
  }
  put(0,h,0,15.18,.33,11.92,trim);
  put(0,h+.44,0,14.65,.68,10.9,color);
  put(0,h+.81,0,14.76,.09,11.02,trim);
  put(m*2,h+1.31,-2,3.6,2.54,3.9,stone);
  put(m*2,h+2.66,-2,3.94,.16,4.25,trim);
  const core=id%4===2?m*1.3:0;
  put(core,h*.5+.37,4.76,1.92,h+.86,1.14,stone);
  for(let j=0;j<6;j++) put(core-.68+j*.27,h*.5+.46,5.36,.12,h+.4,.09,oak);
  // Street-facing stone boundary and teak sliding gate.
  for(const side of [-1,1]){
    const edge=drive+side*2.46, end=side*9.83;
    const center=(edge+end)/2, span=Math.abs(edge-end);
    put(center,.41,gate,span,2.66,.26,stone);
    put(center,1.76,gate,span,.11,.39,trim);
    for(let i=0;i<7;i++) put(center,.22+i*.21,gate+.14,span,.025,.035,'#493d34');
    put(edge,.63,gate,.46,2.61,.54,trim);
    pane(edge,1.59,gate+.29,.18,.38,.08,'#ffb553');
  }
  put(drive,-.48,gate,4.93,1.26,.37,stone);
  put(drive,1,gate,4.6,1.84,.13,frame);
  for(let i=0;i<13;i++) put(drive,.22+i*.13,gate+.08,4.45,.095,.06,oak);
  return {walls:walls.finish(),glass:glass.finish()};
}
export function streetGeometry(){
  const blocks=buildingBlocks(), put=blocks.add;
  for(const z of roads){
    for(let i=-41;i<41;i++){
      const x=i*2+1;
      put(x,grade-.015,z,2,.1,halfRoad*2,'#4b4947');
      if(i%3===0) put(x,grade+.038,z,1.85,.005,.095,'#ddd1ad');
      for(const s of [-1,1]){
        put(x,grade+.021,z+s*(halfRoad+.08),2,.122,.16,i%2?'#c7ae73':'#44413d');
        put(x,grade+.024,z+s*(halfRoad+.94),1.988,.111,1.56,paving);
      }
    }
  }
  // Keep the kerbs, asphalt and traffic on the same grade.
  const ribbons=blocks.finish();
  const pos=ribbons.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i);
    pos.setY(i,pos.getY(i)+rise(x));
    pos.setZ(i,pos.getZ(i)+bend(x));
  }
  ribbons.computeVertexNormals();
  return ribbons;
}

export function entranceGeometry(carX){
  const blocks=buildingBlocks(),put=blocks.add;
  const end=street-halfRoad;
  put(carX,grade+.049,(end-3.2)/2,3.39,.102,end+3.2,'#a8a29a');
  for(let z=-2;z<end;z+=1.54) put(carX,grade+.101,z,3.38,.005,.023,'#6e6a63');
  for(const z of [7.95,8.65,9.35]) put(0,grade+.047,z,1.12,.065,.49,'#c6bca9');
  // Cedar privacy fence behind the garden, with rails and capped posts.
  put(.3,grade+.82,-10.87,20,1.64,.1,'#815d42');
  for(let i=0;i<11;i++) put(-9.7+i*2,grade+.86,-10.8,.15,1.72,.18,oak);
  for(const y of [.2,1.55]) put(.3,grade+y,-10.73,20,.1,.08,oak);
  return blocks.finish();
}

export function moveTraffic(group,laneTimes){
  group.children.forEach((car,i)=>{
    const sign=i%2 ? -1 : 1;
    const x=((laneTimes[i%2]*6.3+39*i)%160-80)*sign;
    car.position.set(x,grade+.035+rise(x),street+bend(x)-sign*1.69);
    car.rotation.order='YXZ';
    car.rotation.z=sign*Math.atan(rise(x+.5)-rise(x-.5));
    car.rotation.y=(sign<0 ? Math.PI : 0)-Math.atan(bend(x+.5)-bend(x-.5));
  });
}
export function carGeometry(color) {
  const body=buildingBlocks(), lamps=buildingBlocks();
  // Transverse sections taper towards both bumpers and the cabin roof.
  const sections=[
    [.19,1.97,-2.11,.81], [.36,2.16,-2.2,.89], [.73,2.15,-2.18,.93],
    [.91,1.89,-1.99,.9], [.96,1.13,-1.76,.85],
    [1.48,.44,-1.15,.72], [1.54,.31,-1.04,.67],
  ];
  const rings=sections.map(([y,f,b,w])=>[
    [f,w-.22],[f-.2,w],[b+.21,w],[b,w-.2],
    [b,-w+.2],[b+.21,-w],[f-.2,-w],[f,-w+.22],
  ].map(([x,z])=>new Vector3(x,y,z)));
  for(let i=1;i<rings.length;i++){
    const lower=rings[i-1], upper=rings[i], tint=i===5?'#263943':color;
    for(let j=0;j<8;j++){
      const k=(j+1)%8;
      body.face(lower[j],upper[j],lower[k],tint);
      body.face(upper[j],upper[k],lower[k],tint);
    }
  }
  const top=rings.at(-1);
  for(let i=1;i<7;i++) body.face(top[0],top[i+1],top[i],color);
  body.add(2.16,.49,0,.025,.24,.94,'#202931');
  for(const s of [-1,1]){
    body.add(-.32,1.22,s*.787,.1,.56,.12,'#182126');
    body.add(.82,1.06,s*.94,.21,.12,.26,color);
    body.add(0,.24,s*.87,2.3,.13,.06,'#1f2325');
    for(const x of [.49,-.65]) body.add(x,.81,s*.926,.18,.036,.035,'#b7b4ab');
    lamps.add(2.14,.67,s*.52,.07,.15,.35,'#fff1bd');
    lamps.add(-2.19,.68,s*.52,.07,.18,.35,'#ff3520');
  }
  return {body:body.finish(),lamps:lamps.finish()};
}
