import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CanvasTexture, Color, DoubleSide, Object3D, SRGBColorSpace } from 'three';
import { reflection } from './surfaceFinish.js';

export const StreetBatches=React.createContext(null);

// Batch the fixed architectural details per building so even a full block of
// windows, timber slats and pavement stones takes only a few draw calls.
export function Instances({ items, children, luminous, geometry = null, material, frame, castShadow = !luminous }) {
  const ref = useRef();
  const batches=React.useContext(StreetBatches);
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
    if(batches && (frame || items.length>=8)) return batches.add(ref.current);
  }, [items, frame, batches, geometry]);
  return <instancedMesh ref={ref} args={[geometry,null,items.length]} castShadow={castShadow} receiveShadow={!luminous}>
    {children}
    {material ?? (luminous ? <meshBasicMaterial toneMapped={false}/> : <meshStandardMaterial roughness={.79}/>)}
  </instancedMesh>;
}

// An edge radius on high-touch parts catches highlights. Keep large floor
// boards and the repeating architectural frames on the simple box batch.
function Moldings({items,frame,metal}) {
  const geometry=useMemo(()=>new RoundedBoxGeometry(1,1,1,1,metal?.063:.128),[metal]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  const material=metal ? <meshStandardMaterial metalness={.46} roughness={.36} userData={{surface:'metal'}}/>
    : <meshStandardMaterial roughness={.73} userData={{surface:'rubber'}}/>;
  return <Instances items={items} frame={frame} geometry={geometry} material={material}/>;
}

export function Glazing({items,opacity=.2}) {
  const uniforms=useMemo(()=>({...reflection,tint:{value:opacity}}),[opacity]);
  return <Instances items={items} castShadow={false} material={
    <shaderMaterial transparent depthWrite={false} depthTest side={DoubleSide} forceSinglePass
      uniforms={uniforms}
      vertexShader={`
        varying vec3 ray, axis, colour;
        varying vec2 pane, extent;
        void main(){
          mat4 windowFrame=modelMatrix*instanceMatrix;
          vec4 world=windowFrame*vec4(position,1.);
          axis=normalize(windowFrame[2].xyz);
          ray=isOrthographic ? vec3(0.,0.,-1.)*mat3(viewMatrix) : world.xyz-cameraPosition;
          pane=uv;
          extent=vec2(length(windowFrame[0].xyz),length(windowFrame[1].xyz));
          colour=instanceColor;
          gl_Position=projectionMatrix*viewMatrix*world;
        }
      `}
      fragmentShader={`
        varying vec3 ray, axis, colour;
        varying vec2 pane, extent;
        uniform sampler2D garden;
        uniform float skyPower,tint;
        void main(){
          vec3 incoming=normalize(ray);
          vec3 direction=reflect(incoming,normalize(axis));
          vec2 lookup=vec2(atan(direction.z,direction.x)*.159154943+.5,
            asin(clamp(direction.y,-1.,1.))*.318309886+.5);
          vec3 sky=textureLod(garden,lookup,.79).rgb;
          vec2 gap=min(pane,1.-pane)*extent;
          float rim=1.-smoothstep(.001,.014,min(gap.x,gap.y));
          // Fresnel reflection at an air / glass boundary. Blend a thin
          // sea-green edge and the reflected sky with the room behind it.
          float f=.04+.96*pow(1.-clamp(abs(dot(incoming,axis)),0.,1.),5.);
          vec3 direct=8.*sky*sky*skyPower;
          float strength=clamp(tint*.64+f*.76+rim*.26,.06,.85);
          vec3 reflected=direct*(.34+.66*sqrt(f));
          reflected+=colour*vec3(.62,.79,.87)*(.1+.6*skyPower);
          gl_FragColor=vec4(mix(reflected,vec3(.036,.155,.142),rim*.71),strength);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `}/>
  }><planeGeometry/></Instances>;
}

export function Parts({ build, night = false, frame, shellMaterial }) {
  const { boxes, tubes, leaves, lamps, pads, metals, rods, balls } = useMemo(() => {
    const boxes = [], tubes = [], leaves = [], lamps = [];
    const pads=[], metals=[], rods=[], balls=[];
    build({
      pad:(...args)=>pads.push(args),
      metal:(...args)=>metals.push(args),
      rod:(x,y,z,r,h,c,ry,rx,rz)=>rods.push([x,y,z,r,h,r,c,ry,rx,rz]),
      ball:(x,y,z,r,c)=>balls.push([x,y,z,r,r,r,c]),
      box: (...args) => boxes.push(args),
      tube: (x,y,z,r,h,c,ry,rx,rz) => tubes.push([x,y,z,r,h,r,c,ry,rx,rz]),
      leaf: (...args) => leaves.push(args),
      glow: (...args) => (night ? lamps : boxes).push(args),
      night,
    });
    return { boxes, tubes, leaves, lamps, pads, metals, rods, balls };
  }, [build, night]);
  return <>
    {!!boxes.length && <Instances frame={frame} items={boxes} material={shellMaterial}><boxGeometry /></Instances>}
    {!!tubes.length && <Instances frame={frame} items={tubes}><cylinderGeometry args={[1,1,1,16]}/></Instances>}
    {!!leaves.length && <Instances frame={frame} items={leaves}><icosahedronGeometry args={[1,1]}/></Instances>}
    {!!pads.length && <Moldings items={pads} frame={frame}/>}
    {!!metals.length && <Moldings items={metals} frame={frame} metal/>}
    {!!rods.length && <Instances frame={frame} items={rods} material={
      <meshStandardMaterial metalness={.66} roughness={.28} userData={{surface:'metal'}}/>
    }><cylinderGeometry args={[1,1,1,24]}/></Instances>}
    {!!balls.length && <Instances frame={frame} items={balls} material={
      <meshStandardMaterial roughness={.53} userData={{surface:'rubber'}}/>
    }><sphereGeometry args={[1,36,22]}/></Instances>}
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
