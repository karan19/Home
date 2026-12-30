// Eight exhibition panels for the arrivals hall, drawn in one pass.
// Project the Earth composites and the two lunar maps used by the game
// onto spheres under studio lighting. Illumination is illustrative.
import sharp from 'sharp';
const path='public/surfaces/';
const {sin,cos,PI,sqrt,atan2,asin,exp,min,max,floor,pow}=Math;
const clamp=(n,hi=1)=>min(hi,max(0,n));
async function field(name) {
  const {data,info:{width:w,height:h}}=await sharp(path+name+'.webp')
    .removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
  return (u,v,c=0)=>{
    const x=(u+2)*w-.5,y=clamp(v*h-.5,h-1.001);
    const a=x-floor(x),b=y-floor(y),j=floor(y);
    const l=(j*w+floor(x)%w)*3+c,r=(j*w+(floor(x)+1)%w)*3+c;
    return (1-b)*((1-a)*data[l]+a*data[r])+b*((1-a)*data[l+3*w]+a*data[r+3*w]);
  };
}
const [earth,lights,moon,bump]=await Promise.all(['earth','lights','lroc','lola'].map(field));
const studies=[
  ['North Pacific',-145,27,.41,532,204,170],
  ['City lights',17,36,2.32,535,330,327],
  ['Cloud cover',-33,-9,-.35,407,958,824],
  ['Day and night',65,25,1.25,520,229,221],
  ['First quarter',0,0,PI/2,517,201,169],
  ['Lunar seas',-11,14,.32,579,318,303],
  ['The far side',180,0,-.53,519,187,172],
  ['Crater rims',-27,-44,-1.26,683,680,650],
];
const w=768,h=384,width=w*4,height=h*2,raw=Buffer.alloc(width*height*3);
let seed=271;
const random=()=>((seed=seed*16807%2147483647)/2147483647);
const labels=[];
for(const [i,[title,lon,latitude,phase,cx,cy,r]] of studies.entries()) {
  const lunar=i>=4,left=(i%4)*w,top=floor(i/4)*h,tilt=latitude*PI/180;
  const ca=cos(phase),sa=sin(phase),ct=cos(tilt),st=sin(tilt);
  for(let row=0;row<h;row++) for(let col=0;col<w;col++) {
    const x=(col+.5-cx)/r,y=(cy-row-.5)/r,rr=x*x+y*y;
    const brightness=random()>.9996?52+70*random():0;
    const rim=lunar?0:exp(-max(0,sqrt(rr)-1)*151);
    const white=.57+.43*clamp(x*sa);
    let red=3+brightness+rim*68*white,green=7+brightness+rim*139*white,blue=13+brightness+rim*233*white;
    if(rr<1) {
      const z=sqrt(1-rr);
      const ny=y*ct+z*st,nz=z*ct-y*st;
      const azimuth=atan2(x,nz);
      const u=.5+lon/360+azimuth/(2*PI),v=.5-asin(ny)/PI;
      const dot=sa*x+ca*z;
      if(lunar) {
        const dx=(bump(u,v)-128)/181,dy=(bump(u,v,1)-128)/181;
        const sx=sa*cos(azimuth)-ca*ct*sin(azimuth);
        const sy=(ca*st-ny*dot)/max(.02,sqrt(1-ny*ny));
        const direct=clamp(dot+sx*dx+sy*dy)*clamp(17*dot+.51);
        const land=moon(u,v,0)*.35+moon(u,v,1)*.65;
        const sun=pow(.55*direct+.81*direct/(direct+z+.1),.46);
        const shade=(1.19*land-19)*(.064+sun)*clamp(.53+bump(u,v,2)/380,1.15);
        red=shade*1.05+3; green=shade+4; blue=shade*.956+7;
      } else {
        const day=clamp(dot*6+.5),lit=(.43+.60*sqrt(clamp(dot)))*day;
        const city=clamp(lights(u,v)/201)*(1-day);
        const haze=(.13+.87*day)*(.20*pow(1-z,2)+.8*pow(1-z,7));
        red=earth(u,v,0)*(lit+.034)+city*280+58*haze+3;
        green=earth(u,v,1)*(lit+.045)+city*211+125*haze+6;
        blue=earth(u,v,2)*(lit+.073)+city*118+186*haze+10;
      }
    }
    const offset=((row+top)*width+left+col)*3;
    const wash=(1-.57*exp(-col*col/102000-row*row/24800))*(.98+.02*random());
    raw[offset]=clamp(Math.round(red*wash),255);
    raw[offset+1]=clamp(Math.round(green*wash),255);
    raw[offset+2]=clamp(Math.round(blue*wash),255);
  }
  const label=`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
    <path d="M38 49H77" stroke="#e7b67b" stroke-width="3"/>
    <text x="91" y="54" font-family="Arial, sans-serif" font-weight="bold" font-size="16" letter-spacing="3" fill="#e4be88">${lunar?'MOON':'EARTH'}  /  0${1+i%4}</text>
    <text x="36" y="104" font-family="Georgia, serif" font-size="39" fill="#fffaef">${title}</text>
  </svg>`;
  labels.push({input:Buffer.from(label),left,top});
}
const result=await sharp(raw,{raw:{width,height,channels:3}}).composite(labels)
  .webp({quality:91,smartSubsample:true}).toFile(path+'gallery.webp');
console.log('Meridian gallery, '+result.size+' bytes');
