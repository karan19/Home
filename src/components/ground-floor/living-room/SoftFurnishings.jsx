import React from 'react';
import { useFinishes } from '../../../context/Finishes';

// Superellipsoid shell with pinched seam and a little unevenness in the fill.
function puff(geometry) {
  if (geometry.userData.filled) return;
  const v=geometry.attributes.position;
  const curve = n=>Math.sign(n)*Math.pow(Math.abs(n),.48);
  for(let i=0;i<v.count;i++) {
    const x=curve(v.getX(i)), y=curve(v.getY(i)), z=curve(v.getZ(i));
    const seam = 1-.17*Math.abs(x*y);
    v.setXYZ(i, x*.215, y*.218, z*.11*seam*(1+.035*Math.sin(11*x+6*y)));
  }
  geometry.computeVertexNormals();
  geometry.userData.filled=true;
}

export default function SoftFurnishings() {
  const {linen}=useFinishes();
  return <>
    <mesh position={[-.72,.664,.082]} rotation={[-.31,.26,.17]} castShadow receiveShadow>
      <sphereGeometry args={[1,48,32]} onUpdate={puff}/>
      <meshPhysicalMaterial color="#a85433" map={linen} roughness={.95} sheen={.38} sheenColor="#c87c51"/>
    </mesh>
    <group position={[0,.101,1.1]}>
      <mesh rotation-x={-Math.PI/2} receiveShadow>
        <planeGeometry args={[2.74,1.99]}/>
        <meshStandardMaterial map={linen} color="#b6a084" roughness={1}/>
      </mesh>
      <mesh position-y={.0006} rotation-x={-Math.PI/2} receiveShadow>
        <planeGeometry args={[2.64,1.89]}/>
        <meshStandardMaterial map={linen} color="#dfd0b9" roughness={1}/>
      </mesh>
    </group>
  </>;
}
