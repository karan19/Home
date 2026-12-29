import {CanvasTexture, SRGBColorSpace} from 'three';
import {bakery} from './bakery.js';

export function paint(kind) {
  const canvas=document.createElement('canvas');
  const w=canvas.width=1024,h=canvas.height=kind==='brand'?384:kind==='window'?1600:1024;
  const c=canvas.getContext('2d');
  let seed=19;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  function rect(x,y,a,b,color){c.fillStyle=color;c.fillRect(x,y,a,b)}
  function label(s,y,font,x=512,col='#ffedc3',align='center'){
    c.textAlign=align;c.fillStyle=col;c.font=font;c.fillText(s,x,y);
  }
  if(kind==='album'){
    rect(0,0,w,h,'#ffe7b9');
    c.fillStyle='#c65a34';
    c.beginPath();c.arc(524,422,312,0,Math.PI*2);c.fill();
    for(let i=0;i<3;i++){
      c.fillStyle=['#ecae53','#347167','#163e37'][i];
      c.beginPath();c.moveTo(0,900);
      for(let x=0;x<=1024;x+=2)c.lineTo(x,490+i*80+100*Math.sin(i*3+x*.005));
      c.lineTo(1024,900);c.fill();
    }
    label('S O U N D S    O F    1 9',982,'bold 47px Helvetica',512,'#163e37');
  }else if(kind==='brand'){
    label('Chapter 19',228,'italic 204px Georgia');
    label('C O F F E E     H O U S E',329,'bold 38px Helvetica');
    for(const x of [126,777])rect(x,313,121,4,'#ffce85');
  }else if(kind==='menu'||kind==='bake'){
    rect(0,0,w,h,'#142f2b');
    c.strokeStyle='#deaf68';c.lineWidth=6;c.strokeRect(27,27,970,970);
    const brew=kind==='menu';
    label(brew?'Coffee':'Bakery',193,'italic 145px Georgia');
    rect(90,246,844,3,'#deaf68');
    const rows=brew?[['Espresso',3],['Flat white',4],['Cappuccino',4],['Filter coffee',5],['Cold brew',5]]
      :bakery.map(({label,price})=>[label,price]);
    rows.forEach(([s,price],i)=>{
      const y=brew?398+i*127:361+i*111;
      label(s,y,brew?'70px Georgia':'61px Georgia',97,'#fff0d1','left');
      label(price+'.00',y,'60px Georgia',917,'#ffd589','right');
    });
  }else if(kind==='tile'){
    rect(0,0,w,h,'#163d32');
    for(let i=0;i<32;i++)for(let j=0;j<16;j++){
      const x=i*32,y=j*64;
      rect(x,y,30,62,'hsl('+ (156+rand()*13)+' 37% '+(18+rand()*13)+'%)');
      rect(x,y,30,2,'#ffffff26');rect(x,y,2,62,'#ffffff10');
    }
  }else if(kind==='floor'){
    rect(0,0,w,h,'#836849');
    for(let i=0;i<24;i++)for(let j=-1;j<6;j++){
      const x=(j+(i%3)/3)*w/6,y=i*h/24;
      rect(x,y,170,42,'hsl(31 42% '+(55+rand()*10)+'%)');
      for(let k=0;k<80;k++)rect(x+rand()*100,y+rand()*41,rand()*68,rand()*1.4,'#51260616');
    }
  }else if(kind==='window'){
    const grad=c.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'#6a919c');grad.addColorStop(.52,'#ffdbac');grad.addColorStop(1,'#889587');
    rect(0,0,w,h,grad);
    for(let i=0;i<3;i++)for(let x=0;x<w;){
      const a=80+rand()*220,y=430+i*290+rand()*400;
      rect(x,y,a,h,['#8c9c94','#596e6a','#374f50'][i]);
      for(let u=x+14;u<x+a-26;u+=36)for(let v=y+25;v<h;v+=62)
        rect(u,v,18,34,rand()<.23?'#ffdb96':'#122c322b');
      x+=a;
    }
    for(let i=0;i<2600;i++)rect(rand()*w,rand()*h,1.6,rand()*26,'#ffffff38');
  }else if(kind==='rug'){
    rect(0,0,w,h,'#a34629');
    for(let a=14;a<100;a+=16){c.strokeStyle=a%3?'#e2ac6a':'#4b3830';c.lineWidth=7;c.strokeRect(a,a,w-a*2,h-a*2)}
    for(let x=143;x<938;x+=92)for(let y=143;y<938;y+=92){
      c.save();c.translate(x,y);c.rotate(Math.PI/4);
      rect(-22,-22,44,44,'#f4bc72');rect(-13,-13,26,26,'#67281c');c.restore();
    }
  }
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;map.anisotropy=8;
  return map;
}
