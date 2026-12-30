import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { cabinPlant, foliage, linen, enamel, seatCushion } from './cabinDetails.js';
import { gardens, hall, seats } from './stationWalk.js';
import { globes } from './meridianGallery.js';

const {cos,sin,PI,exp}=Math, tau=2*PI, sides=[-1,1];
const night='#101925', ebony='#161c25', ink='#222b35', bronze='#8c582e', brass='#da9958';
const gold='#ffcb78', milk='#fff1cf', ice='#8ce8f4', walnut='#693d2b';
const half=hall.width/2, end=hall.length/2;
const white=new Color(milk), light=new Color(gold), cool=new Color(ice);

// The concourse is in the dark central bearing of the station. Bake light,
// including soft floor shadows, into its geometry as in the observation deck.
export function concourseGeometry() {
  let treatment=0;
  const treatments=[],points=[],colors=[],indices=[],tone=new Color();
  function quad(a,b,c,d,ca,cb=ca,cc=cb,cd=ca) {
    const index=points.length/3;
    points.push(...a,...b,...c,...d);
    treatments.push(treatment,treatment,treatment,treatment);
    for (const color of [ca,cb,cc,cd]) tone.set(color).toArray(colors,colors.length);
    indices.push(index,index+1,index+2,index+2,index+3,index);
  }
  function box(x,y,z,w,h,d,face,top=face,side=face) {
    const a=x-w/2,b=x+w/2,l=y-h/2,u=y+h/2,f=z-d/2,r=z+d/2;
    const corners=[[a,l,f],[a,l,r],[b,l,r],[b,l,f]];
    const lid=corners.map(([x,,z])=>[x,u,z]);
    for (let i=0;i<4;i++) {
      const n=(i+1)%4;
      quad(corners[i],corners[n],lid[n],lid[i],i%2 ? face : side);
    }
    quad(...lid,top);
    quad(...corners,night);
  }
  function lathe(x,z,profile,n=48) {
    const line=t=>profile.map(([r,y])=>[x+r*cos(t),y,z+r*sin(t)]);
    for (let i=0;i<n;i++) {
      const a=line(tau*i/n), b=line(tau*(i+1)/n);
      for (let j=1;j<a.length;j++) {
        const color=profile[j-1][2];
        const shade=new Color(color).multiplyScalar(.76+.24*sin(tau*i/n+.3));
        quad(a[j-1],b[j-1],b[j],a[j],shade);
      }
    }
  }

  // Polished parquet surrounds a blue runner. Fine brass inlays run the
  // length of the hall and meet the jambs of the two pressure doors.
  const wood=['#975e41','#965435','#885137','#a46542','#824832'];
  function floor(x,z,color) {
    const bar=exp(-((Math.abs(x)-1.7)**2)*6);
    const rib=exp(-((Math.sin(PI*z/4.5))**2)*6);
    const shadow=exp(-((Math.abs(x)-4.3)**2)*3);
    const pedestal=exp(-((Math.abs(x)-2.85)**2+(z-Math.sign(x)*2.25)**2)*.8);
    const c=new Color(color).multiplyScalar(.74+.32*rib-.39*shadow-.48*pedestal);
    // Falloff from the aisle lamps.
    return c.lerp(light,.07*bar+.025*rib).lerp(white,.04*exp(-x*x));
  }
  box(0,-.08,0,hall.width,.15,hall.length,night);
  for (const s of sides) {
    for (let i=0;i<32;i++) for (let j=0;j<60;j++) {
      const x=i*half/32,u=x+half/32,z=j/3-end,v=z+1/3;
      const color=i<11 ? (i%2 ? '#273449' : '#28354a') : wood[(i*13+Math.floor((j+(i%4)*2)/9))%5];
      const d=i>=11 && (j+1+(i%4)*2)%9===0 ? .004 : 0;
      quad([s*x,0,z],[s*u,0,z],[s*u,0,v-d],[s*x,0,v-d],
        floor(s*x,z,color),floor(s*u,z,color),floor(s*u,v,color),floor(s*x,v,color));
    }
    for (const [r,w,color] of [[1.38,.02,bronze],[1.44,.034,brass],[1.63,.19,ink],[1.74,.014,gold]])
      box(s*r,.001,0,w,.003,19.95,color);
    for (let i=-18;i<=18;i++) {
      box(1.63*s,.003,i*.51,.046,.004,.33,i%3 ? gold : milk);
      box(1.29*s,.002,i*.51,.09,.003,.012,bronze);
    }
    // Directional chevrons at the last approach to either door.
    for (const dx of sides) for (let i=0;i<3;i++) {
      const z=s*(6.35+i*.46);
      quad([0,.005,z],[.34*dx,.005,z-s*.19],[.34*dx,.005,z-s*.24],[0,.005,z-s*.05],gold,bronze);
    }
  }

  // Vault with warm cove lights and a midnight ceiling, interrupted by
  // champagne-coloured transverse ribs at each of the four bays.
  for (const s of sides) {
    const shell=[
      [half,0,night],[half,.2,gold],[half,.25,bronze],[half,.56,walnut],
      [half,2.78,'#925031'],[4.67,3.06,gold],[4.62,3.09,milk],[4.57,3.11,milk],
      [4.51,3.12,gold],[4.3,3.37,brass],[3.95,3.66,walnut],[3.53,3.92,'#a06942'],
      [2.91,4.04,bronze],[2.25,hall.height,ebony],[1.97,hall.height,ink],
      [1.9,hall.height,milk],[1.83,hall.height,gold],[1.75,hall.height,night],
      [1.49,hall.height,'#283b57'],[0,hall.height,'#11182c'],
    ];
    for (let i=1;i<shell.length;i++) {
      const [x,y,col]=shell[i-1],[u,v,next]=shell[i];
      quad([s*x,y,-end],[s*u,v,-end],[s*u,v,end],[s*x,y,end],col,next);
    }
    for (let i=0;i<96;i++) {
      const z=(i+.5)*hall.length/96-end;
      box(s*4.67,1.63,z,.07,2.8,.155,walnut,bronze,i%3 ? '#945839' : '#a3653f');
      const x=sin(i*13)*.73+.84;
      box(s*x,4.139,z,.013,.011,.014,i%7 ? white : cool);
    }
    for (const [y,w,h,col] of [[.1,.09,.18,night],[.22,.14,.038,gold],[.38,.13,.19,bronze],[2.94,.14,.12,ink]])
      box(s*(half-w/2),y,0,w,h,20,col);
    for (const z of [-9,-4.5,0,4.5,9]) {
      const section=[[4.46,0],[4.46,2.55],[4.41,2.84],[4.26,3.14],[3.87,3.46],
        [3.42,3.72],[2.84,3.84],[2,3.94],[0,3.94]];
      const facets=[[-.22,.15,bronze],[-.18,.055,brass],[-.15,0,milk],[-.105,0,gold],
        [-.09,.012,ebony],[.09,.012,ink],[.105,0,gold],[.15,0,milk],[.18,.055,brass],[.22,.15,bronze]];
      const profile=([x,y],j)=>{
        const [d,k]=facets[j];
        const t=Math.min(1,Math.max(0,4.46-x));
        return [(x+k*(1-t))*s,y+k*t,z+d];
      };
      for (let i=1;i<section.length;i++) for (let j=1;j<facets.length;j++) {
        const a=section[i-1], b=section[i];
        quad(profile(a,j-1),profile(b,j-1),profile(b,j),profile(a,j),facets[j-1][2],facets[j-1][2],facets[j][2],facets[j][2]);
      }
    }
    // Framed, recessed blue panels behind each seating and gallery bay.
    for (const z of [-6.75,-2.25,2.25,6.75]) {
      box(s*4.57,1.79,z,.14,2.02,3.87,brass,brass,bronze);
      box(s*4.49,1.79,z,.068,1.95,3.8,ebony,brass,night);
      box(s*4.44,1.79,z,.06,1.81,3.65,brass,ink,'#193040');
      box(s*4.42,.81,z,.32,.093,3.92,brass,gold,bronze);
    }
  }

  // Brushed metal doors under the wayfinding panels.
  for (const s of sides) {
    box(0,2.05,s*10.03,9.4,4.24,.08,ebony);
    box(0,1.91,s*9.92,4.9,3.82,.14,bronze);
    box(0,1.91,s*9.84,4.8,3.74,.08,night);
    for (const dx of sides) {
      for (let i=0;i<8;i++) box(dx*(2.56+.26*i),1.92,s*9.94,.206,3.82,.112,walnut);
      box(dx*2.28,1.55,s*9.79,.19,3.1,.2,brass);
      box(dx*2.12,1.55,s*9.73,.047,3.1,.105,milk);
      box(dx,1.52,s*9.79,1.97,3.04,.09,'#314553');
      box(dx,1.54,s*9.73,1.79,2.86,.055,'#556b76');
      box(dx,1.92,s*9.68,1.55,1.17,.057,ink);
      box(dx,1.92,s*9.64,1.42,1.07,.041,'#18364c');
      box(dx,2.35,s*9.61,1.38,.036,.02,s>0 ? ice : gold);
      box(dx,.54,s*9.69,1.69,.024,.036,brass);
      box(dx*.19,1.16,s*9.59,.08,.54,.1,bronze);
      box(dx*.19,1.16,s*9.53,.045,.42,.045,gold);
      box(dx*3.15,1.47,s*9.79,.61,.92,.15,night);
      for (let i=0;i<4;i++) box(dx*3.15,1.27+i*.13,s*9.7,.39,.022,.04,i===3 ? ice : brass);
    }
    box(0,3.41,s*9.75,4.45,.6,.1,night);
    box(0,3.08,s*9.69,4.73,.041,.09,gold);
  }

  // Upholstered teal banquettes, fluted on the back with brass feet.
  for (const [x,z] of seats) {
    const s=Math.sign(x);
    box(x,.14,z,.87,.25,3.23,bronze,ink,ebony);
    box(x,.27,z,.98,.036,3.29,brass);
    treatment=linen;
    box(x+s*.411,.82,z,.059,.69,3.24,'#123639','#4e9089','#154143');
    for(let i=-2;i<=2;i++) seatCushion(x,z+i*.651,false,quad);
    for(let j=-10;j<=10;j++) seatCushion(x,z+j*.154,true,quad);
    treatment=0;
    for (const side of sides) {
      box(x,.5,z+side*1.67,1.01,.75,.091,walnut,brass,bronze);
      box(x,.903,z+side*1.67,1.01,.051,.109,gold);
    }
  }
  // Fronds emerge from recessed planters at the four corners.
  for (const [x,z] of gardens) {
    box(x,.32,z,1.02,.64,2.58,'#593124',ink,walnut);
    box(x,.62,z,1.063,.05,2.62,brass);
    box(x,.65,z,.98,.024,2.51,ebony);
    treatment=foliage;
    for (let j=-2;j<=2;j++) cabinPlant(x,.66,z+j*.46,20+x+z+j,11,1.17,.49,quad);
    treatment=0;
  }

  // Both armillaries have the same frame and globe scale. Turned brass
  // spindles run up to the poles, with an engraved dial around the rim.
  for (const {x,z,radius:globe} of globes) {
    lathe(x,z,[[.88,.002,night],[.88,.1,bronze],[.82,.16,milk],[.81,.19,gold],[.77,.2,ink],
      [.65,.25,night],[.62,.67,brass],[.68,.72,gold],[.68,.76,ink],[.56,.81,bronze],
      [.3,.81,brass],[.16,.89,gold],[.07,.89,bronze],[.065,.93,bronze]]);
    const face=x-Math.sign(x)*.65;
    box(face,.45,z,.122,.314,1.012,bronze,brass,brass);
    box(x-Math.sign(x)*.714,.45,z,.009,.278,.982,night);
    for(const y of [.35,.455,.55]) for(const sign of sides)
      box(x-Math.sign(x)*.72,y,z+sign*.465,.006,.014,.014,brass);
    for(const sign of sides) {
      const at=r=>1.8+sign*r;
      lathe(x,z,[[.016,at(globe-.014),brass],[.018,at(globe+.018),bronze],
        [.036,at(globe+.022),gold],[.036,at(globe+.053),bronze],[.016,at(globe+.055),brass],
        [.014,at(.855),bronze],[.046,at(.873),gold],[.033,at(.91),bronze],[0,at(.918),bronze]],20);
    }
    const center=1.8;
    const orbit=(t,r,tilt,yaw)=>{
      const px=r*cos(t),pz=r*sin(t)*cos(tilt);
      return [x+px*cos(yaw)-pz*sin(yaw),center+r*sin(t)*sin(tilt),z+px*sin(yaw)+pz*cos(yaw)];
    };
    treatment=enamel;
    for (const [radius,tilt,yaw,w] of [[.877,PI/2,.72,.033],[.83,PI/2,2.29,.018],[.754,.41,.27,.077]]) {
      const profile=[[0,-.007,bronze],[0,.005,brass],[.004,.009,gold],[w-.006,.009,bronze],
        [w-.003,.008,brass],[w,.004,brass],[w,-.007,bronze],[0,-.007,bronze]];
      const normal=[-sin(yaw)*sin(tilt),-cos(tilt),cos(yaw)*sin(tilt)];
      const mark=(a,dr,d)=>{
        const p=orbit(a,radius+dr,tilt,yaw);
        return p.map((v,i)=>v+d*normal[i]);
      };
      for(let i=0;i<120;i++) {
        const a=i*tau/120,b=a+tau/120;
        const intensity=.77+.26*sin(a+.18)+.19*cos(4*a);
        for(let j=0;j<profile.length-1;j++) {
          const [r,d,c]=profile[j],[u,h]=profile[j+1];
          quad(mark(a,r,d),mark(b,r,d),mark(b,u,h),mark(a,u,h),new Color(c).multiplyScalar(intensity));
        }
        if(w>.05) {
          const len=i%10===0?.052:i%5===0?.039:.022;
          for(const side of [-.0075,.0095]) quad(mark(a,.01,side),mark(a+.006,.01,side),
            mark(a+.006,len,side),mark(a,len,side),ink);
        }
      }
    }
    treatment=0;
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('cabinFinish',new Float32BufferAttribute(treatments,1));
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}
