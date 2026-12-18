import React,{useMemo,useEffect,useRef,useLayoutEffect} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as T from 'three';
import {strip,palm,cabana} from './clearwaterGeometry';
import {palms,parasols,shore,pierX,gulfview} from '../../utils/clearwater';
import {Batch} from './Neighborhood';
import {Sign} from './StreetLife';
import {Sedan} from './Street';
import {carGeometry} from './residential';

const vertexShader=`
varying vec3 point;
varying float depth;
uniform float clock;
void main(){
 point=position;
 depth=uv.y;
 point.y+=smoothstep(0.,24.,depth)*(.09*sin(point.z*1.2+clock*1.5)+.06*sin(point.x*.46+point.z*2.+clock));
 gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;
const fragmentShader=`
varying vec3 point;
varying float depth;
uniform float clock;
uniform float light;
uniform float sunset;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);
}
void main(){
 vec2 q=point.xz;
 float t=clock*.57;
 vec3 dir=normalize(point-cameraPosition);
 float ripples=noise(q*vec2(1.4,6.)+t)+.5*noise(q*vec2(3.,12.)-t);
 float swell=noise(q*.32+vec2(-t*.21,t*.55));
 float d=depth+swell*1.6+.65*sin(t*1.9+q.x*.33)+ripples*.23;
 if(d<0.)discard;
 vec3 col=mix(vec3(.11,.76,.66),vec3(.009,.29,.38),smoothstep(0.,44.,d));
 col=mix(col,vec3(.014,.145,.27),smoothstep(35.,194.,d));
 col*=.77+.35*ripples+.16*swell;
 float line=fract(d*.155+t*.32);
 float foam=max(1.-smoothstep(.08,.73,d),smoothstep(.83,1.,line)*(1.-smoothstep(1.,19.,d)));
 col=mix(col,vec3(1.),clamp(foam*(ripples+.52),0.,1.));
 col+=vec3(.78,.85,.92)*smoothstep(1.17,1.46,ripples);
 col=mix(col,vec3(.42,.69,.82),smoothstep(120.,560.,distance(cameraPosition,point)));
 float glint=pow(max(dot(normalize(dir.xz),vec2(-.846,.533)),0.),82.);
 col=mix(col,col*vec3(.56,.32,.32)+vec3(.24,.105,.055)+vec3(1.45,.58,.14)*glint*(.12+smoothstep(.55,1.22,ripples)),sunset);
 gl_FragColor=vec4(col*light,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
function ocean(){
  const water=new T.PlaneGeometry(1,1,420,144);
  const {position,uv}=water.attributes;
  for(let i=0;i<position.count;i++){
    const x=(uv.getX(i)-.5)*2400,d=850*uv.getY(i)**2-4;
    position.setXYZ(i,x,-2.17,shore(x)+d);uv.setY(i,d);
  }
  return water;
}
const trees=palms.map(([x,z],i)=>{
  const size=.98+.19*Math.sin(i*32);
  return {x,z,y:-.26,w:size,d:size,h:size,yaw:i*1.42,color:'white'};
});
const stripes=['#e84a36','#069aaf','#efb038','#245688'];
const groups=stripes.map((_,i)=>parasols.filter(([x])=>Math.abs(Math.floor(x/49))%4===i)
  .map(([x,z])=>({x,y:0,z,w:1,h:1,d:1,yaw:Math.sin(x)*.17,color:'white'})));

function Traffic(){
  const ref=useRef();
  const cars=useMemo(()=>['#f3ead8','#e85238','#337685','#f9f6e9'].map(carGeometry),[]);
  useEffect(()=>()=>cars.forEach(c=>{c.body.dispose();c.lamps.dispose();}),[cars]);
  useFrame(({clock,camera})=>{
    ref.current.children.forEach((car,i)=>{
      const dir=i%2?-1:1;
      const x=dir===1?(clock.elapsedTime*7+i*166+168)%576-92:484-(clock.elapsedTime*7+i*166+168)%576;
      car.position.set(x,-.2,gulfview(x)+2.17*dir);
      car.rotation.y=(dir<0?Math.PI:0)-Math.atan(gulfview(x+.5)-gulfview(x-.5));
      car.visible=Math.abs(camera.position.x-x)>3||Math.abs(camera.position.z-car.position.z)>1.5;
    });
  });
  return <group ref={ref}>{cars.map((model,i)=><group key={i}><Sedan model={model}/></group>)}</group>;
}

export default function Clearwater({dayMode,preview}){
  const scene=useThree(s=>s.scene);
  const models=useMemo(()=>[strip(),ocean(),palm(),...stripes.map(cabana)],[]);
  const uniforms=useMemo(()=>({clock:{value:0},light:{value:1},sunset:{value:0}}),[]);
  useFrame(({clock})=>{uniforms.clock.value=clock.elapsedTime;uniforms.light.value=dayMode?1:.14;uniforms.sunset.value=preview>=16&&preview<=18?Math.min(1,preview-16):0;});
  useEffect(()=>()=>models.forEach(g=>g.dispose()),[models]);
  useLayoutEffect(()=>{
    const prev=scene.fog;
    scene.fog=new T.Fog(dayMode?'#c2deeb':'#232841',62,427);
    return ()=>{scene.fog=prev;};
  },[dayMode,scene]);
  return <group name="Clearwater" userData={{skipExport:true}}>
    <mesh geometry={models[0]} castShadow receiveShadow><meshStandardMaterial vertexColors side={T.DoubleSide} roughness={.8}/></mesh>
    <mesh geometry={models[1]}><shaderMaterial side={T.DoubleSide} uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader}/></mesh>
    {[trees,...groups].map((items,i)=><Batch key={i} items={items} shadow>
      <primitive object={models[i+2]} attach="geometry"/>
      <meshLambertMaterial vertexColors side={T.DoubleSide}/>
    </Batch>)}
    <Sign faceOffset={.085} position={[pierX(48),6.05,44.9]} angle={Math.PI} width={5} lines={[[ 'CLEARWATER BEACH',55,74],['PIER 60',148,218]]}/>
    <Sign faceOffset={.085} position={[84.3,22.5,-47.25]} angle={-.118} width={9} background="#304855" lines={[[ 'HYATT',145,162],['R E G E N C Y',73,279]]}/>
    <Sign faceOffset={.085} position={[-45,6.5,-96.9]} width={9} background="#fffaf2" lines={[[ 'WYNDHAM GRAND',88,188,'#16364e'],['CLEARWATER BEACH',44,274,'#355c75']]}/>
    <Sign faceOffset={.085} position={[499.4,5.55,31]} angle={-Math.PI/2} width={7} background="#faf9ef" lines={[[ 'OPAL SANDS',123,181,'#308399'],['R E S O R T',56,284,'#308399']]}/>
    <Traffic/>
  </group>;
}
