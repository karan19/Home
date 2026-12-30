import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';

// Work in metres from the pilot’s eye, X to the pilot’s right, Z out
// through the windshield. Reverse X once when packing the shuttle mesh.
const point=(x,y,z)=>new Vector3(x,y,z);
const mix=(a,b,t)=>a.clone().lerp(b,t);
const sides=[-1,1];
const seal='#080f17', shadow='#111b26', alloy='#405364', edge='#81909a';
const amber='#ffae45', ice='#77f2e7';

// The hardware shares one baked vertex-color mesh. A second mesh maps
// all three displays to a single dynamic texture atlas.
export function cockpitGeometry() {
  const body=[], colors=[], screens=[], uv=[], tint=new Color();
  function quad(points,color) {
    for (const i of [0,1,2,2,3,0]) {
      const {x,y,z}=points[i];
      (color ? body : screens).push(-x,y,z);
      if (color) tint.set(Array.isArray(color) ? color[i] : color).toArray(colors,colors.length);
    }
  }
  function geometry(positions,name,data,n) {
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(positions,3));
    g.setAttribute(name,new Float32BufferAttribute(data,n));
    g.computeBoundingSphere();
    return g;
  }

  // Each bent canopy member has an outer seal, machined edge and
  // recessed channel. End collars cover the joints between members.
  function rib(a,b,width,lights=false) {
    const tangent=b.clone().sub(a).normalize();
    const across=tangent.clone().cross(mix(a,b,.5)).normalize().multiplyScalar(width);
    const normal=tangent.clone().cross(across).normalize().multiplyScalar(width);
    const p=(u,v,h)=>mix(a,b,u).addScaledVector(across,v).addScaledVector(normal,h);
    function strip(l,r,y,z,color,u=-.035,v=1.035) {
      quad([p(u,l,y),p(v,l,y),p(v,r,z),p(u,r,z)],color);
    }
    strip(-.55,.55,0,0,seal);
    strip(-.46,-.35,0,.24,['#344957',shadow,'#375163','#70838a']);
    strip(-.35,-.31,.24,.26,[edge,alloy,'#36434d','#aabccc']);
    strip(-.31,-.14,.26,.26,[alloy,'#273346',shadow,'#33495a']);
    strip(-.14,.22,.26,.26,[shadow,seal,shadow,'#1c2835']);
    strip(.22,.36,.26,.26,['#283744',shadow,'#263244','#50606b']);
    strip(.36,.46,.26,0,['#617685',alloy,shadow,alloy]);
    for (const t of [.09,.89]) {
      strip(-.44,.44,.28,.28,'#384656',t,t+.046);
      strip(-.33,.32,.29,.29,edge,t,t+.004);
      strip(-.25,-.16,.295,.295,seal,t+.016,t+.031);
    }
    if (lights) {
      strip(-.06,.06,.27,.27,'#416667',.22,.51);
      strip(-.032,.032,.28,.28,ice,.22,.51);
      for (const t of [.67,.701,.732]) strip(-.17,.23,.28,.28,amber,t,t+.014);
    }
  }
  for (const s of sides) {
    const crown=point(0,.44,.954), top=point(s*.409,.44,.954);
    const corner=point(s*.53,.269,.873), base=point(s*.917,-.61,1.005);
    const rail=point(s*.923,.295,.174), sill=point(s*1.09,-.438,.202);
    const back=point(s*.91,.29,-.88), low=point(s*1.06,-.44,-.88);
    const arch=[crown,top,corner,rail,back];
    const floor=[point(0,-.62,1.05),base,sill,low];
    for (let i=1;i<arch.length;i++) {
      const a=arch[i-1], b=arch[i], head=point(0,.55,-.9);
      quad([a,b,head,head],[alloy,'#263442',shadow,shadow]);
      if (i>1) rib(a,b,.09);
    }
    for (let i=1;i<floor.length;i++) {
      const a=floor[i-1], b=floor[i];
      quad([a,b,point(b.x,-1.45,b.z),point(a.x,-1.45,a.z)],['#2e4353',alloy,seal,seal]);
      rib(a,b,.081);
    }
    rib(corner,base,.072,true);
    rib(rail,sill,.10,true);
    rib(top,point(s*.48,.449,-.42),.08);
    rib(sill,point(s*.72,-.69,.34),.101);
    rib(point(s*.72,-.69,.34),point(s*.72,-.69,-.82),.101);
  }
  rib(point(-.409,.44,.954),point(.409,.44,.954),.09);
  // Blackout louvers and two recessed ready lamps in the overhead rail.
  const slot=(x,y,w,h,z,tone)=>quad([
    point(x,y,z),point(x+w,y,z),point(x+w,y+h,z),point(x,y+h,z),
  ],tone);
  slot(-.187,.425,.374,.027,.921,seal);
  for (const s of sides) {
    for (let i=0;i<9;i++) slot(s*(.168-.013*i)-.003,.429,.006,.019,.92,alloy);
    slot(s*.028-.017,.433,.034,.009,.919,s<0?ice:amber);
  }
  quad([point(-1.1,-1.44,1.07),point(1.1,-1.44,1.07),
    point(1.1,-1.44,-.89),point(-1.1,-1.44,-.89)],seal);

  // The canted fascia wraps around the seat. X and Y below are
  // distances across and down its face. H is height above the panel.
  function consolePanel(a,b,u0,u1,center=false) {
    const w=a.distanceTo(b), right=b.clone().sub(a).normalize();
    const normal=right.clone().cross(point(0,-.84,-.54)).normalize();
    const down=normal.clone().cross(right);
    const p=(x,y,h=0)=>a.clone().addScaledVector(right,x).addScaledVector(down,y).addScaledVector(normal,h);
    const rect=(x,y,dx,dy,h)=>[p(x,y,h),p(x+dx,y,h),p(x+dx,y+dy,h),p(x,y+dy,h)];
    function pad(x,y,dx,dy,h,color,lip=.004) {
      const lower=rect(x,y,dx,dy,0), upper=rect(x+lip,y+lip,dx-2*lip,dy-2*lip,h);
      for (let i=0;i<4;i++) {
        const j=(i+1)%4;
        quad([lower[i],lower[j],upper[j],upper[i]],[edge,shadow,seal,alloy][i]);
      }
      quad(upper,color);
    }
    quad(rect(0,0,w,.54,0),['#374956','#324552',shadow,shadow]);
    quad([a,b,p(w,.072,-.225),p(0,.072,-.225)],['#667c88','#566d7e',seal,seal]);
    pad(0,0,w,.025,.012,['#566b79','#455768',shadow,shadow]);
    pad(.009,.026,w-.018,.225,.012,seal,.006);
    quad(rect(.029,.043,w-.058,.19,.014));
    uv.push(u0,1,u1,1,u1,0,u1,0,u0,0,u0,1);
    // Bolts and fine bezel tick marks around the glass.
    for (const x of [.018,w-.023]) for (const y of [.045,.224])
      quad(rect(x,y,.005,.005,.014),edge);
    for (let i=0;i<6;i++) quad(rect(w*.5-.052+.019*i,.237,.009,.004,.014),alloy);
    if (!center) {
      // Two knurled rotary selectors, with a single enamel index mark.
      for (const x of [.055,w-.055]) {
        const at=(i,r,h)=>p(x+r*Math.sin(i*Math.PI/9),.315-r*Math.cos(i*Math.PI/9),h);
        for(let i=0;i<18;i++) {
          quad([at(i,.038,0),at(i+1,.038,0),at(i+1,.032,.04),at(i,.032,.04)],i%2?alloy:shadow);
          quad([at(i,.032,.04),at(i+1,.032,.04),p(x,.315,.04),p(x,.315,.04)],'#1e2936');
        }
        quad(rect(x-.002,.287,.004,.015,.041),amber);
      }
    }
    // Raised switches, toggle guards and backlit annunciators.
    const count=center ? 10 : 4, step=(w-(center ? .04 : .215))/count;
    for (let i=0;i<count;i++) {
      const x=(w-step*count)/2+i*step;
      pad(x,.263,step-.005,.104,.009,seal);
      pad(x+.004,.295,step-.013,.063,.028,i===3?'#9b4725':'#354555');
      quad(rect(x+.01,.276,step-.024,.007,.01),i%3 ? ice : amber);
    }
  }
  const l=point(-.42,-.527,.906), r=point(.42,-.527,.906);
  consolePanel(point(-.827,-.44,.635),l,0,.25);
  consolePanel(l,r,.25,.75,true);
  consolePanel(r,point(.827,-.44,.635),.75,1);
  // A shallow, matte anti-glare hood follows the edge of the screens.
  // The centre of the windshield stays clear all the way to contact.
  for (const s of sides) {
    const deck=(x,t,h=0)=>point(s*x,-.516+t*.069+h,.916+t*.167);
    const strip=(x0,x1,t0,t1,h,tone)=>quad([
      deck(x0,t0,h),deck(x1,t0,h),deck(x1,t1,h),deck(x0,t1,h)
    ],tone);
    const front=point(s*.827,-.44,.635),rear=point(s*.911,-.49,1.009);
    const corner=point(s*.42,-.527,.906);
    quad([point(0,-.527,.906),corner,deck(.42,0),deck(0,0)],alloy);
    strip(0,.42,0,1,0,[shadow,shadow,'#32404b','#283943']);
    quad([corner,front,rear,deck(.42,1)],[shadow,seal,'#32404b',alloy]);
    quad([corner,deck(.42,0),deck(.42,1),deck(.42,1)],seal);
    quad([deck(.42,1),rear,point(s*.917,-.64,1.005),deck(.42,1,-.22)],seal);
    quad([deck(0,1),deck(.42,1),deck(.42,1,-.22),deck(0,1,-.22)],seal);
    strip(.003,.414,.88,.914,.001,alloy);
    strip(.016,.391,.192,.65,.001,seal);
    for(let i=0;i<24;i++) {
      const x=.022+i*.01525;
      strip(x,x+.004,.199,.645,.002,'#3b4b56');
    }
    strip(.359,.391,.045,.088,.002,edge);
    strip(.023,.077,.72,.763,.001,s===1?'#cc8945':'#92bbc0');
  }
  return {hardware:geometry(body,'color',colors,3),displays:geometry(screens,'uv',uv,2)};
}
