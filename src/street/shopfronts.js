import { pavementY, places } from './plan.js';

// Origin at the centre of each entrance, +Z facing the street. Keep the
// doorways open all the way to the existing aisle and activity paths.
const green='#1d4139',pine='#254e42',tan='#d7b580',gold='#ca9a60';
const bronze='#564332',ink='#252c30',zinc='#596365',concrete='#b1ada1';
const cedar='#99633e',white='#e4e0d0',orange='#e66435',steel='#525a5e';
const half=Math.PI/2,sides=[-1,1];
const sizes={
  cafe:{lift:.08,eaves:3.61,opening:2.22,bays:4,frame:green,glass:'#9cbbbd'},
  office:{lift:.11,eaves:3.45,opening:2.48,bays:5,frame:ink,glass:'#97b3c3'},
  gym:{lift:.06,eaves:3.06,opening:2.68,bays:4,frame:ink,glass:'#92a8b2'},
};

// A front pane and a side pane share the same clear opening between
// continuous frames. Never glaze the main entrance or the gym's open bays.
function windows(id,{frame,glass,bays,eaves,opening},w,d) {
  const panes=[],bars=[];
  const start=opening/2,end=w/2-.104,span=(end-start)/bays;
  const low=id==='cafe'?.423:.16,high=eaves-(id==='gym'?.04:.55);
  for(const side of sides) {
    if(id!=='gym') {
      for(let j=0;j<bays;j++) {
        panes.push([side*(start+(j+.5)*span),(low+high)/2,-.064,span-.041,high-low,1,glass]);
      }
      for(let j=0;j<=bays;j++) {
        const edge=j===0 || j===bays;
        bars.push([side*(start+j*span),high/2,-.055,edge?.126:.058,high,.129,frame]);
      }
      const x=(end+start)*side/2;
      bars.push([x,low/2,-.074,end-start,low,.164,frame],
        [x,low,-.023,end-start+.05,.035,.245,id==='cafe'?tan:zinc],
        [x,2.387,-.061,end-start,.056,.12,frame]);
    }
    // Chapter 19 and Studio 19 already have a complete west wall.
    if(side<0 && id!=='gym') continue;
    const n=id==='gym'?6:8, x=side*(w/2-.081), dz=(d-.213)/n;
    const sill=id==='cafe' ? 1.31 : .215;
    for(let i=0;i<n;i++) {
      const z=-.105-(i+.5)*dz;
      panes.push([x,(eaves+sill)/2,z,dz-.039,eaves-sill,1,glass,side*half]);
    }
    for(let j=0;j<=n;j++) {
      bars.push([x,eaves/2,-.105-j*dz,.137,eaves,.092,frame]);
    }
    if(id==='cafe') {
      bars.push([x,.655,-1.652,.162,1.31,3.24,green]);
    } else bars.push([x,sill/2,-d/2,.158,sill,d,frame]);
    bars.push([x,2.4,-d/2,.091,.064,d,frame],[x,eaves-.046,-d/2,.16,.122,d,frame]);
  }
  return {panes,bars};
}

function flatRoof({box,tube},w,d,eaves,trim) {
  const mid=-d/2;
  // Chapter 19 has a real opening under its glazed roof lantern.
  const light=trim===green;
  const roof=(width,depth,y,h,c)=>{
    if (!light) return box(0,y,mid,width,h,depth,c);
    for(const s of sides) {
      box(s*(width+6.42)/4,y,mid,(width-6.42)/2,h,depth,c);
      box(0,y,mid+s*(depth+2.118)/4,6.42,h,(depth-2.118)/2,c);
    }
  };
  roof(w+.21,d+.2,eaves+.078,.17,'#c1bbae');
  roof(w+.27,d+.26,eaves+.171,.038,'#626563');
  for(const s of sides) {
    const x=s*(w/2+.047);
    box(x,eaves+.219,mid,.156,.359,d+.24,trim);
    box(x,eaves+.413,mid,.18,.042,d+.28,zinc);
    box(0,eaves+.221,mid+s*(d/2+.039),w+.26,.354,.156,trim);
    box(0,eaves+.413,mid+s*(d/2+.039),w+.313,.042,.189,zinc);
    // Rainwater leaders, collars and scuppers sit behind the rear corners.
    tube(s*(w/2-.32),eaves/2,-d-.15,.059,eaves+.34,zinc);
    for(const y of [.36,1.78,eaves-.16]) tube(s*(w/2-.32),y,-d-.15,.072,.058,trim);
    box(s*(w/2-.32),eaves+.22,-d-.158,.22,.212,.32,zinc);
  }
  for(let i=1;i<14;i++) {
    const x=w*(i/14-.5);
    if(light && Math.abs(x)<3.34) {
      for(const s of sides) box(x,eaves+.196,mid+s*(d+2.27)/4,.021,.014,(d-2.48)/2,'#757a77');
    } else box(x,eaves+.196,mid,.021,.014,d-.09,'#757a77');
  }
}

