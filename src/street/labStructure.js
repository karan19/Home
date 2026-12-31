import { Matrix4 } from 'three';
import { labSite, pathStart, labPier } from './piers.js';
import { radius, streetFrame } from './planet.js';
import { furnitureFrame, walkingRadius } from './streetScale.js';
import { bridgeEnd, bridgeHalf, bridgeHeight, desk, going, labFlights, labLevels, labSlabs, robot,
  landingHeight, levelHeight, opening, railStart, raisedBeds, riser, stairHalf, steps, wallX, wallZ } from './labPlan.js';

const {PI,ceil,hypot,atan2}=Math;
const [deck,upper,roof]=labLevels;
const sides=[-1,1];
const stone='#d4d2c8', trim='#eeeae0', concrete='#868886', steel='#49565c', frame='#223136', rubber='#182322';
const zinc='#a4adab', amber='#ffce88', warm='#ffedc9', slat='#965f39', oak='#ba8758';
const planks=['#a17b59','#b18660','#b48b63','#b78d67','#a57c56','#af855f','#a97e57'];
const cedar=i=>planks[(i*11+Math.floor(i/7))%planks.length];
export const entryBeds=sides.map(s=>[s*5.14,-6.68,4.51,.79]);

// Each timber sits on the local tangent, even in the compact planet view.
// The bridge and pier deck share an anchor so they wrap as one building.
export function labBridge(street) {
  const basis=street?furnitureFrame:streetFrame;
  const base=basis(labSite.x,labSite.z).invert();
  const height=z=>bridgeHeight(z,street?walkingRadius:radius);
  const translate=new Matrix4();
  const transform=(x,z)=>basis(labSite.x,z).premultiply(base).multiply(translate.makeTranslation(x,0,0));
  const build=({box,glow})=>{
    const span=bridgeEnd-pathStart, n=ceil(span/.187),step=span/n;
    for(let i=0;i<n;i++){
      const z=pathStart+(i+.5)*step;
      box(0,height(z)-.051,z,2*bridgeHalf,.102,step-.005,cedar(i));
    }
    for(const side of sides){
      const x=side*(bridgeHalf-.073);
      const count=ceil((bridgeEnd-railStart)/1.65), d=(bridgeEnd-railStart)/count;
      for(let i=0;i<count;i++) {
        const a=railStart+i*d,b=a+d,z=(a+b)/2;
        const pitch=-atan2(height(b)-height(a),d),length=hypot(d,height(b)-height(a));
        const y=height(z);
        box(x,height(a)+.41,a,.069,1.29,.068,steel);
        box(x,height(a)+.04,a,.139,.08,.145,zinc);
        box(x,y+1.04,z,.106,.064,length+.004,oak,0,pitch);
        box(x,y+.994,z,.052,.036,length,frame,0,pitch);
        for(let k=1;k<6;k++) box(x,y+.157*k,z,.009,.009,length,zinc,0,pitch);
        box(x-side*.082,y-.19,z,.22,.27,length+.017,frame,0,pitch);
        if(i%2===0){
          box(x,height(a)-2.4,a,.26,4.6,.26,steel);
          box(x,height(a)+.82,a,.113,.215,.103,frame);
          glow(x-side*.06,height(a)+.79,a,.01,.1,.08,warm);
        }
      }
      for(let i=0;i<8;i++){
        const z=pathStart+(i+.5)*(railStart-pathStart)/8;
        box(x,height(z)-.16,z,.14,.218,(railStart-pathStart)/8+.019,steel,0,-atan2(height(z+.8)-height(z-.8),1.6));
      }
      for(let i=0;i<3;i++) {
        const z=pathStart+1.5+4.35*i,y=height(z);
        box(x,y+.27,z,.109,.7,.109,frame);
        glow(x,y+.557,z,.112,.046,.112,warm);
      }
    }
  };
  return {build,transform};
}

