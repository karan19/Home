import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, Vector3 } from 'three';
import { ladderDrop, ladderReach, ladderWidth } from './spaceMap.js';

const cream='#ebeae2', white='#faf9f0', grey='#c9ced0', cool='#a3acb1', amber='#ba6d36',
  black='#141b25', graphite='#303843', titanium='#697683', trim='#586371', steel='#adb9be';
const sides=[-1,1], tau=2*Math.PI;
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const shift=(a,d)=>a.map((v,i)=>v+d[i]);
const between=([a,b,c,d],u,v)=>mix(mix(a,b,u),mix(d,c,u),v);
function patch(points,left,right,bottom,top) {
  return [[left,bottom],[right,bottom],[right,top],[left,top]].map(([u,v])=>between(points,u,v));
}

// Build the hull, windows and small fittings in material batches. Independent
// vertices preserve the hard chines, chamfers and two-tone thermal tiles.
export function hardSurfaceBatch() {
  const positions=[], colors=[], shade=new Color();
  const plates=[];
  function tri(a,b,c,tone) {
    positions.push(...a,...b,...c);
    for (let i=0;i<3;i++) {
      const value=Array.isArray(tone) ? tone[i] : tone;
      shade.set(value).toArray(colors,colors.length);
    }
  }
  function quad([a,b,c,d],tone) {
    if (Array.isArray(tone)) {
      tri(a,b,c,tone);
      tri(c,d,a,[tone[2],tone[3],tone[0]]);
    } else {
      tri(a,b,c,tone);
      tri(c,d,a,tone);
    }
  }
  function skin(points,tone) {
    // Keep the panel's dimensions in metres so a latch has the same
    // diameter on the fuselage and the smaller wing control surfaces.
    const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
    const [a,b,c,d]=points;
    plates.push([positions.length/3,(length(a,b)+length(c,d))*.5,(length(a,d)+length(b,c))*.5]);
    quad(points,tone);
  }
  function rod(a,b,r,tone,r2=r,n=10) {
    const axis=new Vector3().subVectors(new Vector3(...b),new Vector3(...a)).normalize();
    const u=new Vector3(...(Math.abs(axis.y)>.95?[1,0,0]:[0,1,0])).cross(axis).normalize();
    const v=new Vector3().crossVectors(axis,u);
    const radial=i=>u.clone().multiplyScalar(Math.cos(i*tau/n)).addScaledVector(v,Math.sin(i*tau/n));
    const p=(center,i,radius)=>shift(center,radial(i).multiplyScalar(radius).toArray());
    for(let i=0;i<n;i++) {
      const l=p(a,i,r), m=p(a,i+1,r), k=p(b,i+1,r2), j=p(b,i,r2);
      quad([l,m,k,j],tone);
      tri(a,m,l,tone);
      tri(b,j,k,tone);
    }
  }
  function shell(first,last,tone) {
    first.forEach((a,j)=>{
      const k=(j+1)%first.length;
      quad([a,first[k],last[k],last[j]],Array.isArray(tone)?tone[j]:tone);
    });
  }
  function finish() {
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(positions,3));
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    if(plates.length) {
      const sheet=new Float32Array(4*positions.length/3);
      for(const [first,w,h] of plates) sheet.set([
        0,0,w,h, 1,0,w,h, 1,1,w,h, 1,1,w,h, 0,1,w,h, 0,0,w,h,
      ],4*first);
      g.setAttribute('plateSize',new Float32BufferAttribute(sheet,4));
    }
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  return {tri,quad,rod,shell,skin,finish};
}

// The gap and beveled edge are actual geometry. No coplanar line decals.
function panel(body,points,color,depth,gap=.019) {
  const lip=patch(points,gap,1-gap,gap,1-gap).map(p=>shift(p,depth));
  body.shell(points,lip,trim);
  body.skin(lip,color);
}

