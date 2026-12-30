import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';
import { deckRotation } from './spaceMap.js';

const tau=2*Math.PI, sides=[-1,1], {sin,cos}=Math;
const white='#f2f1e9', pearl='#c2d2dc', steel='#7892ac', bronze='#c59356',
  navy='#243451', black='#0b1526', gold='#ffce86', ice='#83efff';
const windows=['#af7045','#f7c083','#fff0c1','#ffdf9c','#453938','#ffd595','#37678b','#fff1d1'];
const polar=(a,r,z,t=0)=>[cos(a)*r-sin(a)*t,sin(a)*r+cos(a)*t,z];

// One indexed mesh for the rotating habitat, another for the fixed terminal.
// Bake panel shading into the vertices so the station can sit well outside
// the neighborhood light rig without adding a light to every building.
function batch() {
  const points=[],colors=[],indices=[],ink=new Color();
  function quad(a,b,c,d,tone,shade=1) {
    const n=points.length/3;
    points.push(...a,...b,...c,...d);
    ink.set(tone).multiplyScalar(shade);
    for(let i=0;i<4;i++) ink.toArray(colors,colors.length);
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  function loop(start,end,palette,shade=1) {
    for(let i=0;i<start.length;i++) {
      const j=(i+1)%start.length;
      quad(start[i],end[i],end[j],start[j],palette[i%palette.length],shade);
    }
  }
  function beam(a,b,width,height,tone=pearl,side=steel) {
    const axis=new Vector3().subVectors(new Vector3(...b),new Vector3(...a)).normalize();
    const u=new Vector3(0,0,1);
    if (Math.abs(axis.z)>.96) u.set(0,1,0);
    u.cross(axis).normalize();
    const v=new Vector3().crossVectors(axis,u);
    const end=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>
      new Vector3(...p).addScaledVector(u,x*width/2).addScaledVector(v,y*height/2).toArray());
    const first=end(a),last=end(b);
    loop(first,last,[navy,side,tone,side]);
    quad(...first,side);
    quad(...last,tone);
  }
  function box(x,y,z,w,h,d,tone,side=steel) {
    const rect=z=>[[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]];
    const front=rect(z+d/2),back=rect(z-d/2);
    loop(front,back,[navy,side,tone,side]);
    quad(...front,tone);
    quad(...back,side);
  }
  function sweep(section,profile,count) {
    const at=a=>profile.map(([r,z])=>section(a,r,z));
    let row=at(0);
    const palette=profile.map(p=>p[2]);
    for(let i=1;i<=count;i++) {
      const a=tau*i/count, next=at(a);
      loop(row,next,palette,.67+.32*sin(a-.79));
      row=next;
    }
  }
  function finish() {
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(points,3));
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    g.setIndex(indices);
    g.computeBoundingSphere();
    return g;
  }
  return {quad,loop,beam,box,sweep,finish};
}

// The two promenades rise and dip on opposite sides of the bearing.
// Windows and expansion joints follow the curved facades, including the aft face.
const band=(outer,a,r=0,z=0)=>polar(a,
  (outer ? 40.45+.84*sin(3*a) : 30.6-1.48*sin(3*a))+r,
  (outer ? -1 : 1)*(3.3+2.5*cos(3*a+.38))+z);