function waterfront({box,tube,rod,glow,metal}) {
  // Marine piles with flanged pile caps, elastomer fenders and a return
  // below the exposed edge of the composite concrete and steel deck.
  for(const x of [-9.26,-5.08,-1.76,1.76,5.08,9.26]) {
    box(x,deck-.4,0,.29,.36,14.36,steel);
    for(const z of [-6.88,0,6.88]){
      tube(x,-3.07,z,.235,6.87,'#4f524c');
      tube(x,-.047,z,.246,.439,'#333e37');
      tube(x,.24,z,.267,.18,steel);
      box(x,.328,z,.632,.076,.632,frame);
    }
  }
  box(0,deck-.167,0,19.98,.25,14.78,concrete);
  for(let i=0;i<80;i++) box(0,deck-.04,-7.4+(i+.5)*.185,20,.08,.18,cedar(i));
  for(const s of sides) {
    box(0,deck-.232,s*7.388,20.09,.319,.086,frame);
    box(0,deck-.067,s*7.423,20.12,.058,.073,zinc);
    glow(0,deck-.313,s*7.436,19.975,.022,.019,amber);
    glow(s*10.048,deck-.313,0,.017,.022,14.72,amber);
    box(s*10,deck-.232,0,.091,.319,14.75,frame);
    box(s*10.026,deck-.067,0,.06,.058,14.76,zinc);
    // Delicate vertical stanchions and five tensioned safety cables.
    for(const [cx,cz,len,yaw] of [[s*9.92,0,14.64,PI/2],...[1,-1].map(a=>[s*5.84,a*7.32,8.16,0])]){
      const x0=Math.cos(yaw),z0=Math.sin(yaw);
      const count=ceil(len/1.68);
      for(let i=0;i<=count;i++) {
        if(yaw && (i===0 || i===count)) continue;
        const v=(i/count-.5)*len, x=cx+v*x0,z=cz+v*z0;
        box(x,deck+.53,z,.047,1.06,.047,steel);
        box(x,deck+.024,z,.12,.047,.115,zinc);
        if(!yaw && (i===0 || i===count)) {
          box(x,deck+.831,z,.082,.246,.082,frame);
          glow(x,deck+.866,z,.089,.072,.089,warm);
        }
      }
      box(cx,deck+1.045,cz,len+.05,.061,.074,oak,yaw);
      for(let k=1;k<=5;k++) box(cx,deck+.167*k,cz,len,.009,.009,zinc,yaw);
    }
  }
  // A short sloping gangway meets a low pontoon for boat access.
  const n=44,d=8/n;
  for(let i=0;i<n;i++){
    const dz=(i+.5)*d,top=landingHeight(labPier.z+dz);
    box(0,top-.062,7.4+dz,2.86,.124,d-.004,cedar(i));
  }
  for(const s of sides){
    box(s*1.3,.124,13.06,.27,.38,4.66,frame);
    box(s*1.32,.274,13.06,.195,.063,4.66,zinc);
    box(s*1.21,.33,9.06,.19,.27,3.48,steel,0,.101);
    for(const z of [11.18,14.87]){
      tube(s*1.32,.48,z,.046,.21,zinc);
      rod(s*1.32,.553,z,.028,.338,zinc,0,PI/2);
      metal(s*1.32,.4,z,.143,.043,.294,steel);
    }
    tube(s*1.34,-1.55,10.7,.1,5.15,frame);
    tube(s*1.34,.901,10.7,.106,.081,trim);
    glow(s*1.34,1.01,10.7,.14,.074,.14,warm);
  }
}

const roofH=1.087;
const panelH=levelHeight-.425;
export const labGlass=[],guardGlass=[];
const pane=(array,x,y,z,w,h,yaw=0)=>array.push([x,y+h/2,z,w,h,1,'#abc7cc',yaw]);
// Each pane has its own edge seal and reflection. Keep the paired
// sliding entrances clear rather than drawing a fixed pane over them.
for(const s of sides) {
  for(const [i,y] of labLevels.entries()) {
    const h=i===2?roofH:panelH;
    const list=i===2?guardGlass:labGlass;
    const gap=i?0:opening;
    const w=(wallX-gap)/5;
    for(const a of sides) for(let j=0;j<5;j++)
      pane(list,a*(gap+(j+.5)*w),y+.069,s*wallZ,w-.014,h,s>0?0:PI);
    for(let j=0;j<7;j++)
      pane(list,s*wallX,y+.069,((j+.5)/7-.5)*2*wallZ,wallZ*2/7-.016,h,s*PI/2);
  }
  pane(labGlass,0,deck+2.66,s*wallZ,2*opening,.625,s>0?0:PI);
}