// The pressure shell is a continuous lifting body. Sweep, dihedral and
// the chine are defined together, so the outer skin meets the heat shield
// and control surfaces without floating fairings.
const bulkheads=[
  // z, half beam, height at centre, cabin half width, shoulder, edge, keel
  [5.50,.58,1.97,.38,1.85,1.65,1.34],
  [5.29,.72,2.035,.52,1.91,1.65,1.22],
  [4.42,.91,2.122,.70,2.01,1.67,1.13],
  [3.86,1.03,2.21,.81,2.08,1.67,1.08],
  [3.12,1.26,2.51,.96,2.21,1.68,1.01],
  [2.14,1.64,2.98,1.15,2.37,1.69,.99],
  [1.62,1.84,3.06,1.24,2.47,1.72,.98],
  [.77,2.63,3.12,1.39,2.39,1.72,.97],
  [.07,3.09,3.14,1.50,2.45,1.74,.96],
  [-1.12,3.64,3.075,1.54,2.58,1.75,.96],
  [-2.42,4.23,2.988,1.55,2.63,1.76,.97],
  [-3.31,4.55,2.90,1.55,2.58,1.79,.98],
  [-4.07,4.50,2.82,1.46,2.48,1.82,.99],
  [-4.47,3.23,2.71,1.31,2.32,1.78,1.03],
  [-4.76,2.82,2.53,1.18,2.21,1.73,1.11],
];
const clay=['#e3e2dd','#f0eee5','#d9dad5','#e8e8df','#e2e4e2'];
const dark=['#262932','#191c22','#32363b','#3e4245'];
// Reuse the fabricated hull sections for the engineering monitors.
export const planform=bulkheads.map(([z,w,h,c])=>({z,w,h,c}));
const ember='#ac4c2e', carbon='#101114';
const etch='#484b4b', seal='#202227';
const nozzleZ=-5.45, engineX=1.94,engineY=1.69;
const burners=[-2.04,-.765,.765,2.04];
const brakes=sides.map(side=>[side*.385,1.543,5.51]);
function section([z,w,h,c,shoulder,edge,base],side) {
  const mantle=c+(w-c)*.48;
  return [[0,h],[c*.79,h-.034],[c,h-(h-shoulder)*.295],
    [c+(w-c)*.12,shoulder],[mantle,shoulder*.68+edge*.32],
    [w*.935,edge+.162],[w,edge+.027],[w*.99,edge-.115],
    [mantle,base+.19],[c*.81,base+.044],[0,base]].map(([x,y])=>[x*side,y,z]);
}

function vent(body,points,side,count=9) {
  // A slotted metallic heat exchanger, recessed inside its rolled bezel.
  const offset=[side*.015,.024,0];
  const p=patch(points,.12,.88,.145,.855).map(a=>shift(a,offset));
  body.quad(p,seal);
  body.shell(p,patch(p,.035,.965,.03,.97).map(a=>shift(a,[0,.009,0])),titanium);
  for (let i=0;i<count;i++) {
    const v=.06+i*.87/count;
    body.quad(patch(p,.08,.92,v,v+.47/count).map(a=>shift(a,[0,.008,0])),i%2?trim:'#777c79');
  }
}

function canopy({body,glass},p,side,frame) {
  const rim=patch(p,.052,.948,.09,.915);
  body.shell(p,rim,frame?graphite:black);
  const inner=patch(rim,.025,.975,.036,.964).map(a=>shift(a,[-.009*side,-.014,-.006]));
  body.shell(rim,inner,'#77736b');
  glass.quad(inner,['#27211f','#161c21','#34414a','#716451']);
  for(const [u,v] of [[.026,.076],[.974,.076],[.974,.914],[.026,.914]]) {
    const point=between(p,u,v);
    body.rod(point,shift(point,[.007*side,.008,0]),.011,steel,.012,6);
  }
}