function promenade({quad,sweep},outer) {
  const at=(a,r,z)=>band(outer,a,r,z);
  const n=outer?144:108;
  sweep(at,[
    [2.36,-1.72,pearl],[2.36,-1.18,steel],[2.21,-1,navy],[2.21,1.25,steel],
    [2.4,1.43,white],[2.4,1.94,pearl],[1.74,2.52,white],[1.14,2.52,bronze],
    [1,2.42,black],[-1.15,2.42,steel],[-1.26,2.58,white],[-1.93,2.58,pearl],
    [-2.51,1.9,steel],[-2.51,1.15,black],[-2.39,1,navy],[-2.39,-1.1,steel],
    [-2.5,-1.23,pearl],[-2.5,-1.89,steel],[-1.75,-2.41,navy],[.97,-2.41,pearl],
    [1.73,-2.41,steel],
  ],n);
  for(let i=0;i<n;i++) {
    const a=tau*i/n, step=tau/n;
    const panel=(r,z,h,d,lo,hi,tone)=>{
      const section=t=>at(a+step*t,r,z);
      quad(section(lo),section(hi),at(a+step*hi,r+h,z+d),at(a+step*lo,r+h,z+d),tone);
    };
    if (i%9===0) {
      panel(-2,2.62,3.81,0,-.02,.58,steel);
      panel(-1.86,2.65,3.57,0,.06,.5,pearl);
      panel(-1.32,2.68,.38,0,.1,.44,ice);
      panel(2.45,-1.85,0,3.77,0,.58,steel);
    } else {
      for(let j=0;j<3;j++) {
        const lo=.02+.33*j,hi=lo+.265;
        panel(-.93,2.45,.72,0,lo,hi,windows[(i*7+j*3)%8]);
        panel(.01,2.45,.72,0,lo,hi,windows[(i*5+j)%8]);
        panel(-1.03,-2.45,1.68,0,lo,hi,windows[(i*3+j*5)%8]);
        panel(2.26,-.71,0,1.64,lo,hi,windows[(i*5+j*7)%8]);
      }
      panel(-1.7,2.6,.12,0,.01,.98,outer?ice:gold);
      panel(-2.45,-.23,0,.56,.08,.87,i%4?gold:ice);
    }
    // Panel gaps continue around the rolled upper lip.
    panel(1.18,2.55,.58,0,0,.04,navy);
    panel(2.25,1.11,0,.08,0,1,bronze);
  }
}

function habitat() {
  const b=batch();
  promenade(b,false);
  promenade(b,true);
  b.sweep(polar,[[6.34,-4,navy],[8.12,-3,steel],[8.12,1,white],[7.8,1.8,navy],[6.34,1.8,black]],64);
  // Three swept elevator bridges. Their aft lattice is visible in oblique views.
  for(let i=0;i<3;i++) {
    const a=tau*i/3+.37;
    const p=(t,w=0,z=0)=>polar(a+.82*t,6.8+t*22+w,-.6+t*2.2+z);
    const frame=t=>{
      const scale=1+.5*Math.cos(t*tau);
      return [[2,-1],[2,.64],[1.6,1],[.64,1],[.46,.8],[-.52,.8],[-.74,1],[-1.6,1],[-2,.64],[-2,-1]]
        .map(([x,z])=>p(t,x*scale,z));
    };
    let previous=frame(0);
    for(let k=1;k<=30;k++) {
      const t=k/30,next=frame(t);
      b.loop(previous,next,[steel,pearl,white,bronze,navy,bronze,pearl,white,steel,navy],.64+.28*t);
      b.beam(p(t-.03,0,.85),p(t,0,.85),.21,.044,k%6?ice:steel,navy);
      previous=next;
      if(k%3) continue;
      const lo=t-.1;
      b.beam(p(lo,2.6,-3.8),p(t,2.6,-3.8),.41,.47,pearl);
      b.beam(p(lo,2.6,-3.8),p(t,0,-1),.25,.28,steel);
      b.beam(p(lo,0,-1),p(t,2.6,-3.8),.22,.24,bronze);
    }
    // Three shallow, glass-roofed atria over the elevator arrivals.
    const [x,y,z]=band(false,a+.82,-.74);
    const atrium=(angle,r,h)=>[x+r*cos(angle),y+r*sin(angle),z+h];
    b.sweep(atrium,[[2.77,-3.95,steel],[3.66,-2.3,navy],[3.66,2,pearl],[3.37,2.83,white],
      [3.08,2.95,bronze],[2.91,2.98,navy],[2.68,2.93,'#426581'],[2.06,3.55,'#233c58'],
      [.94,4.03,black],[.94,4.22,ice],[.63,4.26,navy],[0,4.25,black],[0,-3.95,steel]],20);
    for(let j=0;j<10;j++) {
      const t=j*tau/10;
      b.beam(atrium(t,2.76,2.96),atrium(t,2.06,3.59),.12,.12,pearl);
      b.beam(atrium(t,2.06,3.59),atrium(t,.91,4.06),.1,.09,pearl);
      b.beam(atrium(t,3.66,.56),atrium(t+.43,3.66,.56),.19,.48,gold);
    }
  }
  // Trussed transfer ports between the two rings.
  for(let i=0;i<12;i++) {
    const a=tau*i/12+.17;
    const inner=d=>band(false,a+d,1.95,-.46);
    const outer=d=>band(true,a+.075+d,-2,0);
    b.beam(inner(0),outer(0),1.7,1.7,pearl,steel);
    for(const s of sides) {
      b.beam(inner(s*.064),outer(-s*.061),.3,.45,bronze,navy);
      b.beam(inner(s*.074),outer(s*.065),.28,.42,white,steel);
    }
  }
  return b.finish();
}

