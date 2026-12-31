import { BoxGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BACK, EAST, WEST, FRONT, WIDTH, DEPTH, CENTER_X, CENTER_Z } from '../config/footprint.js';
import { ROOF } from '../config/loft.js';
import { solid } from './walkBounds.js';
import { gardenDetails, interiorTrim, porchDetails, sunHood } from './homeFinishes.js';

const bronze='#353636', black='#1d2224', cap='#65645f', sill='#c1b9a9';
const oak=['#956a48','#865c40','#80583e','#a27351','#986844','#885d3f'];
const limestone=['#c6bdaa','#b8b2a3','#cdc6b7','#d1c9b8','#c9beaa','#c2bbaa'];
const shadow='#49463f',glass='#89aaad',rail='#926f46',half=Math.PI/2;
const pick=(tones,i)=>tones[(i*i*7+Math.floor(i*13.71))%tones.length];
const door=1.05,sideDoor=[1.42,3.34], frontLine=FRONT+.09, westLine=WEST-.035;
const balcony=[-.6,2.4];

// Keep the crossing to the bottom step at z=3.71 and the full width of
// the balcony. The open west slider is a second way into the garden.
export const houseFrontBounds=[
  ...[[-5.4,-door],[door,5.2]].map(([a,b])=>solid((a+b)/2,frontLine,b-a,.163,2.64,.1)),
  ...[[-5.4,balcony[0]],[balcony[1],5.2]].map(([a,b])=>solid((a+b)/2,3.91,b-a,.119,2.7,3)),
  solid(CENTER_X,frontLine,WIDTH,.13,3,6),
  ...[[BACK,sideDoor[0]],[sideDoor[1],FRONT]].map(([a,b])=>solid(westLine,(a+b)/2,.12,b-a,2.6,.1)),
  solid(westLine,CENTER_Z,.12,DEPTH,6.3,2.7),
];
export const houseLintels=[
  solid(0,frontLine,door*2,.19,.72,2.28),
  solid(westLine,(sideDoor[0]+sideDoor[1])/2,.15,sideDoor[1]-sideDoor[0],.46,2.24),
  solid(.9,3.91,3,.18,.4,5.3),
  solid(.9,4.611,3.22,1.34,.14,2.765),
];

// Cut real openings in the two existing walls. Maintain the wall below
// each sill and behind appliances, the bed, clock and astronomical prints.
export const houseReveals=[
  {east:false,start:WEST,end:EAST,openings:[
    // Leave a solid pier behind the extractor flue, with daylight
    // over both runs of wall cabinets.
    [-4.405,-2.825,2.207,2.554],[-2.275,-.695,2.207,2.554],
    [1.92,3.54,1.033,2.473],
    [-4.22,-1.42,4.18,5.407],[1.37,4.46,4.69,5.419],
    [-4.43,-3.035,6.662,8.639],[-2.84,1.625,8.226,8.639],
  ]},
  {east:true,start:BACK+.25,end:FRONT,openings:[
    [-3.81,-1.333,.768,2.448],[2.089,3.486,.768,2.448],
    [-2.108,.847,3.649,5.418],[2.089,3.486,5.019,5.418],
    [-3.63,-1.822,6.823,8.604],[1.545,3.486,6.823,8.604],
  ]},
];

export function buildHouseWalls() {
  const pieces=[];
  for(const {east,start,end,openings} of houseReveals) {
    const cuts=[...new Set([0,9,...openings.flatMap(o=>o.slice(2))])].sort((a,b)=>a-b);
    const add=(a,b,y,h)=>{
      if(b<=a) return;
      const pos=(a+b)/2;
      pieces.push(east ? new BoxGeometry(.25,h,b-a).translate(EAST-.125,y,pos)
        : new BoxGeometry(b-a,h,.25).translate(pos,y,BACK+.125));
    };
    for(let i=1;i<cuts.length;i++) {
      const y=(cuts[i-1]+cuts[i])*.5,h=cuts[i]-cuts[i-1];
      let u=start;
      for(const [l,r,s,t] of openings) if(y>s && y<t) {
        add(u,l,y,h);
        u=r;
      }
      add(u,end,y,h);
    }
  }
  const geometry=mergeGeometries(pieces);
  pieces.forEach(piece=>piece.dispose());
  return geometry;
}