function shell({box,rod,glow}) {
  box(0,deck+.002,0,15.97,.018,10.79,'#c6c4bb');
  for(const [i,f] of labFlights.entries()) {
    const y=f.base+levelHeight;
    for(const [l,r,a,b] of labSlabs(f)) {
      box((l+r)/2,y-.176,(a+b)/2,r-l,.329,b-a,stone);
      box((l+r)/2,y-.014,(a+b)/2,r-l-.001,.028,b-a-.001,i?'#b1aba1':'#cac8c0');
    }
    for(const s of sides) {
      // Contrasting profile: zinc drip edge, limestone fascia and a
      // recessed shadow gap over a continuous cedar soffit.
      for(const [dy,h,reach,c] of [[-.012,.062,5.979,zinc],[-.177,.273,5.958,trim],
        [-.335,.054,5.902,frame],[-.392,.06,5.88,slat]]){
        box(0,y+dy,s*reach,17.1,h,.167,c);
        box(s*(reach+2.54),y+dy,0,.167,h,11.78,c);
      }
      for(let j=1;j<10;j++) box((j-5)*1.71,y-.171,s*6.044,.014,.238,.009,concrete);
      for(let j=0;j<4;j++) {
        box(0,y-.363,s*(5.53+j*.10),16.81,.044,.087,cedar(j+2));
        box(s*(8.119+j*.093),y-.363,0,.077,.044,10.98,cedar(j+2));
      }
      glow(0,y-.404,s*5.478,15.95,.022,.025,amber);
      glow(0,y-.361,s*5.988,16.93,.016,.012,'#ffe0ac');
      for(const a of sides) {
        const gap=i?0:opening;
        box(a*(wallX+gap)/2,f.base+.05,s*wallZ,wallX-gap,.085,.092,steel);
      }
      box(0,f.base+3.245,s*wallZ,16,.138,.171,frame);
      box(s*wallX,f.base+.05,0,.093,.095,10.85,frame);
      box(s*wallX,f.base+3.245,0,.153,.14,10.85,frame);
      // No sill across the public door.
      for(const a of sides){
        const gap=i?0:opening;
        for(let j=0;j<=5;j++) {
          if(i && a<0 && j===0) continue;
          const x=a*(gap+(wallX-gap)*j/5);
          box(x,f.base+1.618,s*wallZ,.066,3.265,.149,frame);
          box(x,f.base+1.618,s*(wallZ+.08),.039,3.247,.022,steel);
        }
        for(let j=0;j<5;j++) {
          const x=a*(gap+(wallX-gap)*(j+.5)/5);
          box(x,f.base+.963,s*wallZ,(wallX-gap)/5-.093,.023,.014,'#ccdbd5');
        }
        box(a*7.82,f.base+1.652,s*5.167,.24,3.31,.24,stone);
      }
      for(let j=1;j<7;j++)
        box(s*wallX,f.base+1.625,(j/7-.5)*2*wallZ,.147,3.25,.063,frame);
      // Vertical timber solar fins. Front and rear screens are staggered
      // to shade the conference room and the compute gallery respectively.
      const side=i?s:-s;
      for(let j=0;j<11;j++) {
        const x=side*(7.77-j*.237);
        box(x,f.base+1.63,s*5.673,.082,3.25,.293,cedar(j),side*.32);
      }
      for(let j=0;j<5;j++){
        box(s*8.21,f.base+1.63,side*(4.91-j*.303),.266,3.244,.077,cedar(j+2),side*.38);
      }
    }
  }
  for(const s of sides) {
    box(s*8,roof+.05,0,.084,.115,10.86,steel);
    box(0,roof+.05,s*wallZ,16,.115,.091,steel);
    box(s*8,roof+1.145,0,.049,.041,10.85,zinc);
    box(0,roof+1.145,s*wallZ,16,.041,.049,zinc);
    // Projecting canopy, motor transom, photocell and recessed spotlights.
    box(0,deck+2.876,s*6.226,5.65,.414,1.974,frame);
    box(0,deck+3.095,s*6.226,5.7,.041,2.02,zinc);
    box(0,deck+2.668,s*6.226,5.56,.046,1.9,slat);
    box(0,deck+2.611,s*wallZ,3.59,.169,.253,frame);
    box(0,deck+2.564,s*(wallZ+.136),.286,.086,.052,rubber);
    glow(0,deck+2.561,s*(wallZ+.165),.026,.009,.004,'#85ffc1');
    for(const a of sides){
      box(a*1.299,deck+1.316,s*wallZ,.135,2.632,.2,steel);
      box(a*1.325,deck+1.143,s*(wallZ+.118),.099,.229,.045,rubber);
      glow(a*1.325,deck+1.17,s*(wallZ+.143),.065,.014,.01,'#76f3cf');
      box(a*1.635,deck+2.638,s*6.441,1.721,.03,.13,frame);
      glow(a*1.635,deck+2.618,s*6.441,1.635,.021,.07,warm);
      rod(a*2.535,deck+3.188,s*6.104,.032,1.37,zinc,0,s*1.27);
    }
    box(0,deck+.018,s*wallZ,2.47,.018,.163,zinc);
    box(0,deck+.018,s*4.877,2.363,.019,.791,'#39423e');
    for(let j=0;j<12;j++) box(0,deck+.028,s*(4.524+j*.065),2.258,.005,.014,steel);
  }
}

