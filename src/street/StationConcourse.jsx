import React, { memo, useEffect, useMemo } from 'react';
import { BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, SRGBColorSpace } from 'three';
import { Sign } from './Parts';
import { concourseOrigin } from './stationWalk.js';
import { concourseGeometry } from './concourseGeometry.js';

// Two sequences of etched landscapes, dusk on one wall and dawn on the
// other. All eight framed panels share one atlas and draw call.
function gallery() {
  const canvas=document.createElement('canvas');
  canvas.width=2048;
  canvas.height=512;
  const c=canvas.getContext('2d');
  const points=[],uv=[],indices=[];
  for (let i=0;i<8;i++) {
    const side=i<4 ? -1 : 1, bay=i%4, z=(bay-1.5)*4.5;
    const x=side*4.402, l=z-side*1.817, r=z+side*1.817;
    const u=bay/4,v=side>0 ? 0 : .5;
    points.push(x,.89,l,x,.89,r,x,2.69,r,x,2.69,l);
    uv.push(u+.001,v+.002,u+.249,v+.002,u+.249,v+.498,u+.001,v+.498);
    indices.push(i*4,i*4+1,i*4+2,i*4+2,i*4+3,i*4);

    c.save();
    c.translate(bay*512,side>0 ? 256 : 0);
    c.beginPath(); c.rect(0,0,512,256); c.clip();
    const sky=c.createLinearGradient(0,0,0,207);
    sky.addColorStop(0,'#0a1527');
    sky.addColorStop(.56,side>0 ? '#255671' : '#553753');
    sky.addColorStop(1,side>0 ? '#82d5cb' : '#f9af6c');
    c.fillStyle=sky; c.fillRect(0,0,512,256);
    c.fillStyle='#fff4d9bb';
    for (let n=0;n<210;n++) {
      const t=n*19+i;
      const d=n%8 ? 1 : 2;
      c.fillRect(256+256*Math.sin(t*134.12),178*Math.cos(t*7.34)**2,d,d);
    }
    const cx=260+139*Math.sin(i*2.73),cy=91+24*Math.cos(i*1.9);
    const disc=c.createLinearGradient(0,cy-41,0,cy+41);
    disc.addColorStop(0,'#fff1cb'); disc.addColorStop(1,'#e8b46d');
    c.fillStyle=disc; c.beginPath(); c.arc(cx,cy,41,0,2*Math.PI); c.fill();
    c.strokeStyle='#ffe0a290';
    for (const radius of [55,59,100,174]) {
      c.beginPath(); c.arc(cx,cy,radius,0,2*Math.PI); c.stroke();
    }
    for (const [layer,tone] of ['#11314969','#15233c8c','#112838df','#081723'].entries()) {
      c.beginPath(); c.moveTo(0,256);
      for (let k=0;k<=512;k+=2) {
        const t=k/58+layer*17+i*3.6;
        const ridge=30*Math.sin(t)+9*Math.sin(4.3*t)+4*Math.sin(12*t)+2*Math.cos(29*t);
        c.lineTo(k,152+layer*24+ridge);
      }
      c.lineTo(512,256); c.fillStyle=tone; c.fill();
    }
    c.restore();
  }
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  texture.anisotropy=4;
  const panels=new BufferGeometry();
  panels.setAttribute('position',new Float32BufferAttribute(points,3));
  panels.setAttribute('uv',new Float32BufferAttribute(uv,2));
  panels.setIndex(indices);
  return {panels,texture};
}

export default memo(function StationConcourse() {
  const geometry=useMemo(concourseGeometry,[]);
  const {panels,texture}=useMemo(gallery,[]);
  useEffect(()=>()=>{geometry.dispose();panels.dispose();texture.dispose();},[geometry,panels,texture]);

  return <group name="Meridian · Arrivals" position={concourseOrigin}>
    <mesh geometry={geometry}>
      <meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false}/>
    </mesh>
    <mesh geometry={panels}>
      <meshBasicMaterial map={texture} toneMapped={false}/>
    </mesh>
    <Sign text="OBSERVATION LIFT" width={3.9} height={.49} position={[0,3.41,9.68]} yaw={Math.PI} color="#ffdea7"/>
    <Sign text="B E R T H   1 9" width={3.4} height={.49} position={[0,3.41,-9.68]} color="#ffdea7"/>
  </group>;
});
