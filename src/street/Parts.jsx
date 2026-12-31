import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CanvasTexture, Color, DoubleSide, Object3D, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { architecturalFinish, buildOccupancy } from './architecture.js';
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

export function Glazing({items,opacity=.2,coastal=false}) {
  const uniforms=useMemo(()=>({...reflection,tint:{value:opacity},coastal:{value:coastal}}),[opacity,coastal]);
  return <Instances items={items} castShadow={false} material={
    <shaderMaterial transparent depthWrite={false} depthTest side={DoubleSide} forceSinglePass
      uniforms={uniforms}
      vertexShader={`
        varying vec3 ray, axis, colour, glassPoint;
        varying vec2 pane, extent;
        void main(){
          mat4 windowFrame=modelMatrix*instanceMatrix;
          vec4 world=windowFrame*vec4(position,1.);
          // Reflect about local vertical even at the far side of the
          // globe. A moving lot must not tip its horizon on every lap.
          axis=normalize(instanceMatrix[2].xyz);
          glassPoint=(instanceMatrix*vec4(position,1.)).xyz;
          vec3 look=isOrthographic ? vec3(0.,0.,-1.)*mat3(viewMatrix) : world.xyz-cameraPosition;
          ray=look*mat3(modelMatrix);
          pane=uv;
          extent=vec2(length(windowFrame[0].xyz),length(windowFrame[1].xyz));
          colour=instanceColor;
          gl_Position=projectionMatrix*viewMatrix*world;
        }
      `}
      fragmentShader={`
        varying vec3 ray, axis, colour, glassPoint;
        varying vec2 pane, extent;
        uniform sampler2D garden;
        uniform float skyPower,tint;
        uniform bool coastal;
        void main(){
          vec3 incoming=normalize(ray);
          // Two layers of glass, with a slight bow between setting blocks.
          vec3 tangent=vec3(axis.z,0.,-axis.x);
          vec2 bow=(pane-.5)*min(extent,vec2(2.5))*.006;
          vec3 direction=reflect(incoming,normalize(axis+tangent*bow.x+vec3(0.,bow.y,0.)));
          // Nearby trees and houses shift across successive windows,
          // even for the orthographic camera. The sea is at infinity.
          vec3 target=coastal?direction:normalize(direction*18.+glassPoint-vec3(0.,1.57,0.));
          vec2 lookup=vec2(atan(target.z,target.x)*.159154943+.534,
            asin(clamp(target.y,-1.,1.))*.295+.504);
          vec3 sky=textureLod(garden,lookup,.73).rgb;
          // A second, weaker reflection from the inner sheet at grazing angles.
          sky=mix(sky,textureLod(garden,lookup+direction.xz*.00173,1.28).rgb,.24);
          vec2 gap=min(pane,1.-pane)*extent;
          float edge=min(gap.x,gap.y);
          float rim=1.-smoothstep(.002,.018,edge);
          float seal=1.-smoothstep(.01,.082,edge);
          float f=.074+.926*pow(1.-clamp(abs(dot(incoming,axis)),0.,1.),4.7);
          float outdoor=smoothstep(.08,.65,skyPower);
          float sheen=smoothstep(-.19,.26,target.y);
          float strength=tint*(.56+outdoor*.88)+f*.79+.086*sheen*outdoor;
          // The highlight-preserving pack is deliberately dark. Bring
          // back skylight while retaining the silhouettes at the horizon.
          vec3 radiance=sky*sky*vec3(30.,26.,26.);
          radiance=mix(radiance,vec3(dot(radiance,vec3(.28,.62,.1))),.17);
          if(coastal) {
            // The sheltered bay has an unbroken horizon instead of a
            // tree line. Keep a little of the panorama at the shore.
            float band=smoothstep(-.013,.018,direction.y);
            vec3 water=mix(vec3(.014,.137,.159),vec3(.21,.395,.461),exp(-8.*abs(direction.y)));
            vec3 marineSky=mix(vec3(1.13,1.28,1.26),vec3(.20,.49,.93),sqrt(max(direction.y,0.)));
            radiance=mix(radiance,mix(water,marineSky,band),.74);
          }
          vec3 reflected=radiance*skyPower*(.44+.54*sqrt(f))*vec3(.72,.91,1.);
          reflected+=colour*(.012+skyPower*(.066+.203*sheen));
          reflected+=vec3(.018,.035,.061)*sheen*(1.-outdoor);
          // The room side reflects the much dimmer interior during
          // the day. Preserve visibility through to the actual street.
          if(!coastal && !gl_FrontFacing && tint>.17) {
            strength*=mix(.84,.47,outdoor);
            reflected=mix(vec3(.34,.217,.122),reflected*.46,.46+.53*outdoor);
          }
          reflected*=1.-seal*.50;
          gl_FragColor=vec4(mix(reflected,vec3(.01,.052,.047),rim*.82),
            clamp(strength+rim*.27+seal*.09,.075,.88));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `}/>
  }><planeGeometry/></Instances>;
}

// The box shader owns the local texture projection, so the global street
// finish passes through here. Specular lighting still follows the sky.
function BuildingSurface({boxes,illuminate}) {
  const field=useMemo(()=>buildOccupancy(boxes),[boxes]);
  useEffect(()=>()=>field.structureField.value.dispose(),[field]);
  const material=useMemo(()=>{
    const finish=new MeshStandardMaterial({roughness:.59,userData:{surface:'architecture'}});
    finish.customProgramCacheKey=()=>illuminate?'building-bounce':'building';
    finish.onBeforeCompile=shader=>{
      illuminate?.(shader);
      architecturalFinish(shader,field);
    };
    return finish;
  },[illuminate,field]);
  useEffect(()=>()=>material.dispose(),[material]);
  return <primitive object={material} attach="material"/>;
}

export function Parts({ build, night = false, frame, shellMaterial, architecture=false, illuminate }) {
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
    {!!boxes.length && <Instances frame={frame} items={boxes} material={architecture ? <BuildingSurface boxes={boxes} illuminate={illuminate}/> : shellMaterial}><boxGeometry /></Instances>}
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
