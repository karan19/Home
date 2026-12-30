import { CanvasTexture, SRGBColorSpace } from 'three';

// A single mipmapped sheet supplies painted aluminium, ceramic insulation,
// folded fabric, equipment bays and the graphite radiator cores. All
// weathering is seeded so the surface stays still between camera cuts.
export function modulePlates() {
  const canvas=document.createElement('canvas'), size=512;
  canvas.width=4*size;
  canvas.height=2*size;
  const c=canvas.getContext('2d');
  let seed=7567;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const pick=tones=>tones[Math.floor(random()*tones.length)];
  const cloud=['#fafaf7','#ececea','#e3e4e1','#f7f6f3','#eae8e2','#dedfdd'];
  const edge='#656769', seam='#34373b';
  function rect(x,y,w,h,tone) {
    c.fillStyle=tone;
    c.fillRect(x,y,w,h);
  }
  function line(x,y,u,v,tone,width=1) {
    c.beginPath();
    c.moveTo(x,y);
    c.lineTo(u,v);
    c.strokeStyle=tone;
    c.lineWidth=width;
    c.stroke();
  }
  function label(text,x,y,height,color=seam) {
    c.fillStyle=color;
    c.font='bold '+height+'px monospace';
    c.fillText(text,x,y);
  }
  function panel(x,y,w,h,fill) {
    rect(x,y,w,h,edge);
    rect(x+2,y+2,w-4,h-4,fill);
    rect(x+2,y+2,w-4,3,'#ffffff94');
    rect(x+2,y+h-7,w-4,5,'#14141227');
    for(const a of [x+6,x+w-9]) for (const b of [y+7,y+h-10]) {
      rect(a,b,3.4,3.4,edge);
      rect(a+.6,b+.5,1.8,1.9,'#d1cfc9');
    }
  }
  function vent(x,y,w,h,n) {
    rect(x-2,y-3,w+4,h+6,'#a0a1a1');
    rect(x,y,w,h,'#242830');
    for(let j=0;j<n;j++) {
      const v=y+(j+.5)*h/n;
      rect(x+2,v,w-4,.32*h/n,'#777977');
      rect(x+2,v,w-4,1.6,'#b1b1af');
    }
  }
  function blanket() {
    rect(0,0,size,size,'#cfcfcf');
    for(let i=0;i<6;i++) for(let j=0;j<8;j++) {
      const x=10+82*i, y=8+62*j;
      const gradient=c.createLinearGradient(x,y,x+54,y+62);
      gradient.addColorStop(0,'#777373');
      gradient.addColorStop(.15,'#eeeae7');
      gradient.addColorStop(.46,'#fafafa');
      gradient.addColorStop(.56,'#d5d1cc');
      gradient.addColorStop(.8,'#fffcfa');
      gradient.addColorStop(1,'#ada8a7');
      rect(x,y,81,61,gradient);
      line(x,y,x+81,y+61,'#39302f4a',1.4);
      line(x+81,y,x,y+61,'#fef4e180',2);
    }
    for(const x of [11,243,484]) {
      rect(x,10,17,494,'#655a55');
      rect(x+4,10,8,494,'#bfb9b5');
      for(let i=0;i<6;i++) rect(x-6,17+i*91,29,10,'#323133');
    }
  }
  function locker() {
    panel(5,5,502,502,'#bcbfbd');
    panel(17,18,478,477,pick(cloud));
    panel(39,44,434,323,'#c3c3c3');
    panel(51,57,411,296,'#f1f0eb');
    for (const x of [37,441]) for (const y of [82,258]) {
      panel(x,y,33,57,'#999b9a');
      rect(x+9,y+3,15,48,seam);
      rect(x+13,y+8,7,35,'#dfded8');
    }
    rect(193,285,126,41,edge);
    rect(201,291,110,28,seam);
    rect(211,307,90,9,'#c7c8c4');
    rect(54,390,76,11,'#9e4e32');
    label('PRESSURE',54,421,16);
    label('LOCK   +',54,442,15);
    for(const x of [193,288,384]) vent(x,393,69,59,6);
  }
  for(let id=0;id<8;id++) {
    c.save();
    c.translate(size*(id%4),size*Math.floor(id/4));
    c.beginPath(); c.rect(0,0,size,size); c.clip();
    rect(0,0,size,size,seam);
    if (id===4) blanket();
    else if (id===5) locker();
    else if (id===3 || id===6) {
      const base=id===6 ? '#555759' : '#eeedea';
      panel(5,6,502,500,base);
      for(let i=0;i<4;i++) {
        const x=22+i*119;
        panel(x,18,111,476,base);
        for(let j=0;j<3;j++) {
          if(id===6) vent(x+9,29+j*157,93,136,15);
          else {
            const y=28+j*157;
            panel(x+6,y,100,143,pick(cloud));
            for(let k=0;k<9;k++) {
              rect(x+14+9.6*k,y+8,3.7,126,'#a5a7a784');
              rect(x+16+9.6*k,y+8,2,126,'#fefefe');
            }
          }
        }
      }
    } else {
      const cols=id===7?7:4;
      const w=500/cols;
      for(let i=0;i<cols;i++) {
        const x=6+i*w;
        let y=6;
        while(y<506) {
          const h=506-y<184?506-y:Math.floor(56+95*random());
          panel(x,y,w,h,pick(cloud));
          if(random()<.26) vent(x+14,y+15,w-28,h-30,Math.ceil(h/14));
          else if(random()<.63) {
            const a=x+random()*(w-60)+12;
            rect(a,y+16,36,9,pick([edge,'#9f4b25','#b4b4b4']));
            rect(a,y+18,28,2,'#fdfafa');
            if(h>73) label('M / '+Math.floor(99*random()),a,y+37,10);
          }
          y+=h;
        }
      }
      // Recessed umbilical chase with clamps holding three parallel pipes.
      for(const x of [18,468]) {
        rect(x,18,24,475,seam);
        for(let i=0;i<3;i++) {
          rect(x+2+i*7,21,5,470,i===0?'#ad875c':'#9da1a2');
          rect(x+3+i*7,21,2,470,'#faf2d98c');
        }
        for(let y=30;y<501;y+=66) panel(x-4,y,32,11,'#6d7071');
      }
    }
    const shade=c.createRadialGradient(263,244,92,256,256,344);
    shade.addColorStop(0,'#11111100');
    shade.addColorStop(.77,'#201a140e');
    shade.addColorStop(1,'#1e180f79');
    rect(0,0,512,512,shade);
    for(let i=0;i<880;i++) {
      const x=random()*512, y=random()*512;
      line(x,y,x+random()*2,y+random()*19,random()<.5?'#fffcf420':'#291e150d',random()*2.5);
    }
    c.restore();
  }
  // Subtle monochrome tooth under the specular response.
  const pixels=c.getImageData(0,0,canvas.width,canvas.height);
  for(let j=0;j<pixels.data.length;j+=4) {
    const noise=17*(random()-.5);
    for(let i=0;i<3;i++) pixels.data[j+i]+=noise;
  }
  c.putImageData(pixels,0,0);
  const map=new CanvasTexture(canvas);
  map.anisotropy=4;
  map.colorSpace=SRGBColorSpace;
  return map;
}
