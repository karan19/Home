import React, { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, DoubleSide, MathUtils, SRGBColorSpace } from 'three';
import { stationGeometry } from './stationGeometry.js';
import { dock } from './spaceMap.js';
import { Pool, Sign } from './Parts';

const tau=2*Math.PI, frost='#d9ecef', brass='#f2ac59', ice='#8fefff';

// Paint in deck metres. A clipped corner at each end of the approach
// leaves the amber landing marks visible from directly behind the ship.
function dockSurface() {
  const canvas=document.createElement('canvas');
  canvas.width=1024;
  canvas.height=1344;
  const c=canvas.getContext('2d');
  c.scale(64,64);
  c.translate(8,-16);
  function rect(x,z,w,d,fill) {
    c.fillStyle=fill;
    c.fillRect(x-w/2,z-d/2,w,d);
  }
  function ring(r,w,stroke,a=0,b=tau) {
    c.beginPath(); c.arc(0,29,r,a,b);
    c.lineWidth=w; c.strokeStyle=stroke;
    c.stroke();
  }
  const panels=['#485664','#525f6c','#425260','#4e5d69','#3d4f5d'];
  rect(0,26.5,16,21,'#0a1a27');
  for(let i=0;i<8;i++) for(let j=0;j<11;j++) {
    const x=i*2-7,z=j*2+16;
    rect(x,z,1.978,1.978,panels[(i*3+j*7+i*j)%panels.length]);
    rect(x,z-.974,1.94,.022,'#78929e');
    for(const dx of [-.9,.9]) for(const dz of [-.9,.9]) rect(x+dx,z+dz,.05,.05,'#253644');
  }
  for(const s of [-1,1]) {
    rect(6.69*s,26.5,1.39,21,'#172536');
    rect(5.97*s,26.5,.08,21,frost);
    rect(6.17*s,26.5,.058,21,brass);
    rect(7.18*s,26.5,.046,21,ice);
    for(let i=0;i<56;i++) rect(s*6.71,16.19+i*.38,.64,.12,'#425263');
    for(let i=0;i<8;i++) {
      const z=19.8+2.12*i;
      const light=c.createRadialGradient(s*7.6,z,0,s*7.6,z,1.9);
      light.addColorStop(0,i%3===1?'#ffbc62bf':'#67d6ffbf');
      light.addColorStop(1,'transparent');
      rect(s*7.6,z,3.8,3.8,light);
    }
    rect(1.77*s,21,.07,5.12,brass);
    rect(1.96*s,21,.032,5.12,frost);
    for(let i=0;i<9;i++) rect(s*2.18,19+.51*i,.25,.08,i%3===0?ice:frost);
    for(let i=0;i<6;i++) {
      c.save();
      c.translate(s*(1.65+i*.68),35.93);
      c.rotate(s*.36);
      rect(0,0,.26,.75,i%2===0?brass:frost);
      c.restore();
    }
  }
  ring(5.72,.1,frost);
  ring(5.47,.08,'#13283b');
  ring(4.96,.031,frost);
  for(let i=0;i<8;i++) {
    const a=i*tau/8;
    ring(5.23,.21,brass,a+.053,a+tau/8-.053);
    c.save();
    c.translate(0,29); c.rotate(a);
    rect(0,5.33,.086,.95,frost);
    rect(0,4.94,.49,.08,frost);
    c.restore();
  }
  // Centerline and approach chevrons.
  for(let i=-5;i<=5;i++) rect(0,29+i*.78,.052,.39,brass);
  for(let i=0;i<3;i++) for(const s of [-1,1]) {
    c.save();
    c.translate(.37*s,35.22+i*.61);
    c.rotate(s*.47);
    rect(0,0,.91,.166,i===0?frost:ice);
    c.restore();
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

export default memo(function OrbitalStation({flight}) {
  const rotor=useRef(),terminal=useRef(),berth=useRef(),wake=useRef(),shade=useRef();
  const {habitat,fixed,deck}=useMemo(stationGeometry,[]);
  const map=useMemo(dockSurface,[]);
  useEffect(()=>()=>{
    clearTimeout(wake.current);
    habitat.dispose(); fixed.dispose(); deck.dispose(); map.dispose();
  },[habitat,fixed,deck,map]);
  useFrame(({invalidate},dt)=>{
    if (!flight) {shade.current.visible=false; return;}
    const light=flight.visibility ?? 1;
    if (!light) return;
    rotor.current.material.color.setScalar(light);
    terminal.current.material.color.setScalar(light);
    berth.current.material.color.setScalar(light);
    const e=flight.frame.elements;
    const x=dock.x-e[12],z=dock.z-e[14];
    const shadow=shade.current;
    shadow.visible=Math.abs(x)<2 && Math.abs(z)<2 && Math.abs(e[13]-dock.y)<6;
    if (shadow.visible) {
      shadow.position.set(x,.019,29+z);
      shadow.material.opacity=.71*(1-MathUtils.smoothstep(e[13]-dock.y,0,6));
    }
    if (flight.paused) return;
    rotor.current.rotation.z+=Math.min(dt,.08)*.034;
    // Keep the habitat turning while the pilot hovers outside the berth.
    const nearby=flight.zone==='space' && Math.hypot(x,z,e[13]-dock.y)<140;
    if (nearby && !flight.playing && !flight.observing && (!flight.walk || flight.walk.area==='berth' || flight.walk.area==='eva')
        && !wake.current && !document.hidden) {
      wake.current=setTimeout(()=>{wake.current=null; invalidate();},50);
    }
  });
  return <group name="Meridian Station">
    <mesh ref={rotor} name="Rotating promenades" geometry={habitat}>
      <meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false}/>
    </mesh>
    <mesh ref={terminal} name="Meridian terminal" geometry={fixed}>
      <meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false}/>
    </mesh>
    <mesh ref={berth} name="Shuttle berth" geometry={deck}>
      <meshBasicMaterial map={map} side={DoubleSide} toneMapped={false}/>
    </mesh>
    <Pool ref={shade} x={0} z={29} width={11} depth={12} color="#030719" opacity={0}/>
    <Sign text="M E R I D I A N" width={6.63} height={1.04} position={[0,4.36,18.503]}
      color="#ffdfa5" face="600 109px Arial, sans-serif"/>
  </group>;
});
