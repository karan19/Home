import React, { useRef } from 'react';
import { MathUtils } from 'three';
import { useFrame } from '@react-three/fiber';
import { deckEye, deckRotation, distanceToHome, landingSite, moon, moonRadius, moonRotation,
  siteRotation, station } from './spaceMap';
import LunarBody from './LunarBody';
import ObservationDeck from './ObservationDeck';
import OrbitalStation from './OrbitalStation';
import SpaceTraveler from './SpaceTraveler';
import StationConcourse from './StationConcourse';
import { Parts, Pool } from './Parts';

function beacons({box,glow}) {
  for (let i=0;i<12;i++) {
    const angle=(i+.5)*Math.PI/6;
    const x=5.8*Math.sin(angle), z=5.8*Math.cos(angle);
    box(x,.095,z,.19,.24,.19,'#555660');
    glow(x,.245,z,.16,.07,.16,i%3===0?'#ffab49':'#aaeaff');
  }
}

// These are actual scene objects under the same transform as the launchpad.
// Keep them out of the Seattle sky while the player is close to the street.
export default function SpaceDestinations({flight,walk}) {
  const group=useRef(), shadow=useRef();
  useFrame(()=>{
    const height=distanceToHome(flight);
    flight.visibility=MathUtils.smoothstep(height,48,68);
    group.current.visible=flight.visibility>0;
    if (!group.current.visible) return;
    const e=flight.frame.elements;
    const distance=Math.hypot(e[12]-landingSite.x,e[13]-landingSite.y,e[14]-landingSite.z);
    shadow.current.visible=distance<6;
    shadow.current.material.opacity=.79*(1-MathUtils.smoothstep(distance,0,6));
  },-.8);
  return <group ref={group}>
    <group position={moon} quaternion={moonRotation}>
      <LunarBody flight={flight} radius={moonRadius} walk={walk?.area==='moon' ? walk : null}/>
    </group>
    <group position={landingSite} quaternion={siteRotation}>
      <Parts build={beacons} night/>
      <Pool ref={shadow} x={0} z={0} width={10.4} depth={11.3} color="#0c0e19" opacity={0}/>
    </group>
    <group position={station} rotation-y={Math.PI} visible={walk?.area!=='concourse'}>
      <OrbitalStation flight={flight}/>
    </group>
    <group position={deckEye} quaternion={deckRotation}>
      <group position-y={-1.65}><ObservationDeck/></group>
    </group>
    {walk?.area==='concourse' && <StationConcourse/>}
    {walk && <React.Suspense fallback={null}><SpaceTraveler walk={walk}/></React.Suspense>}
  </group>;
}
