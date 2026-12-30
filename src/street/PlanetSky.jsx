import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, BackSide, BufferGeometry, Color, Float32BufferAttribute, MathUtils, Matrix4, Quaternion, TextureLoader, Vector2, Vector3 } from 'three';
import { horizon } from './streetScale';
import { midX, midZ, radius, roadFrame } from './planet';
import { pavementY } from './plan';
import { equatorialDirection } from './seattleSky';
import { StarPicker } from './StarInfo';
import { flightBase, launchFrame } from './shuttleFlight';
import { distanceToHome, orbitalSun } from './spaceMap';
import { launchSky } from './flightFinish.js';

// Use directions at infinity, so turning changes the view but taking a few
// steps never makes nearby scenery drag the stars along with it.
const vertexShader=`
  varying vec3 ray;
  void main() {
    ray=position;
    vec3 dir=mat3(modelViewMatrix)*ray;
    gl_Position=(projectionMatrix*vec4(dir,1.)).xyww;
  }
`;

const fragmentShader=`
  varying vec3 ray;
  uniform vec2 viewport;
  uniform mat3 moonFrame;
  uniform sampler2D moonSurface;
  uniform bool mapped;
  uniform vec3 edge, zenith, sun, moon, localUp;
  uniform float air, dip;
  uniform float ground, daylight, gold, dusk, sunRadius, moonRadius, fraction, overcast, space;
  void main() {
    vec3 d=normalize(ray);
    float sd=length(d-sun);
    float md=length(d-moon);
    float pixel=max(length(dFdx(d)),length(dFdy(d)));
    float clear=1.-overcast;
    float skyMask=mix(1.,smoothstep(-.001,.001,d.y),ground);
    vec3 sky;
    if (ground>.5) {
      float h=max(0.,d.y);
      sky=mix(edge,zenith,1.-exp(-4.65*h));
      // The warm band follows the Sun around the horizon through twilight.
      float facing=pow(max(0.,dot(d,sun)),4.);
      vec3 amber=mix(vec3(.65,.155,.045),vec3(1.,.495,.16),daylight);
      sky=mix(sky,amber,clear*gold*exp(-6.*h)*(.15+.74*facing));
      sky+=clear*dusk*vec3(.19,.042,.009)*facing*exp(-9.*h);
    } else {
      float r=length(vec2(gl_FragCoord.xy)/viewport-.5);
      sky=mix(mix(vec3(.023,.054,.146),vec3(.045,.144,.233),daylight),
              vec3(.0018,.0047,.016),smoothstep(.09,.71,r));
      sky=mix(sky,vec3(.00012,.00021,.00037),space);
      if (air>0.) {
        float elevation=max(0.,dot(d,localUp)+dip);
        sky=mix(sky,mix(edge,zenith,1.-exp(-3.8*elevation)),air);
      }
    }
    float warmth=ground*(1.-smoothstep(.0,.25,sun.y));
    vec3 sunTint=mix(vec3(1.,.96,.82),vec3(1.,.44,.125),warmth);
    float sunUp=mix(1.,smoothstep(-.05,.014,sun.y),ground);
    float glow=exp(-sd*10.)*.14+exp(-sd*57.)*.56;
    sky+=sunTint*glow*sunUp*clear;
    float solar=1.-smoothstep(sunRadius-pixel*.65,sunRadius+pixel*.65,sd);
    sky=mix(sky,sunTint*1.35,skyMask*solar*clear);
    // The lit limb always faces the Sun. Project the sunlight onto the
    // Moon's tangent plane, then use the phase angle for the terminator.
    float lunar=moonRadius>0. ? 1.-smoothstep(moonRadius-pixel*.65,moonRadius+pixel*.65,md) : 0.;
    float night=1.-daylight*ground;
    if (moonRadius>0.) sky+=vec3(.13,.21,.32)*fraction*night*skyMask*clear*exp(-md*65.);
    if (lunar>0.) {
      vec3 uv=(d-moon*dot(d,moon))/moonRadius;
      vec3 towardSun=sun-moon*dot(sun,moon);
      float phase=fraction*2.-1.;
      float toward=dot(uv,towardSun)/max(length(towardSun),.0001);
      float depth=sqrt(max(0.,1.-dot(uv,uv)));
      float incidence=toward*sqrt(max(0.,1.-phase*phase))+phase*depth;
      float lit=smoothstep(-.035,.08,incidence);
      vec3 face=vec3(.81,.88,1.)*(.68+.32*max(0.,incidence));
      if (mapped) {
        vec3 normal=normalize(moonFrame*(uv-depth*moon));
        vec2 lonLat=vec2(atan(normal.y,normal.x)/6.2831853,asin(clamp(normal.z,-1.,1.))/3.14159265);
        vec3 albedo=texture2D(moonSurface,lonLat+.5).rgb;
        face*=.18+1.18*albedo;
      }
      vec3 shade=mix(sky,vec3(.013,.02,.035),night*.64);
      sky=mix(sky,mix(shade,face,lit*(.98-.40*daylight*ground)),skyMask*lunar*clear);
    }
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
  }
`;

