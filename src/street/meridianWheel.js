import { habitatRadius } from './stationMotion.js';

// Meridian's rotor is one indexed mesh. x runs along the rim of each
// carriage, y points out from the axle and +z faces the approaching ship.
const {sin,cos,PI}=Math, tau=2*PI;
const white='#faf9f2', china='#e2e2dc', pearl='#c2c5c7', alloy='#878c8f',
  steel='#565c62', lead='#34383b', soot='#181a1e', depth='#060608',
  brass='#9c805e', rust='#c46230', copper='#843d21', nav='#fff3d0!';
const sides=[-1,1];
const frame=a=>(x,y,z)=>[cos(a)*y+sin(a)*x,sin(a)*y-cos(a)*x,z];

// Chamfered pressure can and the stand-off panels of the Whipple shield.
// A narrow unplated belt around each end exposes the latches and seals.
function hull(b,p,kind,z0,z1) {
  const ring=(z,w=4.35,inner=habitatRadius-6.3,outer=habitatRadius+6.3,c=.61)=>[
    [-w+c,inner],[w-c,inner],[w,inner+c],[w,outer-c],
    [w-c,outer],[-w+c,outer],[-w,outer-c],[-w,inner+c],
  ].map(([x,y])=>p(x,y,z));
  const a=ring(z0+.48), d=ring(z1-.52);
  b.loop(a,d,[steel,pearl,steel,pearl,alloy,china,steel,pearl]);
  const seam=[lead,alloy,steel,pearl,steel,alloy,lead,steel];
  for(const [z,s,q] of [[z0,-1,a],[z1,1,d]]) {
    const end=ring(z,4.08,20,32,.41);
    b.loop(q,end,seam);
    b.loop(end,ring(z+s*.09,3.93,20.14,31.86,.31),[alloy,china,pearl,alloy]);
    b.quad(p(-3.94,20.13,z+s*.08),p(3.94,20.13,z+s*.08),p(3.94,31.87,z+s*.08),
      p(-3.94,31.87,z+s*.08),s>0?white:pearl,kind);
  }
  const zMid=(z0+z1)*.5;
  for(const s of sides) {
    const x=4.39*s;
    for(const [lo,hi] of [[z0+.55,zMid-.21],[zMid+.21,z1-.63]]) {
      b.quad(p(x,20.34,lo),p(x,31.66,lo),p(x,31.66,hi),p(x,20.34,hi),white,kind===0?3:0);
      const y=s<0 ? 19.66 : 32.34;
      b.quad(p(-3.72,y,lo),p(3.72,y,lo),p(3.72,y,hi),p(-3.72,y,hi),china,s<0 ? 0:3);
    }
    for(const z of [z0+.61,zMid,z1-.68]) {
      b.beam(p(x,20.35,z),p(x,31.72,z),.19,.24,pearl,alloy);
      b.beam(p(-3.67,s<0?19.67:32.33,z),p(3.67,s<0?19.67:32.33,z),.21,.26,china,steel);
    }
    for(const y of [20.71,31.29]) {
      b.beam(p(x,y,z0+.43),p(x,y,z1-.47),.27,.31,pearl,alloy);
      for(const z of [z0+.77,zMid,z1-.82]) b.beam(p(x,y,z-.23),p(x,y,z+.23),.47,.58,steel,lead);
    }
    for(const z of [z0,z1]) {
      const front=z===z1;
      const t=z+(front ? .14:-.14);
      b.beam(p(3.78*s,20.41,t),p(3.78*s,31.56,t),.36,.3,china,alloy);
      for (const y of [20.53,21.58,24.15,27.82,30.42,31.44]) {
        b.beam(p(3.42*s,y,t),p(s*4.03,y,t),.36,.52,front && y===31.44?nav:alloy,lead);
      }
    }
  }
}

