import { airlockX, portHeight } from './spaceMap.js';
import { sockets } from './stationMotion.js';

const tau=2*Math.PI, sides=[-1,1];
const enamel='#f1efe8', tile='#c6c9c7', alloy='#919598', titanium='#54595c',
  graphite='#2e3338', rubber='#101419', foil='#b99a72', oxide='#c35325';
const ice='#d5f3ff!', amber='#ffc275!';
const lathe=(x,y)=>(a,r,z)=>[x+r*Math.cos(a),y+r*Math.sin(a),z];
const axle=lathe(0,0);

function panels(b,at,n,r0,z0,r1,z1,palette,gap=.04,tile=null) {
  for(let i=0;i<n;i++) {
    const a=(i+gap)*tau/n, c=(i+1-gap)*tau/n;
    b.quad(at(a,r0,z0),at(c,r0,z0),at(c,r1,z1),at(a,r1,z1),palette[i%palette.length],tile);
  }
}

// The stationary pressure hull runs through the bearing. The lift at
// the aft end and airlock at the bow both stay clear of the spoke.
function spine(b) {
  b.sweep(axle,[
    [0,-15.86,graphite],[2.45,-15.86,tile],[3.11,-14.89,alloy],[3.11,-12.75,graphite],
    [3.96,-12.29,titanium],[4.13,-10.87,alloy],[5.65,-9.73,graphite],[5.65,-3.2,titanium],
    [5.75,-2.82,alloy],[5.75,-2.66,graphite],[5.32,-2.59,graphite],[5.32,2.59,graphite],
    [5.75,2.66,alloy],[5.75,2.82,titanium],[5.6,3.2,graphite],[5.6,12.43,alloy],
    [5.77,12.57,graphite],[5.77,13.18,tile],[5.34,13.68,alloy],[5.34,14.04,graphite],
    [4.05,15.25,alloy],[3.74,15.52,titanium],[3.74,15.96,graphite],[0,15.96,graphite],
  ],40);
  for(const [r,x,y,id] of [[3.16,-14.9,-12.8,3],[5.71,-9.51,-3.34,0],[5.67,3.3,8.32,3],[5.67,8.56,12.38,0]]) {
    panels(b,axle,20,r,x,r,y,[tile,enamel,alloy,tile,enamel],.025,id);
  }
  panels(b,axle,20,5.4,14.05,3.79,15.53,[enamel,tile,enamel,alloy,tile],.025,0);
  for(let i=0;i<20;i++) {
    const a=i*tau/20;
    b.beam(axle(a,5.71,-9.82),axle(a,5.71,-3.11),.18,.24,alloy,graphite);
    b.beam(axle(a,5.65,3.05),axle(a,5.65,12.57),.24,.17,i%5?alloy:foil,graphite);
    b.beam(axle(a,5.47,13.86),axle(a,3.77,15.64),.21,.25,tile,titanium);
    b.beam(axle(a,3.76,15.87),axle(a,2.29,17.01),.42,.29,i%2?alloy:titanium);
  }
  // Fixed pressure tunnel and cable bundles behind the rotary nose.
  b.sweep(axle,[[0,15.75,rubber],[3.5,15.75,graphite],[2.36,16.76,tile],
    [2.21,17.13,alloy],[1.8,17.13,titanium],[1.8,17.51,tile],[1.45,17.81,graphite],
    [1.45,20.65,alloy],[1.59,20.76,graphite],[1.59,21.06,rubber],[0,21.06,graphite]],32);
  panels(b,axle,12,1.48,17.87,1.48,20.5,[tile,enamel,enamel],.058,0);
  for(let i=0;i<12;i++) {
    const a=i*tau/12;
    b.beam(axle(a,1.53,17.71),axle(a,1.53,20.66),.08,.12,i%3?alloy:foil,graphite);
  }
  for(const z of [18.1,19.04,20.32]) {
    b.sweep(axle,[[1.45,z-.09,titanium],[1.55,z-.09,tile],[1.55,z+.09,alloy],[1.45,z+.09,graphite]],32);
  }
}

