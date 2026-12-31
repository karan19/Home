import { BACK, EAST, WEST, CENTER_X, CENTER_Z, DEPTH, WIDTH } from '../config/footprint.js';
import { beds } from './borderPlants.js';
import { lawnY } from '../config/outsideCoordinates.js';

const steel='#333838',zinc='#575b57',bronze='#987449',oak='#a9784e',shadow='#463d35';
const wood=['#996642','#8d5c3e','#926343','#986949','#8b5c3b'];
const stone=['#c8bcaa','#c6baa7','#bcaf99','#bfb4a2','#cabca7'];
const half=Math.PI/2;

export const interiorCurtains=[
  [4.754,.139,-1.454,.793,2.448,.932,'#ebdfcc'],
  [4.749,3.041,-1.768,.856,2.527,1.252,'#e5ddce'],
  [4.745,3.041,.726,.886,2.527,1.378,'#f5ebd9'],
  [-1.453,3.049,BACK+.444,.77,2.506,.969,'#eee6d4',half],
  [4.744,6.054,-1.848,.879,2.792,1.15,'#ebdfcc'],
];

export const streetCurtains=[
  [4.481,.137,3.818,.96,2.451,1.27,'#f8ecd5',half],
  [4.576,3.047,3.674,.854,2.519,1.15,'#e7d8c3',half],
  [-.712,6.054,3.858,.814,2.803,1.14,'#f7ecd6',half],
  [3.77,6.054,3.858,.917,2.803,1.554,'#e9ddca',half],
];

export function interiorTrim({box,tube,glow,night}) {
  const rear=BACK+.25, east=EAST-.25;
  for(const y of [2.7,5.7,9]) {
    box(CENTER_X-.123,y-.048,rear+.041,WIDTH-.252,.079,.082,'#dfd2be');
    box(CENTER_X-.123,y-.091,rear+.028,WIDTH-.252,.012,.056,shadow);
    box(east-.046,y-.049,CENTER_Z+.079,.092,.085,DEPTH-.394,'#dfd2be');
    box(east-.032,y-.096,CENTER_Z+.079,.064,.013,DEPTH-.394,shadow);
  }
  // The bed is movable. This wall treatment stops below its high window
  // and stays behind the nightstand at either end of the layout range.
  box(2.98,3.799,rear+.019,3.872,1.332,.037,shadow);
  for(let j=0;j<38;j++) {
    box(1.099+j*.1016,3.789,rear+.052,.092,1.311,.041,wood[(j*13)%5]);
  }
  box(2.975,4.473,rear+.056,3.91,.046,.127,oak);
  box(2.975,4.438,rear+.081,3.861,.021,.042,bronze);
  glow(2.975,4.426,rear+.086,3.737,.008,.025,night?'#ffdca3':'#e5d6b6');
  // Fine brass rails clear the sash handles and wrap around the returns.
  for(const [x,y,z,w] of [[4.748,2.601,-2.51,2.938],[4.75,5.574,-.567,3.317],[4.75,8.862,-2.714,2.413]])
    tube(x,y,z,.014,w,bronze,0,half);
  tube(-2.811,5.578,rear+.19,.014,3.382,bronze,0,0,half);
  box(-2.739,4.155,-4.872,3.018,.025,.175,oak);
  // Frame the astronomical prints without crossing the high transom.
  for(const x of [1.825,4.371]) {
    box(x,7.493,rear+.017,.082,2.625,.044,shadow);
    box(x,7.493,rear+.043,.029,2.619,.014,bronze);
  }
  box(3.098,8.677,rear+.047,2.57,.062,.109,wood[2]);
  for(const x of [2.55,3.55]) {
    box(x,8.546,rear+.154,.044,.042,.312,bronze);
    box(x,8.518,rear+.295,.628,.049,.068,bronze);
    glow(x,8.489,rear+.288,.577,.011,.044,night?'#ffdea5':'#eddecd');
  }
}

// Side and back elevations get shallow sun hoods. Brackets stop above
// head height on the drive and the back path.
export function sunHood({box},east,mid,span,head) {
  if(head<2.21 || span<1.24) return;
  const edge=EAST+.077,rear=BACK-.077;
  function timber(u,h,p,w,t,d,c) {
    if(east) box(edge+p,h,mid+u,d,t,w,c);
    else box(mid+u,h,rear-p,w,t,d,c);
  }
  const wide=span+.32;
  timber(0,head+.063,.129,wide,.049,.389,zinc);
  timber(0,head+.029,.132,wide-.038,.027,.372,wood[3]);
  timber(0,head+.053,.331,wide+.018,.074,.021,steel);
  for(const s of [-1,1]) {
    const u=s*(span/2+.072);
    timber(u,head-.096,-.015,.062,.347,.064,steel);
    timber(u,head-.013,.135,.062,.062,.357,steel);
    for(const y of [head-.217,head-.117]) timber(u,y,.021,.022,.023,.009,bronze);
  }
}