// A set of millimetre-accurate units with a recessed pressure plate,
// insulating glass, an internal stop and a projecting sill with drip lip.
function windowBay(parts,panes,x,z,width,low,high,bays,yaw=0) {
  const {box}=parts,cs=Math.cos(yaw),sn=Math.sin(yaw);
  const h=high-low,y=(low+high)*.5,step=(width-.067)/bays;
  const at=(u,v)=>[x+cs*u+sn*v,z-sn*u+cs*v];
  const bar=(u,y,v,w,b,d,c)=>{
    const [px,pz]=at(u,v);
    box(px,y,pz,w,b,d,c,yaw);
  };
  for(let i=0;i<=bays;i++) {
    const u=(i-bays*.5)*step;
    bar(u,y,0,i===0||i===bays?.069:.045,h,.116,bronze);
    bar(u,y,.062,.025,h-.02,.018,black);
    if(i===bays) continue;
    const [px,pz]=at(u+step/2,-.012);
    panes?.push([px,y,pz,step-.038,h-.077,1,glass,yaw]);
  }
  bar(0,low+.026,0,width,.052,.128,bronze);
  bar(0,high-.028,0,width,.056,.132,bronze);
  bar(0,low+.012,.048,width+.022,.024,.216,cap);
  bar(0,low-.008,.148,width+.022,.033,.021,bronze);
}

export function sideWindows(parts,panes) {
  const {box}=parts;
  for(const {east,openings} of houseReveals) for(const [a,b,y,top] of openings) {
    const mid=(a+b)*.5, span=b-a;
    sunHood(parts,east,mid,span,top);
    windowBay(parts,panes,east?EAST-.131:mid,east?mid:BACK+.131,span,y,top,Math.ceil(span/1.61),east?half:Math.PI);
    for(const edge of [y-.039,top+.039]) {
      if(east) box(EAST+.024,edge,mid,.112,.077,span+.183,edge<y?sill:cap);
      else box(mid,edge,BACK-.024,span+.183,.077,.112,edge<y?sill:cap);
    }
    for(const u of [a-.034,b+.034]) {
      if(east) box(EAST+.018,(y+top)/2,u,.047,top-y,.066,bronze);
      else box(u,(y+top)/2,BACK-.018,.066,top-y,.047,bronze);
    }
  }
  gardenDetails(parts);
  interiorTrim(parts);
  // Cedar rainscreen at the side entry, with a return around the rear
  // corner. Let the lime plaster show between each run of boards.
  for(const [z,w] of [[-4.479,1.057],[1.467,.934]]) {
    const count=Math.round(w/.107);
    box(EAST+.013,4.461,z,.041,9.069,w,shadow);
    for(let j=0;j<count;j++) box(EAST+.051,4.494,z-w/2+(j+.5)*w/count,.053,8.975,w/count-.009,pick(oak,j));
  }
  for(let i=0;i<9;i++) box(4.498+i*.079,4.473,BACK-.043,.071,9.018,.094,pick(oak,i));
  for(const y of [-.063,2.895,5.892,8.91]) {
    box(EAST+.049,y,CENTER_Z,.11,.079,DEPTH+.17,bronze);
    box(CENTER_X,y,BACK-.056,WIDTH+.15,.079,.105,bronze);
  }
  for(const x of [WEST+.313,EAST-.316]) {
    parts.tube(x,4.408,BACK-.182,.051,9.207,cap);
    for(let k=0;k<5;k++) {
      parts.tube(x,.724+k*1.938,BACK-.182,.059,.044,bronze);
      box(x,.724+k*1.938,BACK-.097,.066,.061,.153,bronze);
    }
  }
}

