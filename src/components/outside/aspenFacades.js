// Colour and architectural studies of three published street elevations.
// Coordinates are in metres in the same local frame as the GIS footprints.
function frontage(walls,glass,base,x,z,sign){
  function box(u,y,v,w,h,d,color,target=walls){
    const a=x+u-w/2,b=x+u+w/2,l=base+y,t=l+h,r=z+sign*v,s=r+sign*d;
    target.quad([a,l,s],[b,l,s],[b,t,s],[a,t,s],color);
    target.quad([a,l,r],[b,l,r],[b,t,r],[a,t,r],color);
    for(const i of [a,b])target.quad([i,l,r],[i,t,r],[i,t,s],[i,l,s],color);
    for(const j of [l,t])target.quad([a,j,r],[b,j,r],[b,j,s],[a,j,s],color);
  }
  function window(u,y,v,w,h,trim){
    box(u,y,v,w,h,.095,trim);
    box(u,y+.085,v+.096,w-.17,h-.17,.02,'#ffd6a2',glass);
    box(u,y,v+.12,.054,h,.03,trim);
    box(u,y+h*.58,v+.12,w,.055,.03,trim);
    box(u,y-.07,v,w+.17,.11,.21,trim);
  }
  function chimney(u,y,v,w,h){
    box(u,y,v,w,h,.84,'#874536');
    for(let j=.09;j<h;j+=.095)box(u,y+j,v-.006,w+.014,.009,.862,'#c49278');
    box(u,y+h,v-.08,w+.16,.13,1,'#726056');
  }
  return {box,window,chimney};
}

export const facades={
  10644:{
    paint:'#815236',trim:'#553b29',roof:'#39312d',front:(a,b)=>Math.max(a[1],b[1])<=33.1,
    build(walls,glass,base){
      const {box,window,chimney}=frontage(walls,glass,base,33,33,-1);
      const wood='#70462e';
      for(const [u,v,w] of [[-2.65,2.06,5.78],[3.42,.11,6.5],[-6.2,.22,1.35]]){
        box(u,0,v,w,3.46,.045,wood);
        for(let i=0;i<22;i++)box(u,.09+i*.15,v+.05,w,.132,.032,i%3?'#895b3a':'#966440');
        box(u,3.31,v-.35,w+.35,.23,1.06,'#352c26');
      }
      box(1.67,0,.21,2.96,2.85,.1,'#40291c');
      for(const u of [1.01,2.32]){
        window(u,.22,.32,1.2,2.46,'#66432a');
        for(let i=1;i<7;i++)box(u,.22+i*.34,.49,1.07,.035,.03,'#704831');
      }
      box(1.67,2.82,.15,3.47,.18,2.04,'#37291c');
      box(1.67,2.77,.24,3.26,.05,1.88,'#bc8550');
      box(1.67,-.24,.2,3.51,.26,2.05,'#a49983');
      for(let i=0;i<3;i++)box(1.67,-1,2.24+.36*i,2.87,.81-.16*i,.36,'#ae997a');
      for(const u of [-.32,3.61]){
        box(u,-.64,3,.07,1.36,.07,'#524336');
        box(u,.72,2.92,.22,.23,.22,'#f0ddad');
      }
      chimney(-3.29,2.9,-3.2,1.47,1.8);
    }
  },
  10564:{
    paint:'#476e83',trim:'#f1ebda',roof:'#795a45',front:(a,b)=>Math.min(a[1],b[1])>96,
    build(walls,glass,base){
      const {box,window}=frontage(walls,glass,base,39.6,97.5,1);
      const cream='#fff1db',blue='#42667e';
      box(0,0,0,10,9.42,.2,blue);
      for(let i=0;i<55;i++)box(0,.11+i*.164,.205,10,.017,.014,'#314e63');
      for(const j of [-1,1]){
        box(j*4.88,0,.23,.19,9.37,.14,cream);
        window(j*2.95,4.27,.27,2.26,2.38,cream);
        window(j*2.92,.55,.27,2.82,2.37,cream);
      }
      for(const y of [7.69,8.75,9.32])box(0,y,.21,10.31,.17,.49,cream);
      for(let i=-3;i<=3;i++)box(i*1.53,8.81,.23,.11,.48,.35,cream);
      box(0,0,.25,1.56,2.87,.14,cream);
      window(0,.46,.4,1.28,2.28,cream);
      box(0,-.33,0,10.68,.35,2.35,'#89674d');
      for(const x of [-4.91,-1.6,1.6,4.91])box(x,0,2.01,.19,3.23,.18,cream);
      box(0,3.19,0,10.94,.44,2.44,cream);
      box(0,3.63,0,10.98,.22,2.48,'#344c57');
    }
  },
  10455:{
    paint:'#b87143',trim:'#234539',roof:'#474549',front:(a,b)=>Math.min(a[1],b[1])>86.9,
    build(walls,glass,base){
      const {box,window,chimney}=frontage(walls,glass,base,204.8,87.41,1);
      const green='#194438',gold='#dda261';
      for(let i=0;i<49;i++)box(0,i*.136,1.17,10.1,.128,.046,i<24?gold:'#b5764e');
      for(const y of [0,3.24,6.57])box(0,y,1.17,10.45,.23,.4,green);
      for(const u of [-3.88,-1.82,1.04,3.6])for(const y of [.64,3.88])window(u,y,1.27,1.41,2.1,green);
      box(-2,0,1.26,6.52,.26,2,'#674530');
      for(const u of [-5,-2.14,1])for(const y of [0,3.31]){
        box(u,y,3,.15,3.42,.15,green);
        box(u,y+2.87,2.94,.25,.28,.25,gold);
      }
      for(const y of [3.17,6.4])box(-2,y,1.24,6.51,.29,2.11,green);
      for(let j=0;j<32;j++)box(-4.95+j*.19,3.43,3,.07,.86,.07,gold);
      box(-2,4.26,3,6,.1,.15,green);
      box(-1.81,.27,1.5,1.44,2.64,.14,green);
      window(-1.81,1.28,1.68,1.17,1.36,green);
      for(let i=0;i<4;i++)box(-1.81,-1,3.24+.35*i,2.18,1.12-.16*i,.35,'#6e5037');
      for(const [u,v] of [[-2.62,3.27],[2.86,1.71]]){
        const left=[204.8+u-1.9,base+6.62,87.41+v],right=[left[0]+3.8,left[1],left[2]];
        const peak=[204.8+u,base+8.5,left[2]];
        walls.tri(left,peak,right,gold);
        for(const end of [left,right]){
          walls.quad(end,peak,[peak[0],peak[1],peak[2]-3.4],[end[0],end[1],end[2]-3.4],'#414443');
          walls.quad(end,peak,[peak[0],peak[1]-.18,peak[2]],[end[0],end[1]-.18,end[2]],green);
        }
        window(u,6.78,v,.88,.83,green);
      }
      chimney(1.56,7,-6.3,.89,3.64);
    }
  }
};