function airlock(b) {
  const x=-airlockX, y=1.42-portHeight, at=lathe(x,y);
  b.sweep(at,[
    [0,13.66,alloy],[1.68,13.66,graphite],[1.68,16.95,alloy],[1.85,17.12,graphite],
    [1.85,17.37,tile],[1.71,17.56,titanium],[1.71,18.04,alloy],[1.62,18.25,tile],
    [1.48,18.25,rubber],[1.45,18.16,graphite],[1.36,18.16,enamel],[1.31,18.31,tile],
    [1.19,18.31,alloy],[1.11,18.21,ice],[1.07,18.21,graphite],[1.02,18.09,rubber],[0,18.09,graphite],
  ],48);
  panels(b,at,12,1.72,14.36,1.72,16.9,[enamel,tile,alloy],.04,0);
  panels(b,at,24,1.62,18.27,1.48,18.27,[tile,enamel,oxide,tile,enamel,tile]);
  for(let i=0;i<16;i++) {
    const a=i*tau/16;
    b.beam(at(a,1.34,18.24),at(a,1.63,18.24),.166,.17,graphite,titanium);
    b.beam(at(a,1.41,18.337),at(a,1.57,18.337),.108,.044,alloy,graphite);
  }
  // One pressure door with an offset, laminated inspection window.
  b.sweep(at,[[.99,18.111,graphite],[.937,18.178,enamel],[0,18.178,tile]],48);
  panels(b,at,32,.923,18.182,.89,18.182,[graphite,titanium,alloy]);
  const glass=lathe(x-.182,y+.317);
  b.sweep(glass,[[.381,18.177,graphite],[.33,18.232,enamel],[.285,18.267,alloy],
    [.264,18.267,rubber],[.264,18.196,rubber]],32);
  const pane=(u,v)=>[x-.182+u*.267,y+.317+v*.267,18.197];
  b.quad(pane(-1,-1),pane(1,-1),pane(1,1),pane(-1,1),amber,'glass');
  for(const s of sides) {
    b.box(x+s*.72,y,18.213,.132,.754,.084,graphite,titanium);
    for(const h of [-.293,.293]) b.box(x+s*.72,y+h,18.267,.082,.072,.164,alloy);
    b.box(x+s*.72,y,18.364,.058,.64,.065,foil,titanium);
    b.box(x+s*1.32,y,18.344,.074,.96,.107,oxide,alloy);
  }
  b.box(x+.346,y+.324,18.196,.217,.285,.037,graphite);
  for(let i=0;i<3;i++) b.box(x+.346,y+.395-i*.076,18.218,.146,.029,.016,i===0?ice:alloy);
  b.box(x,y-.207,18.203,1.05,.135,.046,titanium);
  b.box(x,y-.205,18.242,.85,.064,.058,oxide);
  for(let i=0;i<4;i++) b.box(x,y-.403-.066*i,18.194,.674,.026,.041,titanium);
  // Two non-slip treads reach the high sill.
  for(let i=0;i<2;i++) {
    const top=-portHeight+.2*(i+1),z=18.76-i*.31;
    b.box(x,top-.1,z,1.76,.2,.37,alloy,graphite);
    for(let j=0;j<5;j++) b.box(x,top+.005,z+.058*(j-2),1.72,.012,.024,titanium);
    b.box(x,top-.024,z+.193,1.75,.042,.018,i?oxide:ice);
  }
  // Controls on the outside jamb, below the handhold.
  b.box(x+1.96,y,17.19,.62,2.27,1.89,alloy,graphite);
  b.box(x+1.96,y+.11,18.15,.45,.9,.23,graphite,rubber);
  b.box(x+1.96,y+.35,18.29,.3,.22,.047,ice);
  for (let i=0;i<4;i++) b.box(x+1.96,y+.12-.103*i,18.29,.23,.047,.061,i===0?oxide:alloy);
  b.box(x,y+1.86,17.8,2.16,.43,.83,graphite,titanium);
  b.box(x,y+2.11,17.8,2.37,.09,.91,tile);
  b.box(x,y+1.605,17.94,1.42,.07,.28,amber);
}