function terminal(b) {
  // Axial bearing, radiator fins and a tapered docking mast.
  b.sweep(polar,[
    [0,-16,navy],[2,-16,steel],[3,-13,white],[4,-12.5,navy],[4,-11,steel],
    [6.38,-10,pearl],[6.38,-8.8,navy],[5.9,-8.2,steel],[5.9,-7.3,pearl],
    [6.22,-7,navy],[6.22,2,bronze],[7.06,2.31,white],[7.06,3.4,pearl],
    [6.55,3.88,navy],[6.55,5.5,pearl],[7.34,5.8,white],[7.34,6.42,pearl],
    [6.94,7,steel],[5.7,8,pearl],[5.7,12.2,navy],[6.6,12.9,white],
    [6.6,15,steel],[5.61,16,navy],[0,16,black],
  ],64);
  for(let i=0;i<32;i++) {
    const a=i*tau/32;
    b.beam(polar(a,6.63,4),polar(a,6.63,5.39),.92,.11,i%4?gold:ice,navy);
    b.beam(polar(a,5.82,8.1),polar(a,5.82,12.65),.38,.36,i%4?pearl:bronze);
    b.beam(polar(a,6.12,-10.4),polar(a,6.12,-5.4),.49,1.03,steel,navy);
  }

  // Curved window walls and a recessed, illuminated arrival gate.
  b.box(0,1.62,16.4,7.42,6.26,2.9,navy,steel);
  b.box(0,2.02,17.91,6.5,4.18,.25,black,pearl);
  for(const s of sides) {
    const gate=(x,y,z,w,h,d,tone,side=navy)=>b.box(x*s,y,z,w,h,d,tone,side);
    b.box(1.09*s,1.64,18.09,2.12,3.3,.2,steel,navy);
    b.box(1.09*s,1.97,18.23,1.85,1.53,.16,black,navy);
    b.box(1.09*s,1.98,18.32,1.67,1.36,.03,'#295673',navy);
    b.box(1.09*s,.71,18.24,1.9,.082,.05,gold,navy);
    // Shaded panes, polished threshold and latch panels.
    gate(1.09,.4,18.24,1.85,.31,.08,navy);
    for(let i=0;i<4;i++) gate(1.09,.295+i*.07,18.29,1.75,.026,.03,steel);
    gate(1.09,.98,18.26,1.83,.27,.12,pearl,steel);
    gate(1.09,3.08,18.26,1.83,.34,.12,pearl,steel);
    gate(1.09,3.07,18.33,1.56,.16,.04,navy);
    gate(1.09,3.06,18.36,.78,.04,.04,gold);
    gate(1.09,2.56,18.35,1.66,.16,.03,'#4e8299');
    gate(1.09,1.42,18.35,1.66,.21,.03,'#162d4a');
    gate(1.09,1.71,18.35,1.66,.022,.03,'#789eaa');
    gate(.32,1.56,18.4,.13,.66,.09,black);
    gate(.32,1.56,18.46,.068,.47,.08,bronze);
    for(let i=0;i<4;i++) gate(2.4,.36+i*.82,18.49,.085,.084,.07,navy);
    b.box(.17*s,1.63,18.24,.057,3.2,.05,ice);
    b.box(2.56*s,1.72,18.17,.64,3.5,.6,pearl,steel);
    b.box(2.7*s,1.82,18.49,.079,2.85,.03,gold);
    b.box(3.24*s,1.58,18.06,.65,4.03,.76,steel,navy);
    for(let i=0;i<7;i++) b.box(3.24*s,.8+i*.28,18.45,.37,.15,.06,navy);
    const port=(i,y,offset=0)=>[(3.47+5.8*sin(i*.134))*s,y,11.94+5.86*cos(i*.134)+offset];
    for(let i=0;i<8;i++) {
      const strip=(base,top,offset,color)=>b.quad(port(i,base,offset),port(i+1,base,offset),
        port(i+1,top,offset),port(i,top,offset),color);
      strip(-1.4,4.4,0,navy);
      strip(.37,3.53,.03,i%3?'#805039':'#4d6173');
      strip(.42,1.16,.05,i%3?'#d79557':'#74949e');
      strip(2.61,3.49,.05,i%3?'#fccc94':'#cceaff');
      strip(2.99,3.09,.07,gold);
      strip(1.35,2.57,.05,i%3?'#704c36':'#2f4a5d');
      strip(1.61,1.69,.075,bronze);
      for(const h of [1.23,2.57,3.21]) strip(h,h+.05,.08,navy);
      b.beam(port(i,.25,.11),port(i,3.68,.11),.12,.12,steel,black);
      for(const h of [.22,3.73]) b.beam(port(i,h),port(i+1,h),.47,.32,white,steel);
      b.beam(port(i,3.59,.23),port(i+1,3.59,.23),.068,.085,gold);
      b.quad(port(i,4.39),port(i+1,4.39),[3.47*s,4.39,10.1],[3.47*s,4.39,11.94],pearl);
    }
    b.box(6*s,1.53,12.63,4.93,5.73,2.4,steel,navy);
  }
  b.box(0,3.64,18.24,6.14,.28,.65,pearl);
  b.box(0,3.49,18.32,4.88,.097,.65,ice);
  b.box(0,4.37,18.13,7.94,1.25,.71,black);
  b.box(0,5.05,18.11,8.28,.15,.94,white);
  b.box(0,5.16,18.27,7.08,.065,.24,bronze);
}