function cafe(parts,w,d,h) {
  const {box,glow,rod}=parts;
  flatRoof(parts,w,d,h,green);
  box(0,3.477,.015,w+.39,.878,.417,green);
  // Stepped cornice and a pair of inset green panels framing the name.
  box(0,3.968,.191,w+.61,.092,.347,'#18352f');
  box(0,4.029,.205,w+.68,.038,.379,bronze);
  box(0,3.912,.223,w+.52,.046,.198,pine);
  box(0,3.875,.254,w+.486,.014,.034,gold);
  box(0,3.181,.217,w+.39,.022,.072,'#173830');
  box(0,3.059,.204,w+.52,.101,.195,pine);
  for(const y of [3.123,3.838]) box(0,y,.235,w+.37,.021,.032,gold);
  for(const side of sides) {
    const x=side*3.415;
    // The tensioned fabric and hem are one continuous indexed mesh.
    rod(x,2.538,1.215,.022,4.643,gold,0,0,half);
    for(const k of sides) rod(x+k*2.32,2.538,1.215,.033,.049,bronze,0,0,half);
    for(const y of [3.251,3.766]) box(side*3.975,y,.248,3.413,.024,.036,pine);
    for(const u of [2.272,5.679]) box(side*u,3.51,.248,.024,.518,.036,pine);
    // Recessed pressure plates, bronze espagnolette strips and tile base.
    for(let i=1;i<=3;i++) {
      const u=side*(1.11+1.134*i);
      box(u,1.49,.021,.031,2.124,.044,'#14352c');
      box(u,1.418,.047,.011,1.899,.014,bronze);
    }
    for(const u of [1.114,5.64]) {
      box(side*u,1.451,.069,.2,2.891,.159,green);
      for(const k of sides) box(side*u+k*.066,1.494,.157,.021,2.168,.025,pine);
      for(const y of [.305,2.683,2.861]) box(side*u,y,.088,.275,.088,.263,pine);
      box(side*u,.152,.094,.292,.262,.273,'#5d5b51');
      box(side*u,2.739,.087,.262,.018,.263,gold);
    }
    box(x,.05,.063,4.385,.106,.203,'#4b4940');
    box(x,.367,.081,4.422,.039,.088,bronze);
    for(let j=0;j<4;j++) {
      const u=side*(1.681+j*1.134);
      box(u,2.689,-.011,.027,.546,.089,pine);
      for(const k of sides) box(u+k*.272,2.683,-.014,.016,.541,.054,bronze);
    }
    // Shallow LED grazing lights in the underside of the crown.
    for(const u of [1.646,4.374]) {
      box(side*u,3.911,.401,.308,.049,.159,bronze);
      glow(side*u,3.882,.381,.269,.012,.099,'#ffedbd');
    }
    for(const k of sides) {
      rod(x+k*2.17,2.459,.633,.015,1.21,bronze,0,1.397);
      rod(x+k*2.17,2.741,.629,.013,1.26,bronze,0,1.876);
    }
    for(let i=0;i<24;i++) box(x+(i-11.5)*.184,.216,.019,.164,.339,.024,pine);
    box(x,.106,.042,4.52,.05,.043,gold);
    box(side*1.122,1.507,.051,.158,3.012,.177,green);
    const lamp=side*1.278;
    box(lamp,2.19,.215,.132,.34,.12,bronze);
    box(lamp,2.389,.347,.258,.047,.365,bronze);
    glow(lamp,2.186,.414,.179,.343,.174,'#ffe4ae');
    box(lamp,1.998,.414,.228,.037,.221,bronze);
    for(const k of sides) box(lamp+k*.094,2.186,.502,.016,.359,.022,bronze);
    // A pair of folded door leaves just inside the jambs.
    for(const at of [-.91,-.113]) box(side*1.081,1.197,at,.084,2.392,.081,green);
    for(const y of [.113,2.367]) box(side*1.081,y,-.515,.084,.089,.835,green);
    rod(side*1.003,1.114,-.825,.017,.412,gold);
    for(const y of [.955,1.277]) rod(side*1.043,y,-.825,.012,.081,gold,0,0,half);
  }
  box(0,2.72,-.059,2.26,.646,.162,pine);
  box(0,2.404,.006,2.34,.046,.124,gold);
  // The two table lights hang from the solid bays ahead of the skylight.
  for(const s of sides) {
    const x=s*2.638;
    for(const u of [-.508,.508]){
      rod(x+u,3.151,-2.046,.005,.878,bronze);
      rod(x+u,3.572,-2.046,.046,.056,gold);
    }
    box(x,2.747,-2.046,1.538,.12,.102,green);
    box(x,2.688,-2.046,1.536,.019,.118,gold);
    glow(x,2.667,-2.046,1.485,.027,.084,'#ffebb0');
    for(const z of [-4.94,-7.414]) {
      rod(s*4.682,3.499,z,.128,.231,pine);
      rod(s*4.682,3.39,z,.131,.021,gold);
      glow(s*4.682,3.375,z,.158,.012,.145,'#ffe4b2');
    }
    for(const z of [-6.312,-8.126]) {
      if(s<0) box(0,3.566,z,8.314,.079,.077,bronze);
      for(const u of [.67,2.899]) {
        rod(s*u,3.454,z,.021,.144,bronze);
        rod(s*u,3.316,z,.066,.178,green);
        glow(s*u,3.224,z,.096,.013,.095,'#ffe6bb');
      }
    }
  }
  // Raised lantern over the service aisle, with cover flashings.
  for(const s of sides) {
    box(s*3.26,h+.22,-4.6,.147,.287,2.37,zinc);
    box(0,h+.228,-4.6+s*1.127,6.66,.317,.12,zinc);
    for(let i=-4;i<=4;i++) box(i*.815,h+.463,-4.6+s*.563,.052,.061,1.159,green,0,s*.167);
    box(0,h+.391,-4.6+s*1.13,6.61,.052,.077,green);
  }
  box(0,h+.577,-4.6,6.631,.062,.099,zinc);
}

