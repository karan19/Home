import {CanvasTexture,SRGBColorSpace} from 'three';

export function draw(kind){
  const canvas=document.createElement('canvas');
  const w=canvas.width=kind==='city'?3072:1200;
  const h=canvas.height=kind==='logo'?300:880;
  const ctx=canvas.getContext('2d');
  let seed=3167;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  function rect(x,y,width,height,paint){ctx.fillStyle=paint;ctx.fillRect(x,y,width,height)}
  function text(label,x,y,size,color='#f9f5eb'){
    ctx.font='bold '+size+'px Helvetica, sans-serif';
    ctx.fillStyle=color;ctx.fillText(label,x,y);
  }
  const orange='#ff6634',teal='#153f40';
  if(kind==='city'){
    const sky=ctx.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#8cb2c6');sky.addColorStop(.53,'#fcedd4');sky.addColorStop(1,'#f5cd95');
    rect(0,0,w,h,sky);
    ctx.fillStyle='#fff8d9';ctx.beginPath();ctx.arc(2160,264,87,0,2*Math.PI);ctx.fill();
    for(let i=0;i<4;i++){
      for(let x=-24;x<w;){
        const width=45+rand()*68+i*24,y=235+rand()*282+i*116;
        rect(x,y,width,h,['#c2c9c7','#a7b7ba','#8097a0','#546f7c'][i]);
        rect(x,y,width*.29,h,'#f8d8b355');
        if(rand()>.6)rect(x+width*.5,y-40,3,40,'#69787d88');
        for(let u=x+7;u<x+width-8;u+=11+3*i)for(let v=y+11;v<h;v+=15+4*i)
          rect(u,v,6+i*2,8+i*2,rand()<.21?'#ffebbaaa':'#20405a33');
        x+=width+rand()*21;
      }
    }
  }else if(kind==='logo'){
    for(let i=0;i<3;i++){
      ctx.save();ctx.translate(86+i*65,56);ctx.transform(1,0,-.36,1,0,0);
      rect(0,0,47,186,orange);ctx.restore();
    }
    text('Studio 19',325,231,194);
  }else if(kind==='board'){
    rect(0,0,w,h,'#fcfaf1');text('Sprint  19',62,106,63,teal);
    ['BACKLOG','BUILD','REVIEW','SHIPPED'].forEach((s,i)=>{
      const x=65+i*280;
      text(s,x,205,29,teal);rect(x,231,236,4,'#829799');
      for(let j=0;j<[3,2,1,3][i];j++){
        const y=258+182*j;
        rect(x,y,221,157,['#ffb080','#ffda6f','#96c9ba','#b9cce8'][(i+j)%4]);
        for(let t=0;t<3;t++)rect(x+20,y+26+22*t,75+90*rand(),6,'#35484288');
        rect(x+20,y+117,38,19,teal);
      }
    });
  }else if(kind==='screen'){
    rect(0,0,w,h,'#102a2d');
    text('Studio 19',75,136,58);
    text('Release review',75,347,115);
    for(let i=0;i<24;i++){
      const n=50+i*12+rand()*95;
      rect(76+44*i,783-n,34,n,i>16?orange:'#67b5a3');
    }
  }else if(kind==='print'){
    rect(0,0,w,h,'#fbefcf');
    for(let i=0;i<10;i++){
      ctx.lineWidth=35;ctx.strokeStyle=i<5?orange:teal;
      ctx.beginPath();ctx.arc(600,600,533-i*49,Math.PI,Math.PI*2);ctx.stroke();
    }
    text('STUDIO   /   19',85,802,52,teal);
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;map.anisotropy=8;
  return map;
}