function cabin(parts) {
  const {body,light}=parts;
  for(const side of sides) {
    const frames=bulkheads.map(row=>section(row,side));
    for(let i=1;i<frames.length;i++) {
      const front=frames[i-1],back=frames[i];
      for(let j=0;j<10;j++) {
        const p=[front[j],front[j+1],back[j+1],back[j]];
        if (j>=7 || i===1 || j===6) {
          if (j===6 && i>2) panel(body,p,dark[i%4],[side*.009,0,0],.026);
          else body.quad(p,j===7?seal:dark[(i+2*j)%4]);
          continue;
        }
        const depth=[side*(j*.0023),.011,0];
        if(i===5 && j<=2 || (i===6 || i===7) && j===2) {
          canopy(parts,p,side,i===7);
          continue;
        }
        if ((i===6 || i===7) && j===1) {
          panel(body,p,seal,depth);
          canopy(parts,patch(p,.1,.89,.07,.92).map(a=>shift(a,[0,.022,0])),side,false);
          continue;
        }
        if (j===5) {
          panel(body,p,i>3?dark[i%3]:etch,depth,.021);
          continue;
        }
        const count=i>7 && i<13 && j<5?2:1;
        for (let k=0;k<count;k++) {
          const tile=patch(p,0,1,k/count,(k+1)/count);
          const tone=j===4 && i>8?dark[(k+i)%4]:j===3 && i===13?trim:
            j===1 && i===8?'#b6b4ab':clay[(3*i+2*j+k)%5];
          panel(body,tile,tone,depth,.009);
        }
        // A painted stencil lies on the actual roof panels.
        if (i===10 && j===0 && side<0) {
          const digit=[[.26,.2,.26,.8],[.26,.8,.17,.7],
            [.46,.8,.71,.8],[.46,.49,.71,.49],[.46,.2,.71,.2],[.46,.49,.46,.8],[.71,.2,.71,.8]];
          for(const [a,b,c,d] of digit) {
            const start=shift(between(p,a,1-b),[0,.019,0]);
            const end=shift(between(p,c,1-d),[0,.019,0]);
            const length=Math.hypot(a-c,b-d);
            const offset=[.027*(d-b)/length,0,.027*(c-a)/length];
            const reverse=offset.map(v=>-v);
            body.quad([shift(start,offset),shift(end,offset),shift(end,reverse),shift(start,reverse)],etch);
          }
        }
        if (i===11 && j===0 || i===9 && j===3 || i===13 && j===2) vent(body,p,side);
        if ((i===8 || i===12) && j===0) {
          // Sunken rectangular avionics access lids with quarter-turn locks.
          const lid=patch(p,.18,.845,.17,.855).map(a=>shift(a,[0,.018,0]));
          panel(body,lid,grey,[0,.009,0],.034);
          for(const u of [.079,.921]) for(const v of [.15,.85]) {
            const q=between(lid,u,v);
            body.rod(q,shift(q,[0,.013,0]),.013,etch,.01,6);
          }
        }
        if ((i===3 || i===11) && j===3 || i===12 && j===4) {
          for(const u of [.32,.68]) for(const v of [.32,.68]) {
            const q=between(p,u,v),r=i===3?.033:.073;
            const axis=new Vector3().subVectors(new Vector3(...p[1]),new Vector3(...p[0]))
              .cross(new Vector3(...p[3]).sub(new Vector3(...p[0]))).normalize().multiplyScalar(side).toArray();
            const point=h=>shift(shift(q,depth),axis.map(t=>t*h));
            body.rod(point(-.014),point(.016),r*1.17,trim,r,12);
            body.rod(point(.016),point(.019),r*.86,carbon,r*.86,12);
          }
        }
      }
    }
    for(const f of [frames[0],frames.at(-1)]) {
      for(let j=1;j<f.length-1;j++) body.tri(f[0],f[j],f[j+1],seal);
    }
    light.rod([side*.308,1.655,5.506],[side*.433,1.655,5.506],.015,'#fff2ce');
    // Small port and starboard identity lamps, shielded by the leading edge.
    body.rod([side*4.394,1.814,-3.00],[side*4.485,1.81,-3.24],.06,black,.065);
    light.rod([side*4.424,1.853,-3.02],[side*4.505,1.84,-3.184],.022,side<0?'#ff6941':'#96f7db');
    // Starboard crew hatch. Its lower edge meets the gangway's folding stairs.
    const frame=[frames[3][3],frames[5][3],frames[5][7],frames[3][7]]
      .map(a=>shift(a,[side*.078,.006,0]));
    const inner=patch(frame,.144,.822,.15,.962);
    body.shell(frame,inner,graphite);
    panel(body,inner,grey,[side*.016,0,0],.021);
    const bar=patch(inner,.21,.71,.39,.48).map(a=>shift(a,[side*.031,0,0]));
    body.quad(bar,ember);
    const handle=patch(inner,.22,.43,.6,.71).map(a=>shift(a,[side*.038,0,0]));
    body.quad(handle,black);
    body.rod(handle[0],handle[1],.012,steel);
  }
}

