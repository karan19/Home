import React, { memo, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { DoubleSide, RepeatWrapping, SRGBColorSpace } from 'three';
import { equatorKm, poleKm, ringInnerKm, ringOuterKm, saturnRadius, saturnRotation } from './saturnSystem.js';
import { saturnOptics, saturnClouds, saturnRings } from './saturnLight.js';

const vertex=`
  varying vec3 point,eye;
  varying vec2 chart;
  void main() {
    chart=uv;
    #ifdef RING
      point=vec3(position.x,0.,-position.y);
    #else
      point=position*vec3(1.,${poleKm/equatorKm},1.);
    #endif
    vec4 p=modelViewMatrix*vec4(point,1.);
    eye=-p.xyz*mat3(modelViewMatrix);
    gl_Position=projectionMatrix*p;
  }
`;

const planet=saturnOptics+saturnClouds+`
  varying vec3 point,eye;
  varying vec2 chart;
  void main() {
    gl_FragColor=vec4(shadeClouds(point,normalize(eye),texture2D(saturnGas,chart).rgb),1.);
    #include <colorspace_fragment>
  }
`;
const rings=saturnOptics+saturnRings+`
  varying vec3 point,eye;
  uniform float highlight;
  void main() {
    float r=length(point.xz);
    vec4 icy=shadeIce(point,normalize(eye));
    vec3 colour=icy.rgb;
    float alpha=icy.a;
    // A hairline follows the student's chosen radius, with a soft fringe
    // visible even over one of the dark divisions.
    if(highlight>0.) {
      float width=max(90.,.9*fwidth(r)*km);
      float diff=abs(r*km-highlight);
      float line=1.-smoothstep(.12*width,1.4*width,diff);
      float glow=.44*exp(-diff/(3.*width));
      colour=mix(colour,vec3(.22,.91,.96),max(line,glow));
      alpha=max(alpha,max(line,glow));
    }
    gl_FragColor=vec4(colour,alpha);
    #include <colorspace_fragment>
  }
`;
const files=['/surfaces/saturn.webp','/surfaces/saturn-rings.png'];
const ringDefines={RING:1};
export default memo(function Saturn({flight,system,solar}) {
  const group=useRef();
  const invalidate=useThree(state=>state.invalidate);
  const [clouds,ice]=useTexture(files);
  const uniforms=useMemo(()=>({
    saturnGas:solar.saturn.saturnGas,saturnIce:solar.saturn.saturnIce,highlight:{value:0},
  }),[solar]);
  useLayoutEffect(()=>{
    clouds.wrapS=RepeatWrapping;
    for(const map of [clouds,ice]) {
      map.colorSpace=SRGBColorSpace;
      map.anisotropy=4;
      map.needsUpdate=true;
    }
    uniforms.saturnGas.value=clouds;
    uniforms.saturnIce.value=ice;
    system.loaded=true;
    invalidate();
    return ()=>{
      uniforms.saturnGas.value=uniforms.saturnIce.value=null;
      delete system.loaded;
    };
  },[system,clouds,ice,invalidate,uniforms]);
  useFrame(()=>{
    uniforms.highlight.value=system.highlight;
    group.current.visible=flight.position.distanceToSquared(system.center)<85000**2;
  });
  return <group name="Saturn" position={system.center} quaternion={saturnRotation} scale={saturnRadius} ref={group}>
    <mesh name="Cloud tops">
      <sphereGeometry args={[1,192,112,-Math.PI/2]}/>
      <shaderMaterial vertexShader={vertex} fragmentShader={planet} toneMapped={false} uniforms={uniforms}/>
    </mesh>
    <mesh name="Icy rings" renderOrder={-1}>
      <ringGeometry args={[ringInnerKm/equatorKm,ringOuterKm/equatorKm,768,1]}/>
      <shaderMaterial vertexShader={vertex} fragmentShader={rings} defines={ringDefines} transparent
        side={DoubleSide} forceSinglePass depthWrite={false} toneMapped={false} uniforms={uniforms}/>
    </mesh>
  </group>;
});
