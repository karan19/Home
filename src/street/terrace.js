import { eaves, floors, front, partitions } from './beachPlan.js';

const brass='#ac885c', oak='#946748', gunmetal='#3a4341', ash='#b28257';
const stone=['#c7ba9f','#d8cbb4','#d1c5ae','#d3c7b3'];
const [ground,suite]=floors;
export const railPitch=1.308, railZ=-1.158, sideLength=3.53;
const shades=['#af8056','#a67650','#946646','#966a49','#a27350'];

// The slider tracks are continuous across the threshold, but stay flush
// with the deck. Each leaf has an offset pull with an open finger space.
function sliders({box,rod},i) {
  const y=floors[i];
  for(const [x,z,w,d] of partitions[i]) {
    if(d>=.1) continue;
    const handle=x-Math.sign(x)*(w*.5-.113);
    box(x,y+2.807,z,w+.14,.111,.194,gunmetal);
    box(x,y+2.737,z-.084,w+.067,.026,.031,brass);
    box(x,y+.013,z,w+.062,.026,.152,gunmetal);
    for(const s of [-1,1]) {
      box(x,y+.029,z+s*.054,w+.058,.016,.01,brass);
      box(x+s*(w/2-.039),y+1.395,z-.044,.016,2.705,.012,brass);
      for(const h of [1.014,1.286]) {
        rod(handle,y+h,z+s*.061,.012,.086,brass,0,Math.PI/2);
        rod(handle,y+h,z+s*.027,.027,.013,gunmetal,0,Math.PI/2);
      }
      rod(handle,y+1.15,z+s*.106,.014,.361,brass);
    }
    box(x,y+2.761,z+.165,w,.036,.036,gunmetal);
  }
  if(!i) {
    for (const z of [.751,.866]) box(1.045,y+.005,z,3.901,.009,.013,brass);
    box(1.045,y+2.776,.811,3.921,.062,.138,gunmetal);
  }
}

// Cantilever over the terrace chair. The only front support lands on
// the existing corner post. Leave the full sky above the telescope.
function sunshade({box,rod,glow,night}) {
  const top=eaves-.113;
  box(5.226,(suite+top)/2,-1.026,.129,top-suite,.129,oak);
  for(const z of [-1.036,1.165]) {
    box(3.768,top-.021,z,3.267,.138,.098,oak);
    box(3.768,top-.095,z,3.276,.023,.09,gunmetal);
    for(const x of [2.271,5.226]) {
      box(x,top-.023,z-.06,.111,.129,.035,gunmetal);
      for(const h of [-.06,.014]) rod(x,top+h,z-.084,.012,.02,brass,0,Math.PI/2);
    }
  }
  for(const x of [2.271,5.226]) {
    box(x,top, .631,.111,.183,3.564,oak);
    box(x,top+.103,.631,.122,.023,3.568,gunmetal);
  }
  for(let i=0;i<22;i++)
    box(2.367+i*.132,top+.056,.201,.048,.147,2.853,shades[i%5],0,0,.27);
  for(const x of [3.337,4.74]) {
    box(x,top-.111,1.165,.486,.023,.064,gunmetal);
    glow(x,top-.123,1.165,.445,.008,.042,night?'#ffdea8':ash);
  }
}

export function terraceFinish(parts) {
  const {box,rod,glow,night}=parts;
  sunshade(parts);
  for(const [i,y] of floors.entries()) {
    sliders(parts,i);
    // Dry-laid edge stones over a recessed dark drip. The reveal breaks
    // up the slab without changing its upper surface or the stair rise.
    box(0,y-.143,front-.102,10.918,.2,.024,gunmetal);
    for(let j=0;j<11;j++) {
      box((j-5)*.992,y-.143,front-.123,.985,.177,.037,i?stone[(j*5)%4]:'#65655e');
    }
    box(0,y-.263,front-.093,10.947,.023,.052,gunmetal);
    box(0,y-.236,front-.127,10.931,.013,.031,i?brass:'#464842');
  }

  // Front and side panels sit on a continuous weatherproof shoe.
  box(0,suite+.041,railZ,10.495,.082,.068,gunmetal);
  box(0,suite+.952,railZ,10.478,.019,.044,brass);
  const clamp=(x,z,side)=>{
    for(const y of [.215,.796]) {
      box(x,suite+y,z,side?.041:.14,.041,side?.14:.041,gunmetal);
      for(const s of [-1,1]) {
        const offset=.048*s;
        rod(side?x+s*.004:x+offset,suite+y,side?z+offset:z,.014,.053,brass,0,side?0:Math.PI/2,side?Math.PI/2:0);
      }
    }
  };
  for(let j=-4;j<=4;j++) {
    const x=j*railPitch;
    clamp(x,railZ,false);
    rod(x,suite+.082,railZ,.038,.042,brass);
  }
  for(const s of [-1,1]) {
    const x=s*5.24;
    box(x,suite+.041,.58,.07,.082,sideLength,gunmetal);
    for(const z of [.58-sideLength/6,.58+sideLength/6]) {
      rod(x,suite+.483,z,.017,.969,gunmetal);
      clamp(x,z,true);
    }
    // Return the exterior screen onto the face of the corner columns.
    for(let i=0;i<4;i++)
      box(s*(5.183+i*.045),ground+1.392,-1.099,.033,2.772,.063,shades[i]);
    for(const y of [.087,2.703]) box(s*5.25,ground+y,-1.044,.212,.055,.181,gunmetal);
    box(s*5.25,ground+1.77,-1.158,.097,.418,.072,gunmetal);
    for(const y of [1.565,1.976]) box(s*5.25,ground+y,-1.161,.108,.034,.091,brass);
    glow(s*5.25,ground+1.77,-1.197,.057,.31,.019,night?'#ffe4b0':'#c8b791');
  }

  // A cedar soffit, with recessed fittings between the boards.
  for(let j=0;j<14;j++)
    box(0,suite-.293,-1.136+j*.137,10.373,.011,.132,shades[j%5]);
  box(0,suite-.3,front+.056,10.308,.016,.099,gunmetal);
  // Close the variable-depth reveal beneath the mono-pitch roof.
  box(.84,eaves-.141,2.442,8.71,.217,.148,oak);
  box(.84,eaves-.211,2.36,8.7,.042,.036,gunmetal);
  for(const s of [-1,1]) {
    box(s*5.258,eaves-.161,5.032,.191,.159,5.351,oak,0,.052);
    box(s*5.258,suite+2.873,4.17,.18,.233,3.483,oak);
  }
}
