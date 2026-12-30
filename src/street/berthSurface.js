import { CanvasTexture, SRGBColorSpace } from 'three';

export function dockSurface() {
  const canvas=document.createElement('canvas');
  canvas.width=512;
  canvas.height=1024;
  const c=canvas.getContext('2d');
  const graphite='#181b1e', orange='#c37c41', ivory='#dad9ce';
  function rect(x,y,w,h,fill) {
    c.fillStyle=fill;
    c.fillRect(x,y,w,h);
  }
  rect(0,0,512,1024,graphite);
  for(let i=0;i<4;i++) for(let j=0;j<8;j++) {
    const x=4+126*i, y=4+127*j;
    rect(x,y,124,125,'#737c80');
    rect(x+2,y+2,120,121,'#454e56');
    for(let k=0;k<12;k++) {
      const t=y+10+9*k;
      rect(x+8,t,106,6,'#22272b');
      rect(x+8,t+6,106,2,'#939c9e');
      for(let n=0;n<10;n++) rect(x+11+n*11,t,2,8,'#60676b');
    }
    for(const u of [3,117]) for(const v of [3,118]) rect(x+u,y+v,4,4,graphite);
  }
  for (const s of [-1,1]) {
    const x=s<0?22:460;
    rect(x,0,29,1024,graphite);
    rect(x+5,0,7,1024,orange);
    for(let i=0;i<64;i++) rect(x+14,3+16*i,11,7,'#a5a9a7');
    rect(179+s*64,12,5,990,ivory);
    for(let i=0;i<5;i++) {
      c.save();
      c.translate(182+s*20,174+124*i);
      c.rotate(s*.5);
      rect(-25,-6,50,12,ivory);
      c.restore();
    }
    for (let i=0;i<6;i++) {
      const y=76+168*i;
      const shade=c.createRadialGradient(x,y,0,x,y,129);
      shade.addColorStop(0,i%2?'#cff5ff94':'#ffcd7a80');
      shade.addColorStop(1,'transparent');
      rect(x-129,y-129,258,258,shade);
    }
  }
  rect(124,754,116,119,'#2b3032');
  c.font='bold 88px Arial, sans-serif';
  c.fillStyle=ivory;
  c.textAlign='center';
  c.fillText('19',182,844);
  const shadow=c.createLinearGradient(0,0,0,181);
  shadow.addColorStop(0,'#090d10c9');
  shadow.addColorStop(1,'transparent');
  rect(0,0,512,181,shadow);
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
