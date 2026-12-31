import {
  CatmullRomCurve3, Color, CylinderGeometry, Float32BufferAttribute, LatheGeometry,
  SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const center=-5.55,back=-.9,front=6.7,ridge=(back+front)/2;
const paint='#ede4ce',bronze='#625044',dark='#263b39',brass='#bd9663';
const lap=['#9f6745','#925f42','#a36b47','#996643','#a36c4e'];
const sash=center-3.3,windows=[ridge-2.52,ridge,ridge+2.52];
const lower=1.394,upper=2.654,side=[-1,1];

export const harborGlass=[
  ...windows.map(z=>[sash,2.024,z,1.552,1.262,1,'#a6c5c6',-Math.PI/2]),
  ...side.map(s=>[center+s*.93,2.51,back-.084,1.551,.811,1,'#b6c9c6',Math.PI]),
];

// The siding terminates against the framing on both sides of each
// opening. It is possible to see the sea through all five windows.
export function harborJoinery({box,tube,glow}) {
  function planks(lo,hi,start,end,count) {
    const step=(hi-lo)/count;
    for(let i=0;i<count;i++)
      box(sash,lo+step*(i+.5),(start+end)/2,.123,step+.006,end-start,lap[i%5],0,0,-.103);
  }
  planks(.38,lower,back,front,6);
  planks(upper,3.32,back,front,4);
  let previous=back;
  for(const z of windows) {
    planks(lower,upper,previous,z-.775,7);
    previous=z+.775;
    for(const s of side) {
      box(sash,2.024,z+s*.823,.211,1.438,.097,paint);
      box(sash,2.024+s*.674,z,.218,.089,1.562,paint);
      box(sash,2.024,z+s*.751,.156,1.264,.047,bronze);
      box(sash,2.024+s*.61,z,.143,.043,1.489,bronze);
      box(sash,2.024,z+s*.25,.088,1.241,.039,paint);
    }
    box(sash,2.024,z,.096,.049,1.55,paint);
    box(sash,1.298,z,.314,.081,1.82,paint);
    box(sash-.046,2.749,z,.304,.029,1.868,dark);
    // Brass lock on the meeting rail, with an individual picture light.
    box(sash+.067,2.034,z,.044,.035,.107,brass);
    box(sash+.216,2.864,z,.366,.041,.242,dark);
    box(sash+.345,2.815,z,.106,.092,.734,bronze);
    glow(sash+.345,2.761,z,.081,.017,.68,'#ffe7ae');
  }
  planks(lower,upper,previous,front,7);
  for(const y of [.55,3.25]) box(sash,y,ridge,.224,.18,7.64,paint);
  for (const s of side) {
    // Cut the lights into the leaves themselves, including the inside.
    const door=center+s*.93;
    box(center+s*2.58,1.82,back,1.44,2.88,.123,lap[3]);
    box(door,1.2425,back-.068,1.84,1.725,.125,'#23534b');
    box(door,3.036,back-.068,1.84,.242,.125,'#23534b');
    for(const dx of [-.849,.849]) box(door+dx,2.51,back-.068,.148,.814,.125,'#23534b');
    for(let j=0;j<8;j++) box(door-.706+j*.202,1.264,back+.003,.192,1.582,.018,lap[(j+1)%5]);
    for(const y of [2.07,2.948]) box(door,y,back-.087,1.59,.072,.176,paint);
    for(const dx of [-.79,.79]) box(door+dx,2.51,back-.093,.052,.831,.196,paint);
    box(door,2.51,back-.091,.044,.831,.135,paint);
    box(center+s*.175,1.338,back-.243,.039,.276,.039,brass);
    for(const y of [1.227,1.449]) box(center+s*.175,y,back-.209,.038,.029,.099,brass);
    for(const j of [-1,1]) {
      const x=door+j*.563;
      box(x,3.114,back-.215,.084,.286,.053,bronze);
      tube(x,3.205,back-.219,.074,.093,dark,0,Math.PI/2);
    }
    // Half-round gutters and straps, rafter tails and steel feet keep
    // the painted frame clear of standing water on the pier.
    const x=center+s*3.78;
    tube(x,3.233,ridge,.077,8.688,'#42655c',0,Math.PI/2);
    for(let i=0;i<10;i++) {
      const z=back-.118+i*.882;
      tube(x,3.233,z,.082,.034,bronze,0,Math.PI/2);
      box(center+s*3.436,3.252,z,.624,.092,.085,paint,0,0,-s*.235);
    }
    for(const z of [back,front]) {
      box(center+s*3.298,.541,z,.223,.334,.223,dark);
      for(const y of [.496,.634]) tube(center+s*3.416,y,z,.019,.012,brass,0,0,Math.PI/2);
    }
    const open=center+3.3;
    for(const z of [ridge+s*1.158,ridge+s*1.346]) {
      box(open+.194,3.218,z,.49,.043,.053,dark);
      tube(open+.433,3.206,z,.015,.293,brass);
    }
    box(open+.505,2.93+s*.221,ridge,.018,.014,2.944,brass);
    for(const z of [ridge-1.439,ridge+1.439]) box(open+.505,2.93,z,.018,.445,.014,brass);
  }
  box(center,3.216,back-.243,4.235,.075,.086,dark);
  for(const z of [1,3.6,5.8]) {
    for(const s of side) {
      box(center+s*1.662,4.13,z+.092,.211,.261,.03,dark);
      box(center+s*1.647,3.903,z,.105,.894,.112,lap[2],0,0,-s*.653);
      for(const y of [4.073,4.182]) tube(center+s*1.662,y,z+.113,.018,.015,brass,0,Math.PI/2);
    }
  }
}

// The hip cap, rail hardware, coiled lines and ribbed fenders share a
// single indexed geometry. None of the rope spans crosses the fairway.
export function dockHardware() {
  const pieces=[],tone=new Color(),half=Math.PI/2;
  const add=(g,c,x,y,z)=>{
    const colors=new Float32Array(g.attributes.position.count*3);
    tone.set(c);
    for(let i=0;i<colors.length;i+=3) tone.toArray(colors,i);
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    pieces.push(g.translate(x,y,z));
  };
  const line=(points,r,c,segments=18)=>{
    const curve=new CatmullRomCurve3(points.map(p=>new Vector3(...p)));
    add(new TubeGeometry(curve,segments,r,6),c,0,0,0);
  };
  add(new CylinderGeometry(.053,1.073,.499,4,1,false,Math.PI/4),'#376058',center,6.321,ridge);
  add(new SphereGeometry(.075,16,8),brass,center,6.872,ridge);
  for(const s of side) {
    const x=center+s*1.767;
    for(const z of [1.42,3.6,5.8]) {
      const knots=[[0,-.293],[.066,-.269],[.094,-.222],[.099,-.171],[.095,-.157],[.101,-.148],
        [.101,.166],[.095,.179],[.099,.196],[.084,.242],[.048,.263],[.033,.28],[0,.279]];
      add(new LatheGeometry(knots.map(p=>new Vector2(...p)),22),'#e3e0cf',x,.248,z);
      for(const h of [.106,.412,.465]) add(new TorusGeometry(h===.465?.089:.098,.009,6,22).rotateX(half),'#243e54',x,h,z);
      const post=center+s*2.062;
      add(new CylinderGeometry(.059,.066,.152,16),bronze,post,.45,z);
      add(new CylinderGeometry(.024,.024,.294,12).rotateX(half),dark,post,.545,z);
      line([[x,.499,z],[x+s*.058,.564,z-.029],[post,.519,z-.065],[post+s*.061,.466,z],[post,.521,z+.072]],.011,'#bfaf8c');
    }
  }
  for(let j=0;j<4;j++) {
    const z=ridge+.342;
    add(new TorusGeometry(.133+.019*j,.012,6,40).rotateX(half),'#d5bd8a',-8.48,1.171+.005*j,z);
  }
  for(const [x,y,z] of [[-8.67,1.904,ridge-1.26],[-2.08,1.77,front]]) {
    for(let i=0;i<4;i++) {
      const points=[];
      for(let j=0;j<=8;j++) {
        const t=j/8,a=(i+t)*half,r=.362+.051*Math.sin(Math.PI*t);
        points.push([x+.026,y+r*Math.sin(a),z+r*Math.cos(a)]);
      }
      line(points,.008,'#decfad',12);
    }
  }
  const geometry=mergeGeometries(pieces);
  pieces.forEach(g=>g.dispose());
  return geometry;
}