const solarTilt=-.137;
export const solarModules=Array.from({length:10},(_,i)=>[
  2.243*(i%5-2),sizes.office.eaves+.596,-2.866-Math.floor(i/5)*4.29,
  2.078,.021,2.89,'#263a4b',0,solarTilt,
]);

function office(parts,w,d,h) {
  const {box,glow,rod}=parts;
  flatRoof(parts,w,d,h,concrete);
  // Board-formed concrete fascia, recessed lintel and warm oak soffit.
  box(0,h-.065,.298,w+.66,.743,1.06,white);
  box(0,h-.523,.00,w,.229,.253,ink);
  box(0,h-.447,.387,w+.52,.047,.878,cedar);
  box(0,h-.414,.84,w+.696,.034,.053,ink);
  for(let i=-7;i<=7;i++) {
    box(i*1.088,h-.064,.831,.018,.745,.014,concrete);
    for(const s of sides) for(const y of [h+.132,h-.245])
      box(i*1.088+s*.137,y,.833,.024,.024,.008,'#9b9a8d');
  }
  for(const k of sides) {
    box(k*7.89,1.5,.234,.346,3,.579,concrete);
    box(k*1.26,1.419,.123,.187,2.883,.486,ink);
    box(k*1.253,1.419,.376,.195,2.867,.035,cedar);
    glow(k*4.624,h-.47,.661,5.71,.021,.057,'#fff0d4');
    // Exterior fins shade the upper glass without obscuring the desks.
    for(let i=0;i<11;i++) {
      const x=k*(2.261+i*.483);
      box(x,2.644,.278,.036,.49,.584,cedar,k*.264);
    }
    box(k*4.689,2.403,.274,6.306,.042,.597,ink);
    box(k*1.19,1.1,.386,.038,.725,.032,'#969ba0');
  }
  box(0,2.659,-.043,2.524,.511,.181,ink);
  box(-5.011,1.414,.221,3.838,2.813,.347,ink);
  for(let i=0;i<27;i++) box(-6.844+i*.141,1.412,.405,.048,2.79,.083,i%4?'#865232':'#985333');
  box(-5.011,1.68,.489,2.972,.892,.132,'#253137');
  glow(-5.011,1.227,.54,2.55,.013,.045,'#f6d8a7');
  // Bronze-lined canopy with concealed drains. The automatic leaves
  // slide outside the fixed windows, keeping the entire threshold open.
  box(0,2.832,1.005,3.918,.143,1.316,ink);
  box(0,2.915,1.005,3.965,.028,1.353,zinc);
  box(0,2.755,1.006,3.835,.023,1.259,'#936544');
  for(let i=-10;i<=10;i++) box(i*.174,2.738,1.012,.006,.016,1.235,bronze);
  box(0,2.779,1.668,3.913,.034,.026,'#c3a477');
  box(0,2.46,.097,2.63,.117,.212,steel);
  box(0,2.501,.228,.256,.098,.071,ink);
  for(const k of sides) {
    const x=k*1.908;
    for(const y of [.078,2.337]) box(x,y,.113,1.088,.071,.067,zinc);
    for(const offset of [-.5,.5]) box(x+offset,1.21,.113,.038,2.259,.069,ink);
    rod(k*1.502,1.124,.204,.018,.72,'#baa67e');
    for(const y of [.863,1.391]) rod(k*1.502,y,.154,.012,.126,'#c6b08b',0,half);
    box(k*1.225,2.479,.261,.126,.529,.109,cedar);
    glow(k*.759,2.721,1.145,1.31,.016,.054,'#ffebbc');
    box(k*1.269,1.915,.393,.081,1.38,.019,bronze);
    box(k*1.273,1.924,.41,.016,1.36,.018,'#ceaa75');
    box(k*7.898,.175,.321,.363,.343,.475,steel);
    box(k*7.898,1.522,.541,.049,2.347,.026,zinc);
    glow(k*7.898,1.557,.561,.017,2.186,.019,'#ffe5b4');
    // Continue the side returns behind the entrance plane.
    box(k*8.199,3.358,-d/2,.156,.696,d+.286,'#d6d0bf');
    box(k*8.211,3.03,-d/2,.159,.062,d+.315,ink);
    for(let j=1;j<=8;j++) box(k*8.289,3.374,-.967-(j-1)*1.289,.024,.692,.013,concrete);
    for(let j=0;j<5;j++) box(k*(1.924+j*1.367),.133,.04,1.361,.183,.117,'#5f6362');
    for(let j=0;j<5;j++) box(k*(1.924+j*1.367),2.327,.018,1.338,.014,.019,'#bcb7a8');
  }
  // The studio's three offset strokes are cut from anodized stock.
  for(let i=0;i<3;i++) box(-6.079+i*.119,1.68,.585,.059,.372,.044,'#d67543',0,0,-.358);
  for(const z of [.458,.501]) box(-5.011,2.133,z,2.949,.013,.018,'#b0986e');
  for(const x of [-6.399,-3.625]) for(const y of [1.334,2.028])
    rod(x,y,.568,.017,.034,'#c4b99f',0,half);
  // A low cast-stone trough sits on the apron just inside the column.
  box(5.717,.182,.32,3.452,.359,.445,'#aaa695');
  box(5.717,.343,.32,3.261,.053,.344,'#35302b');
  box(5.717,.024,.32,3.461,.049,.474,ink);
  box(5.717,.362,.536,3.474,.024,.041,'#bbb7ac');
  // A recessed perimeter joint, slim light trays in the meeting room,
  // at reception and above the two rows of workstations.
  for(const side of sides) {
    box(side*8.018,h-.052,-d/2,.103,.094,d,ink);
    box(0,h-.052,-d/2+side*(d/2-.174),16.093,.094,.083,ink);
    for(const i of [-1,0,1]) box(side*4.11,h-.018,-5.33+i*2.91,7.81,.027,.027,'#786e61');
  }
  for(const [x,y,z,span] of [[-5.47,2.891,-8.19,2.1],[5.421,2.847,-4.347,2.11],
    [0,2.871,-1.74,4.9]]) {
    box(x,y+.042,z,span+.1,.079,.142,ink);
    glow(x,y-.006,z,span,.017,.101,'#fffbeb');
    for(const s of sides) {
      rod(x+s*span*.412,(h+y+.081)*.5,z,.008,h-y-.081,zinc);
      rod(x+s*span*.412,h-.017,z,.039,.049,steel);
    }
  }
  // Solar modules on low, inclined rails. Keep a service path on the roof.
  for(const [x,,z] of solarModules) {
    const baseZ=z-.044*Math.tan(solarTilt);
    for(const s of sides) {
      const foot=x+s*.767;
      box(foot,h+.225,baseZ,.094,.076,2.455,zinc);
      for(const dz of [-1.083,1.083]) {
        const rise=.552-.035-.263-dz*Math.tan(solarTilt);
        box(foot,h+.263+rise/2,baseZ+dz,.055,rise+.012,.053,steel);
      }
    }
    box(x,h+.552,baseZ,2.152,.071,2.963,'#99a5a8',0,solarTilt);
  }
}

