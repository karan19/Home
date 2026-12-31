import React, { memo, useEffect, useMemo } from 'react';
import { CanvasTexture, PlaneGeometry, SRGBColorSpace } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { planform } from '../street/spaceplaneGeometry.js';
import { earthJump, moonJump } from '../street/gravity.js';
import { meridianKm, moonDelay, meridianDelay } from '../street/missionScale.js';

// Four panels share one texture and all twelve monitors share one draw.
// Each is just in front of the first-surface glass on workstation.glb.
// The live text editor sits in front of the right screen during the walk.
const w=512,h=320;
function displays() {
  const canvas=document.createElement('canvas');
  canvas.width=2*w;
  canvas.height=2*h;
  const c=canvas.getContext('2d');
  const ice='#8cd7e7', gold='#ebb87d', grey='#8eaabd';
  function line(points,color,width=1.5) {
    c.strokeStyle=color;
    c.lineWidth=width;
    c.beginPath();
    for (const [x,y] of points) c.lineTo(x,y);
    c.stroke();
  }
  function label(text,x,y,size=14,color=ice) {
    c.font='500 '+size+'px Menlo, monospace';
    c.fillStyle=color;
    c.fillText(text,x,y);
  }
  function ring(x,y,r,color) {
    c.strokeStyle=color;
    c.beginPath(); c.arc(x,y,r,0,2*Math.PI); c.stroke();
  }
  for (const [id,title] of ['KESTREL   /   PLAN','MERIDIAN   /   HUB','LUNAR   /   JUMP','EARTH   /   SIGNAL'].entries()) {
    c.setTransform(1,0,0,1,(id%2)*w,Math.floor(id/2)*h);
    c.fillStyle=['#162e44','#232c39','#202b32','#172739'][id];
    c.fillRect(0,0,w,h);
    for(let x=14;x<322;x+=16) line([[x,60],[x,294]],'#bde9ff1c',1);
    for(let y=62;y<296;y+=16) line([[12,y],[318,y]],'#bde9ff1c',1);
    label(title,18,33,20,'#e8f0ed');
    label(['AIRFRAME','DOCKING','GRAVITY','COMMS'][id],401,33,15,gold);
    line([[0,48],[w,48]],'#425967');
    line([[329,48],[329,h]],'#425967');
    label('DESIGN REVIEW',348,84,16,grey);
    if(id===0) {
      const u=([x,z])=>[162+24*x,177-21*z];
      for(const s of [-1,1]) {
        for(const k of ['w','c']) line(planform.map(row=>u([s*row[k],row.z])),k==='w'?ice:grey,2);
        for(const {z,w} of planform) line([u([0,z]),u([s*w,z])],'#85bbd565');
        line([u([s*.96,3.12]),u([s*1.15,2.14]),u([s*1.24,1.62])],gold,3);
      }
      label('Kestrel',349,130,26);
      label('Thermal tiles',349,183,15,gold);
      label('Cabin glazing',349,213,15,grey);
      label('Control surfaces',349,243,15,grey);
    } else if(id===1) {
      for(const r of [12,25,92,104]) ring(164,176,r,grey);
      for(let i=0;i<12;i++) {
        c.save();
        c.translate(164,176);
        c.rotate(i*Math.PI/6);
        c.fillStyle=i%3?'#36536a':'#775a46';
        c.fillRect(-19,-111,38,31);
        c.strokeStyle=i%3?ice:gold;
        c.strokeRect(-19,-111,38,31);
        if(i===4) line([[0,-80],[0,-25]],ice,4);
        c.restore();
      }
      label('12 modules',348,131,21);
      label(meridianKm.toLocaleString('en-US')+' km',348,179,18,gold);
      label('from Earth',348,202,14,grey);
      label('Station concept',348,259,14,grey);
    } else if(id===2) {
      for(const [body,arc,color,y] of [['Earth',earthJump,ice,128],['Moon',moonJump,gold,215]]) {
        line(Array.from({length:61},(_,i)=>[20+arc.duration*96*i/60,277-arc.height(arc.duration*i/60)*108]),color,3);
        label(body,348,y,19,color);
        label(arc.peak.toFixed(2)+' m peak',348,y+23,16,grey);
      }
      label('Air time   /   s',116,304,14,grey);
    } else {
      line([[26,149],[311,149]],grey,1);
      line([[26,245],[311,245]],grey,1);
      for(const [delay,y,color] of [[moonDelay,149,ice],[meridianDelay,245,gold]]) {
        const dx=delay*94;
        line([[28,y],[28+dx,y],[34+dx,y-60],[40+dx,y+23],[46+dx,y],[310,y]],color,2.5);
        label(delay.toFixed(2)+' s',348,y-12,26,color);
      }
      label('Moon',348,162,15,grey);
      label('Meridian',348,258,15,grey);
    }
  }
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  texture.anisotropy=4;
  const screens=[];
  for(const [i,x] of [-1.49,.37,2.23].entries()) for(const d of [-1,1]) for(const side of [-1,1]) {
    const plane=new PlaneGeometry(.604,.384);
    const uv=plane.attributes.uv;
    const id=(i+(d>0?0:2)+(side>0?1:0))%4;
    for(let j=0;j<uv.count;j++) uv.setXY(j,
      (.009+.982*uv.getX(j)+id%2)/2,(.009+.982*uv.getY(j)+1-Math.floor(id/2))/2);
    plane.rotateX(.033).translate(side*.334,1.092,.163);
    if(d===-1) plane.rotateY(Math.PI);
    plane.translate(x,.038,-1.74);
    screens.push(plane);
  }
  const geometry=mergeGeometries(screens);
  screens.forEach(g=>g.dispose());
  return {geometry,texture};
}

export default memo(function StudioDisplays() {
  const {geometry,texture}=useMemo(displays,[]);
  useEffect(()=>()=>{texture.dispose();geometry.dispose();},[texture,geometry]);
  return <mesh name="Engineering drawings" geometry={geometry}>
    <meshBasicMaterial map={texture} toneMapped={false}/>
  </mesh>;
});