function stairs({box,rod,glow}) {
  for (const {x,base,sign} of labFlights) {
    const lean=-sign*atan2(levelHeight,2*stairHalf);
    const length=hypot(levelHeight,2*stairHalf);
    box(x,base+2.684,-sign*3.16,1.774,.271,.064,frame);
    for(const side of sides) rod(x+side*.69,base+3.064,-sign*3.16,.012,.499,steel);
    for(let i=0;i<steps;i++){
      const z=sign*(-stairHalf+(i+.5)*going),y=base+(i+1)*riser;
      box(x,y-.047,z,1.76,.094,going+.024,cedar(i));
      box(x,y-.129,z+sign*.11,1.664,.088,.058,frame);
      box(x,y-.006,z-sign*.104,1.723,.012,.043,steel);
      glow(x,y-.098,z-sign*.111,1.426,.013,.021,warm);
    }
    for(const s of sides) {
      const edge=x+s*.889;
      box(edge,base+levelHeight*.5-.053,0,.077,.242,length,steel,0,lean);
      box(edge,base+levelHeight*.5+1.038,0,.069,.062,length,oak,0,lean);
      for(let j=0;j<=steps;j++) {
        const z=sign*(j*going-stairHalf), y=base+riser*j;
        box(edge,y+.511,z,.027,1.033,.026,steel);
        if(j!==steps) box(edge,y+.583,z+sign*going*.5,.013,.873,.013,zinc);
      }
      const top=base+levelHeight;
      box(edge,top+.059,0,.078,.122,6,steel);
      box(edge,top+1.038,0,.064,.06,6,oak);
      for(const z of [-3,-1,1,3]) box(edge,top+.53,z,.042,1.062,.046,steel);
    }
    box(x,base+levelHeight+.059,-stairHalf*sign,1.86,.12,.076,frame);
    box(x,base+levelHeight+1.038,-stairHalf*sign,1.86,.061,.065,oak);
    // Timber reveal at the high end, concealing the space below the flight.
    box(x,base+1.664,sign*2.96,1.726,3.327,.084,slat);
    for(let j=0;j<17;j++) box(x-.8+j*.1,base+1.65,sign*3.02,.074,3.303,.075,cedar(j));
  }
}
for(const {x,base,sign} of labFlights) {
  for(const s of sides) for(const z of [-2,0,2])
    pane(guardGlass,x+s*.889,base+levelHeight+.094,z,1.975,.922,s*PI/2);
  pane(guardGlass,x,base+levelHeight+.094,-stairHalf*sign,1.775,.919);
}

