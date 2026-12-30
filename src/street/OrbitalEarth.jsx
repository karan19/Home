import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MathUtils, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3 } from 'three';
import { homeCenter, homeLongitude, homeTilt as tilt, orbitalSun } from './spaceMap.js';
import { earthRadiusInView } from './missionScale.js';

// The daytime composite already contains real clouds. Only add scattered
// light along the limb, plus Black Marble on the unlit hemisphere.
const vertexShader=`
  varying vec2 coord;
  varying vec3 radial, toEye;
  void main(){
    coord=uv+vec2(${homeLongitude},0.);
    radial=position;
    vec4 view=modelViewMatrix*vec4(position,1.);
    toEye=-view.xyz*normalMatrix;
    gl_Position=projectionMatrix*view;
  }
`;
const fragmentShader=`
  varying vec2 coord;
  varying vec3 radial, toEye;
  uniform sampler2D marble, cities;
  uniform vec3 sun;
  uniform float fade;
  void main(){
    vec3 n=normalize(radial), v=normalize(toEye);
    vec3 albedo=texture2D(marble,coord).rgb;
    float lights=texture2D(cities,coord).r;
    float mu=dot(n,sun);
    float day=smoothstep(-.105,.105,mu);
    float rim=1.-max(0.,dot(n,v));
    vec3 atmosphere=vec3(.19,.48,.94)*(.015+.38*pow(rim,2.)+.28*pow(rim,9.));
    vec3 sunlit=albedo*(.16+1.27*sqrt(max(0.,mu)))+atmosphere;
    vec3 dark=vec3(.0008,.0018,.0045)+.007*albedo+vec3(1.,.61,.29)*lights*lights*.75;
    vec3 color=mix(dark,sunlit,day);
    color+=vec3(.025,.075,.16)*pow(rim,7.)*(1.-day);
    gl_FragColor=vec4(color,fade);
    #include <colorspace_fragment>
  }
`;

// Set the pole 42.4 degrees off the launch vertical. Offset the texture
// longitude so the Pacific Northwest faces the pad at the start of flight.
const pole=new Vector3(1,0,0);
export default function OrbitalEarth({flight,solar}) {
  const body=useRef();
  const invalidate=useThree(s=>s.invalidate);
  const uniforms=useMemo(()=>({
    marble:solar.glass.mirrorEarth, cities:{value:null},
    sun:{value:orbitalSun.clone().applyAxisAngle(pole,-tilt)},
    fade:{value:0},
  }),[solar]);
  useEffect(()=>{
    let active=true;
    flight.earthAssets=0;
    flight.earthAvailable=false;
    const settle=()=>{if(active){flight.earthAssets++;invalidate();}};
    const loader=new TextureLoader();
    function load(name,key) {
      const texture=loader.load('/surfaces/'+name+'.webp',map=>{
        if(!active) return;
        map.wrapS=RepeatWrapping;
        if(key==='marble') {
          map.colorSpace=SRGBColorSpace;
          flight.earthAvailable=true;
        }
        uniforms[key].value=map;
        settle();
      },undefined,settle);
      return texture;
    }
    const maps=[load('earth','marble'),load('lights','cities')];
    return ()=>{
      active=false;
      maps.forEach(map=>map.dispose());
      uniforms.marble.value=uniforms.cities.value=null;
    };
  },[flight,invalidate,uniforms]);
  useFrame(()=>{
    const h=flight.homeHeight;
    const fade=uniforms.marble.value?MathUtils.smoothstep(h,139,226):0;
    flight.orbitOnly=fade===1;
    body.current.visible=fade>0;
    if(!fade) return;
    const radius=earthRadiusInView(flight);
    solar.glass.earthSphere.value.w=radius;
    body.current.scale.setScalar(radius+.36*(1-fade));
    uniforms.fade.value=fade;
  },-.74);
  return <mesh ref={body} position={homeCenter} rotation-x={tilt} visible={false} renderOrder={-2}>
    <sphereGeometry args={[1,128,80]}/>
    <shaderMaterial transparent vertexShader={vertexShader} fragmentShader={fragmentShader}
      toneMapped={false} uniforms={uniforms}/>
  </mesh>;
}
