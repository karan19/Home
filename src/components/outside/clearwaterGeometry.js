import {hotel} from './clearwaterHotels.js';
import {BufferGeometry,Color,Float32BufferAttribute,ShapeUtils,Vector2,Vector3} from 'three';
import {blocks,shore,walkZ,gulfview,pierX,deck,towers} from '../../utils/clearwater.js';
import {seeded} from './streets.js';

export function batch(){
  const positions=[],colors=[],c=new Color();
  function tri(a,b,d,color){
    positions.push(...a,...b,...d);
    c.set(color);
    for(let i=0;i<3;i++)colors.push(c.r,c.g,c.b);
  }
  function quad(a,b,c,d,color){tri(a,b,c,color);tri(c,d,a,color);}
  function box(x,y,z,w,h,d,color){
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*w/2,y,z+j*d/2]);
    const tops=corners.map(([u,v,t])=>[u,v+h,t]);
    quad(...tops,color);quad(...corners,color);
    corners.forEach((a,i)=>quad(a,corners[(i+1)%4],tops[(i+1)%4],tops[i],color));
  }
  function beam(p,q,r,color,end=r){
    const a=new Vector3(...p),b=new Vector3(...q),v=b.clone().sub(a).normalize();
    const u=new Vector3(0,1,0);
    if(Math.abs(v.y)>.98)u.set(1,0,0);
    u.cross(v).normalize();
    const n=u.clone().cross(v);
    const point=(base,i,j,s)=>base.clone().addScaledVector(n,i*s).addScaledVector(u,j*s).toArray();
    const ring=[[-1,-1],[-1,1],[1,1],[1,-1]];
    for(let i=0;i<4;i++){
      const l=ring[i],h=ring[(i+1)%4];
      quad(point(a,...l,r),point(b,...l,end),point(b,...h,end),point(a,...h,r),color);
    }
  }
  function finish(){
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();return geo;
  }
  return {tri,quad,box,beam,finish};
}
export function strip(){
  const g=batch(),rng=seeded(87);
  const {box,quad,beam}=g;
  const cream='#ffefda',teal='#177875';
  for(let x=-600;x<620;x+=2){
    const bands=[[-580,-.25,'#a3aa70'],[-50,-.25,'#efe0bd'],[-18,-.25,'#fff1d3'],[-4,-1.79,'#e9d8b7'],[1,-2.34,'#bfae8e'],[29,-6,'#bbac8d']];
    const point=(x,i)=>[x,bands[i][1],i===0?-500:i===1?walkZ(x)-5:shore(x)+bands[i][0]];
    for(let i=0;i<bands.length-1;i++)quad(point(x,i),point(x+2,i),point(x+2,i+1),point(x,i+1),bands[i][2]);
    function ribbon(fn,a,b,y,color){
      quad([x,y,fn(x)+a],[x+2,y,fn(x+2)+a],[x+2,y,fn(x+2)+b],[x,y,fn(x)+b],color);
    }
    if(x>=-134&&x<550){
      ribbon(gulfview,-7,7,-.23,'#cdc4ae');
      ribbon(gulfview,-5,5,-.21,'#55575a');
      for(const d of [-.16,.06])ribbon(gulfview,d,d+.1,-.19,'#ffcf56');
      for(const d of [-4.5,4.5])ribbon(gulfview,d,d+.12,-.19,cream);
    }
    if(x>=-306&&x<490){
      ribbon(walkZ,-5,5,-.205,'#97a86c');
      ribbon(walkZ,-3.9,3.9,-.19,'#b6694b');
      ribbon(walkZ,-3.48,3.48,-.176,x%12?'#e4c59e':cream);
      for(const d of [-3.1,3])ribbon(walkZ,d,d+.1,-.16,'#af6852');
    }
  }
  for(const [name,l,p] of blocks){
    if(p[0][1]>shore(p[0][0]))continue; // Pier structures use the elevated deck below.
    if(hotel(g,name))continue;
    // Beach Walk gift shop. Class 6 median 6.32 m, local grade 1.63 m.
    if(!name&&p.length===8&&Math.hypot(p[0][0]-59.21,p[0][1]+12.35)<.1){
      for(let i=0;i<p.length;i++){
        const [x,z]=p[i],[u,v]=p[(i+1)%p.length];
        quad([x,-.4,z],[u,-.4,v],[u,3.65,v],[x,3.65,z],teal);
        beam([x,-.3,z],[x,3.75,z],.21,cream);
        beam([x,3.55,z],[u,3.55,v],.21,cream);
        g.tri([x,3.75,z],[u,3.75,v],[66,6.3,-14.4],'#cc7553');
      }
      continue;
    }
    const floors=l||(name?2:1+Math.floor(rng()*4));
    const h=floors*3.25+.75,paint=[cream,'#f6dcc1','#f0c592','#ede7da','#e0edea'][Math.floor(rng()*5)];
    const outline=p.map(a=>new Vector2(...a));
    const dir=ShapeUtils.isClockWise(outline)?1:-1;
    for(const face of ShapeUtils.triangulateShape(outline,[]))g.tri(...face.map(i=>[p[i][0],h,p[i][1]]),cream);
    for(let i=0;i<p.length;i++){
      const [x,z]=p[i],[u,v]=p[(i+1)%p.length],dx=u-x,dz=v-z,len=Math.hypot(dx,dz);
      if(len<.03)continue;
      function at(t,y,o){return [x+(t*dx-o*dir*dz)/len,y,z+(t*dz+o*dir*dx)/len];}
      function panel(a,b,y,top,d,color){quad(at(a,y,d),at(b,y,d),at(b,top,d),at(a,top,d),color);}
      panel(0,len,-.4,h,0,paint);
      if(len<2.4)continue;
      const count=Math.ceil(len/4.6),w=len/count;
      for(let f=0;f<floors;f++){
        const y=f*3.25;
        for(let j=0;j<count;j++){
          panel(j*w+.32,(j+1)*w-.32,y+.26,y+2.85,.038,['#356472','#507f8b','#325269'][Math.floor(rng()*3)]);
          panel((j+.5)*w-.038,(j+.5)*w+.038,y+.26,y+2.86,.06,cream);
        }
        if(f&&floors>3){
          quad(at(0,y,0),at(len,y,0),at(len,y,1.04),at(0,y,1.04),cream);
          panel(0,len,y-.18,y+.04,1.04,cream);
          panel(0,len,y+.05,y+.91,1,'#81b5bc');
          panel(0,len,y+.91,y+.99,1,cream);
          for(let j=0;j<=count;j++)panel(j*w-.055,j*w+.055,y,y+3.25,.99,cream);
        }
      }
    }
  }
  for(let z=-54;z<252;z+=2){
    const pt=(z,d,h)=>[pierX(z)+d,deck(z)+h,z];
    quad(pt(z,-4,0),pt(z,4,0),pt(z+2,4,0),pt(z+2,-4,0),z%4?'#b99573':'#b38c69');
    for(const side of [-1,1]){
      const d=side*3.85;
      beam(pt(z,d,-.17),pt(z+2,d,-.17),.18,'#766451');
      beam(pt(z,d,-.2),pt(z,d,1.13),.072,cream);
      for(const y of [.34,.69,1.09])beam(pt(z,d,y),pt(z+2,d,y),.046,cream);
      if(z%6===0)beam(pt(z,d,-8),pt(z,d,0),.24,'#837565');
    }
    if([48,72,132,192,246].includes(z)){
      const x=pierX(z);
      for(const a of [-3.4,3.4])box(x+a,2.3,z,.15,3.6,.15,cream);
      for(const s of [-1,1])quad([x,7,z-3],[x+s*4.6,5.77,z-3],[x+s*4.6,5.77,z+3],[x,7,z+3],teal);
    }
  }
  const kiosk=pierX(132);
  box(kiosk-7,2.05,132,8,.25,18,'#9c836a');
  box(kiosk-7,2.3,132,6,3.5,15,cream);
  box(kiosk-7,5.8,132,7,.36,16,teal);
  box(kiosk-3.95,3.45,132,.1,1.55,12,'#306676');
  for(let z=124;z<142;z+=4)box(kiosk-9,-6,z,.48,8.2,.48,'#8f7968');
  box(pierX(252),2.31,252,38,.26,8,'#af8968');
  for(let i=-18;i<=18;i+=4)box(pierX(252)+i,-6,252,.54,8.4,.54,'#807565');
  // Beach volleyball courts beside the promenade.
  for(const x of [-170,49,298]){
    const z=walkZ(x)+22;
    for(const d of [-4.6,4.6]){
      box(x,-.26,z+d,.13,2.78,.13,'#1d888c');
      box(x,-.219,z+d,18,.016,.075,cream);
    }
    for(let j=0;j<58;j++)box(x,1.17,z-4.56+j*.16,.012,.98,.012,'#53493d');
    for(let j=0;j<7;j++)box(x,1.17+j*.16,z,.015,.015,9.2,'#53493d');
    box(x,2.12,z,.04,.09,9.2,cream);
  }
  for(const [x,z] of towers){
    for(const d of [-1.4,1.4])for(const e of [-1.15,1.15])beam([x+d*1.3,-.3,z+e*1.3],[x+d,1.99,z+e],.095,cream);
    box(x,1.9,z,4.1,.22,3.9,cream);
    box(x,2.12,z,3.2,1.04,2.56,'#28afba');
    box(x,3.16,z,3.27,.96,2.63,'#295267');
    box(x,4.12,z,4.23,.27,3.48,'#e44930');
    box(x,4.39,z,.05,2.13,.05,cream);
    g.tri([x,6.5,z],[x+1.63,6.2,z+.2],[x,5.9,z],'#ed3e26');
    for(const s of [-1,1]){
      box(x,2.59,z+s*1.3,.84,.19,.05,cream);
      box(x,2.27,z+s*1.3,.19,.84,.06,cream);
    }
    for(let j=0;j<8;j++)box(x,-.25+j*.27,z+4.35-j*.32,1.4,.21,.4,cream);
  }
  return g.finish();
}