function wing({body},side) {
  // Low, outward-canted split rudder. The leading edge and actuator
  // continue into the shoulder of the lifting body instead of a jet pod.
  const foil=([x,h,leading,trailing,w])=>[
    [x,h,leading],[x+w,h,leading-.21],[x+w*.72,h,trailing+.12],
    [x,h,trailing],[x-w*.67,h,trailing+.09],[x-w,h,leading-.23]
  ].map(([u,y,z])=>[side*u,y,z]);
  const rows=[[2.55,1.91,-1.55,-4.45,.148],[2.82,2.41,-2.09,-4.60,.13],
    [3.51,2.96,-3.59,-4.82,.061],[3.65,3.03,-3.8,-4.85,.049]].map(foil);
  for(let i=1;i<rows.length;i++) {
    body.shell(rows[i-1],rows[i],i===2?[seal,graphite,trim,trim,grey,seal]:i===1?seal:trim);
  }
  for(let j=1;j<5;j++) body.tri(rows[3][0],rows[3][j],rows[3][j+1],carbon);
  const root=rows[1],end=rows[2];
  for(const j of [1,4]) {
    const p=[root[j],root[j+1],end[j+1],end[j]];
    body.quad(patch(p,.19,.23,.1,.89).map(a=>shift(a,[side*(j===1?.011:-.011),0,0])),ember);
  }
  // Articulated trailing flap with segmented graphite tiles.
  const inner=[side*2.84,1.81,-4.71],outer=[side*4.5,1.84,-4.015];
  const control=[inner,outer,[side*4.33,1.74,-4.56],[side*2.96,1.68,-5.14]];
  body.shell(control,control.map(q=>shift(q,[0,-.108,0])),seal);
  body.quad(control.map(q=>shift(q,[0,-.108,0])),seal);
  for(let i=0;i<8;i++) panel(body,patch(control,i/8,(i+1)/8,0,1),dark[i%4],[0,.014,0],.031);
  body.rod(inner,outer,.042,trim,.035,8);
}

function engine({body,light,core},x) {
  // Four recessed, rectangular expansion nozzles with layered tungsten
  // petals, unlit throats at idle and independently scaled exhaust sheets.
  const rect=([z,w,h,r=.088])=>[[-w+r,-h],[w-r,-h],[w,-h+r],[w,h-r],
    [w-r,h],[-w+r,h],[-w,h-r],[-w,-h+r]].map(([dx,dy])=>[x+dx,engineY+dy,z]);
  const rows=[[-4.16,.654,.488],[-4.725,.626,.45],[-4.87,.60,.428],
    [-4.95,.562,.36],[-5.12,.584,.353],[nozzleZ,.618,.394],
    [nozzleZ,.535,.309],[-5.23,.455,.229],[-5.065,.404,.182]].map(rect);
  const palette=[graphite,grey,trim,seal,etch,'#3b3a39',black,'#583f32'];
  for(let j=1;j<rows.length;j++) body.shell(rows[j-1],rows[j],palette[j-1]);
  for(const j of [0,4]) {
    const p=[rows[4][j],rows[4][j+1],rows[5][j+1],rows[5][j]];
    for(let i=0;i<11;i++) {
      const tile=patch(p,i/11,(i+1)/11,0,1);
      panel(body,tile,['#766e62',trim,'#7a7b79'][i%3],[0,j?.018:-.018,0],.053);
      body.rod(tile[0],tile[3],.012,seal,.018,5);
    }
  }
  // Segmented throat liners transition from brushed metal to heat-stained
  // Inconel. The overlap on the inner wall casts a thin physical shadow.
  for(let j=0;j<8;j++) {
    const next=(j+1)%8, n=j%2 ? 1 : j%4===0 ? 12 : 7;
    const lip=[rows[5][j],rows[5][next],rows[6][next],rows[6][j]];
    const lining=[rows[6][j],rows[6][next],rows[7][next],rows[7][j]];
    for(let i=0;i<n;i++) {
      const u=(i+.067)/n, v=(i+.948)/n;
      const tint=['#9b9a90','#847f77','#858688','#a19a8d'][(3*i+j)%4];
      const tooth=patch(lip,u,v,.038,.93).map(a=>shift(a,[0,0,-.011]));
      body.shell(tooth,patch(lip,u,v,.038,.93),seal);
      body.quad(tooth,tint);
      const liner=patch(lining,u,v,0,.94).map(a=>[x+(a[0]-x)*.978,engineY+(a[1]-engineY)*.966,a[2]]);
      body.quad(liner,['#56443a','#655550','#4e443d'][i%3]);
    }
  }
  for(let j=1;j<7;j++) core.tri(rows[8][0],rows[8][j],rows[8][j+1],'#f5e6c7');
  for(let i=-4;i<=4;i++) {
    const start=[x+i*.095,engineY-.181,-5.104],end=[x+i*.095,engineY+.181,-5.104];
    body.rod(start,end,.012,seal,.012,5);
  }
  const point=[x-.49,2.172,-4.752];
  body.rod(point,shift(point,[.98,0,0]),.038,graphite,.038,6);
  for(const i of [0,.5]) light.rod(shift(point,[.112+i,0,-.029]),shift(point,[.19+i,0,-.029]),.009,'#ffca7e');
}