function services({box,glow,rod}) {
  // Lower task lights on slim aircraft cable over the machine and keyboard.
  for(const [x,z,w] of [[robot.x,robot.z,2.22],[desk.x,desk.z+.77,1.48]]) {
    for(const sign of sides) rod(x+sign*w*.401,deck+2.924,z,.006,.796,steel);
    box(x,deck+2.498,z,w,.082,.196,steel);
    box(x,deck+2.463,z,w+.018,.041,.212,frame);
    glow(x,deck+2.438,z,w-.075,.017,.149,'#fff7e8');
  }
  // Suspended linear pendants hang below the timber acoustic strips.
  for(const [i,y] of [deck,upper].entries()){
    for(const s of sides) {
      const x=s*3.08;
      for(const z of [-3.5,0,3.54]){
        for(const a of sides) rod(x+a*1.79,y+3.151,z,.007,.346,steel);
        box(x,y+2.97,z,4.966,.088,.136,frame);
        glow(x,y+2.921,z,4.912,.014,.093,'#fff6e2');
        box(x,y+3.309,z+.387,4.99,.026,.187,steel);
        for(let j=-2;j<=2;j++) box(x,y+3.292,z+.387+j*.033,4.94,.024,.017,zinc);
      }
      const edge=s=== (i?1:-1);
      if(!edge){
        box(s*6.81,y+3.269,0,.135,.085,6.92,steel);
        glow(s*6.81,y+3.224,0,.084,.012,6.88,warm);
      }
    }
    for(let k=0;k<11;k++) box((k-5)*.11,y+3.262,0,.074,.096,10.794,cedar(k));
    for(const z of [-3,0,3]) {
      box(0,y+3.194,z,.19,.066,.194,frame);
      glow(0,y+3.157,z,.118,.017,.12,warm);
    }
  }
}

export const gardenBeds=[...entryBeds.map(b=>[...b,deck]),...raisedBeds.map(b=>[...b,roof])];
function garden({box,glow,rod,pad}) {
  for(const [x,z,w,d,y] of gardenBeds) {
    box(x,y+.069,z,w-.128,.121,d-.132,frame);
    box(x,y+.342,z,w,.497,d,y===deck?stone:'#756f63');
    box(x,y+.586,z,w+.023,.041,d+.023,zinc);
    box(x,y+.611,z,w-.077,.023,d-.089,'#503a27');
    if(y===deck) glow(x,y+.12,z-d/2,w-.04,.028,.013,amber);
    else if(w>d) glow(x,y+.568,z+Math.sign(z)*d*.51,w-.128,.018,.024,amber);
  }
  for(const x of [.3,5.04]) {
    for(const z of [-3.43,3.43]){
      box(x,roof+1.36,z,.136,2.72,.136,steel);
      box(x,roof+.09,z,.178,.18,.18,frame);
    }
    box(x,roof+2.648,0,.152,.179,7.207,frame);
  }
  for(let k=0;k<=30;k++){
    const z=(k-15)*.232;
    box(2.67,roof+2.786,z,5.22,.161,.082,cedar(k),0,.28);
  }
  for(const s of sides){
    box(2.67,roof+2.64,s*2.66,4.661,.12,.109,frame);
    glow(2.67,roof+2.574,s*2.66,4.559,.018,.051,warm);
    const z=s*2.56;
    for(const x of [1.224,4.156]) box(x,roof+.209,z,.139,.418,.617,steel);
    box(2.69,roof+.413,z,3.557,.081,.738,slat);
    for(let j=0;j<3;j++){
      const x=2.69+(j-1)*1.175;
      pad(x,roof+.5,z,1.157,.116,.703,'#d4c8b5');
      pad(x,roof+.729,z+s*.301,1.163,.464,.125,'#778e87',0,s*.176);
    }
  }
  box(2.69,roof+.707,0,1.845,.064,.82,oak);
  for(const x of [2.03,3.35]){
    rod(x,roof+.347,0,.051,.689,steel);
    rod(x,roof+.016,0,.237,.032,frame);
  }
}

export function labStructure(parts) {
  waterfront(parts);
  shell(parts);
  stairs(parts);
  services(parts);
  garden(parts);
}
