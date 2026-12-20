import { MathUtils } from 'three';
import { surfaces } from '../stadium/standSurfaces.js';

// Rounded rectangle in table metres. The goal nets project beyond the ends
// of the grass. Keep the first spectators behind the back of each net.
const X = .646, Z = .206, inner = .22, depth = .024, rise = .014;
const rows = 5;
const { sin, cos, PI } = Math;
const gold = '#d8ac64', champagne = '#ffde9a', ink = '#0c172a';
const tierStart = [inner, inner + rows*depth + .009];
const tierFloor = [.023, .128];

// The near stand has a shallower rake, like a cutaway architectural model.
function point(x, y, z) {
  return [x, y < 0 ? y : y * (1 - .29 * MathUtils.smoothstep(z, .17, .62)), z];
}

function sections() {
  const bays = [];
  for (let i=0; i<4; i++) {
    const side = i*PI/2;
    const length = i%2 ? Z : X, offset = i%2 ? X : Z;
    const count = i%2 ? 2 : 6;
    for (let j=0; j<count; j++) {
      const at = (u,r,y) => {
        const along = length * (2*(u+j)/count - 1);
        return point(along*cos(side)+(offset+r)*sin(side), y, along*sin(side)-(offset+r)*cos(side));
      };
      bays.push({at, yaw:()=>-side, width:()=>2*length/count, segments:1});
    }
    for (let j=0; j<2; j++) {
      const angle = u => side + (j+u)*PI/4;
      const at = (u,r,y) => point(length*cos(side)+offset*sin(side)+r*sin(angle(u)),
        y, length*sin(side)-offset*cos(side)-r*cos(angle(u)));
      bays.push({at, yaw:u=>-angle(u), width:r=>r*PI/4, segments:8});
    }
  }
  return bays;
}

export function buildTableTier(tier,quarter=false) {
  const upper = tier === 1;
  const shell = surfaces(), signs = surfaces(), seats = [];
  const first = tierStart[tier], floor = tierFloor[tier];
  const rim = first + rows * depth, top = floor + rows * rise;
  sections().forEach(({at, yaw, width, segments}, bay) => {
    // Extrude a profile along the bay, keeping even the coloured ribbons
    // and stair treads tangent through the bends.
    function strip(r,y,R,Y,c,d=c,start=0,end=1) {
      const n = Math.ceil(segments * (end-start));
      for (let j=0; j<n; j++) {
        const u=start+(end-start)*j/n, v=start+(end-start)*(j+1)/n;
        shell.quad(at(u,r,y),at(v,r,y),at(v,R,Y),at(u,R,Y),c,d);
      }
    }
    function ribbon(r, y, height) {
      // Each bay has its own printed panel, angled up toward the viewer.
      signs.quad(at(0,r,y),at(1,r,y),at(1,r+.009,y+height),at(0,r+.009,y+height));
    }
    if (!upper) {
      // An apron below the pitch covers the space behind both goals.
      for (let j=0; j<segments; j++) {
        const a=at(j/segments,inner,-.001), b=at((j+1)/segments,inner,-.001);
        const inset = ([x,y,z]) => [MathUtils.clamp(x,-.738,.738),y,MathUtils.clamp(z,-.393,.393)];
        shell.quad(inset(a),inset(b),b,a,'#206f48','#154836');
      }
      strip(inner,-.002,inner,.023,ink,'#354962');
      strip(inner-.001,.021,inner,.024,champagne);
      strip(inner,-.003,inner,-.031,'#22374d',ink);
      strip(inner,-.031,rim,-.015,ink);
      strip(rim,-.015,rim,.093,'#13253a','#4b5961');
      // National banners along the pitch perimeter.
      const home = at(.5,inner,0)[0] < 0;
      for (let i=0;i<3;i++) {
        if (home || quarter) strip(inner-.002,.002+.006*i,inner-.002,.008+.006*i,
          (home?['#68bff4','#fdfbf3','#68bff4']:['#254697','#fdfbf3','#cd273a'])[i],undefined,.25,.75);
        else strip(inner-.002,.002,inner-.002,.02,['#2654bb','#fffdf7','#e7414b'][i],
          undefined,.25+i/6,.25+(i+1)/6);
      }
    } else {
      strip(first-.016,.089,first,.128,'#172639','#24364c');
      ribbon(first-.017,.095,.027);
      strip(first-.009,.123,first,.128,champagne,gold);
      // The outer skin flares away from the cabinet. Dark recessed bands
      // and gilded diamond ribs echo the brass detailing on the table.
      strip(first-.009,-.013,rim+.013,.12,'#101b2b','#364355');
      strip(rim+.013,.12,rim+.013,top+.031,'#322134','#75203f');
      strip(rim+.014,.121,rim+.014,.127,gold,champagne);
      strip(rim+.014,.137,rim+.014,.145,ink);
      for (let i=0;i<4;i++) {
        const a=i/4, b=(i+.5)/4, c=(i+1)/4;
        const p=(u,y)=>at(u,rim+.015,y);
        shell.quad(p(a,.182),p(b,.15),p(c,.182),p(b,.216),gold,champagne);
        shell.quad(at(a+.016,rim+.016,.182),at(b,rim+.016,.156),
          at(c-.016,rim+.016,.182),at(b,rim+.016,.21),'#602039','#862545');
      }
      strip(rim,top,rim,top+.035,'#0d1a2b','#273c56');
      strip(rim-.014,top+.035,rim+.016,top+.035,champagne,'#98622e');
      strip(rim-.014,top+.031,rim-.014,top+.035,gold);
      // Inset banks of lights, with breaks at the aisles.
      for (let i=0;i<12;i++) {
        strip(rim-.013,top+.019,rim-.014,top+.03,'#a9dfff','#ffffff',.05+.075*i,.113+.075*i);
      }
    }
    for (let row=0; row<rows; row++) {
      const r=first+row*depth, y=floor+row*rise;
      const aisle=.022/width(r);
      strip(r,y,r+depth,y,'#2d4458','#132036');
      strip(r+depth,y,r+depth,y+rise,'#182439','#34465c');
      strip(r,y+.001,r+depth,y+.001,'#a29482','#746960',0,aisle);
      strip(r+depth-.0006,y,r+depth-.0006,y+rise,'#5d514b','#b6a38e',0,aisle);
      const count = Math.floor((width(r)-.022)/.021);
      for (let i=0;i<count;i++) {
        const u=aisle+(1-aisle)*(i+.5)/count;
        const [x,h,z]=at(u,r+.012,y);
        seats.push({x,y:h,z,yaw:yaw(u),home:x<0});
      }
    }
  });
  return { shell:shell.finish(), signs:upper ? signs.finish() : null, seats };
}