const lifts=[[-.79,1.06,2.23],[.79,1.06,2.23],[-engineX,1.06,-3.08],[engineX,1.06,-3.08]];
function liftJets({body,core}) {
  for(const [x,y,z] of lifts) {
    body.rod([x,y+.27,z],[x,y-.104,z],.29,graphite,.337,16);
    body.rod([x,y-.10,z],[x,y-.15,z],.337,titanium,.345,16);
    core.rod([x,y-.15,z],[x,y-.162,z],.261,'#8ee8ff',.261,16);
  }
}

// Three articulated assemblies. Each rotates about its trunnion so the
// polished piston and diagonal braces move as one during retraction.
function undercarriage(side) {
  const {rod,shell,quad,finish}=hardSurfaceBatch();
  const h=side?1.23:1.21;
  const pivot=[0,0,0], foot=[side*.34,.126-h,side?-.30:.14];
  const axle=mix(pivot,foot,.92);
  rod(pivot,foot,.095,titanium,.068);
  rod(pivot,mix(pivot,foot,.49),.15,graphite,.129);
  rod(mix(pivot,foot,.44),mix(pivot,foot,.58),.143,steel,.143);
  rod(mix(pivot,foot,.54),mix(pivot,foot,.62),.146,amber,.141);
  rod(mix(pivot,foot,.75),foot,.092,steel,.12);
  for(const s of sides) {
    rod([s*.21,0,.23],axle,.049,trim,.038,7);
    rod(shift(foot,[s*.17,0,0]),shift(foot,[s*.11,0,0]),.089,steel,.097);
  }
  const sole=(w,d,y)=>[[-w,-d+.12],[-w+.1,-d],[w-.1,-d],[w,-d+.12],[w,d-.12],[w-.1,d],[-w+.1,d],[-w,d-.12]]
    .map(([x,z])=>[foot[0]+x,y-h,foot[2]+z]);
  const bottom=sole(.227,.39,0), edge=sole(.227,.39,.061),top=sole(.173,.34,.129);
  shell(bottom,edge,black);
  shell(edge,top,titanium);
  for(const row of [top,bottom]) {
    quad([row[0],row[3],row[4],row[7]],trim);
    quad([row[0],row[1],row[2],row[3]],trim);
    quad([row[4],row[5],row[6],row[7]],trim);
  }
  return {position:[side*engineX,h,side?-2.04:2.98],sign:side?-1:1,geometry:finish()};
}

export function kestrelGeometry() {
  const parts={body:hardSurfaceBatch(),glass:hardSurfaceBatch(),light:hardSurfaceBatch(),core:hardSurfaceBatch()};
  cabin(parts);
  for(const side of sides) wing(parts,side);
  for(const x of burners) engine(parts,x);
  // Paired forward-facing braking jets, clear of the capture shoulder.
  for(const [x,y,z] of brakes) {
    const at=dz=>[x,y,z+dz];
    parts.body.rod(at(-.044),at(.007),.093,titanium,.079,14);
    parts.body.rod(at(.007),at(.017),.066,black,.068,14);
    parts.body.rod(at(.017),at(.02),.054,'#523a31',.052,14);
  }
  liftJets(parts);
  return {body:parts.body.finish(),glass:parts.glass.finish(),light:parts.light.finish(),
    core:parts.core.finish(),legs:[-1,0,1].map(undercarriage)};
}

