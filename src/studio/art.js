import {CanvasTexture,SRGBColorSpace} from 'three';

export function draw(kind){
  const canvas=document.createElement('canvas');
  const w=canvas.width=kind==='drinks'?480:kind==='city'?3072:1200;
  const h=canvas.height=kind==='drinks'?1100:kind==="servers"?2860:kind==='logo'?300:880;
  const ctx=canvas.getContext('2d');
  let seed=3167;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  function rect(x,y,width,height,paint){ctx.fillStyle=paint;ctx.fillRect(x,y,width,height)}
  function text(label,x,y,size,color='#f9f5eb'){
    ctx.font='bold '+size+'px Helvetica, sans-serif';
    ctx.fillStyle=color;ctx.fillText(label,x,y);
  }
  if(kind==='desktop'||kind==='boot'){
    const dark='#142527',light='#e2efda';
    rect(0,0,w,h,kind==='boot'?dark:'#88a69a');
    if(kind==='boot'){
      rect(470,256,260,316,light);
      rect(492,280,216,170,dark);
      text('•  •',550,365,62,light);
      rect(562,404,74,10,light);
      rect(599,498,95,13,dark);
    }else{
      rect(0,0,w,85,light);
      text('◆    File    Edit    View    Special',39,61,55,dark);
      rect(154,205,883,489,dark);
      rect(162,213,852,450,light);
      rect(162,302,852,7,dark);
      text('Finder',500,281,58,dark);
      text('Projects',302,502,123,dark);
    }
  }
  const orange='#ff6634',teal='#153f40';
  if(kind==='drinks'){
    rect(0,0,w,h,'#182c2d');
    const colors=['#85bcc9','#fab357','#e4694a','#77a680','#eacd99','#809acf'];
    for(let row=0;row<5;row++){
      const y=220*row;
      rect(0,y,w,5,'#f9edd0');
      rect(0,y+186,w,25,'#455458');
      for(let col=0;col<7;col++){
        const x=col*68+9;
        const fill=ctx.createLinearGradient(x,0,x+51,0);
        fill.addColorStop(0,'#293438');
        fill.addColorStop(.22,colors[(row*2+Math.floor(col/3))%6]);
        fill.addColorStop(.9,colors[(row*2+Math.floor(col/3))%6]);
        fill.addColorStop(1,'#283434');
        rect(x+11,y+40,29,38,fill);
        rect(x+11,y+36,29,13,'#c4d6d8');
        ctx.beginPath();ctx.roundRect(x,y+67,51,118,13);ctx.fillStyle=fill;ctx.fill();
        rect(x+8,y+74,4,94,'#ffffff55');
        // A pair of foil bands wraps the label without repeating the logo.
        rect(x+1,y+107,49,5,'#ffffffbd');
        rect(x+1,y+116,49,2,'#ffffff95');
        rect(x+9,y+194,33,9,'#e9e5d8');
      }
    }
  }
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
  }else if(kind==='servers'){
    for(let i=0;i<13;i++){
      const y=i*h/13;
      ctx.save();ctx.translate(0,y);ctx.scale(1,3.5);ctx.translate(0,-y);rect(12,y+8,1176,47,i%4?'#36434b':'#68747a');
      for(let j=0;j<8;j++){
        const x=65+j*106;
        rect(x,y+9,98,44,'#121b21');
        for(let k=0;k<6;k++)rect(x+8+k*12,y+14,5,24,'#364147');
        rect(x+81,y+15,7,7,(j+i)%4?'#5cd7ab':'#ffb559');
      }
      rect(950,y+12,163,38,'#111d21');
      rect(970,y+27,18,8,'#63ffda');
      for(const x of [19,1141])rect(x,y+10,40,42,'#aeb9b7');
      ctx.restore();
    }
  }else if(kind==='architecture'){
    rect(0,0,w,h,'#fffef8');
    text('Event pipeline',72,116,60,teal);
    rect(72,150,175,9,orange);
    ctx.lineWidth=6;ctx.strokeStyle=teal;
    ['Client','API','Queue','Worker'].forEach((label,i)=>{
      const x=65+i*292;
      ctx.strokeRect(x,295,187,139);
      text(label,x+21,378,39,teal);
      if(i<3)text('→',x+207,380,62,teal);
    });
    text('↓',1012,521,72,teal);
    ctx.strokeRect(941,550,187,120);
    text('Store',978,624,39,teal);
    ['Retry policy','Batch size','Metrics'].forEach((s,i)=>{
      ctx.save();ctx.translate(86+i*244,558);ctx.rotate(i===1?.048:-.06);
      rect(0,0,206,187,['#ffda76','#99dacc','#ffa47e'][i]);
      text(s,16,65,27,teal);
      rect(17,96,141,5,teal);rect(17,117,96,5,teal);
      ctx.restore();
    });
  }else if(kind==='board'){
    rect(0,0,w,h,'#fcfaf1');text('Sprint board',62,106,63,teal);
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
    text('Engineering',75,136,58);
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
    text('SPECTRUM',85,802,52,teal);
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;map.anisotropy=8;
  return map;
}