export function roofProfile({box}) {
  const [x,y,z]=ROOF.position,[w,h,d]=ROOF.size;
  for(const side of [-1,1]) {
    for(const [dy,offset,height,c] of [[.155,.016,.112,bronze],[.198,.038,.026,cap],[-.163,.012,.025,shadow]]) {
      box(x,y+dy,z+side*(d/2+offset),w+.079,height,.042,c);
      box(x+side*(w/2+offset),y+dy,z,.042,height,d+.079,c);
    }
    box(x+side*(w/2-.091),y-h/2-.012,z,.165,.031,d-.19,oak[2]);
    box(x,y-h/2-.013,z+side*(d/2-.089),w,.032,.173,oak[2]);
  }
}

// Front of the townhouse. The double-height stair bay has no floor
// behind its centre mullions. The east window wall steps back on level 2.
export function frontElevation(parts,panes) {
  const {box,glow,tube,night}=parts;
  porchDetails(parts);
  const stonePier=(x,width,z,top)=>{
    const rows=Math.ceil((top+.25)/.47),dy=(top+.25)/rows;
    box(x,top*.5-.125,z-.077,width,top+.25,.163,shadow);
    for(let i=0;i<rows;i++) {
      const y=(i+.5)*dy-.25;
      box(x,y,z+.024,width-.004,dy-.008,.079,pick(limestone,i));
    }
    box(x,.01,z+.046,width,.104,.077,cap);
  };
  box(CENTER_X,-.072,4.06,WIDTH+.041,.345,.126,shadow);
  box(CENTER_X,.062,4.101,WIDTH+.047,.062,.103,sill);
  box(westLine,-.067,CENTER_Z,.127,.356,DEPTH,shadow);
  // Cut stone stair pier and recessed triple-light stairwell with timber
  // louvers over the west corner. Leave the landing behind it daylit.
  stonePier(-1.682,1.26,4.212,8.993);
  stonePier(5.067,.309,4.122,8.993);
  box(-5.245,4.473,4.029,.374,9.039,.182,bronze);
  for(const [base,head] of [[.1,2.953],[2.953,5.829],[5.979,8.99]]) {
    windowBay(parts,panes,-3.689,frontLine,2.783,base,head,2);
  }
  for(const y of [.27,2.845,5.816,8.834]) box(-4.687,y,4.211,1.454,.078,.14,bronze);
  for(let i=0;i<10;i++) {
    const x=-5.327+.137*i;
    box(x,4.545,4.277,.061,8.806,.154,pick(oak,i),-.338);
  }
  // The sliding porch leaf is parked in front of the media wall. It
  // does not occupy the circulation space between entry and stairs.
  box(2.012,1.394,4.064,1.926,2.584,.13,shadow);
  for(let i=0;i<17;i++) box(1.106+i*.11,1.39,4.158,.104,2.548,.054,pick(oak,i+2));
  for(const x of [-1.036,1.036]) box(x,1.368,4.046,.059,2.546,.214,black);
  box(0,2.344,4.074,2.087,.12,.19,black);
  windowBay(parts,panes,0,4.044,2.072,2.399,2.715,1);
  windowBay(parts,panes,3.937,frontLine,1.949,.109,2.7,2);
  // Both pulls stand clear of the cedar. Fixings disappear into the
  // face plates and the cylinder has a recessed escutcheon below.
  for(const side of [-1,1]) {
    const z=side>0?4.186:3.999;
    box(1.221,1.264,z,.084,1.171,.011,black);
    for(const y of [.836,1.69]) {
      tube(1.221,y,z+side*.041,.021,.091,rail,0,half);
      tube(1.221,y,z+side*.014,.029,.019,'#bc9860',0,half);
    }
    tube(1.221,1.263,z+side*.091,.023,1.064,black);
    for(const y of [.729,1.795]) tube(1.221,y,z+side*.091,.024,.022,'#c8a46a');
    tube(1.221,.586,z+side*.009,.033,.02,'#c8a46a',0,half);
    box(1.221,.585,z+side*.02,.005,.026,.004,black);
  }
  box(-1.269,1.244,4.3,.091,.202,.046,black);
  glow(-1.269,1.23,4.325,.042,.044,.012,night?'#ffc78c':cap);
  // A deep lintel shades the entrance and contains the balcony joists.
  box(1.928,2.829,4.02,5.969,.266,.446,bronze);
  box(.9,2.852,4.728,3.26,.166,1.237,bronze);
  box(.9,2.773,4.752,3.213,.045,1.221,oak[0]);
  box(.9,2.948,5.304,3.221,.132,.133,sill);
  box(.9,2.853,5.355,3.244,.036,.058,black);
  // A suspended planting trough leaves the walking surface clear.
  box(1.554,3.174,5.408,1.554,.251,.277,bronze);
  box(1.554,3.299,5.408,1.479,.021,.214,'#44322a');
  for(const x of [.943,2.165]) box(x,3.025,5.39,.069,.112,.274,cap);
  for(const x of [-.672,2.472]) {
    box(x,2.945,4.699,.118,.091,1.262,sill);
    box(x,3.067,4.986,.07,.19,.089,bronze);
  }
  for(const [left,right] of [[-1.049,-.6],[2.4,4.92]]) {
    windowBay(parts,panes,(left+right)/2,3.889,right-left,3,5.731,left>0?2:1);
  }
  windowBay(parts,panes,.9,3.893,3,5.339,5.711,2);
  box(.9,5.34,3.89,3,.068,.139,black);
  // The concrete belt continues around the corner. A small separation
  // below each cap catches a fine line of shade rather than a painted seam.
  for(const [y,h,c] of [[5.738,.079,black],[5.864,.18,sill],[5.984,.056,cap]]) {
    box(CENTER_X,y,4.143,WIDTH+.119,h,.291,c);
    box(-5.478,y,CENTER_Z,.156,h,DEPTH+.511,c);
  }
  windowBay(parts,panes,1.931,frontLine,5.966,6.013,8.997,4);
  for(const y of [3.084,5.601,6.112,8.93]) box(4.282,y,4.177,1.716,.069,.212,black);
  for(let i=0;i<12;i++) for(const [y,h] of [[4.355,2.643],[7.497,2.947]]) {
    box(3.509+i*.137,y,4.216,.059,h,.164,pick(oak,i+1),.452);
  }
  // West return with a sheltered garden threshold. A solid cedar service
  // bay beside the kitchen anchors the glazed stair at the rear.
  box(westLine,4.419,-4.247,.147,9.048,1.897,shadow);
  for(let j=0;j<18;j++) box(-5.531,4.465,-5.157+j*.105,.078,9.015,.096,pick(oak,j+4));
  for(const [i,[low,top]] of [[.1,2.706],[2.995,5.699],[6,8.981]].entries()) {
    windowBay(parts,panes,westLine,-.941,4.724,low,top,4,-half);
    if(i===0) {
      windowBay(parts,panes,westLine,2.38,1.92,2.296,2.7,1,-half);
      windowBay(parts,panes,westLine,3.697,.714,low,top,1,-half);
      box(westLine,2.278,2.38,.16,.068,1.92,black);
    } else windowBay(parts,panes,westLine,2.743,2.646,low,top,2,-half);
  }
  box(-5.452,2.847,.41,.138,.294,7.306,bronze);
  for(const side of [-1,1]) {
    const x=side<0?-2.058:2.72;
    const z=side<0?4.343:4.256;
    box(x,1.766,z,.149,.537,.138,bronze);
    glow(x,1.768,z+.071,.085,.397,.017,night?'#ffdb9d':'#ddd2b7');
    for(const s of [-1,1]) box(x+s*.052,1.766,z+.081,.012,.441,.023,rail);
  }
  for(const x of [-.207,.487,1.18,1.876]) {
    tube(x,2.749,4.73,.059,.012,black);
    glow(x,2.741,4.73,.074,.008,.074,night?'#ffe1af':'#c8bda1');
  }
}

// Keep window transforms independent of day/night and of the order in
// which React mounts the structural and transparent passes.
function collectPanes(elevation) {
  const panes=[],ignore=()=>{};
  elevation({box:ignore,glow:ignore,tube:ignore},panes);
  return panes;
}
export const frontGlass=collectPanes(frontElevation);
export const rearGlass=collectPanes(sideWindows);
