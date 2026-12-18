import React,{useMemo,useEffect,useLayoutEffect,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {CanvasTexture,DoubleSide,Fog,SRGBColorSpace,RepeatWrapping} from 'three';
import {architecture,land,mountain} from './aspenGeometry';
import {paths,signs,width,height,aspens,pines} from '../../utils/aspen';
import {Batch,Crown,useWoodland,anchorAtBase} from './Neighborhood';
import {Sign} from './StreetLife';
import {entranceGeometry} from './residential';
import {OUTSIDE} from '../../config/outsideCoordinates';

function pavement(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=4096;
  const ctx=canvas.getContext('2d');
  ctx.translate(2048,2048);ctx.scale(4096/560,4096/560);
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const [extra,paint] of [[4.8,'#bcb7ab'],[.45,'#ded7c8'],[0,'#494949'],[-1,'#edc569']]){
    for(const [name,line] of paths){
      if(extra<0&&!name.includes('MAIN'))continue;
      if(extra>0&&name==='ALLEY')continue;
      ctx.strokeStyle=name==='ALLEY'?'#918877':paint;
      ctx.lineWidth=extra<0?.19:width(name)+extra;
      ctx.beginPath();line.forEach(([x,z])=>ctx.lineTo(x,z));ctx.stroke();
    }
  }
  ctx.lineCap='butt';
  for(const [x,z] of [[53.22,15],[-53.22,15],[52.9,-74.67],[51.57,109.23]]){
    ctx.save();
    ctx.translate(x,z);
    ctx.fillStyle='#ddd9c9';
    for(const side of [-1,1]){
      for(let i=-3;i<=3;i++) ctx.fillRect(6.9*side-1,i-.25,2,.5);
    }
    ctx.restore();
  }
  for(const {x,z,h} of stems){
    const grad=ctx.createRadialGradient(x,z,0,x,z,h*.29);
    grad.addColorStop(0,'rgba(15,22,17,.58)');
    grad.addColorStop(1,'rgba(16,23,21,0)');
    ctx.fillStyle=grad;ctx.fillRect(x-h*.3,z-h*.3,h*.6,h*.6);
  }
  ctx.fillStyle='#ac9679';
  ctx.fillRect(33.82,21,1.66,10);
  ctx.fillRect(34.4,99,10.4,2.8);
  ctx.fillRect(202.1,90,1.7,11);
  const texture=new CanvasTexture(canvas);
  texture.anisotropy=8;texture.colorSpace=SRGBColorSpace;
  return texture;
}
function skylineTrees(){
  const leaves=[];
  for(const tree of aspens){
    for(let i=0;i<13;i++){
      const a=i*2.4,r=tree.h*(.14-i*.008);
      leaves.push({...tree,x:tree.x+Math.cos(a)*r,z:tree.z+Math.sin(a)*r,y:tree.y+tree.h*(.31+i*.036),w:tree.h*.36,d:tree.h*.36,h:tree.h*.33,yaw:a,color:i%3?'#efc544':'#e29229'});
    }
  }
  return leaves;
}
const leaves=skylineTrees();
// Layer low shrubs along foundations, leaving breaks for the entry paths.
for(const [x,z,count] of [[26.4,29.48,11],[36.25,30.92,5],[199.3,91.8,4],[204.8,90.5,7],[27.9,2,6],[34.5,2,7],[15,2,4],[20,1,4]]){
  for(let i=0;i<count;i++){
    const u=x+i*.66,v=z+Math.sin(i)*.24,h=.88+.56*Math.cos(i*3)**2;
    leaves.push({x:u,z:v,y:height(u,v)-.18,h,w:1.76,d:1.76,yaw:i*4.6,color:i%4?'#96b173':'#c7bc68'});
  }
}
const stems=[...pines,...aspens].map(t=>({...t,h:t.h*.8,color:aspens.includes(t)?'#efeee4':'#504536'}));
export default function Aspen({dayMode}){
  const scene=useThree(s=>s.scene),ridge=useRef();
  const maps=useWoodland();
  const lawn=useMemo(()=>{
    const t=maps.grass.clone();
    t.wrapS=t.wrapT=RepeatWrapping;
    t.repeat.set(160,160);t.needsUpdate=true;
    return t;
  },[maps]);
  useEffect(()=>()=>lawn.dispose(),[lawn]);
  const [ground,roads,walls,glass,near,far,drive]=useMemo(()=>[land(),pavement(),...architecture(),mountain(0),mountain(1),entranceGeometry(OUTSIDE.car.position[0])],[]);
  useEffect(()=>()=>[ground,roads,walls,glass,near,far,drive].forEach(item=>item.dispose()),[ground,roads,walls,glass,near,far,drive]);
  useLayoutEffect(()=>{
    const old=scene.fog;
    scene.fog=new Fog(dayMode?'#b2c7d4':'#283853',32,188);
    return ()=>{scene.fog=old;};
  },[scene,dayMode]);
  useFrame(({camera})=>ridge.current.position.copy(camera.position));
  return <group name="Aspen" userData={{skipExport:true}}>
    <group ref={ridge}>{[near,far].map((geo,i)=><mesh key={i} geometry={geo}>
      <meshBasicMaterial side={DoubleSide} vertexColors fog={false} color={dayMode?'white':'#35405a'}/>
    </mesh>)}</group>
    <mesh geometry={ground} receiveShadow>
      <meshStandardMaterial color="#bcc790" roughness={1} map={lawn}/>
    </mesh>
    <mesh geometry={ground} receiveShadow>
      <meshLambertMaterial map={roads} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-2}/>
    </mesh>
    <mesh geometry={drive} receiveShadow><meshLambertMaterial vertexColors/></mesh>
    <mesh geometry={walls} castShadow receiveShadow><meshLambertMaterial side={DoubleSide} vertexColors/></mesh>
    <mesh geometry={glass}><meshBasicMaterial side={DoubleSide} color={dayMode?'#375260':'#ffd493'}/></mesh>
    <Batch items={stems}><cylinderGeometry args={[.006,.023,1,6]} onUpdate={anchorAtBase}/><meshLambertMaterial/></Batch>
    <Crown pine items={pines} map={maps.pine}/>
    <Crown items={leaves} map={maps.ash}/>
    {signs.map(([x,z,road,cross])=><group key={x} position={[x,height(x,z),z]}>
      <mesh position-y={1.54}><cylinderGeometry args={[.046,.052,3.1,12]}/><meshStandardMaterial color="#596059"/></mesh>
      {[road,cross].map((name,i)=><group key={i} position-y={2.33+i*.58} rotation-y={i*Math.PI/2} scale={[1,.66,1]}>
        {[0,Math.PI].map(angle=><Sign key={angle} position={[0,0,Math.cos(angle)*.085]} width={2.19} angle={angle} background="#164b35" lines={[[name,130,202]]}/>)}
      </group>)}
    </group>)}
  </group>;
}
