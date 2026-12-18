import React, { useEffect, useMemo } from 'react';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

import { Finishes } from '../context/Finishes';

function surfaces() {
  let seed = 932;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function texture(size, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    draw(ctx, size);
    const map = new CanvasTexture(canvas);
    map.wrapS = map.wrapT = RepeatWrapping;
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }
  const wood = texture(512, (c,n) => {
    c.fillStyle='#e1c6a4';
    c.fillRect(0,0,n,n);
    for(let y=-18;y<n+18;y+=.5) {
      c.strokeStyle=random()>.48?'#532e1628':'#fff5d832';
      c.lineWidth=.4+random()*1.4;
      c.beginPath();
      for(let x=0;x<=n;x+=4) {
        const r = Math.hypot((x-180)*.34,y-230);
        c.lineTo(x,y+Math.sin(x*.018+y*.022)*3+Math.cos(r*.11)*8*Math.exp(-r*.02)+random()*.9);
      }
      c.stroke();
    }
  });
  const veneer = wood.clone();
  veneer.center.set(.5,.5);
  veneer.rotation = Math.PI/2;
  const linen = texture(256,(c,n)=>{
    c.fillStyle='#f6f3ee'; c.fillRect(0,0,n,n);
    for(let i=0;i<n;i+=4){
      c.fillStyle='#67523d29'; c.fillRect(i,0,1,n); c.fillRect(0,i,n,1);
      for(let j=0;j<n;j+=4){
        c.fillStyle=random()>.45?'#fffdf992':'#79624826';
        c.fillRect(i+1,j+1,3,2);
      }
    }
  });
  linen.repeat.set(5,5);
  const stone = texture(1024,(c,n)=>{
    c.fillStyle='#f4eee2'; c.fillRect(0,0,n,n);
    for(let i=0;i<24;i++) {
      const x=random()*n*1.65;
      let drift=0;
      c.beginPath();
      for(let y=0;y<=n;y+=4) {
        drift+=(random()-.5)*6;
        c.lineTo(x-y*.74+Math.sin(y*.019+x)*15+drift,y);
      }
      for(const w of [44,13,3,1]) {
        c.strokeStyle=w<4?'#69574624':'#97806a0d';
        c.lineWidth=w;
        c.stroke();
      }
    }
  });
  const strip = texture(64,(c,n)=>{
    const gradient = c.createLinearGradient(0,0,0,n);
    gradient.addColorStop(0,'#fff');
    gradient.addColorStop(.35,'#a09b96');
    gradient.addColorStop(1,'#494541');
    c.fillStyle = gradient;
    c.fillRect(0,0,n,n);
  });
  return { wood, veneer, linen, stone, strip };
}

export default function FinishesProvider({children}) {
  const maps = useMemo(surfaces, []);
  useEffect(()=>()=>Object.values(maps).forEach(t=>t.dispose()),[maps]);
  return <Finishes.Provider value={maps}>{children}</Finishes.Provider>;
}