function powerPack(b) {
  // A smaller counterweight balances the pressure lock. Split the tank
  // and its cold-gas lines to leave daylight between the struts.
  for (const s of sides) {
    const at=lathe(-3.61,s*1.17);
    b.sweep(at,[[.03,13.45,alloy],[.7,13.45,alloy],[1.03,14.31,graphite],
      [1.03,17.42,alloy],[.94,17.98,tile],[.66,18.32,graphite],[.45,18.55,titanium],
      [.33,18.63,alloy],[.29,18.75,rubber],[0,18.75,rubber]],16);
    panels(b,at,8,1.049,14.32,1.049,17.37,[tile,enamel,tile,alloy],.026,3);
    for(const z of [14.75,16.96]) b.sweep(at,[[1,z-.077,graphite],[1.12,z-.077,titanium],
      [1.12,z+.077,graphite],[1,z+.077,alloy]],16);
    b.beam([-4.59,s*1.28,14.19],[-4.59,s*1.28,17.68],.19,.18,foil,graphite);
    b.beam([-3.72,s*1.97,17.33],[-1.54,s*1.84,14.27],.34,.23,alloy,graphite);
  }
}

export function terminal(b) {
  spine(b);
  airlock(b);
  powerPack(b);
}

// All sixteen capture dogs are interchangeable. The seal, latches and
// alignment fiducials rotate together on the final section of the axle.
export function coupling(b) {
  b.sweep(axle,[[0,20.91,graphite],[1.38,20.91,alloy],[1.52,21.19,titanium],
    [1.52,21.34,rubber],[1.39,21.44,tile],[1.36,21.83,titanium],[1.19,22.17,alloy],
    [1.18,22.66,graphite],[1.28,22.77,titanium],[1.28,22.96,enamel],[1.16,23.07,alloy],
    [.95,23.07,rubber],[.88,22.99,titanium],[.75,23.08,enamel],[.61,23.08,graphite],
    [.55,23.03,rubber],[.49,22.91,titanium],[.39,22.78,graphite],[.35,22.57,rubber],[0,22.57,rubber]],48);
  panels(b,axle,sockets,1.37,21.52,1.22,22.17,[tile],.055,5);
  panels(b,axle,sockets,1.17,23.08,.96,23.08,[enamel],.087);
  for(let i=0;i<sockets;i++) {
    const a=i*tau/sockets;
    b.beam(axle(a,1.29,21.88),axle(a,1.29,22.9),.16,.16,titanium,graphite);
    b.beam(axle(a,1.26,22.93),axle(a,.92,23.26),.21,.22,alloy,graphite);
    b.beam(axle(a,.94,23.27),axle(a,.667,23.27),.14,.19,titanium,graphite);
    b.beam(axle(a,.81,23.377),axle(a,.912,23.377),.076,.037,ice,alloy);
    b.beam(axle(a,1.062,23.18),axle(a,.945,23.312),.064,.076,foil,titanium);
    b.beam(axle(a+.117,.71,23.092),axle(a+.117,.64,23.092),.037,.03,rubber,graphite);
  }
}

// Each dog travels radially in its own guide. The nose barrel fits
// inside the closed tips, but the wider flange cannot pull past them.
export function captureJaws(b) {
  const rails=[];
  for(let i=0;i<sockets;i++) {
    const a=i*tau/sockets;
    const first=b.count();
    b.beam(axle(a,.987,23.401),axle(a,.727,23.401),.092,.082,alloy,graphite);
    b.beam(axle(a,.756,23.39),axle(a,.622,23.454),.127,.101,enamel,alloy);
    b.beam(axle(a,.642,23.431),axle(a,.602,23.298),.107,.087,titanium,graphite);
    b.beam(axle(a,.707,23.472),axle(a,.642,23.502),.069,.019,oxide,graphite);
    rails.push([first,b.count(),-.272*Math.cos(a),-.272*Math.sin(a)]);
  }
  const geometry=b.finish(),position=geometry.attributes.position;
  const rest=position.array.slice();
  let last=0;
  function engage(stroke) {
    if (stroke===last) return;
    for(const [start,end,dx,dy] of rails) for(let i=start;i<end;i++)
      position.setXY(i,rest[3*i]+dx*stroke,rest[3*i+1]+dy*stroke);
    position.needsUpdate=true;
    last=stroke;
  }
  return {geometry,engage};
}
