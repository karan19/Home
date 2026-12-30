import CabinSurface from './CabinSurface';
import React, { memo, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, DoubleSide, SRGBColorSpace } from 'three';
import { cockpitGeometry } from './cockpitGeometry.js';
import { courseDistance, deepSpace, modelRange, lightSpeed } from './missionScale.js';
import { outerMission } from './saturnSystem.js';
import { lunarDistanceKm } from './spaceMap.js';

const ice='#82e8ed', pale='#e2faff', amber='#ffb64a', muted='#5b939f';

function instruments() {
  const canvas=document.createElement('canvas');
  canvas.width=1536;
  canvas.height=192;
  const ctx=canvas.getContext('2d');
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  const backdrop=ctx.createLinearGradient(0,0,0,192);
  backdrop.addColorStop(0,'#11303d');
  backdrop.addColorStop(.55,'#071724');
  backdrop.addColorStop(1,'#061019');
  function label(x,y,text,size,color=pale) {
    ctx.font='bold '+size+'px ui-monospace, Menlo, monospace';
    ctx.textAlign='center';
    ctx.fillStyle=color;
    ctx.fillText(text,x,y);
  }
  function rect(x,y,w,h,color) {
    ctx.fillStyle=color;
    ctx.fillRect(x,y,w,h);
  }
  function ring(x,y,r,color,width) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.stroke();
  }
  function attitude(pitch,bank) {
    ctx.save();
    ctx.translate(768,96);
    ring(0,0,85,muted,5);
    ctx.clip();
    ctx.rotate(-bank);
    ctx.translate(0,-pitch*115);
    rect(-150,-255,300,255,'#256781');
    rect(-150,0,300,255,'#764332');
    rect(-140,-2,280,4,pale);
    for (let n=-6;n<=6;n++) if(n) {
      const w=n%2?14:30;
      rect(-w,n*20,w*2,2,'#b1d6d8');
    }
    ctx.restore();
    for(const x of [711,789]) rect(x,92,36,7,amber);
    ring(768,96,8,amber,5);
    rect(765,12,6,12,amber);
  }
  function homing(bearing,range,target,reached) {
    label(261,48,target,32,ice);
    label(274,111,range,Math.min(49,305/range.length));
    ctx.save();
    ctx.translate(96,93);
    ring(0,0,71,muted,4);
    for(let i=0;i<24;i++) {
      rect(-1,-68,3,i%6?6:13,ice);
      ctx.rotate(Math.PI/12);
    }
    if (reached) ring(0,0,20,ice,6);
    else {
      ctx.rotate(bearing);
      ctx.fillStyle=amber;
      ctx.beginPath();
      ctx.moveTo(0,-49);
      ctx.lineTo(26,34);
      ctx.lineTo(0,14);
      ctx.lineTo(-26,34);
      ctx.fill();
    }
    ctx.restore();
  }
  function engine(x,name,value) {
    label(x,38,name,31,ice);
    label(x,98,value+'%',45);
    for (let i=0;i<10;i++) rect(x-67+i*14,123,10,30,i*10>=value?'#223e4d':i>7?amber:ice);
  }
  // Refresh the glass at 20 Hz while moving. Always paint the final
  // reading when playback stops on the demand canvas.
  let last, sampled=-Infinity;
  function update(f,now) {
    if (f.playing && now-sampled<.05) return;
    sampled=now;
    const {pitch,bank,padBearing:bearing}=f;
    const far=deepSpace(f);
    const outer=outerMission(f);
    const distance=far||outer?modelRange(f):0;
    const alt=outer?distance.toFixed(0):far?distance.toFixed(2):Math.round(f.altitude);
    const velocity=outer?(distance*lunarDistanceKm/lightSpeed/60).toFixed(1):(Math.round(f.speed*10)/10).toFixed(1);
    const range=courseDistance(f);
    const target=f.zone==='home'?'PAD 19':f.navigation==='moon'?'LUNA':f.navigation==='station'?'DOCK':f.navigation==='saturn'?'SATURN':'HOME';
    const capture=!!f.dockingCue || f.mode==='docked';
    const power=Math.round((capture ? f.probe : f.brake || f.power)*100);
    const lift=Math.round((capture ? f.latch : f.lift)*100);
    const gear=f.gear>.98?'DOWN':f.gear<.02?'UP':'TRANSIT';
    const phase=f.dockingCue ?? f.phase;
    const next=[f.zone,far,alt,velocity,range,target,power,lift,gear,phase,
      Math.round(pitch*80),Math.round(bank*80),Math.round(bearing*50)].join('/');
    if (next===last) return;
    last=next;
    rect(0,0,1536,192,backdrop);
    homing(bearing,range,target,f.padDistance<.5);
    engine(1255,capture?'PROBE':f.brake?'RETRO':'MAIN',power);
    engine(1440,capture?'LOCK':'LIFT',lift);
    attitude(pitch,bank);
    label(530,36,far||outer?'EARTH LD':f.zone==='space'?'SIM ALT M':'ALT  M',30,ice);
    label(530,108,alt,80);
    label(1006,36,outer?'LIGHT MIN':f.zone==='space'?'SIM M/S':'SPD  M/S',30,ice);
    label(1006,108,velocity,80);
    for(const x of [408,884]) rect(x,126,244,2,'#2e515d');
    label(530,170,phase.toUpperCase(),Math.min(30,382/phase.length),amber);
    label(1006,170,capture ? (f.latch>.99?'SEALED':f.probe>.98?'PROBE OUT':'ALIGN') : 'GEAR '+gear,
      30,gear==='TRANSIT'?amber:ice);
    map.needsUpdate=true;
  }
  return {map,update};
}

export default memo(function Cockpit({flight}) {
  const {hardware,displays}=useMemo(cockpitGeometry,[]);
  const {map,update}=useMemo(instruments,[]);
  useEffect(()=>()=>{map.dispose();hardware.dispose();displays.dispose();},[map,hardware,displays]);
  useFrame(({clock})=>{ if (flight?.cockpit) update(flight,clock.elapsedTime); });
  return <group name="Kestrel 19 cockpit">
    <mesh geometry={hardware}>
      <CabinSurface/>
    </mesh>
    <mesh geometry={displays}>
      <meshBasicMaterial map={map} side={DoubleSide} toneMapped={false}/>
    </mesh>
  </group>;
});