// The observation lounge is fixed in the same frame as the terminal.
// Route its two elevator shafts up the rear to clear the spinning ring.
function observationLift(b) {
  for(const side of sides) {
    const path=t=>[side*(1.18+1.81*sin(Math.PI*t)**2),2+t*43,-12.4];
    for(let i=0;i<16;i++) {
      const a=path(i/16),c=path((i+1)/16);
      b.beam(a,c,1.18,1.64,pearl,steel);
      const strip=([x,y,z])=>[x,y,z+.84];
      b.beam(strip(a),strip(c),.55,.1,navy,black);
      const lamp=([x,y,z])=>[x,y,z+.915];
      b.beam(lamp(a),lamp(path((i+.81)/16)),.19,.075,i%4===0?ice:gold);
      if(i%2===0) b.beam(a,[-c[0],c[1],c[2]],.29,.43,steel,navy);
    }
    // Round the bend over the upper edge of the rotor.
    const turn=t=>[side*1.18,45+4.87*sin(t*Math.PI*.5),-12.4+4.87*(1-cos(t*Math.PI*.5))];
    for(let i=0;i<10;i++) b.beam(turn(i/10),turn((i+1)/10),1.17,1.65,pearl,steel);
    b.beam(turn(1),[-2+side*.87,52.3,-2.59],1.42,1.69,pearl,steel);
    b.beam([side*1.18,45,-12.4],[-2+side*.87,51.84,-2.78],.48,.51,bronze,navy);
  }
  // Transform the tilted collar in exactly the same basis as the deck.
  // The station faces the approaching shuttle, a half turn from world +Z.
  const axis=new Vector3(0,1,0);
  const collar=(a,r,h)=>new Vector3(r*cos(a),h,r*sin(a))
    .applyQuaternion(deckRotation).applyAxisAngle(axis,Math.PI).addScaledVector(axis,56).toArray();
  b.sweep(collar,[[0,-5.42,navy],[1.54,-5.42,steel],[1.54,-3.71,pearl],
    [2.22,-3.35,bronze],[2.22,-3.1,navy],[2.06,-3,ice],[2.06,-2.85,navy],
    [2.22,-2.76,white],[2.55,-1.69,steel],[0,-1.69,black]],32);
}