const starVertex=`
  attribute float magnitude;
  attribute vec3 spectralColor;
  varying vec3 tint;
  varying float opacity;
  uniform mat3 stars;
  uniform vec3 moon, sun;
  uniform float moonRadius, sunRadius, ground, starlight, density, space;
  void main() {
    vec3 d=stars*position;
    vec3 dir=mat3(modelViewMatrix)*d;
    gl_Position=(projectionMatrix*vec4(dir,1.)).xyww;
    float bright=clamp((6.5-magnitude)/7.,0.,1.);
    float extinction=mix(1.,smoothstep(.0,.28,d.y),ground);
    float visible=step(moonRadius,length(d-moon))*step(sunRadius,length(d-sun));
    gl_PointSize=(2.6+5.*bright*bright-.36*space)*density;
    opacity=(.23+bright*1.14)*extinction*starlight*visible;
    tint=spectralColor;
  }
`;
const starFragment=`
  varying vec3 tint;
  varying float opacity;
  void main() {
    vec2 p=2.*gl_PointCoord-1.;
    float r2=dot(p,p);
    gl_FragColor=vec4(tint,opacity*(exp(-5.8*r2)+.12*exp(-2.5*r2)));
    #include <colorspace_fragment>
  }
`;

function starGeometry(rows) {
  const xyz=[],colors=[],magnitudes=[];
  const blue=new Color('#accaff'), white=new Color('#f1f6ff'), red=new Color('#ffa66b');
  const tint=new Color();
  for (const [ra,dec,mag,bv] of rows) {
    const p=equatorialDirection(ra,dec);
    xyz.push(p.x,p.y,p.z);
    magnitudes.push(mag);
    if (bv<.45) tint.copy(blue).lerp(white,MathUtils.smoothstep(bv,-.3,.45));
    else tint.copy(white).lerp(red,MathUtils.smoothstep(bv,.45,1.8));
    colors.push(tint.r,tint.g,tint.b);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('spectralColor',new Float32BufferAttribute(colors,3));
  geo.setAttribute('magnitude',new Float32BufferAttribute(magnitudes,1));
  return geo;
}

// Separate from the JS bundle, with attribution at /star-catalog.txt.
function StarField({uniforms,inspector,modelRef,flight}) {
  const points=useRef();
  const [geometry,setGeometry]=useState(null);
  useEffect(()=>{
    const controller=new AbortController();
    let stars;
    fetch('/bright-stars.json',{signal:controller.signal}).then(res=>res.json()).then(rows=>{
      if (controller.signal.aborted) return;
      stars=starGeometry(rows);
      setGeometry(stars);
    }).catch(error=>{
      if (!controller.signal.aborted) console.warn('Cannot load the star catalog',error);
    });
    return ()=>{ controller.abort(); stars?.dispose(); };
  },[]);
  return geometry && <points ref={points} geometry={geometry} frustumCulled={false} renderOrder={-100} raycast={()=>null}>
    <StarPicker points={points} geometry={geometry} uniforms={uniforms} inspector={inspector} modelRef={modelRef} flight={flight}/>
    <shaderMaterial uniforms={uniforms} vertexShader={starVertex} fragmentShader={starFragment}
      transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false}/>
  </points>;
}

const home=roadFrame(0,9.18);
const center=new Vector3(midX,pavementY-radius,midZ);
const ignore=()=>null;

function skyValues(light,ground,weather) {
  const {day,night,blueHour,moonlight,sun,moon,gold,stars}=light;
  const overcast=weather==='clear' ? 0 : .94;
  const edge=new Color('#263550').lerp(new Color('#d6e5eb'),day)
    .lerp(new Color('#855f79'),blueHour*.6);
  const zenith=new Color('#040d23').lerp(new Color('#3987cf'),day)
    .lerp(new Color('#132e60'),blueHour*.91).lerp(new Color('#0e2042'),moonlight*(1-day));
  if (overcast) zenith.lerp(new Color(night?'#263144':'#95a3ae'),overcast);
  return {
    sun:sun.direction,moon:moon.direction,moonFrame:moon.frame,stars,
    sunRadius:sun.radius,moonRadius:moon.radius,fraction:moon.fraction,
    ground:ground?1:0,zenith,edge,daylight:day,gold,dusk:blueHour,
    starlight:ground ? (1-overcast)*(1-MathUtils.smoothstep(sun.altitude,-13,-3))*(1-.32*moonlight) : 1,
    overcast:ground?overcast:0,
  };
}