// Brick jambs face the open roll-up bays. They share their measured
// footprint with the walker and sit on steel shoes above the pavement.
export const gymPiers=sides.flatMap(s=>[
  [s*6.195,1.511,-.085,.462,2.846,.472,'#95533a'],
  [s*1.355,1.511,-.042,.353,2.846,.382,'#92513d'],
  ...[1,2,3,4].map(i=>[s*6.312,1.507,-.092-i*2.218,.249,2.843,.357,'#804936']),
]);

function gym({box,glow,rod,tube},w,d,h) {
  // Glulam trusses carry two standing-seam zinc roofs. The wall faces
  // stay open to the path, with a clearly marked central turf lane.
  const pitch=.223, slope=Math.tan(pitch), mid=-d/2, rise=w/2*slope;
  for(const side of sides) {
    const halfSpan=w/2+.306;
    box(side*halfSpan/2,h+rise+.172-halfSpan*slope/2,mid,
      halfSpan/Math.cos(pitch),.141,d+1.052,'#384045',0,0,-side*pitch);
    for(let i=-11;i<=11;i++) {
      box(side*halfSpan/2,h+rise+.266-halfSpan*slope/2,mid+i*.446,
        halfSpan/Math.cos(pitch),.058,.028,steel,0,0,-side*pitch);
    }
    for(const end of sides) box(side*halfSpan/2,h+rise+.153-halfSpan*slope/2,
      mid+end*(d/2+.53),halfSpan/Math.cos(pitch)+.023,.263,.091,ink,0,0,-side*pitch);
    box(side*halfSpan,h+.122,mid,.128,.14,d+1.109,steel);
    for(let i=0;i<=4;i++) {
      const z=-.092-i*(d-.186)/4;
      box(side*(w/2-.114),h/2,z,.206,h,.186,ink);
      box(side*w/4,h+rise/2-.014,z,w/2/Math.cos(pitch),.209,.142,cedar,0,0,-side*pitch);
      box(side*(w/2-.898),h-.632,z,2.073,.122,.133,cedar,0,0,-side*.805);
      for(const k of sides) box(side*(w/2-.197),h-.137,z+k*.103,.323,.429,.021,steel);
      if(i>0 && i<4) glow(side*3.15,h-.133,z,3.73,.027,.056,'#faefdc');
    }
    for(const [x,y,z,w1,,d1] of gymPiers) if(x*side>0) {
      box(x,.088,z,w1+.042,.176,d1+.036,'#727370');
      box(x,2.979,z,w1+.064,.146,d1+.043,steel);
      box(x,2.881,z,w1+.034,.051,d1+.017,ink);
    }
    // Slotted covers for the tracks and rebated curb plates.
    for(const x of [1.574,5.917]) {
      box(side*x,1.246,-.043,.091,2.477,.152,zinc);
      box(side*x,1.244,.039,.055,2.482,.026,ink);
      box(side*x,.171,.061,.086,.311,.041,steel);
    }
    box(side*1.355,1.766,.169,.102,1.764,.055,ink);
    glow(side*1.355,1.768,.203,.031,1.607,.015,'#ffe3ba');
    box(side*1.355,.417,.172,.217,.126,.063,steel);
    box(side*6.199,2.036,.171,.184,.383,.106,ink);
    glow(side*6.199,2.039,.216,.136,.257,.082,'#ffefce');
    for(const y of [1.939,2.039,2.139]) box(side*6.199,y,.265,.168,.013,.017,steel);
    // Galvanised drainpipe elbows, gutter lips and bolted tie plates.
    box(side*6.776,3.229,mid,.021,.092,d+1.114,steel);
    tube(side*6.477,1.583,-.091,.059,2.954,zinc);
    tube(side*6.589,3.048,-.091,.061,.289,zinc,0,0,-side*1.135);
    for(const y of [.285,1.505,2.807]) tube(side*6.477,y,-.091,.068,.049,steel);
    for(const x of [2.562,4.822,5.93]) {
      const y=h+rise-slope*x;
      box(side*x,y-.061,.038,.217,.225,.024,steel);
      for(const u of [-.066,.066]) rod(side*x+u,y-.059,.059,.018,.032,zinc,0,half);
    }
    for(const end of [-.08,-d+.08]) {
      box(side*w/4,h+rise/2-.08,end+.087,w/2/Math.cos(pitch),.233,.116,cedar,0,0,-side*pitch);
      box(side*3.93,h+.363,end+.077,2.739,.09,.091,bronze,0,0,side*.242);
    }
    box(side*3.847,2.675,-.051,4.874,.592,.167,ink);
    for(let i=0;i<10;i++) box(side*3.847,2.424+i*.055,.044,4.781,.012,.018,steel);
    for(const z of [-.08,-d+.08]) for(let i=1;i<10;i++) {
      const x=i*.621, height=rise-x*slope;
      box(side*x,h+height/2,z,.075,height,.094,'#5d4736');
    }
    // Matte steel light rail suspended between successive roof trusses.
    for(const x of [2.206,4.786]) box(side*x,h+rise-x*slope-.155,mid,.129,.117,d+.192,steel);
    box(side*3.821,2.349,-.042,4.621,.062,.224,zinc);
    glow(side*3.821,2.314,-.034,4.522,.018,.146,'#ffdb9d');
  }
  for(let i=0;i<=4;i++) {
    const z=-.092-i*(d-.186)/4;
    box(0,h-.021,z,w,.181,.147,ink);
    rod(0,h+.643,z,.039,1.43,steel);
  }
  for(const s of sides) {
    for(const x of [2.907,4.684]) rod(s*x,3.282,-1.09,.014,.919,steel);
    box(s*3.814,2.843,-1.09,2.19,.082,.149,ink);
    glow(s*3.814,2.795,-1.09,2.097,.016,.108,'#ffeedb');
  }
  box(0,h+rise+.253,mid,.177,.17,d+1.14,zinc);
  box(0,h+.406,.028,4.55,.823,.211,ink);
  for(const y of [h+.039,h+.784]) box(0,y,.139,4.613,.033,.038,zinc);
  for(const s of sides) {
    box(2.273*s,h+.406,.14,.041,.824,.055,steel);
    for(let i=0;i<3;i++) box(s*(1.42+i*.184),h+.42,.158,.09,.24+i*.109,.032,i===2?zinc:orange,0,0,-.26);
  }
  glow(0,h+.016,.15,4.49,.032,.044,orange);
}

