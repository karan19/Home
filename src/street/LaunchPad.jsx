import React, { memo, useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { Parts } from './Parts';
import { pad } from './shuttleFlight';

const tau=2*Math.PI, radius=pad.radius;
const chalk='#f5f0d9', amber='#f4a343', graphite='#303e44';

// CylinderGeometry's upper cap has U along +Z and V along +X. Paint
// directly in deck metres, with +Z pointing towards the shuttle nose.
function cap(size) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d');
  c.translate(size/2,size/2);
  c.scale(size/(2*radius),size/(2*radius));
  c.rotate(-Math.PI/2);
  return c;
}

function texture(c) {
  const map=new CanvasTexture(c.canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

// Leave the entire west entrance open for the three-metre walkway.
const fittings=Array.from({length:32},(_,i)=>{
  const a=(i+.5)*tau/32, x=Math.sin(a), z=Math.cos(a);
  return {a,x,z,approach:i%8===0 || i%8===7};
}).filter(({x,z})=>x>0 || Math.abs(z)*7.6>1.85);

function deckMap() {
  const c=cap(1536);
  function rect(x,z,w,d,color) {
    c.fillStyle=color;
    c.fillRect(x-w/2,z-d/2,w,d);
  }
  function arc(r,width,color,from=0,to=tau) {
    c.beginPath();
    c.arc(0,0,r,from,to);
    c.lineWidth=width;
    c.strokeStyle=color;
    c.stroke();
  }
  // Irregular poured concrete, expansion joints and a heat-stained core.
  const slab=['#919695','#979a97','#888f8f','#8d9393','#949896'];
  rect(0,0,16,16,'#545e60');
  for (let i=-3;i<=3;i++) for (let j=-3;j<=3;j++) {
    const x=i*2.4,z=j*2.4;
    rect(x,z,2.376,2.376,slab[(i*7+j*9+i*j+60)%slab.length]);
    rect(x,z-1.171,2.36,.026,'#ffffff2a');
    for(const dx of [-1.08,1.08]) for(const dz of [-1.08,1.08]) {
      rect(x+dx,z+dz,.052,.052,'#3e454492');
    }
  }
  const scorch=c.createRadialGradient(0,-1,.55,0,-1,5.38);
  scorch.addColorStop(0,'#1823279a');
  scorch.addColorStop(.75,'#24282939');
  scorch.addColorStop(1,'#25262a00');
  rect(0,0,16,16,scorch);

  arc(7.59,.83,graphite);
  arc(7.94,.064,'#829090');
  arc(7.23,.083,chalk);
  arc(6.83,.022,'#505d60');
  arc(5.54,.102,chalk);
  arc(5.33,.042,graphite);
  for(let i=0;i<8;i++) {
    const a=i*tau/8;
    arc(4.88,.092,amber,a+.086,a+tau/8-.086);
    c.save();
    c.rotate(a);
    rect(0,5.55,.092,.48,chalk);
    for(const side of [-1,1]) rect(side*.16,5.55,.036,.28,chalk);
    c.restore();
  }
  // Flush drainage grilles and mounting bolts between the perimeter lights.
  for(let i=0;i<32;i++) {
    c.save();
    c.rotate(i*tau/32);
    rect(0,7.59,.86,.32,'#192428');
    for(let j=-5;j<=5;j++) rect(j*.075,7.59,.028,.32,'#607075');
    for(const x of [-.51,.51]) rect(x,7.59,.052,.052,'#abb7b7');
    c.restore();
  }
  for(let i=0;i<2;i++) {
    c.save();
    c.rotate(i*Math.PI);
    rect(0,6.36,1.99,1.13,graphite);
    c.fillStyle=chalk;
    c.textAlign='center';
    c.textBaseline='middle';
    c.font='900 110px Arial, sans-serif';
    c.save();
    c.translate(0,6.41);
    c.scale(.013,.0115);
    c.fillText('19',0,0);
    c.restore();
    for(const side of [-1,1]) {
      for(let k=0;k<3;k++) rect(side*(1.22+k*.306),6.29,.167,.92-.21*k,amber);
    }
    c.restore();
  }
  // Pair of amber lane markers extending from the access path.
  for(const side of [-1,1]) {
    rect(2.9*side,0,.045,7.72,chalk);
    for(let j=-3;j<=3;j++) rect(3.04*side,j,.26,.05,chalk);
    rect(-6.82,1.14*side,2.2,.082,amber);
  }
  for(const {a} of fittings) {
    c.save();
    c.rotate(-a);
    rect(0,7.59,.4,.44,'#202a2c');
    c.restore();
  }
  // Deterministic grain across both the concrete and its worn paint.
  const grain=document.createElement('canvas');
  grain.width=grain.height=384;
  const g=grain.getContext('2d'), image=g.createImageData(384,384);
  let seed=19;
  for(let i=0;i<image.data.length;i+=4) {
    seed=seed*16807%2147483647;
    image.data[i]=image.data[i+1]=image.data[i+2]=seed%256;
    image.data[i+3]=24;
  }
  g.putImageData(image,0,0);
  c.drawImage(grain,-8,-8,16,16);
  return texture(c);
}

function spillMap() {
  const c=cap(384);
  c.fillStyle='black';
  c.fillRect(-8,-8,16,16);
  for(const {a,approach} of fittings) {
    c.save();
    c.rotate(-a);
    c.translate(0,7.59);
    c.scale(.51,1);
    const light=c.createRadialGradient(0,0,0,0,0,1.25);
    light.addColorStop(0,approach?'#ffa43d':'#c8eaff');
    light.addColorStop(.38,approach?'#9c511f':'#4b7695');
    light.addColorStop(1,'transparent');
    c.fillStyle=light;
    c.fillRect(-1.25,-1.25,2.5,2.5);
    c.restore();
  }
  return texture(c);
}

function guidance({box,glow}) {
  for(const {a,x,z,approach} of fittings) {
    const color=approach ? '#ffac43' : '#d5f3ff';
    box(x*7.58,.045,z*7.58,.32,.09,.28,graphite,a);
    glow(x*7.58,.117,z*7.58,.24,.07,.155,color,a);
    box(x*7.58,.16,z*7.58,.3,.025,.2,graphite,a);
    // Metal rim clamps with a reflector visible from the water.
    box(x*7.96,-.21,z*7.96,.39,.4,.062,'#4d6064',a);
    box(x*7.992,-.124,z*7.992,.25,.074,.012,approach?amber:chalk,a);
  }
}

export default memo(function LaunchPad({night}) {
  const deck=useMemo(deckMap,[]), spill=useMemo(spillMap,[]);
  useEffect(()=>()=>{deck.dispose(); spill.dispose();},[deck,spill]);
  return <group name="Launch pad 19">
    <mesh receiveShadow position-y={-.55}>
      <cylinderGeometry args={[radius,7.85,1.1,96]}/>
      <meshStandardMaterial attach="material-0" color={graphite} roughness={.83}/>
      <meshStandardMaterial attach="material-1" map={deck} roughness={.88}
        emissive="white" emissiveMap={spill} emissiveIntensity={night ? .55 : 0}/>
      <meshStandardMaterial attach="material-2" color={graphite}/>
    </mesh>
    <Parts build={guidance} night={night}/>
  </group>;
});