// A recessed, individually bordered panel with metal side returns.
function inset(b,p,x,y,z,w,h,plate,tone,side=lead) {
  const at=(r,t)=>[p(x-w/2+r,y-h/2+r,t),p(x+w/2-r,y-h/2+r,t),
    p(x+w/2-r,y+h/2-r,t),p(x-w/2+r,y+h/2-r,t)];
  const s=Math.sign(z), face=at(.09,z);
  b.loop(at(0,z-s*.22),face,[side,steel,pearl,alloy]);
  b.quad(...face,tone,plate);
}

function tanks(b,p,z) {
  // Two independent cargo bays. Colour is confined to the folded heat
  // blankets. Their bright edge rails and handles stand proud of the skin.
  for(const s of sides) {
    const x=s*1.69;
    inset(b,p,x,28.13,z+.32,3.27,6.51,4,s>0?rust:'#cd7036',copper);
    inset(b,p,x,22.56,z+.32,3.25,4.06,5,white);
    for(const u of sides) {
      const a=x+1.41*u;
      b.beam(p(a,25.01,z+.36),p(a,31.19,z+.36),.105,.115,pearl,copper);
      for (const h of [25.45,28.1,30.77]) b.beam(p(a-.14,h,z+.39),p(a+.14,h,z+.39),.35,.12,steel,lead);
    }
    b.beam(p(x-.74,24.76,z+.43),p(x+.74,24.76,z+.43),.24,.19,china);
  }
}

function habitat(b,p,z) {
  for(const s of sides) {
    const x=s*1.68;
    inset(b,p,x,28.64,z+.31,3.26,5.48,5,white);
    inset(b,p,x,23.08,z+.3,3.26,5.29,0,china);
    const at=(a,r,t)=>p(x+r*cos(a),24+r*sin(a),z+t);
    b.sweep(at,[[.79,.22,alloy],[.84,.51,pearl],[.72,.64,steel],[.57,.64,soot],[.52,.39,lead],[.52,.22,soot]],16);
    const pane=(u,v)=>p(x+.54*u,24+.54*v,z+.406);
    b.quad(pane(-1,-1),pane(1,-1),pane(1,1),pane(-1,1),s>0?'#eabc7c':'#e5e7de','glass');
    b.beam(p(x-1.1,21.39,z+.34),p(x+1.1,21.39,z+.34),.2,.13,steel,lead);
    b.beam(p(x-.8,21.39,z+.41),p(x+.8,21.39,z+.41),.074,.06,s>0?nav:china);
  }
  for (const y of [25.77,31.49]) b.beam(p(-3.2,y,z+.32),p(3.2,y,z+.32),.18,.17,pearl,alloy);
}

function drive(b,p,z) {
  // Three recessed bells with rolled lips, dark throats and an external
  // coolant jacket. The main engines are cold in station-keeping mode.
  inset(b,p,0,26.83,z+.31,6.93,8.93,6,alloy);
  for (const [x,y] of [[-1.63,29.35],[1.63,29.35],[0,25.72]]) {
    const at=(a,r,d)=>p(x+r*cos(a),y+r*sin(a),z+d);
    b.sweep(at,[[.02,.38,depth],[.52,.38,soot],[.78,.71,lead],[1.21,2.15,steel],
      [1.26,2.28,pearl],[1.46,2.28,steel],[1.51,2.11,lead],[1.5,1.9,alloy],
      [1.3,.95,steel],[1.38,.78,brass],[1.42,.41,lead],[1.42,.29,lead]],24);
    for(let i=0;i<16;i++) {
      const a=i*tau/16;
      b.beam(at(a,1.32,.8),at(a,1.52,1.93),.09,.105,i%2?steel:brass,lead);
    }
  }
  for (const s of sides) {
    inset(b,p,s*1.72,21.56,z+.35,3.18,1.97,3,white);
    b.beam(p(s*2.91,22.68,z+.56),p(s*2.91,26.96,z+.56),.52,.62,alloy,steel);
    b.beam(p(s*2.42,22.61,z+.53),p(s*2.42,25.44,z+.53),.17,.27,brass,lead);
  }
}

