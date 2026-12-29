import React, { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { bakery, displayLayout } from '../cafe/bakery.js';
import { Instances } from '../street/Parts';
import { Print } from './Furniture';

const pine = '#103c33', gold = '#dfa85a';
const credit = {
  credit:'NVIDIA SimReady, GLB conversions by CodePawl. Simplified, resized and repacked for Chapter 19.',
  source:'https://huggingface.co/datasets/codepawl/simready-glb',
  license:'https://creativecommons.org/licenses/by/4.0/',
};

function labels(row) {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 60;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  bakery.slice(row*3,row*3+3).forEach(({label,price},i) => {
    const left = i*512;
    ctx.fillStyle = '#fff1cf';
    ctx.font = '36px Georgia, serif';
    ctx.fillText(label,left+214,41,346);
    ctx.fillStyle = '#edbc77';
    ctx.font = 'italic 33px Georgia, serif';
    ctx.fillText(price+'.00',left+423,41);
    if (i) {
      ctx.save();
      ctx.translate(left,30);
      ctx.rotate(Math.PI/4);
      ctx.fillRect(-6,-6,12,12);
      ctx.restore();
    }
  });
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function buildCase(compact) {
  const {width:w,depth:d,height:h,trayWidth,trayDepth,trays} = displayLayout(compact);
  const panels = [], trim = [], lights = [], glass = [], shadows = [];
  const front = d/2, post = w/2-.017;
  panels.push([0,.008,0,w-.065,.016,d-.06,'#35231a'],
    [0,h/2,-front+.012,w-.04,h-.055,.02,'#3a241c']);
  const ribs = compact ? 46 : 92;
  for (let i=1; i<ribs; i++) {
    panels.push([(i/ribs-.5)*(w-.06),h/2,-front+.023,.012,h-.07,.008,'#583226']);
  }
  // The street camera looks down into the case during the coffee handoff.
  glass.push([0,h-.009,0,w-.038,d-.038,1,'#fff',0,-Math.PI/2]);
  for (const side of [-1,1]) {
    trim.push([0,h-.015,side*(front-.016),w,.03,.032,gold],
      [side*post,h-.015,0,.032,.03,d-.064,gold]);
    for (const end of [-1,1]) {
      trim.push([side*post,h/2,end*(front-.017),.025,h-.056,.025,gold]);
    }
    glass.push([side*post,h/2,0,d-.04,h-.055,1,'#fff',side*Math.PI/2]);
  }
  glass.push([0,h/2,front-.018,w-.034,h-.055,1,'#fff']);
  for (const y of compact ? [.046] : [.046,.348]) {
    panels.push([0,y,0,w,.053,d,pine]);
    for (const edge of [-1,1]) trim.push([0,y+edge*.029,0,w,.005,d,gold]);
  }
  lights.push([0,h-.034,front-.016,w-.064,.008,.019,'#fff0bd']);
  if (!compact) lights.push([0,.314,front-.052,w-.064,.01,.019,'#fff0bd']);
  for (const {x,y,items} of trays) {
    trim.push([x,y-.011,0,trayWidth+.009,.01,trayDepth+.01,gold]);
    panels.push([x,y-.004,0,trayWidth,.008,trayDepth,'#ecdabe']);
    for (const [px,,pz,s] of items) {
      shadows.push([px,y+.001,pz,.15*s,.138*s,1,'#361708',0,-Math.PI/2]);
    }
  }
  return {panels,trim,lights,glass,shadows,trays};
}

// One soft contact shadow per serving, in one draw without shadow cameras.
function TrayShadows({items}) {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const shadow = ctx.createRadialGradient(32,32,0,32,32,32);
    shadow.addColorStop(0,'white');
    shadow.addColorStop(.46,'rgba(255,255,255,.8)');
    shadow.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle = shadow;
    ctx.fillRect(0,0,64,64);
    return new CanvasTexture(canvas);
  },[]);
  useEffect(()=>()=>map.dispose(),[map]);
  return <Instances items={items} luminous material={
    <meshBasicMaterial map={map} transparent opacity={.58} depthWrite={false}/>
  }><planeGeometry/></Instances>;
}

export default function BakeryCase({position, compact=false}) {
  const {nodes} = useGLTF('/models/simready/bakery.glb');
  const {panels,trim,lights,glass,shadows,trays} = useMemo(()=>buildCase(compact),[compact]);
  return <group name="Bakery case" position={position} userData={credit}>
    <Instances items={panels} castShadow={false}><boxGeometry/></Instances>
    <Instances items={trim} castShadow={false} material={
      <meshStandardMaterial metalness={.53} roughness={.32}/>
    }><boxGeometry/></Instances>
    <Instances items={lights} luminous><boxGeometry/></Instances>
    <Instances items={glass} luminous material={
      <meshStandardMaterial color="#d7fbff" roughness={.12} transparent opacity={.055} depthWrite={false}/>
    }><planeGeometry/></Instances>
    {!compact && [0,1].map(row=>
      <Print key={row} draw={labels} kind={row} p={[0,.046+row*.302,.341]} s={[1.66,.062]} lit/>
    )}
    <TrayShadows items={shadows}/>
    {trays.map(({id,items}) => {
      const {geometry,material} = nodes[id];
      // A little light from the strip above each tray, even at night on the street.
      return <Instances key={id} items={items} geometry={geometry} castShadow={false} material={
        <meshStandardMaterial map={material.map} normalMap={material.normalMap}
          roughnessMap={material.roughnessMap} roughness={.86}
          emissiveMap={material.map} emissive="#ffecd1" emissiveIntensity={.28}/>
      }/>;
    })}
  </group>;
}
