import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { CanvasTexture, Color, Object3D, SRGBColorSpace } from 'three';

// Batch the fixed architectural details per building so even a full block of
// windows, timber slats and pavement stones takes only a few draw calls.
export function Instances({ items, children, luminous, geometry = null, material, frame, castShadow = !luminous }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const pose = new Object3D(), color = new Color();
    items.forEach(([x,y,z,w,h,d,c,ry=0,rx=0,rz=0], i) => {
      if (frame) pose.position.set(0,y,0);
      else pose.position.set(x,y,z);
      pose.scale.set(w, h, d);
      pose.rotation.set(rx, ry, rz, 'YXZ');
      pose.updateMatrix();
      if (frame) pose.matrix.premultiply(frame(x,z));
      ref.current.setMatrixAt(i, pose.matrix);
      ref.current.setColorAt(i, color.set(c));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [items, frame]);
  return <instancedMesh ref={ref} args={[geometry,null,items.length]} castShadow={castShadow} receiveShadow={!luminous}>
    {children}
    {material ?? (luminous ? <meshBasicMaterial toneMapped={false}/> : <meshStandardMaterial roughness={.79}/>)}
  </instancedMesh>;
}

export function Parts({ build, night = false, frame }) {
  const { boxes, tubes, leaves, lamps } = useMemo(() => {
    const boxes = [], tubes = [], leaves = [], lamps = [];
    build({
      box: (...args) => boxes.push(args),
      tube: (x,y,z,r,h,c,ry,rx,rz) => tubes.push([x,y,z,r,h,r,c,ry,rx,rz]),
      leaf: (...args) => leaves.push(args),
      glow: (...args) => (night ? lamps : boxes).push(args),
      night,
    });
    return { boxes, tubes, leaves, lamps };
  }, [build, night]);
  return <>
    {!!boxes.length && <Instances frame={frame} items={boxes}><boxGeometry /></Instances>}
    {!!tubes.length && <Instances frame={frame} items={tubes}><cylinderGeometry args={[1,1,1,16]}/></Instances>}
    {!!leaves.length && <Instances frame={frame} items={leaves}><icosahedronGeometry args={[1,1]}/></Instances>}
    {!!lamps.length && <Instances frame={frame} items={lamps} luminous><boxGeometry /></Instances>}
  </>;
}

export function Sign({ text, width, height, position, yaw = 0, color = '#fff4d9', face = 'bold 108px Arial' }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.height = 160;
    canvas.width = Math.round(canvas.height * width / height);
    const ctx = canvas.getContext('2d');
    ctx.font = face;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height * .54, canvas.width * .98);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }, [text, width, height, color, face]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <mesh position={position} rotation-y={yaw}>
    <planeGeometry args={[width,height]}/>
    <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false}/>
  </mesh>;
}

// A soft pool beneath a lamp or window without a shadow map per fixture.
export function Pool({ ref, x, z, width, depth, y=.018, opacity=.45, color='#ffbf65' }) {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'white');
    g.addColorStop(.52,'rgba(255,255,255,.45)');
    g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0,0,128,128);
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  return <mesh ref={ref} position={[x,y,z]} rotation-x={-Math.PI/2} raycast={()=>null}>
    <planeGeometry args={[width,depth]}/>
    <meshBasicMaterial color={color} map={map} transparent opacity={opacity} depthWrite={false} toneMapped={false}/>
  </mesh>;
}
