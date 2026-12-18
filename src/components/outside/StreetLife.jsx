import React,{useMemo,useEffect} from 'react';
import {CanvasTexture, SRGBColorSpace, BufferGeometry, Float32BufferAttribute} from 'three';
import FittedModel from '../FittedModel';
import RepeatedMesh from '../RepeatedMesh';
import {grade, poles, rise, seeded, gateZ} from './streets';

const ink='#173f3d', gold='#ffcd71', ivory='#ffefce';
const metal={color:'#494743',roughness:.56,metalness:.32};

export function Sign({position,width,lines,background=ink,lit=false,angle=0,faceOffset=.035}){
  const key=JSON.stringify(lines);
  const map=useMemo(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=1024; canvas.height=384;
    const c=canvas.getContext('2d');
    c.fillStyle=background; c.fillRect(0,0,1024,384);
    c.lineWidth=5; c.strokeStyle=gold; c.strokeRect(12,12,1000,360);
    c.textAlign='center'; c.textBaseline='middle';
    JSON.parse(key).forEach(([text,size,y,color])=>{
      c.fillStyle=color||ivory;
      c.font='bold '+size+'px Georgia, "Kohinoor Telugu", "Noto Sans Telugu", sans-serif';
      c.fillText(text,512,y,947);
    });
    const t=new CanvasTexture(canvas);
    t.colorSpace=SRGBColorSpace;t.anisotropy=4;
    return t;
  },[key,background]);
  useEffect(()=>()=>map.dispose(),[map]);
  return <group position={position} rotation-y={angle}>
    <mesh><boxGeometry args={[width,width*.375,.067]}/><meshStandardMaterial color={background}/></mesh>
    <mesh position-z={faceOffset}><planeGeometry args={[width,width*.375]}/>
      <meshStandardMaterial map={map} emissiveMap={map} emissive="white" emissiveIntensity={lit?.69:.14}/>
    </mesh>
  </group>;
}

export function Chai({dayMode}){
  return <>
    <Sign position={[0,4.04,7.13]} width={5.33} lit={!dayMode} background="#762e1f"
      lines={[[ '◆   బంజారా చాయ్   ◆',74,77,gold],['BANJARA CHAI',112,199],['IRANI CHAI    •    OSMANIA BISCUITS',41,311,gold]]}/>
    <Sign position={[2.89,1.96,5.43]} width={1.92} lit={!dayMode}
      lines={[['CHAI  ₹20',86,95],['BUN MASKA  ₹40',70,203,gold],['FILTER COFFEE  ₹35',62,304]]}/>
    <RepeatedMesh shape="cylinder" args={[.23,.22,.59,24]} positions={[-3.34,-2.75,-2.16].map(x=>[x,1.45,5.88])}
      material={{color:'#ca8c45',metalness:.43,roughness:.38}}/>
    <RepeatedMesh shape="cylinder" args={[.24,.23,.07,24]} positions={[-3.34,-2.75,-2.16].map(x=>[x,1.77,5.88])}
      material={metal}/>
    <mesh position={[-.78,1.61,5.84]}><cylinderGeometry args={[.34,.37,.91,32]}/><meshStandardMaterial color="#c8c8bc" metalness={.65} roughness={.33}/></mesh>
    <mesh position={[-.78,2.12,5.84]}><cylinderGeometry args={[.1,.39,.13,32]}/><meshStandardMaterial {...metal}/></mesh>
    <RepeatedMesh shape="cylinder" args={[.064,.048,.12,16]} positions={Array.from({length:12},(_,i)=>[.08+i%6*.17,1.22,5.9+Math.floor(i/6)*.17])} material={{color:ivory}}/>
    {[-3,0,3].map(x=><group key={x} position={[x,2.65,6.7]}>
      <mesh><cylinderGeometry args={[.07,.23,.21,16]}/><meshStandardMaterial color={ink}/></mesh>
      <mesh position-y={-.12}><sphereGeometry args={[.076,12,10]}/><meshBasicMaterial color={gold}/></mesh>
    </group>)}
    {!dayMode&&<pointLight position={[0,2.25,6.56]} color="#ffb764" intensity={7} distance={7}/>}
  </>;
}

const blooms=Array.from({length:52},(_,i)=>[Math.sin(i*5)*1.06,Math.sin(i*.82)*.25+.14*Math.cos(i*3),.33*Math.cos(i*5)]);
export function Terrace({lot}){
  const {id}=lot, h=(id%3===1?3:2)*3.24;
  const m=id%2?1:-1;
  return <>
    {id%4!==2&&<group position={[-m*3.6,h+1.44,-2]}>
      <mesh><cylinderGeometry args={[.8,.82,1.45,18]}/><meshStandardMaterial color="#272928"/></mesh>
      <RepeatedMesh shape="cylinder" args={[.85,.85,.069,18]} positions={[-.52,-.22,.1,.43].map(y=>[0,y,0])} material={metal}/>
      <mesh position-y={.795}><cylinderGeometry args={[.47,.8,.15,18]}/><meshStandardMaterial color="#242421"/></mesh>
    </group>}
    {id%2===0&&<group position={[m*5.6,h+1.33,1.5]} rotation-x={-.26}>
      <mesh><boxGeometry args={[2.8,.09,2.3]}/><meshStandardMaterial color="#253e52"/></mesh>
      <RepeatedMesh args={[.03,.04,2.31]} positions={[-1.4,-.7,0,.7,1.4].map(x=>[x,.05,0])} material={{color:'#a8a8ac'}}/>
    </group>}
    <group position={[m*4.7,1.8,gateZ(lot)]}>
      <RepeatedMesh shape="sphere" args={[.24,6,4]} positions={blooms} material={{color:'#49602d'}}/>
      <RepeatedMesh shape="sphere" args={[.105,5,4]} positions={blooms.map(([x,y,z])=>[1.07*x,y+.1,z+.16])}
        material={{color:['#c52f69','#ea6544','#d94186','#efb339'][id%4]}}/>
    </group>
  </>;
}

