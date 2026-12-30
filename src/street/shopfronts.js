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
  box(0,eaves+.078,mid,w+.21,.17,d+.2,'#c1bbae');
  box(0,eaves+.171,mid,w+.27,.038,d+.26,'#626563');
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
  for(let i=1;i<14;i++) box(w*(i/14-.5),eaves+.196,mid,.021,.014,d-.09,'#757a77');
}

function cafe(parts,w,d,h) {
  const {box,glow,rod}=parts;
  flatRoof(parts,w,d,h,green);
  box(0,3.477,.015,w+.39,.878,.417,green);
  box(0,3.059,.204,w+.52,.101,.195,pine);
  for(const y of [3.123,3.838]) box(0,y,.235,w+.37,.021,.032,gold);
  for(const side of sides) {
    const x=side*3.415;
    // Woven awnings have separate canvas bands, short valances and a
    // brass stretcher. Keep the centre open for the entrance lanterns.
    const count=19, width=4.58;
    for(let i=0;i<count;i++) {
      const dx=width*((i+.5)/count-.5),c=i%2?'#ded1ae':'#245346';
      box(x+dx,2.769,.643,width/count,.036,1.298,c,0,.298);
      box(x+dx,2.491,1.253,width/count,.195,.035,c);
    }
    rod(x,2.558,1.19,.022,width,gold,0,0,half);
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
  // Raised lantern over the service aisle, with cover flashings.
  box(0,h+.252,-4.6,6.66,.145,2.37,zinc);
  box(0,h+.342,-4.6,6.563,.061,2.266,'#58717a');
  for(let i=-4;i<=4;i++) box(i*.818,h+.382,-4.6,.052,.039,2.301,green);
  for(const k of sides) box(0,h+.382,-4.6+k*1.13,6.61,.04,.051,green);
}

function office(parts,w,d,h) {
  const {box,glow}=parts;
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
  // Solar modules on low, inclined rails. Keep a service path on the roof.
  for(let i=0;i<2;i++) for(let j=0;j<5;j++) {
    const x=2.243*(j-2),z=-2.866-i*4.29;
    for(const s of sides) box(x+s*.767,h+.277,z,.094,.17,2.455,zinc);
    box(x,h+.552,z,2.152,.071,2.963,'#99a5a8',0,-.137);
    box(x,h+.591,z,2.078,.021,2.89,'#273d4c',0,-.137);
    for(let m=-3;m<=3;m++) box(x+m*.262,h+.607,z,.009,.012,2.886,'#607984',0,-.137);
    for(let m=-4;m<=4;m++) box(x,h+.607+m*.043,z+m*.315,2.07,.012,.009,'#778b94',0,-.137);
  }
}

function gym({box,glow,rod},w,d,h) {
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
    box(side*1.347,h/2,-.057,.148,h,.141,ink);
    box(side*1.35,h/2,.047,.156,h,.056,orange);
    box(side*3.847,2.675,-.051,4.874,.592,.167,ink);
    for(let i=0;i<10;i++) box(side*3.847,2.424+i*.055,.044,4.781,.012,.018,steel);
    for(const z of [-.08,-d+.08]) for(let i=1;i<20;i++) {
      const x=i*.311, height=rise-x*slope;
      box(side*x,h+height/2,z,.172,height,.074,i%2?'#996340':'#ab724e');
    }
  }
  for(let i=0;i<=4;i++) {
    const z=-.092-i*(d-.186)/4;
    box(0,h-.021,z,w,.181,.147,ink);
    rod(0,h+.643,z,.039,1.43,steel);
  }
  box(0,h+rise+.253,mid,.177,.17,d+1.14,zinc);
  box(0,h+.406,.028,4.55,.823,.211,ink);
  glow(0,h+.016,.15,4.49,.032,.044,orange);
}

function design(id,make) {
  const size=sizes[id], {door:[x,z],size:[w,,d]}=places[id];
  const {panes,bars}=windows(id,size,w,d);
  if(id==='cafe') for(const k of sides) panes.push([k*1.08,1.247,-.507,.744,2.183,1,size.glass,half]);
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