function berth(b) {
  const perimeter=(y,d)=>[[-8+d,y,16],[8-d,y,16],[8-d,y,35-d],[6-d,y,37-d],[-6+d,y,37-d],[-8+d,y,35-d]];
  const top=perimeter(0,0);
  let prev=top;
  for(const [y,d,tone] of [[-.22,0,pearl],[-.28,0,ice],[-.82,0,navy],[-1.09,.26,steel],
    [-1.18,.26,bronze],[-1.65,.9,navy],[-1.76,1.16,steel]]) {
    const row=perimeter(y,d);
    b.loop(prev,row,[tone]);
    prev=row;
  }
  for(let i=2;i<prev.length;i++) b.quad(prev[0],prev[i-1],prev[i],prev[0],black);
  for(const s of sides) {
    b.beam([s*4,-4.1,11],[s*5,-1.94,35.4],.98,.97,pearl,steel);
    for(let i=0;i<7;i++) {
      const z=17+i*2.6;
      b.beam([s*4.5,-1.4,z],[s*4.6,-3.7+(z-17)*.091,z+1.5],.38,.41,steel);
      b.beam([s*4.5,-1.4,z+2.5],[s*4.6,-3.7+(z-17)*.091,z+1.5],.27,.31,bronze);
    }
    // Flush approach markers keep the entry corridor open in both directions.
    for(let i=0;i<8;i++) {
      const z=19.8+i*2.12;
      b.box(7.68*s,.13,z,.48,.28,1.57,steel,navy);
      b.box(7.68*s,.282,z,.3,.04,1.24,i%3===1?gold:ice);
      b.box(7.68*s,.155,z+.798,.3,.13,.041,ice);
      b.box(8.01*s,-.55,z,.11,.29,1.83,pearl,steel);
    }
    for(const z of [20.2,34.64]) {
      b.box(7.58*s,.77,z,.44,1.55,.49,navy,steel);
      b.box(7.58*s,1.44,z,.41,.55,.5,ice);
      b.box(7.58*s,1.77,z,.5,.11,.55,pearl);
    }
  }
  const deck=new BufferGeometry();
  deck.setAttribute('position',new Float32BufferAttribute(top.flat(),3));
  deck.setAttribute('uv',new Float32BufferAttribute(top.flatMap(([x,,z])=>[.5+x/16,(37-z)/21]),2));
  deck.setIndex([0,1,2,0,2,3,0,3,4,0,4,5]);
  return deck;
}

export function stationGeometry() {
  const fixed=batch();
  terminal(fixed);
  observationLift(fixed);
  const deck=berth(fixed);
  return {habitat:habitat(),fixed:fixed.finish(),deck};
}
