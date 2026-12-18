import {ShapeUtils,Vector2} from 'three';
import hotels from '../../config/clearwaterHotels.json' with {type:'json'};

const white='#fffaf0',turquoise='#85c7cf';
const glass=['#326276','#43778e','#417186','#2f5367','#6594a4'];
const coral='Hyatt Regency',grand='Wyndham Grand',sands='Opal Sands Resort',hilton='Hilton Clearwater Beach';

export function hotel(g,name){
  if(!Object.hasOwn(hotels,name))return false;
  const pink=name===coral,modern=name===grand||name===sands;
  const wall=pink?'#ff9883':name===hilton?'#f4f0df':modern?'#f1f6fa':'#f6dfbe';
  const {layers}=hotels[name];
  for(const {base,top,outlines} of layers){
    const crown=base>=45||base>0&&top-base<6;
    const floors=Math.max(1,Math.round((top-base)/3.35)),rise=(top-base)/floors;
    for(const p of outlines){
      const plan=p.map(v=>new Vector2(...v));
      const dir=ShapeUtils.isClockWise(plan)?1:-1;
      for(const face of ShapeUtils.triangulateShape(plan,[])){
        g.tri(...face.map(i=>[p[i][0],top,p[i][1]]),pink?'#eab39a':'#dce0de');
      }
      p.forEach(([x,z],i)=>{
        const [u,v]=p[(i+1)%p.length],dx=u-x,dz=v-z,len=Math.hypot(dx,dz);
        if(len<.01)return;
        const at=(t,y,o)=>[x+(t*dx-o*dir*dz)/len,y,z+(t*dz+o*dir*dx)/len];
        const panel=(a,b,y,h,d,c)=>g.quad(at(a,y,d),at(b,y,d),at(b,h,d),at(a,h,d),c);
        const lip=(y,d,h,c)=>{
          g.quad(at(0,y,0),at(len,y,0),at(len,y,d),at(0,y,d),c);
          panel(0,len,y-h,y,d,c);
          g.quad(at(0,y-h,0),at(len,y-h,0),at(len,y-h,d),at(0,y-h,d),'#abb1ae');
        };
        const side=name===hilton&&Math.abs(dx)>.8*len&&base>0;
        panel(0,len,base||-.4,top,0,side?'#1673b7':wall);
        lip(top,.48,.28,white);
        if(crown||len<3||side)return;
        const front=pink&&!base&&len>85&&z>-60;
        const columns=Math.max(1,Math.round(len/(pink?4.25:3.85))),bay=len/columns;
        for(let f=0;f<floors;f++){
          const y=base+f*rise;
          const balcony=(base||f>=2)&&len>4.4&&(!pink||base||front);
          const frame=pink ? .59 : modern ? .17 : .36;
          if(balcony){
            const d=name===sands?1.65:1.17;
            lip(y,d,.21,white);
            panel(0,len,y+.02,y+.94,d-.05,pink?'#8d746d':modern?turquoise:'#9baeb6');
            panel(0,len,y+.94,y+1.02,d,white);
            for(let j=0;j<=columns;j++){
              const t=j*bay;
              if(pink&&front&&f>1){
                for(let r=1;r<12&&j<columns;r++){
                  const s=t+bay*r/12;
                  panel(s-.025,s+.025,y,y+.98,d+.015,white);
                }
              }
              if(j%3===0||pink)g.quad(at(t,y,0),at(t,y,d),at(t,y+rise,d),at(t,y+rise,0),pink?'#c26d5d':'#b3c2cc');
              panel(t-.065,t+.065,y,y+(pink?rise:1),d+.01,pink?wall:white);
            }
          }
          for(let j=0;j<columns;j++){
            const a=j*bay+frame,b=(j+1)*bay-frame,m=(a+b)/2;
            const bottom=y+(balcony?.09:f?.65:.05),lintel=y+rise-.32;
            const shade=glass[(i+f*7+j*13)%glass.length];
            panel(a,b,bottom,lintel,.045,shade);
            panel(a,b,lintel-.32,lintel,.06,'#284253');
            panel(m-.046,m+.046,bottom,lintel,.085,white);
            if(pink&&balcony&&f===floors-1){
              for(let k=0;k<10;k++){
                const arch=t=>at(m+Math.cos(t)*bay/2,lintel-.72+.72*Math.sin(t),1.2);
                const r=k*Math.PI/10,s=(k+1)*Math.PI/10;
                g.quad(arch(r),arch(s),at(m+Math.cos(s)*bay/2,y+rise,1.2),at(m+Math.cos(r)*bay/2,y+rise,1.2),wall);
              }
            }
          }
        }
        if(front){
          for(let k=0;k<columns*8;k++){
            const a=k*bay/8,b=a+bay/8,c=['#0a496f','#139abb','#e1f4ef','#137599'][k%4];
            g.quad(at(a,7.35,.12),at(b,7.35,.12),at(b,5.75,3),at(a,5.75,3),c);
            panel(a,b,5.47,5.75,3,c);
          }
          for(let k=0;k<=columns;k+=2){
            const t=k*bay;
            g.beam(at(t,-.25,2.5),at(t,5.8,2.5),.32,wall);
            for(const y of [.65,5])g.beam(at(t,y,2.5),at(t,y+.32,2.5),.44,white);
          }
        }
        if(name===grand&&base>0&&top<25&&len>35&&Math.abs(dx)>35){
          for(const start of [0,len*.68]){
            for(let t=start;t<start+len*.32;t+=.35)panel(t,t+.13,base+.4,top-1,1.34,'#a38258');
          }
        }
      });
    }
  }
  if(name===grand){
    g.box(-45,4.5,-104,24,.5,14,white);
    for(const x of [-55,-35])g.box(x,-.25,-98,1,4.8,1,'#795039');
  }
  if(name===sands){
    g.box(506,4.9,31,13,.7,10,white);
    for(const z of [28,34])g.box(500,-.25,z,.85,5.2,.85,'#414b54');
  }
  return true;
}
