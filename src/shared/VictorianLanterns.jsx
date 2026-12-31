import React, { memo, useEffect, useMemo } from 'react';
import { AdditiveBlending } from 'three';
import { useGLTF } from '@react-three/drei';
import { simReadyCredit } from './SimReady';
import { Instances } from '../street/Parts';
import { lampPost } from '../config/outsideCoordinates';
import { lanternGeometry } from './lanternGeometry';
import { reflection } from '../street/surfaceFinish';

const bulbPath='/models/simready/bulb.glb';

// Reuse the supplier's bayonet base, filament and envelope at 1:1 scale
// for both rows and the garden. Lighting changes only the glass material.
function Bulbs({items,frame,night}) {
  const {scene}=useGLTF(bulbPath);
  const {metal,glass}=useMemo(()=>{
    const parts={};
    scene.traverse(mesh=>{
      if(mesh.isMesh) parts[mesh.material.transparent?'glass':'metal']=mesh;
    });
    return parts;
  },[scene]);
  const base=useMemo(()=>metal.material.clone(),[metal]);
  useEffect(()=>()=>base.dispose(),[base]);
  const envelope=useMemo(()=>{
    const surface=glass.material.clone();
    if(night) {
      surface.emissive.set('#ffdda4');
      surface.emissiveIntensity=12;
      surface.opacity=1;
      surface.transparent=false;
    }
    return surface;
  },[glass,night]);
  useEffect(()=>()=>envelope.dispose(),[envelope]);
  return <group name="P21W clear bulbs" userData={simReadyCredit}>
    <Instances items={items} frame={frame} geometry={metal.geometry} castShadow={false}
      material={<primitive object={base} attach="material"/>}/>
    <Instances items={items} frame={frame} geometry={glass.geometry} luminous
      material={<primitive object={envelope} attach="material"/>}/>
  </group>;
}

// Use a tinted basic glass as the portable material in the GLB. In the
// live scene each face reflects the sky and catches spill from the bulb.
function fitGlass(shader) {
  Object.assign(shader.uniforms,reflection);
  shader.vertexShader=`
      varying vec3 sight,axis;
      varying vec2 pane;
      void main() {
        mat4 post=modelMatrix*instanceMatrix;
        vec4 surface=post*vec4(position,1.);
        sight=isOrthographic ? vec3(0.,0.,-1.)*mat3(viewMatrix) : surface.xyz-cameraPosition;
        axis=mat3(post)*normal;
        pane=uv;
        gl_Position=projectionMatrix*viewMatrix*surface;
      }
    `;
  shader.fragmentShader=`
      uniform sampler2D garden;
      uniform float skyPower,opacity;
      varying vec3 sight,axis;
      varying vec2 pane;
      void main() {
        float lit=step(.21,opacity);
        vec2 p=vec2(fract(4.*pane.x),pane.y);
        vec2 edge=min(p,1.-p);
        float seam=1.-smoothstep(.01,.075,min(edge.x,edge.y));
        vec3 ray=normalize(sight);
        vec3 n=normalize(axis);
        float fresnel=pow(1.-clamp(abs(dot(ray,n)),0.,1.),4.);
        vec3 r=reflect(ray,n);
        vec2 uvSky=vec2(atan(r.z,r.x)*.15915494+.5,asin(clamp(r.y,-1.,1.))*.31830989+.5);
        vec3 sky=textureLod(garden,uvSky,1.6).rgb;
        vec3 daylight=vec3(.38,.49,.51)+sky*sky*4.*skyPower;
        vec2 offset=(p-.5)*vec2(1.05,.83);
        float core=exp(-dot(offset,offset)*6.);
        vec3 candle=mix(vec3(.48,.175,.036),vec3(2.45,1.07,.29),core);
        vec3 panel=mix(daylight,candle,lit);
        panel=mix(panel,sky*sky*6.*skyPower,fresnel*.54);
        // Leaded corners and a narrow bevel catch a line of sky light.
        float bevel=1.-smoothstep(.002,.011,abs(min(edge.x,edge.y)-.064));
        panel=panel*(1.-.42*seam)+bevel*vec3(.29,.25,.18);
        gl_FragColor=vec4(panel,clamp(opacity+.43*fresnel+.13*seam,.16,.9));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `;
}

function CrownGlass({night}) {
  return <meshBasicMaterial transparent depthWrite={false} color={night?'#ffcf89':'#c5dddd'}
    opacity={night?.29:.15} onBeforeCompile={fitGlass}/>;
}

// A single instanced draw. Keep a metre-based halo at every depth
// and honour foreground occlusion by walls, foliage and passing cars.
function Glow() {
  return <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false}
    vertexShader={`
      varying vec2 radial;
      void main() {
        vec4 source=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        float size=length(instanceMatrix[0].xyz);
        source.xy+=position.xy*size;
        // Bring the glow just in front of the glass along the sight ray.
        // A plain Z shift causes parallax towards the edges of the view.
        float lift=.29*size;
        if(isOrthographic) source.z+=lift;
        else source.xyz*=1.-lift/max(.8,-source.z);
        radial=uv*2.-1.;
        gl_Position=projectionMatrix*source;
      }
    `}
    fragmentShader={`
      varying vec2 radial;
      void main() {
        float d=dot(radial,radial);
        float haze=.55*exp(-82.*d)+.25*exp(-13.*d)+.055*exp(-4.*d);
        gl_FragColor=vec4(1.,.59,.245,haze*(1.-smoothstep(.64,1.,d)));
      }
    `}/>;
}

export default memo(function VictorianLanterns({posts,frame,night,garden=false}) {
  const forms=useMemo(()=>lanternGeometry(garden),[garden]);
  useEffect(()=>()=>Object.values(forms).forEach(g=>g.dispose()),[forms]);
  const {bases,bulbs,glows}=useMemo(()=>{
    const scale=garden ? lampPost.gardenScale : 1;
    const center=lampPost.bulbY*scale;
    const row=(y,s)=>posts.map(([x,z])=>[x,y,z,s,s,s,'#ffffff']);
    return {bases:row(0,scale),bulbs:row(center-lampPost.glassCenter,1),glows:row(center,scale)};
  },[posts,garden]);
  return <group name={garden?'Lamp_Posts':'Cast-iron lanterns'}>
    <Instances items={bases} frame={frame} geometry={forms.metal} material={
      <meshStandardMaterial vertexColors roughness={.43} metalness={.41} userData={{surface:'metal'}}/>
    }/>
    <React.Suspense fallback={null}><Bulbs items={bulbs} frame={frame} night={night}/></React.Suspense>
    <Instances items={bases} frame={frame} geometry={forms.glass} luminous material={<CrownGlass night={night}/>}/>
    {night && <group userData={{skipExport:true}}>
      <Instances items={glows} frame={frame} luminous material={<Glow/>}>
        <planeGeometry args={[1.35,1.35]}/>
      </Instances>
    </group>}
  </group>;
});
