import React, { memo, useEffect, useLayoutEffect, useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import { SRGBColorSpace } from 'three';
import AssetBoundary from '../components/AssetBoundary';
import CabinSurface from './CabinSurface';
import { Sign } from './Parts';
import { concourseOrigin } from './stationWalk.js';
import { concourseGeometry } from './concourseGeometry.js';
import { galleryPanels, globes } from './meridianGallery.js';

function Gallery() {
  const texture=useTexture('/surfaces/gallery.webp');
  const panels=useMemo(galleryPanels,[]);
  useLayoutEffect(()=>{
    texture.colorSpace=SRGBColorSpace;
    texture.anisotropy=8;
    texture.needsUpdate=true;
    return ()=>panels.dispose();
  },[panels,texture]);
  return <mesh geometry={panels} name="Earth and Moon · eight studies">
    <meshBasicMaterial map={texture} toneMapped={false}/>
  </mesh>;
}

// The same orbital maps wrap two polished physical globes. Their lamps
// and reflected brass stay in the room as the player moves past.
const vertex=`
  varying vec2 coord;
  varying vec3 radial,eye;
  void main(){
    radial=normal;
    coord=uv;
    vec4 p=modelViewMatrix*vec4(position,1.);
    eye=-p.xyz*normalMatrix;
    gl_Position=projectionMatrix*p;
  }
`;
const fragment=`
  varying vec2 coord;
  varying vec3 radial,eye;
  uniform bool lunar;
  uniform sampler2D atlas;
  void main() {
    vec3 n=normalize(radial), v=normalize(eye);
    vec3 light=normalize(vec3(-.51,.67,.55));
    vec3 image=texture2D(atlas,vec2(fract(coord.x+(lunar?0.:-.27)),coord.y)).rgb;
    float incidence=max(0.,dot(n,light));
    float edge=1.-clamp(dot(n,v),0.,1.);
    vec3 lacquer=reflect(-v,n);
    vec3 radiance=vec3(.138,.158,.188)+vec3(1.3,1.225,1.16)*pow(incidence,.64);
    vec3 illuminated=image*radiance;
    illuminated+=vec3(1.,.89,.72)*pow(max(dot(light,lacquer),0.),164.)*.39;
    illuminated+=vec3(.27,.39,.56)*pow(edge,4.)*.45;
    illuminated+=vec3(.15,.083,.038)*smoothstep(.82,1.,-n.y);
    gl_FragColor=vec4(illuminated,1.);
    #include <colorspace_fragment>
  }
`;
function Globe({exhibit,solar}) {
  const {name,km,x,z,radius}=exhibit;
  const lunar=name==='Moon',yaw=-Math.sign(x)*Math.PI/2;
  const uniforms=useMemo(()=>({
    atlas:lunar?solar.glass.mirrorMoon:solar.glass.mirrorEarth,lunar:{value:lunar},
  }),[lunar,solar]);
  return <group position={[x,0,z]} rotation-y={yaw}>
    <mesh position-y={1.8} name={name+' scale model'}>
      <sphereGeometry args={[radius,80,48,-Math.PI/2]}/>
      <shaderMaterial uniforms={uniforms} vertexShader={vertex} fragmentShader={fragment} toneMapped={false}/>
    </mesh>
    <Sign text={name.toUpperCase()+'  ·  '+Math.round(km).toLocaleString('en-US')+' km'}
      width={.91} height={.108} position={[0,.511,.721]} face="bold 122px Arial" color="#ffe4af"/>
    <Sign text="1 cm represents 100 km" width={.91} height={.077} position={[0,.39,.721]}
      face="98px Arial" color="#eee1cb"/>
  </group>;
}

export default memo(function StationConcourse({solar}) {
  const geometry=useMemo(concourseGeometry,[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <group name="Meridian · Arrivals" position={concourseOrigin}>
    <mesh geometry={geometry}><CabinSurface tagged/></mesh>
    <AssetBoundary id="Meridian gallery"><Gallery/></AssetBoundary>
    {globes.map(exhibit=><Globe key={exhibit.name} exhibit={exhibit} solar={solar}/>)}
    <Sign text="OBSERVATION LIFT" width={3.9} height={.49} position={[0,3.41,9.68]} yaw={Math.PI} color="#ffdea7"/>
    <Sign text="B E R T H   1 9" width={3.4} height={.49} position={[0,3.41,-9.68]} color="#ffdea7"/>
  </group>;
});