export default function PlanetSky({light,ground,run,weather,inspector,modelRef,flight}) {
  const ref=useRef(),fog=useRef();
  const inverse=useMemo(()=>new Quaternion(),[]);
  const invalidate=useThree(state=>state.invalidate);
  const base=useMemo(()=>new Matrix4(),[]);
  const solar=useMemo(()=>new Vector3(),[]);
  const values=useMemo(()=>skyValues(light,ground,weather),[light,ground,weather]);
  // Both compiled materials retain references to these uniform slots.
  const [uniforms]=useState(()=>({
    ...Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{value}])),
    density:{value:1},space:{value:0},viewport:{value:new Vector2()},moonSurface:{value:null},mapped:{value:false},
    air:{value:0},localUp:{value:new Vector3()},dip:{value:0},
  }));
  useEffect(()=>{
    // Draw the phase immediately. The local LROC map can finish loading
    // independently of the buildings and of the first sky frame.
    let active=true;
    const map=new TextureLoader().load('/lroc_color_poles_1k.jpg',texture=>{
      if (!active) return;
      uniforms.moonSurface.value=texture;
      uniforms.mapped.value=true;
      invalidate();
    });
    return ()=>{ active=false; map.dispose(); };
  },[uniforms,invalidate]);
  useLayoutEffect(()=>{
    for (const [key,value] of Object.entries(values)) uniforms[key].value=value;
    launchSky.padHorizon.value=values.edge;
    launchSky.padZenith.value=values.zenith;
  },[uniforms,values]);
  useFrame(({camera,gl})=>{
    const group=ref.current;
    group.visible=camera.isPerspectiveCamera && !run?.underwater;
    if (fog.current) {
      const above=!run.underwater;
      fog.current.near=above?horizon*.5:1.6;
      fog.current.far=above?horizon*1.25:15;
      if (above) fog.current.color.copy(values.edge);
      else fog.current.color.setRGB(.006,.111,.144).multiplyScalar(.3+.7*light.day);
    }
    const frame=ground ? run?.motion : flight?launchFrame:home;
    group.rotation.set(frame?.latitude ?? 0,0,frame?.angle ?? 0,'ZXY');
    uniforms.density.value=gl.getPixelRatio();
    const height=flight ? distanceToHome(flight) : 0;
    uniforms.space.value=MathUtils.smoothstep(height,3,38);
    if(flight) {
      solar.copy(orbitalSun).transformDirection(flightBase(flight,base))
        .applyQuaternion(inverse.copy(group.quaternion).invert());
      uniforms.sun.value=solar.lerp(values.sun,1.-MathUtils.smoothstep(height,16,68)).normalize();
    } else uniforms.sun.value=values.sun;
    uniforms.moonRadius.value=values.moonRadius*(1-MathUtils.smoothstep(height,43,48));
    // The visible horizon dips and turns with the aircraft. Fade daylight
    // into the catalog sky on the climb, including the hit-test brightness.
    const air=flight ? (1-uniforms.space.value)*light.day : 0;
    uniforms.air.value=air;
    uniforms.starlight.value=values.starlight*(1-MathUtils.smoothstep(air,0,.72));
    if (air>0) {
      const up=uniforms.localUp.value.subVectors(camera.position,center);
      uniforms.dip.value=Math.sqrt(Math.max(0,1-radius**2/up.lengthSq()));
      up.normalize().applyQuaternion(inverse.copy(group.quaternion).invert());
    }
    gl.getDrawingBufferSize(uniforms.viewport.value);
  });
  return <>
    {ground && run && <fog ref={fog} attach="fog" args={[values.edge,horizon*.5,horizon*1.25]}/>}
    <group ref={ref} name="Seattle sky">
      <mesh renderOrder={1000} raycast={ignore} frustumCulled={false}>
        <sphereGeometry args={[1,32,16]}/>
        <shaderMaterial uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader}
          side={BackSide} depthWrite={false} toneMapped={false}/>
      </mesh>
      <StarField uniforms={uniforms} inspector={inspector} modelRef={modelRef} flight={flight}/>
    </group>
  </>;
}