// Roll the ladder up into the keel as the landing legs leave the ground.
// Give the feet enough clearance to swing through their lowest point.
export const ladderFold=altitude=>MathUtils.smoothstep(altitude,.23,3.1);
export const ladderRotation=2.04;
export function boardingLadder() {
  const {rod,shell,quad,finish}=hardSurfaceBatch();
  const rail=(s,t)=>[-ladderReach*t,-ladderDrop*t,s*ladderWidth*.5];
  for(const s of sides) {
    const [x,y,z]=rail(s,1);
    rod([.24,.057,z],[0,0,z],.061,graphite,.073,8);
    rod([0,0,z-.049],[0,0,z+.049],.077,steel,.077,12);
    rod([0,0,z-.051],[0,0,z+.051],.038,black,.038,8);
    rod(rail(s,0),rail(s,1),.043,trim,.035,8);
    rod(rail(s,.07),rail(s,.87),.045,steel,.039,8);
    rod(rail(s,.78),rail(s,.86),.043,amber,.042,8);
    rod([x,y+.07,z],[x,y-.043,z],.043,graphite,.063,8);
  }
  for(let i=1;i<=6;i++) {
    const [x,y,z]=rail(1,i/6.45);
    const rim=(dx,dy)=>[[x-dx,y+dy,-z],[x-dx,y+dy,z],[x+dx,y+dy,z],[x+dx,y+dy,-z]];
    const top=rim(.085,.022),base=rim(.09,-.025);
    shell(base,top,[i===6?amber:steel,trim,trim,trim]);
    quad(top,graphite);
    quad(base,black);
    for(const u of [.19,.44,.69]) {
      quad(patch(top,.06,.94,u,u+.075).map(p=>shift(p,[0,.002,0])),steel);
    }
  }
  return finish();
}

// Travel between the recessed bay and the axial seal. The actuator is
// contained by the 5.50 m nose even at full extension. Its aft end must
// clear the pilot's instruments while the probe is retracting.
export const probePosition=extension=>4.67+1.55*extension;
export function dockingProbe() {
  const head=hardSurfaceBatch();
  for (const [z,r,t,q,tone] of [
    [-1.18,.196,-1.11,.196,black],
    [-1.11,.182,-.45,.21,titanium],[-1.01,.19,-.98,.19,ember],[-.46,.27,-.34,.27,graphite],
    [-.34,.27,-.28,.51,steel],[-.28,.51,-.21,.54,black],
    [-.21,.54,-.15,.49,cream],[-.15,.49,-.06,.39,titanium],[-.06,.39,0,.32,black],
  ]) head.rod([0,0,z],[0,0,t],r,tone,q,32);
  for (let i=0;i<16;i++) {
    const a=i*tau/16, x=.526*Math.cos(a), y=.526*Math.sin(a);
    head.rod([x*.52,y*.52,-.42],[x,y,-.262],.046,steel,.058,6);
  }
  return {probe:head.finish()};
}

// Each exhaust pair is one alpha-graded mesh, scaled along its thrust axis.
export function jets(vertical,reverse=false) {
  const positions=[], colors=[], indices=[];
  const sources=reverse ? brakes : vertical ? lifts : burners.map(x=>[x,engineY,nozzleZ]);
  for (const [x,y,z] of sources) {
    const radius=reverse?.054:vertical?.223:.479;
    for(const [height,size,alpha] of [[0,.92,.56],[.065,1,.37],[.24,1.098,.175],[.43,1.19,.062],[1,1.395,0]]) {
      for(let i=0;i<=16;i++) {
        const j=positions.length/3;
        const a=i*tau/16,r=radius*size;
        positions.push(x+r*Math.cos(a),vertical?-height:y+r*(reverse?1:.48)*Math.sin(a),
          vertical?z+r*Math.sin(a):reverse?height:-height);
        colors.push(.82-height*.47,.89-height*.37,1,alpha);
        if (i && height) indices.push(j-18,j-17,j,j-18,j,j-1);
      }
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,4));
  g.setIndex(indices);
  return g;
}
