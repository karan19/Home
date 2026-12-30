import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';
import { cabinPlant, deckPillows, foliage, leather } from './cabinDetails.js';

const tau=Math.PI*2, bay=tau/8;
const dark='#10151b', seal='#090d14', bronze='#815130', brass='#d69c60', gold='#ffce84', light='#fff3c7';
const center=new Vector3();
const point=(a,r,y,o=center)=>new Vector3(o.x-r*Math.sin(a),o.y+y,o.z+r*Math.cos(a));

// Sweep radial profiles around the viewing floor. The high and low edges
// of every panel carry their own soft lighting from the recessed fixtures.
export function observationGeometry() {
  let treatment=0;
  const treatments=[],g=[],col=[],windows=[],glaze=[],paint=new Color();
  const rgb=c=>paint.set(c).toArray();
  const shade=(c,v)=>paint.set(c).multiplyScalar(v).toArray();
  const glass=(c,alpha)=>[...rgb(c),alpha];
  function quad(a,b,c,d,A,B=A,C=B,D=A) {
    const sheet=A.length===4;
    if(!sheet) treatments.push(treatment,treatment,treatment,treatment);
    const pos=sheet?windows:g, color=sheet?glaze:col;
    for (const p of [a,b,c,d]) pos.push(p.x,p.y,p.z);
    color.push(...A,...B,...C,...D);
  }
  const asRGB=c=>Array.isArray(c)?c:rgb(c);
  function sweep(profile,segments=112,start=0,end=tau,origin=center) {
    const colors=profile.map(([, ,c])=>asRGB(c));
    function column(angle) {
      return profile.map(([r,y])=>point(angle,r,y,origin));
    }
    let left=column(start);
    for (let i=1;i<=segments;i++) {
      const right=column(start+(end-start)*i/segments);
      for (let j=1;j<profile.length;j++)
        quad(left[j-1],left[j],right[j],right[j-1],colors[j-1],colors[j]);
      left=right;
    }
  }
  function band(r,y,s,h,c,d=c) {
    sweep([[r,y,c],[s,h,d]]);
  }

  // Walnut deck laid in narrow concentric courses with staggered joints.
  // A pool of warm light falls on the aisle in front of each banquette.
  band(0,-.008,4.86,-.008,'#23170f');
  const wood=['#845137','#915637','#884d33','#945b3c','#895235'];
  function falloff(r,a) {
    const t=(a+tau)%(tau/4);
    const dist=Math.min(Math.abs(t-.48),Math.abs(t-tau/4+.48));
    const glow=Math.exp(-((r-2.1)**2+4*dist**2)*4);
    const underTable=Math.exp(-((r-1.99)**2+4*dist**2)*15);
    const underSeat=Math.min(1,Math.max(0,5*(r-2.28)))*Math.min(1,Math.max(0,10*(Math.min(t,tau/4-t)-.18)));
    return (.39+.69*glow-.7*underTable)*(1-.73*underSeat);
  }
  for (let course=0;course<31;course++) {
    const r=.15*course,s=r+.146,n=course<10?56:144;
    for (let i=0;i<n;i++) {
      const a=i*tau/n,b=(i+1)*tau/n-((i+course*5)%9===0?.001:0);
      const c=wood[(course*3+Math.floor((i+course*5)/9))%wood.length];
      quad(point(a,r,0),point(a,s,0),point(b,s,0),point(b,r,0),
        shade(c,falloff(r,a)),shade(c,falloff(s,a)),shade(c,falloff(s,b)),shade(c,falloff(r,b)));
    }
  }
  for (const r of [1.48,1.525,2.372,3.85]) band(r,.005,r+.018,.005,bronze,brass);
  // Compass rose inlaid into the deck, with longer tips along the four aisles.
  for(let i=0;i<16;i++) {
    const angle=i*tau/16;
    const tip=point(angle,i%4===0?2.16:i%2===0?1.4:1.08,.008);
    const root=point(angle,.21,.008),l=point(angle-.18,.62,.008),r=point(angle+.18,.62,.008);
    quad(root,l,tip,root,rgb(bronze),rgb('#975938'),rgb(brass));
    quad(root,r,tip,root,rgb('#542f1f'),rgb('#513025'),rgb(bronze));
  }
  band(0,.009,.227,.009,'#372a24',seal);
  band(.19,.01,.206,.01,bronze,brass);
  sweep([[4.1,0,dark],[4.34,.025,'#394250'],[4.35,.059,seal],[4.36,.078,gold],
    [4.36,.096,light],[4.36,.108,bronze],[4.39,.27,dark],[4.41,.35,'#42434a'],
    [4.24,.385,dark],[4.24,.405,bronze],[4.24,.424,brass],[4.25,.436,'#efd5ac'],
    [4.34,.462,'#533424'],[4.58,.45,'#a9673d'],[4.61,.438,dark],[4.74,.435,seal]]);
  // Slim brass indices along the sighting ledge, longer at the bay axes.
  for(let i=0;i<256;i++) {
    const a=i*tau/256;
    sweep([[4.4,.462,i%4?brass:light],[i%4?4.46:4.53,.462,brass]],1,a,a+.002);
  }

  // Overlapping ceiling shells, maple battens and a recessed luminous oculus.
  sweep([[4.74,2.96,seal],[4.66,2.952,'#354451'],[4.58,2.925,dark],[4.56,2.916,brass],
    [4.54,2.91,gold],[4.528,2.904,light],[4.48,2.9,light],[4.45,2.9,brass],
    [4.39,2.9,bronze],[4.355,2.922,'#725039'],[4.22,3.05,seal],[3.26,3.56,dark]]);
  for(let i=0;i<160;i++) {
    const a=i*tau/160,b=a+tau/160-.003;
    sweep([[4.37,2.927,'#e8a56c'],[4.02,3.029,wood[i%wood.length]],
      [3.74,3.16,'#553322'],[3.29,3.46,'#352221']],1,a,b);
  }
  sweep([[3.31,3.438,seal],[3.19,3.475,'#63707b'],[3.17,3.489,dark],[2.97,3.54,seal],
    [2.95,3.57,bronze],[2.94,3.6,light],[2.93,3.644,light],[2.87,3.71,brass],
    [2.1,4.17,'#452d27'],[1.4,4.36,dark],[1.26,4.36,brass],[1.22,4.365,light],
    [1.16,4.369,'#456270'],[0,4.42,'#13202b']]);

  // Glass reflections fade to zero well before the horizon. The hardware
  // remains opaque for ray picking, even where the reflections pass over it.
  sweep([[4.7,.434,glass('#ffbd73',.22)],[4.7,.55,glass('#ffc887',.06)],
    [4.7,1.04,glass('#90bbd5',0)],[4.7,2.35,glass('#9ac3e7',0)],
    [4.7,2.86,glass('#aacde5',.052)],[4.7,2.96,glass('#efb369',.18)]]);
  function arch(a) {
    const spans=[
      [4.34,.45,.19],[4.48,.69,.118],[4.59,1.12,.085],[4.61,1.76,.072],
      [4.57,2.42,.094],[4.49,2.68,.121],[4.31,2.93,.192],[4.09,3,.215],
      [3.74,3.12,.17],[3.29,3.41,.095],
    ];
    const rail=(i,w,r=0)=>{
      const [x,y,s]=spans[i];
      return point(a+s*w/x,x+r,y);
    };
    const strips=[[-1,.12,seal],[-.87,.042,'#21262e'],[-.77,.014,'#a48b70'],[-.69,0,'#edce9e'],
      [-.6,0,bronze],[-.55,.02,dark],[-.26,.018,'#334550'],[.48,.018,'#121820'],
      [.6,.005,seal],[.7,0,brass],[.8,.014,bronze],[.88,.04,dark],[1,.12,seal]];
    for(let i=1;i<spans.length;i++) for(let j=1;j<strips.length;j++) {
      const [l,u,c]=strips[j-1],[r,v,d]=strips[j];
      quad(rail(i-1,l,u),rail(i-1,r,v),rail(i,r,v),rail(i,l,u),rgb(c),rgb(d));
    }
    for (const [lo,hi] of [[0,1],[4,5],[6,8]]) {
      for (let j=lo;j<hi;j++)
        quad(rail(j,-.093),rail(j,.093),rail(j+1,.093),rail(j+1,-.093),rgb(gold),rgb(light));
    }
  }

  // Rounded, stitched leather seat and back cushions. Narrow the ends
  // in both axes to form the welt, with darker shading in the seams.
  function cushion(a,b,profile,tone=1) {
    const cr=profile.reduce((v,p)=>v+p[0],0)/profile.length;
    const cy=profile.reduce((v,p)=>v+p[1],0)/profile.length;
    const sections=[[a,.15,.24],[a+.002,.85,.58],[a+.009,.97,.89],[a+.02,1,.97],
      [(a+b)/2,1.02,1],[b-.02,1,.97],[b-.009,.97,.89],[b-.002,.85,.58],[b,.15,.24]];
    let last;
    for(const [t,k,v] of sections) {
      const row=profile.map(([r,y,c])=>[point(t,cr+k*(r-cr),cy+k*(y-cy)),shade(c,v*tone)]);
      if(last) for(let i=1;i<row.length;i++)
        quad(last[i-1][0],last[i][0],row[i][0],row[i-1][0],last[i-1][1],last[i][1],row[i][1],row[i-1][1]);
      last=row;
    }
  }
  function banquette(a) {
    const first=g.length;
    const start=a+.214, end=a+tau/4-.214;
    sweep([[2.67,0,dark],[2.67,.141,seal],[2.64,.156,gold],[2.61,.18,light],
      [2.56,.18,bronze],[2.54,.212,'#623521'],[2.54,.29,'#a16339'],[2.57,.312,'#412624'],
      [3.45,.31,dark],[3.5,.835,'#331f1a'],[3.57,.834,brass],[3.57,0,seal]],28,start,end);
    treatment=leather;
    for (let i=0;i<5;i++) {
      const lo=start+i*(end-start)/5+.0005,hi=start+(i+1)*(end-start)/5-.0005;
      const tone=i===2?.82:1;
      cushion(lo,hi,[[2.61,.289,'#52382b'],[2.522,.324,'#956b4e'],[2.5,.38,'#bb9371'],
        [2.51,.43,'#ead2ac'],[2.53,.448,'#c79a71'],[2.535,.453,'#f7dfb8'],[2.59,.48,'#fae6c3'],
        [2.77,.49,'#dbc29c'],[3.04,.48,'#c79d75'],[3.26,.47,'#584236'],[3.33,.286,seal],[2.61,.289,dark]],tone);
      cushion(lo,hi,[[3.11,.457,'#65432e'],[3.084,.505,'#b68765'],[3.12,.68,'#efd0a2'],
        [3.21,.819,'#ffe5b9'],[3.254,.854,'#bc8955'],[3.26,.86,'#f9dcac'],
        [3.34,.88,'#fff0ce'],[3.45,.87,'#ddbd90'],[3.545,.83,'#8c6244'],[3.5,.46,seal],[3.11,.457,dark]],tone);
    }
    treatment=0;
    for (const angle of [start,end]) {
      cushion(angle-.031,angle+.031,[[2.57,.01,seal],[2.478,.083,bronze],[2.438,.5,'#57362c'],
        [2.46,.58,'#ab6446'],[2.56,.609,'#efba81'],[2.8,.625,'#914a2d'],
        [3.25,.82,'#c07b54'],[3.56,.84,brass],[3.58,.04,seal],[2.57,.01,seal]]);
    }
    // A shallow plinth keeps the complete lunar disk above the seat backs.
    for(let i=first+1;i<g.length;i+=3) g[i]-=.115*Math.min(1,g[i]/.2);
  }

  // Small freestanding tables, each with a brass mushroom-shaped reading lamp.
  function readingTable(a) {
    const at=point(a,1.99,0);
    const first=g.length;
    sweep([[.233,.002,seal],[.222,.017,'#414044'],[.09,.039,'#302323'],[.064,.063,bronze],
      [.051,.41,'#463729'],[.083,.472,brass],[.129,.493,seal],[.315,.505,dark],
      [.321,.52,brass],[.32,.539,gold],[.311,.546,'#514039'],[.306,.553,'#273039'],
      [.269,.555,'#3f3933'],[.18,.555,'#735237'],[.121,.555,'#967145'],[.081,.555,'#543824'],
      [0,.555,seal]],32,0,tau,at);
    sweep([[.076,.555,seal],[.073,.562,brass],[.061,.574,'#855336'],[.02,.578,bronze],
      [.014,.735,brass],[.042,.741,gold],[.062,.762,light],[.065,.784,'#fffbeb'],
      [.104,.79,light],[.108,.795,gold],[.109,.809,bronze],[.102,.835,'#b8814a'],
      [.064,.857,'#e3bc80'],[.027,.864,'#fada9f'],[0,.866,bronze]],22,0,tau,at);
    for(let i=first+1;i<g.length;i+=3) g[i]-=.085*Math.min(1,g[i]/.4);
  }
  function planter(a) {
    const at=point(a,3.99,0);
    sweep([[.21,.003,seal],[.23,.063,bronze],[.256,.49,'#30292b'],[.267,.585,'#556069'],
      [.272,.6,brass],[.272,.615,gold],[.258,.625,bronze],[.24,.615,seal],[0,.61,dark]],18,0,tau,at);
    // A closed growing bed with a retaining grid. Stems and leaves stay
    // below the outer limb of both planets at the telescope eye position.
    for(let i=0;i<24;i++) {
      const b=i*tau/24;
      sweep([[.067,.614,bronze],[.236,.616,brass]],1,b,b+.018,at);
    }
    for(const r of [.12,.18,.23]) sweep([[r,.617,brass],[r+.004,.618,bronze]],24,0,tau,at);
    treatment=foliage;
    const toRoom=(a,b,c,d,...tones)=>quad(new Vector3(...a),new Vector3(...b),new Vector3(...c),
      new Vector3(...d),...tones.map(t=>t.toArray()));
    cabinPlant(at.x,.61,at.z,a,17,.85,.51,toRoom);
    treatment=0;
  }
  for (let i=0;i<8;i++) {
    const a=i*bay;
    // Widen the Earth-facing window. The Moon is close to the edge
    // of this bay when seen from a station beyond lunar orbit.
    arch(a+bay*.5+(i===0?.109:i===7?-.109:0));
    planter(a+bay*.5);
    readingTable(a+(i%2?bay-.48:.48));
    if(i%2===0) banquette(a);
  }

  function geometry(positions,colors,n) {
    const mesh=new BufferGeometry();
    const indices=[];
    for(let i=0;i<positions.length/3;i+=4) indices.push(i,i+1,i+2,i+2,i+3,i);
    if(n===3) {
      deckPillows(positions,colors,indices,treatments);
      mesh.setAttribute('cabinFinish',new Float32BufferAttribute(treatments,1));
    }
    mesh.setIndex(indices);
    mesh.setAttribute('position',new Float32BufferAttribute(positions,3));
    mesh.setAttribute('color',new Float32BufferAttribute(colors,n));
    mesh.computeBoundingSphere();
    return mesh;
  }
  return {room:geometry(g,col,3),glass:geometry(windows,glaze,4)};
}