// The passage crosses the joint on a chord. The spherical joint and
// expansion bellows show through the open space between adjacent cans.
function joint(b,a) {
  const p=frame(a), at=(u,r,t)=>p(t,24.54+cos(u)*r,sin(u)*r);
  b.sweep(at,[[1.31,-4.2,lead],[1.59,-4.2,pearl],[1.59,-2.24,steel],[1.76,-2.1,china],
    [1.76,-1.84,lead],[1.53,-1.78,alloy],[1.53,1.78,lead],[1.76,1.84,china],
    [1.76,2.1,steel],[1.59,2.24,pearl],[1.59,4.2,lead],[1.31,4.2,steel]],16);
  const profile=[];
  for(let k=-5;k<=5;k++) {
    const u=k*PI/12;
    profile.push([2.29*cos(u),2.29*sin(u),k===0?alloy:k<0?pearl:china]);
  }
  b.sweep(at,profile,18);
  const lid=(u,r,z)=>p(r*cos(u),24.54+r*sin(u),z);
  b.sweep(lid,[[.06,2.33,lead],[.54,2.33,steel],[.67,2.51,pearl],[.82,2.51,steel],[.97,2.04,lead],[.06,2.04,alloy]],16);
  for (const s of sides) {
    b.beam(p(-3.35,24.54+s*1.22,-1.42),p(3.35,24.54+s*1.22,-1.42),.18,.2,steel,lead);
  }
}

function transferSpine(b) {
  const p=frame(PI/2), at=(a,r,y)=>p(r*cos(a),y,r*sin(a));
  b.sweep(at,[[1.27,5.53,steel],[1.74,5.53,china],[1.74,7.08,alloy],[1.51,7.4,china],
    [1.51,17.96,steel],[1.93,18.39,pearl],[1.93,20.38,lead],[1.27,20.38,steel]],20);
  for (let i=0;i<12;i++) {
    const a=i*tau/12;
    b.beam(at(a,1.49,7.32),at(a,1.49,18.26),.12,.15,i%3===0?brass:alloy,lead);
  }
  for (const y of [7.52,8.11,10.84,11.21,14.32,14.6,17.35,17.88]) {
    b.sweep(at,[[1.49,y-.11,steel],[1.68,y-.11,pearl],[1.68,y+.09,steel],[1.49,y+.09,lead]],20);
  }
  // The habitat bearing slips over the stationary pressure hull.
  const axis=(a,r,z)=>[cos(a)*r,sin(a)*r,z];
  b.sweep(axis,[[5.39,-2.51,pearl],[5.92,-2.51,steel],[6.06,-2.32,lead],[6.06,-1.96,alloy],
    [5.81,-1.81,pearl],[5.81,1.81,alloy],[6.06,1.96,lead],[6.06,2.32,steel],
    [5.92,2.51,pearl],[5.39,2.51,lead]],48);
  for(let i=0;i<24;i++) {
    const a=i*tau/24;
    b.beam(axis(a,5.91,-2.28),axis(a,5.91,2.28),.42,.28,i%3?alloy:lead,steel);
  }
}

export function buildWheel(b) {
  transferSpine(b);
  for(let i=0;i<12;i++) {
    const angle=PI/2+i*tau/12;
    const p=frame(angle), kind=i%3;
    const front=[5.13,4.91,5.58][kind], rear=[-5.47,-6.26,-5.81][kind];
    hull(b,p,kind,rear,front);
    if (kind===0) habitat(b,p,front);
    if (kind===1) drive(b,p,front);
    if (kind===2) tanks(b,p,front);
    for(const s of sides) {
      inset(b,p,1.69*s,28.1,rear-.32,3.2,6.55,kind===1?6:3,white);
      inset(b,p,1.69*s,22.56,rear-.31,3.2,4,kind===0?5:0,pearl);
    }
    joint(b,angle+PI/12);
  }
}