export function palm(){
  const g=batch(),rng=seeded(104);
  const stem=t=>[.54*t*t,7.3*t,.2*t];
  for(let i=0;i<26;i++)g.beam(stem(i/26),stem((i+1)/26),.18-i*.0025,i%3?'#886349':'#a88361',.16-i*.0025);
  for(let j=0;j<22;j++){
    const a=j*2.4,c=Math.cos(a),s=Math.sin(a),k=j/22;
    const len=3.65-k*1.7+rng()*.6,shade=['#476328','#60822b','#528331','#789936'][j%4];
    const p=(t,d=0,fall=0)=>[.54+len*t*c-s*d,7.3+t*(2+k*2.3)-t*t*(4.6-k*3.5)-fall,.2+len*t*s+c*d];
    for(let i=0;i<18;i++){
      const t=i/18,w=.52*Math.sin(.25+t*2.8)*(.75+.35*rng());
      for(const sign of [-1,1])g.quad(p(t),p(t+.056),p(t+.14,sign*w,.18),p(t+.09,sign*w,.29),shade);
    }
  }
  return g.finish();
}
export function cabana(color){
  const g=batch(),ivory='#fff4da';
  g.box(0,-.28,0,.06,2.64,.06,'#93603a');
  for(let j=0;j<16;j++){
    const p=(a,r,y)=>[r*Math.sin(a*Math.PI/8),y,r*Math.cos(a*Math.PI/8)];
    const tint=j%2?color:ivory;
    g.tri([0,2.5,0],p(j,1.6,1.92),p(j+1,1.6,1.92),tint);
    g.quad(p(j,1.6,1.92),p(j+1,1.6,1.92),p(j+1,1.6,1.77),p(j,1.6,1.77),tint);
  }
  for(const x of [-.74,.74]){
    g.box(x,.06,.5,.73,.1,1.53,color);
    for(const s of [-.36,.36]){
      for(const t of [-.15,1.16])g.box(x+s,-.26,t,.055,.41,.06,ivory);
      g.beam([x+s,.09,-.23],[x+s,.77,-.89],.039,ivory);
    }
    g.quad([x-.36,.1,-.23],[x+.36,.1,-.23],[x+.36,.77,-.89],[x-.36,.77,-.89],color);
  }
  return g.finish();
}