export function gardenDetails({box,tube}) {
  // A narrow limestone pier, capped below the high studio window.
  const x=-.039, width=1.216;
  box(x,3.937,BACK-.067,width,8.285,.131,shadow);
  for(let j=0;j<19;j++)
    box(x,-.001+j*.426,BACK-.149,width-.013,.419,.073,stone[(j*3)%5]);
  box(x,8.102,BACK-.112,width+.067,.046,.257,zinc);
  for(const u of [x-.611,x+.611]) box(u,3.915,BACK-.116,.036,8.15,.158,steel);
  // Overlapping horizontal zinc louvres on the two service vents.
  for(const [y,z] of [[1.918,.319],[7.627,-.362]]) {
    box(EAST+.013,y,z,.036,.416,.797,steel);
    for(let j=0;j<8;j++) box(EAST+.048,y-.167+j*.047,z,.074,.015,.727,zinc,0,0,-.386);
  }
  for(const x of [WEST+.313,EAST-.316]) {
    tube(x,.054,BACK-.182,.079,.56,steel);
    tube(x,.338,BACK-.182,.094,.052,bronze);
    box(x,-.23,BACK-.207,.361,.049,.371,zinc);
    for(let i=-4;i<=4;i++) box(x+i*.036,-.203,BACK-.206,.017,.009,.329,steel);
  }
  // Ground floor plinth and a recessed horizontal break in the render.
  for(const [y,h,t,c] of [[.015,.446,.036,'#827c70'],[.241,.031,.079,zinc],[.278,.014,.04,stone[0]]]) {
    box(CENTER_X,y,BACK-.014,WIDTH,h,t,c);
    box(EAST+.014,y,CENTER_Z,t,h,DEPTH,c);
  }
}

export function porchDetails({box,glow,tube,night}) {
  for(const [x,y,z,w] of [[3.97,2.602,3.815,1.963],[3.714,5.597,3.675,2.505],[1.92,8.861,3.858,5.943]])
    tube(x,y,z,.015,w,bronze,0,0,half);
  for (const s of [-1,1]) {
    const x=4.299*s;
    box(x,8.923,4.353,1.627,.057,.353,steel);
    box(x,8.899,4.509,1.283,.058,.079,bronze);
    glow(x,8.864,4.509,1.172,.009,.052,night?'#ffddad':'#cfcabc');
    box(s*4.412,.196,4.486,.956,.091,.111,steel);
    glow(s*4.412,.249,4.478,.861,.016,.077,night?'#ffe2ad':'#d4ccaa');
    for(const dx of [-.312,.312]) box(s*4.412+dx,.173,4.345,.047,.043,.295,steel);
  }
  box(.9,5.631,4.228,2.845,.088,.558,steel);
  box(.9,5.59,4.44,2.442,.043,.095,bronze);
  glow(.9,5.563,4.44,2.13,.012,.078,night?'#ffd89c':'#d5cebe');
  // Brushed track and weather seal recessed in the open threshold.
  for(const z of [4.008,4.084,4.16]) box(0,.109,z,2.042,.017,.014,bronze);
  for(const [x,w] of beds) {
    box(x,lawnY+.034,4.491,w,.079,.603,'#504135');
    box(x,lawnY+.067,4.795,w+.023,.106,.021,zinc);
    for(const s of [-1,1]) box(x+s*w/2,lawnY+.067,4.495,.021,.106,.606,zinc);
  }
}

export const balconyPanes=[
  ...[-1,0,1].map(x=>[x,.511,.75,.988,.921,1,'#a7c3ca']),
  ...[-1,1].map(s=>[s*1.5,.511,0,1.455,.921,1,'#a7c3ca',s*half]),
];
export function balconyHardware({box,rod}) {
  for(let i=0;i<9;i++) box(0,.002,-.638+i*.162,2.957,.007,.156,wood[i%5]);
  box(0,.041,.749,3.015,.081,.066,steel);
  for(const s of [-1,1]) {
    box(s*1.5,.041,0,.064,.081,1.497,steel);
    box(s*1.501,.958,0,.047,.014,1.464,bronze);
    rod(s*.5,.534,.75,.017,.891,steel);
    for(const x of [s*.5,s*1.451]) for(const y of [.213,.815]) {
      box(x,y,.75,.126,.045,.041,zinc);
      for(const offset of [-.037,.037]) rod(x+offset,y,.75,.012,.067,bronze,0,half);
    }
  }
  box(0,.958,.749,3.014,.017,.051,bronze);
}
