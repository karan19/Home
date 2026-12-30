import React, { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { SphereGeometry, Vector3 } from 'three';
import { lunarGeometry } from './lunarGeometry.js';
import { streamLunarMaps } from './lunarLoading.js';
import { directSun } from './orbitalLight.js';
import { sunDirection } from './spaceMap.js';
import LunarTrail from './LunarTrail';

const vertexShader=`
  varying vec2 coord;
  varying vec3 point,eye,world;
  void main() {
    coord=uv;
    point=position;
    world=(modelMatrix*vec4(position,1.)).xyz;
    vec4 view=modelViewMatrix*vec4(position,1.);
    eye=-view.xyz*normalMatrix;
    gl_Position=projectionMatrix*view;
  }
`;

const fragmentShader=`
  ${directSun}
  uniform vec3 solar;
  uniform float visibility;
  uniform sampler2D surfaceMap,slopes,dustMap,rockMap;
  uniform bool mapped,measured,granular;
  varying vec2 coord;
  varying vec3 point,eye,world;
  void main() {
    vec3 radial=normalize(point);
    vec3 east=cross(vec3(0.,1.,0.),radial);
    east/=max(length(east),.0001);
    vec3 north=cross(radial,east);
    vec3 rock=mapped ? texture2D(surfaceMap,coord).rgb : vec3(.37);
    vec3 land=measured ? texture2D(slopes,coord).rgb : vec3(.502,.502,.714);
    vec2 slope=(land.rg-128./255.)*1.73;
    vec3 normal=normalize(radial+east*slope.x+north*slope.y);
    float level=step(0.,point.z)*(1.-smoothstep(7.,13.,length(point.xy)));
    normal=normalize(mix(normal,vec3(0.,0.,1.),level));
    vec3 view=normalize(eye);
    float visibilityOfGrains=1.-smoothstep(12.,92.,length(eye));
    float grain=1.;
    if (granular && visibilityOfGrains>.001) {
      // Use metres rather than angular degrees. Blend three projections
      // near the poles to keep grains and stones the same size everywhere.
      vec3 w=pow(abs(radial),vec3(6.));
      w/=max(.001,w.x+w.y+w.z);
      vec3 uv=point*.235;
      vec3 a=texture2D(dustMap,uv.zy).rgb-.5;
      vec3 b=texture2D(dustMap,uv.xz).rgb-.5;
      vec3 c=texture2D(dustMap,uv.xy).rgb-.5;
      vec3 sand=w.x*vec3(0.,a.g,a.r)+w.y*vec3(b.r,0.,b.g)+w.z*vec3(c.rg,0.);
      vec3 crag=texture2D(rockMap,coord*vec2(26.,13.)).rgb-.5;
      vec3 ridges=crag.r*east+crag.g*north;
      float footprint=1.-smoothstep(7.,9.5,length(point.xy));
      normal=normalize(normal+visibilityOfGrains*(1.52*sand+(2.14-1.68*footprint)*ridges));
      grain+=visibilityOfGrains*(w.x*a.b+w.y*b.b+w.z*c.b+.37*crag.b);
    }
    float occlusion=clamp(.5+.69*land.b,.48,1.08);
    vec3 albedo=mix(rock,vec3(rock.g),.54)*grain*occlusion;
    float day=smoothstep(-.034,.018,dot(radial,solar));
    float incidence=max(0.,dot(normal,solar));
    float facing=max(0.,dot(normal,view));
    // Backscatter on dry regolith keeps the sunward limb visible.
    float reflectance=mix(incidence,1.78*incidence/(incidence+facing+.104),.52);
    vec3 face=normalize(cross(dFdx(world),dFdy(world)));
    float shade=sunlightAt(world,face);
    vec3 light=vec3(.008,.012,.018)+vec3(1.14,1.12,1.08)*day*reflectance*shade;
    gl_FragColor=vec4(mix(vec3(.0005,.0007,.001),albedo*light,visibility),1.);
    #include <colorspace_fragment>
  }
`;

export default memo(function LunarBody({radius,flight,walk,solar}) {
  const invalidate=useThree(s=>s.invalidate);
  const request=useRef(null);
  // Undefined is still distant. A failed height request uses a level
  // apron on the same high-resolution sphere as measured terrain.
  const [data,setData]=useState();
  const geometry=useMemo(()=>data===undefined ? new SphereGeometry(radius,112,56,-Math.PI/2) :
    lunarGeometry(radius,data).geometry,[radius,data]);
  useLayoutEffect(()=>{
    if(data!==undefined) flight.lunarGround=geometry;
    return ()=>{
      if (flight.lunarGround===geometry) delete flight.lunarGround;
      geometry.dispose();
    };
  },[flight,geometry,data]);
  const uniforms=useMemo(()=>({
    ...solar.uniforms, slopes:{value:null},surfaceMap:solar.glass.mirrorMoon,dustMap:{value:null},rockMap:{value:null},
    mapped:{value:false},measured:{value:false},granular:{value:false},
    solar:{value:new Vector3().copy(sunDirection)},visibility:{value:1},
  }),[solar]);
  useFrame(()=>{
    uniforms.visibility.value=flight.visibility ?? 1;
    request.current?.update();
  });
  useEffect(()=>{
    const stream=streamLunarMaps(flight,uniforms,setData,invalidate);
    request.current=stream;
    stream.update();
    return ()=>{
      request.current=null;
      stream.dispose();
    };
  },[flight,uniforms,invalidate]);
  return <mesh name="Moon" geometry={geometry}>
    <shaderMaterial uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} toneMapped={false}/>
    {data!==undefined && <LunarTrail geometry={geometry} walk={walk} flight={flight} solar={solar}/>}
  </mesh>;
});
