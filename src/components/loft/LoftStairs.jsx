import React, { useMemo } from 'react';
import * as THREE from 'three';
import { BACK } from '../../config/footprint';
import { LOFT } from '../../config/loft';
import { STAIR_RAIL } from '../../config/stairRailing';
import RepeatedMesh from '../RepeatedMesh';
import { useStairWood } from '../useStairWood';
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

export default function LoftStairs({ dayMode }) {
  const palette = useHousePalette();
  const treadMaterial = useStairWood(palette.stairs, .7, STAIR_RAIL.upperFoot, dayMode);
  const riserMaterial = useStairWood(palette.stairs, 1, STAIR_RAIL.upperFoot, dayMode);
  const curve = useMemo(() => new THREE.CatmullRomCurve3(
    STAIR_RAIL.path.map(point => new THREE.Vector3(...point))
  ), []);
  return <group name="Connected_Return_Stair">
    {LOFT.steps.map((step,i)=><group key={i}>
      <mesh position={[LOFT.stairX,step.y-.04,step.z]} castShadow receiveShadow material={treadMaterial}>
        <boxGeometry args={[1.2,.08,.25]} />
      </mesh>
      <mesh position={[LOFT.stairX,step.y-.165,step.z-.115]} castShadow material={riserMaterial}>
        <boxGeometry args={[1.2,.25,.02]} />
      </mesh>
    </group>)}
    <mesh><tubeGeometry args={[curve,128,.026,8,false]}/><meshStandardMaterial color={palette.rail} roughness={.5}/></mesh>
    <Beam a={STAIR_RAIL.outside[0]} b={STAIR_RAIL.outside[1]} />
    <RepeatedMesh name="Stair_Railing_Posts" shape="cylinder" args={[.018, .018, STAIR_RAIL.height, 10]}
      positions={STAIR_RAIL.posts.map(([x, y, z]) => [x, y + STAIR_RAIL.height / 2, z])}
      material={{ color: '#444a42', roughness: .6 }} castShadow />
    {[-5.25,-4.15].map(x=><Beam key={x} a={[x,3,.0]} b={[x,5.8,2.9]} radius={.065} color={palette.stairs}/>)}
    <LoftGuard />
  </group>;
}