function design(id,make) {
  const size=sizes[id], {door:[x,z],size:[w,,d]}=places[id];
  const {panes,bars}=windows(id,size,w,d);
  if(id==='cafe') for(const k of sides) {
    panes.push([k*1.08,1.247,-.507,.744,2.183,1,size.glass,half]);
    panes.push([0,size.eaves+.456,-4.6+k*.564,6.509,1.159,1,size.glass,0,-half+k*.167]);
  }
  if(id==='gym') for(const k of sides) for(const z of [-.103,-d+.061]) {
    for(let j=0;j<10;j++) {
      const height=(w/2-(j+1)*.621)*Math.tan(.223);
      panes.push([k*(j+.5)*.621,size.eaves+height/2,z,.621,height,1,'#7795a3']);
    }
  }
  if(id==='office') for(const k of sides) panes.push([k*1.908,1.21,.115,1.006,2.256,1,size.glass]);
  return {
    position:[x,pavementY+size.lift,z], yaw:id==='cafe'?0:Math.PI,
    opening:size.opening,panes,
    build(parts) {
      for(const bar of bars) parts.box(...bar);
      make(parts,w,d,size.eaves);
    },
  };
}
export const shopfronts={cafe:design('cafe',cafe),office:design('office',office),gym:design('gym',gym)};

// A selected room is viewed from above. Keep its established cutaway and
// the guided camera's sightline while leaving the other addresses enclosed.
export function openFronts(show,place,activity) {
  if(!show) return 'all';
  const id=activity ?? place;
  return Object.hasOwn(shopfronts,id)?id:null;
}

// Optional first-person previews start on the opposite sidewalk. Frame
// the complete frontage as far as a natural wide lens allows, then
// restore the ordinary lens smoothly over the first metres of the walk.
export function streetLens(id,aspect,normal,metres) {
  if(!id || metres>=4) return normal;
  const span=places[id].size[0]+2.72;
  const depth=id==='cafe'?12.93:10.72;
  const wide=Math.min(102,2*Math.atan(span/(2*aspect*depth))*180/Math.PI);
  const t=Math.max(0,metres/4);
  return normal+Math.max(0,wide-normal)*(1-t*t*(3-2*t));
}
