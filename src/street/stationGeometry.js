import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';
import { bridgeBounds, deckEye, deckRotation, dock, portHeight, station } from './spaceMap.js';
import { buildWheel } from './meridianWheel.js';
import { captureJaws, coupling, terminal } from './meridianHub.js';

const tau=2*Math.PI, sides=[-1,1], {sin,cos}=Math;
const white='#eae9e2', pearl='#c2c4c5', steel='#78828e', bronze='#a47b4a',
  navy='#2e3640', black='#131820', gold='#ffce86!', ice='#c1efff!';

// One indexed mesh per moving assembly, regardless of panel count.
// A trailing ! distinguishes the self-lit lenses from painted metal.
function batch() {
  const points=[],colors=[],uv=[],indices=[],ink=new Color();
  function quad(a,b,c,d,tone,plate=null) {
    const n=points.length/3;
    points.push(...a,...b,...c,...d);
    const lamp=tone.endsWith('!');
    ink.set(lamp ? tone.slice(0,-1) : tone);
    const kind=plate==='glass' ? -1 : lamp ? 1 : plate===null ? 0 : 2;
    for(let i=0;i<4;i++) colors.push(ink.r,ink.g,ink.b,kind);
    if (plate===null || plate==='glass') uv.push(0,0,1,0,1,1,0,1);
    else {
      const u=(plate%4)/4, v=.5-.5*Math.floor(plate/4);
      uv.push(u+.002,v+.004,u+.248,v+.004,u+.248,v+.496,u+.002,v+.496);
    }
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  function loop(start,end,palette) {
    for(let i=0;i<start.length;i++) {
      const j=(i+1)%start.length;
      quad(start[i],end[i],end[j],start[j],palette[i%palette.length]);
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
      loop(row,next,palette);
      row=next;
    }
  }
  function finish() {
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(points,3));
    g.setAttribute('finishTint',new Float32BufferAttribute(colors,4));
    g.setAttribute('uv',new Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    g.computeBoundingSphere();
    return g;
  }
  return {quad,loop,beam,box,sweep,finish,count:()=>points.length/3};
}

// A pressure sleeve joins the cupola to the underside of the stationary
// axle ahead of the spinning habitat. Build it in the tilted cabin frame.
function observationLift(b) {
  const origin=deckEye.clone().sub(station), axis=new Vector3(0,1,0);
  const collar=(a,r,h)=>new Vector3(r*cos(a),h,r*sin(a))
    .applyQuaternion(deckRotation).add(origin).applyAxisAngle(axis,Math.PI).toArray();
  b.sweep(collar,[[0,2.58,navy],[2.37,2.58,steel],[2.38,2.86,pearl],
    [2.22,3,bronze],[2.22,3.16,navy],[2.08,3.16,ice],[2.08,3.28,navy],
    [2.22,3.28,white],[2.22,3.75,steel],[1.84,3.92,navy],[1.66,4.12,pearl],
    [1.66,9.9,black],[0,9.9,navy]],32);
  for(let i=0;i<12;i++) {
    const a=tau*i/12;
    b.beam(collar(a,1.69,4),collar(a,1.69,9),.29,.22,i%3===0?bronze:steel,navy);
  }
  for(const h of [-1.78,1.32]) {
    b.sweep(collar,[[4.62,h-.11,navy],[4.83,h-.11,pearl],[4.88,h+.12,steel],[4.62,h+.12,navy]],40);
  }
}


const {left,right,near,far}=bridgeBounds;
export const bridgeRoot=station.z-dock.z-far;

function transferBridge(b) {
  // The bridge unfolds from a cassette under the airlock. Coordinates
  // here are absolute so the shading and collision volumes share a frame.
  const x0=-right,x1=-left, z0=bridgeRoot,z1=z0+far-near,y=-portHeight;
  const middle=(x0+x1)/2;
  b.box(middle,y-.2,(z0+z1)/2,x1-x0,.37,z1-z0,steel,navy);
  for(const x of [x0+.11,x1-.11]) {
    b.beam([x,y-.48,z0],[x,y-.48,z1],.23,.33,pearl,steel);
    b.beam([x,y-.03,z0],[x,y-.03,z1],.22,.25,steel,navy);
    for(let i=0;i<6;i++) {
      const z=z0+.72+i*1.54;
      b.box(x,y+.09,z,.19,.046,.83,i%2?ice:gold,steel);
      b.beam([x,y-.61,z-.67],[x,y-.18,z],.13,.14,bronze,navy);
      b.beam([x,y-.61,z+.67],[x,y-.18,z],.13,.14,pearl,navy);
    }
  }
  for (let i=0;i<7;i++) {
    const z=z0+.13+i*1.5;
    b.box(middle,y-.46,z,x1-x0,.19,.17,steel,navy);
    b.box(x1-.075,y-.29,z,.21,.51,.12,pearl,steel);
  }
  // Folding stair to the starboard coaming. Anchor both stringers to
  // the near end of the extension, clear of the wing and probe shaft.
  const stepZ=station.z-dock.z-3.17;
  for (const s of sides) {
    const z=stepZ+s*.72;
    b.beam([2.39,y-.15,z],[1.11,y+.98,z],.136,.12,pearl,navy);
  }
  for(let i=0;i<5;i++) {
    const x=2.295-i*.284, h=y+.206*(i+1);
    b.box(x,h,stepZ,.31,.081,1.58,steel,navy);
    b.box(x+.13,h+.04,stepZ,.05,.022,1.58,i===4?gold:pearl,steel);
    for(const s of sides) b.box(x,h-.092,stepZ+s*.713,.097,.14,.08,pearl,steel);
  }
  const top=[[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]];
  const deck=new BufferGeometry();
  deck.setAttribute('position',new Float32BufferAttribute(top.flat(),3));
  deck.setAttribute('uv',new Float32BufferAttribute([0,1,1,1,1,0,0,0],2));
  deck.setIndex([0,1,2,0,2,3]);
  return deck;
}

export function stationGeometry() {
  const fixed=batch(),wheel=batch(),bearing=batch(),bridge=batch();
  buildWheel(wheel);
  terminal(fixed);
  observationLift(fixed);
  coupling(bearing);
  const {geometry:jaws,engage}=captureJaws(batch());
  jaws.userData.engage=engage;
  const deck=transferBridge(bridge);
  return {habitat:wheel.finish(),fixed:fixed.finish(),coupler:bearing.finish(),jaws,bridge:bridge.finish(),deck};
}