function Granite(){
  const stones=useMemo(()=>{
    const rand=seeded(712);
    return Array.from({length:50},(_,i)=>{
      const x=(rand()-.5)*126,z=i%2?-8.6:37;
      return {x,z,size:1.1+rand()*2.4};
    }).filter(({x})=>Math.abs(x)>11);
  },[]);
  return <>{stones.map(({x,z,size},i)=><mesh key={i} position={[x,grade+rise(x),z]} rotation={[.3,x,.16]} scale={[size,size*.82,size*.63]}>
    <dodecahedronGeometry args={[1,1]}/><meshStandardMaterial color={i%2?'#9a7f68':'#846958'} roughness={1} flatShading/>
  </mesh>)}</>;
}

function LaneLights({dayMode}){
  const wires=useMemo(()=>{
    const points=[];
    for(let i=1;i<poles.length;i++){
      const [x,y,z]=poles[i-1], [bx,by,bz]=poles[i];
      for(const dz of [-.39,0,.39]){
        for(let j=0;j<16;j++) for(const t of [j/16,(j+1)/16]){
          points.push(x+(bx-x)*t,y+6.41+(by-y)*t-(2.3+dz)*t*(1-t),z+dz+(bz-z)*t);
        }
      }
    }
    return new BufferGeometry().setAttribute('position',new Float32BufferAttribute(points,3));
  },[]);
  useEffect(()=>()=>wires.dispose(),[wires]);
  const at=(height,offset=0)=>poles.map(([x,y,z])=>[x,y+height,z+offset]);
  return <>
    <lineSegments geometry={wires}><lineBasicMaterial color="#342c23" transparent opacity={.72}/></lineSegments>
    <RepeatedMesh shape="cylinder" args={[.066,.116,6.6,10]} positions={at(3.3)} material={{color:'#938c80'}}/>
    <RepeatedMesh args={[.096,.09,1.12]} positions={at(6.38)} material={metal}/>
    <RepeatedMesh args={[.08,.073,1.84]} positions={at(5.48,.92)} material={metal}/>
    <RepeatedMesh args={[.36,.13,.88]} positions={at(5.43,1.94)} material={metal}/>
    <RepeatedMesh args={[.3,.06,.77]} positions={at(5.35,1.94)} material={{color:ivory,emissive:gold,emissiveIntensity:dayMode?0:2}}/>
  </>;
}

export function Auto(){
  return <>
    <FittedModel modelPath="/models/house-props/hyderabad-auto.glb" targetSize={2.83} name="Auto_Rickshaw"/>
    <mesh rotation-x={-Math.PI/2} position-y={.018} scale={[1.49,.78,1]}>
      <circleGeometry args={[1,28]}/><meshBasicMaterial color="#231908" transparent opacity={.45} depthWrite={false}/>
    </mesh>
  </>;
}

export default function StreetLife({dayMode,walking}){
  return <>
    <Granite/>
    <LaneLights dayMode={dayMode}/>
    <group position={[-5,grade,8.74]} rotation-y={.91}>
      <RepeatedMesh shape="cylinder" args={[.048,.048,1.63,12]} positions={[-.89,.89].map(x=>[x,.815,0])} material={metal}/>
      <Sign position={[0,2.07,0]} width={2.4} angle={Math.PI} lit={!dayMode}
        lines={[[ 'బంజారా హిల్స్',82,76,gold],['ROAD No. 12',108,198],['BANJARA HILLS   •   500 034',53,305]]}/>
      <Sign position={[0,2.07,.067]} width={2.4} lit={!dayMode}
        lines={[[ 'బంజారా హిల్స్',82,76,gold],['ROAD No. 12',108,198],['BANJARA HILLS   •   500 034',53,305]]}/>
    </group>
    <React.Suspense fallback={null}>
      <group position={[-13,grade+.02,8]} rotation-y={.27}>
        <Auto/>
      </group>
    </React.Suspense>
    {walking&&<>
      {[[-4.895,7.31],[3.33,4.2]].map(([x,w])=><group key={x} position={[x,.28,8.23]}>
        <mesh><boxGeometry args={[w,1.08,.23]}/><meshStandardMaterial color="#af8967"/></mesh>
        <mesh position-y={.55}><boxGeometry args={[w,.09,.3]}/><meshStandardMaterial color={ivory}/></mesh>
      </group>)}
      <RepeatedMesh args={[.39,1.87,.39]} positions={[-8.55,-1.24,1.23,5.43,9.44].map(x=>[x,.67,8.23])}
         material={{color:ivory}}/>
      <RepeatedMesh args={[3.6,.094,.12]} positions={Array.from({length:14},(_,i)=>[7.44,-.08+i*.11,8.23])}
         material={{color:'#75432b'}}/>
      <RepeatedMesh args={[.36,.43,.48]} positions={[-8.55,-1.24,1.23,5.43,9.44].map(x=>[x,1.84,8.23])}
        material={{color:'#f4dfad',emissive:gold,emissiveIntensity:dayMode?0:1.6}}/>
    </>}
  </>;
}
