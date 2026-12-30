// Orthographic phase studies for the two houses. Render directly from
// the game's LROC albedo and LOLA relief maps, with a fixed library of
// directional lights, so the ground scene never loads the orbital atlas.
import sharp from 'sharp';
const path='public/surfaces/';
async function field(name) {
  const {data,info:{width,height}}=await sharp(path+name+'.webp')
    .removeAlpha().raw().toBuffer({resolveWithObject:true});
  return (u,v,c=0)=>data[3*(Math.floor(u*width)+Math.floor(v*height)*width)+c];
}
const [moon,bump,earth]=await Promise.all(['lroc','lola','earth'].map(field));
let seed=29;
const random=()=>((seed=seed*16807%2147483647)/2147483647);
const clamp=x=>Math.min(255,Math.max(0,Math.round(x)));
function plate({name,w,h,discs}) {
  const pixels=Buffer.alloc(w*h*3);
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
    const fleck=random()>.9992 ? 62+85*random():0;
    const grain=(random()-.5)*9+fleck;
    const light=1-.4*((i/w-.5)**2+(j/h-.52)**2);
    let rgb=[20*light+grain,39*light+grain,46*light+grain];
    for(const [center,r,phase,body] of discs) {
      const x=(i+.5-center)/r,y=(h/2-j-.5)/r,d=x*x+y*y;
      if(d>1) {
        const orbit=Math.sqrt(d)*r-r;
        if (Math.abs(orbit-12)<.93 || (Math.abs(orbit-16)<.55 && y>0)) rgb=[177,145,93];
        continue;
      }
      const z=Math.sqrt(1-d);
      const v=.5-Math.asin(y)/Math.PI;
      const u=.5+Math.atan2(x,z)/(2*Math.PI);
      const paper=(random()-.5)*8;
      if(body==='earth') {
        const sun=.085+.98*Math.sqrt(Math.max(0,x*Math.sin(phase)+z*Math.cos(phase)));
        rgb=[0,1,2].map(k=>sun*earth((u+.73)%1,v,k)+paper+[15,20,26][k]);
      } else {
        const slope=(bump(u,v)-128)/127;
        const sun=Math.min(1,Math.max(0,(x+.55*slope)*Math.sin(phase)+z*Math.cos(phase)));
        const albedo=moon(u,v);
        const value=(1.23*albedo-21)*(.105+.91*Math.pow(sun,.34));
        rgb=[value*1.04+13+paper,value*.976+14+paper,value*.869+16+paper];
      }
    }
    for(let k=0;k<3;k++) pixels[(j*w+i)*3+k]=clamp(rgb[k]);
  }
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).webp({quality:91}).toFile(path+name+'.webp');
}
await plate({name:'lunar-studies',w:1536,h:768,discs:[[243,175,1.78],[768,269,0],[1293,175,-1.78]]});
await plate({name:'home-orbit',w:448,h:576,discs:[[224,166,.58,'earth']]});
await plate({name:'lunar-orbit',w:448,h:576,discs:[[224,166,-.69]]});
