import React, { useMemo } from 'react';
import * as THREE from 'three';
import { BACK } from '../../config/footprint';
import { LOFT } from '../../config/loft';
import { STAIR_TREADS } from '../../config/staircase';
import { useHousePalette } from '../../context/HousePalette';

function Beam({ a, b, radius = .025, color = '#444a42' }) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), end.clone().sub(start).normalize());
  return <mesh position={start.clone().add(end).multiplyScalar(.5)} quaternion={quaternion} castShadow>
    <cylinderGeometry args={[radius,radius,start.distanceTo(end),8]} /><meshStandardMaterial color={color} roughness={.6} />
  </mesh>;
}

function LoftGuard() {
  // Follow the outer ledge from the rear pier, then turn around the stairwell.
  const west = LOFT.west + .1;
  const corners = [[west, BACK + .3], [west, -.05], [-3.96, -.05], [-3.96, 3]];
  const height = LOFT.floor + .9;
  return <group name="Loft_Landing_Railing">
    {corners.slice(1).map(([x, z], i) => {
      const [startX, startZ] = corners[i];
      const spans = Math.round(Math.hypot(x - startX, z - startZ) / .6);
      return <group key={i}>
        <Beam a={[startX, height, startZ]} b={[x, height, z]} />
        {Array.from({ length: spans }, (_, j) => {
          const t = (j + 1) / spans;
          const px = THREE.MathUtils.lerp(startX, x, t);
          const pz = THREE.MathUtils.lerp(startZ, z, t);
          return <Beam key={j} a={[px, LOFT.floor, pz]} b={[px, height, pz]} radius={.018} />;
        })}
        <mesh position={[x, height, z]}>
          <sphereGeometry args={[.025, 12, 8]} />
          <meshStandardMaterial color="#444a42" roughness={.6} />
        </mesh>
      </group>;
    })}
  </group>;
}

export default function LoftStairs() {
  const palette = useHousePalette();
  const curve = useMemo(() => new THREE.CatmullRomCurve3([
    ...STAIR_TREADS.map(t => new THREE.Vector3(-3.35,t.y+.9,t.z)),
    new THREE.Vector3(-3.35,3.9,-.15), new THREE.Vector3(-3.5,3.9,-.48),
    new THREE.Vector3(-3.88,3.9,-.48), new THREE.Vector3(-4.1,3.9,-.15),
    ...LOFT.steps.map(t=>new THREE.Vector3(-4.1,t.y+.9,t.z)),
    new THREE.Vector3(-4.1,6.9,3.35),
  ]), []);
  return <group name="Connected_Return_Stair">
    {LOFT.steps.map((step,i)=><group key={i}>
      <mesh position={[LOFT.stairX,step.y-.04,step.z]} castShadow receiveShadow>
        <boxGeometry args={[1.2,.08,.25]} /><meshStandardMaterial color={palette.stairs} roughness={.7} />
      </mesh>
      <mesh position={[LOFT.stairX,step.y-.165,step.z-.115]} castShadow>
        <boxGeometry args={[1.2,.25,.02]} /><meshStandardMaterial color={palette.stairs} />
      </mesh>
      {i%2===0&&[-5.3,-4.1].map(x=><Beam key={x} a={[x,step.y,step.z]} b={[x,step.y+.9,step.z]} radius={.018}/>)}
    </group>)}
    <mesh><tubeGeometry args={[curve,128,.026,8,false]}/><meshStandardMaterial color={palette.rail} roughness={.5}/></mesh>
    <Beam a={[-5.3,4.15,.125]} b={[-5.3,6.9,2.875]} />
    {[-5.25,-4.15].map(x=><Beam key={x} a={[x,3,.0]} b={[x,5.8,2.9]} radius={.065} color={palette.stairs}/>)}
    <LoftGuard />
  </group>;
}
