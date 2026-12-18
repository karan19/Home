import React from 'react';
import { RoundedBox } from '@react-three/drei';
import { useFinishes } from '../context/Finishes';
import RepeatedMesh from './RepeatedMesh';

const brass = {color:'#c99a5e',metalness:.75,roughness:.31};
const shadow = {color:'#31261f',roughness:.55};

// Keep the original work surface datum so the electronics and appliances
// stay seated on the top. The front faces local +Z.
export default function Sideboard({ width, depth, top, media=false }) {
  const {wood,veneer,stone}=useFinishes();
  const base=.19, h=top-.04-base;
  const w=width-.035, d=depth-.03, front=d/2;
  const legs=[-1,1].flatMap(a=>[-1,1].map(b=>[a*(w/2-.066),.145,b*(d/2-.053)]));
  const bays=media?3:1, pitch=w/bays;
  return <>
    <RepeatedMesh shape="cylinder" args={[.029,.019,.09,16]} positions={legs}
      material={shadow} castShadow/>
    <RepeatedMesh shape="cylinder" args={[.02,.02,.019,16]} positions={legs.map(([x,,z])=>[x,.11,z])}
      material={brass}/>
    <RoundedBox args={[width,.04,depth]} position-y={top-.02} radius={.009} smoothness={2} castShadow receiveShadow>
      <meshStandardMaterial color={media?'#986d4f':'#fffaf5'} map={media?wood:stone} roughness={.37}/>
    </RoundedBox>
    <RoundedBox args={[w,h,d-.026]} position={[0,base+h/2,-.013]} radius={.012} smoothness={2} castShadow receiveShadow>
      <meshStandardMaterial map={wood} color="#71482f" roughness={.5}/>
    </RoundedBox>
    {Array.from({length:bays},(_,i)=><group key={i} position={[(i-(bays-1)/2)*pitch,base+h/2,front]}>
      {media && i===1 ? <>
        <mesh position-z={-.025}><boxGeometry args={[pitch-.03,h-.035,.006]}/><meshStandardMaterial {...shadow}/></mesh>
        <RepeatedMesh args={[pitch-.085,.007,.008]} positions={Array.from({length:7},(_,j)=>[0,(j-3)*.026,-.019])}
          material={{color:'#110f0d'}}/>
      </> : <>
        <RepeatedMesh shape="cylinder" args={[(pitch-.02)/42,(pitch-.02)/42,h-.012,12]}
          positions={Array.from({length:21},(_,j)=>[(j-10)*(pitch-.02)/21,0,-.013])}
          material={{color:'#ad7754',map:veneer,roughness:.48}} castShadow receiveShadow/>
        <mesh position={[media?(1-i)*(pitch/2-.055):0,.23*h,.009]} rotation-x={Math.PI/2}>
          <cylinderGeometry args={[.018,.012,.03,24]}/><meshStandardMaterial {...brass}/>
        </mesh>
      </>}
    </group>)}
  </>;
}
