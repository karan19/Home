import React, { memo, useEffect, useLayoutEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3 } from 'three';
import { lunarGeometry } from './lunarGeometry.js';
import LunarTrail from './LunarTrail';

const vertexShader=`
  varying vec2 coord;
  varying vec3 point;
  varying vec3 eye;
  void main() {
    coord=uv;
    point=position;
    vec4 view=modelViewMatrix*vec4(position,1.);
    eye=-view.xyz*normalMatrix;
    gl_Position=projectionMatrix*view;
  }
`;

const fragmentShader=`
  uniform vec3 solar;
  uniform float visibility;
  uniform sampler2D surfaceMap, slopes;
  uniform bool mapped;
  varying vec2 coord;
  varying vec3 point;
  varying vec3 eye;
  void main() {
    vec3 radial=normalize(point);
    vec3 east=cross(vec3(0.,1.,0.),radial);
    east/=max(length(east),.0001);
    vec3 north=cross(radial,east);
    vec3 rock=mapped ? texture2D(surfaceMap,coord).rgb : vec3(.36);
    vec2 uvN=vec2(coord.x,1.-coord.y);
    vec4 land=texture2D(slopes,uvN);
    // The fine ejecta layer resolves on close passes and disappears into
    // the mip levels at station distance. Leave the landing site level.
    vec4 dust=texture2D(slopes,uvN*8.+vec2(.28,.41));
    vec4 grit=texture2D(slopes,uvN*36.+vec2(.13,.53));
    float rough=.56+.47*smoothstep(.065,.38,rock.g);
    vec2 powder=(dust.rg-128./255.)*.48+(grit.rg-128./255.)*.29;
    vec2 slope=(land.rg-128./255.)*1.55+(dust.rg-128./255.)*.24+powder;
    vec3 normal=normalize(radial+rough*(east*slope.x+north*slope.y));
    float level=step(0.,point.z)*(1.-smoothstep(6.,11.,length(point.xy)));
    normal=normalize(mix(normal,vec3(powder,1.),level));
    float grain=1.+.09*(land.a-.5)+.22*(dust.a-.5)+.36*(grit.a-.5)+.15*(dust.b-.5);
    float occlusion=clamp(.76+.45*land.b+.095*(dust.b-.5),.45,1.1);
    vec3 albedo=mix(rock,vec3(rock.g),.62)*grain*occlusion;
    float day=smoothstep(-.045,.038,dot(radial,solar));
    float incidence=max(0.,dot(normal,solar));
    float facing=max(0.,dot(normal,normalize(eye)));
    // Dust backscatter keeps the illuminated limb visible at grazing angles.
    float reflectance=mix(incidence,2.*incidence/(incidence+facing+.13),.43);
    vec3 light=vec3(.042,.059,.09)+vec3(1.38,1.35,1.32)*day*reflectance;
    gl_FragColor=vec4(mix(vec3(.001,.002,.008),albedo*light,visibility),1.);
    #include <colorspace_fragment>
  }
`;

export default memo(function LunarBody({radius,flight,walk}) {
  const invalidate=useThree(s=>s.invalidate);
  const {geometry,slopes}=useMemo(()=>lunarGeometry(radius),[radius]);
  useLayoutEffect(()=>{
    if (!flight) return;
    flight.lunarGround=geometry;
    return ()=>{if (flight.lunarGround===geometry) delete flight.lunarGround;};
  },[flight,geometry]);
  const uniforms=useMemo(()=>({
    slopes:{value:slopes},mapped:{value:false},surfaceMap:{value:null},
    solar:{value:new Vector3(-.7,.4,.55).normalize()},visibility:{value:1},
  }),[slopes]);
  useFrame(()=>{
    if (flight?.sunDirection) uniforms.solar.value.copy(flight.sunDirection).normalize();
    uniforms.visibility.value=flight?.visibility ?? 1;
  });
  useEffect(()=>{
    let active=true;
    const map=new TextureLoader().load('/lroc_color_poles_1k.jpg',texture=>{
      if (!active) return;
      texture.colorSpace=SRGBColorSpace;
      texture.wrapS=RepeatWrapping;
      texture.anisotropy=4;
      uniforms.surfaceMap.value=texture;
      uniforms.mapped.value=true;
      invalidate();
    });
    return ()=>{
      active=false;
      map.dispose();
      geometry.dispose();
      slopes.dispose();
    };
  },[uniforms,geometry,slopes,invalidate]);
  return <mesh name="Moon" geometry={geometry}>
    <shaderMaterial uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} toneMapped={false}/>
    {walk && <LunarTrail geometry={geometry} walk={walk}/>}
  </mesh>;
});
