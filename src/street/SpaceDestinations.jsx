import React, { useRef } from 'react';
import { MathUtils, Vector3 } from 'three';
import { useFrame } from '@react-three/fiber';
import { deckEye, deckRotation, distanceToHome, landingSite, moon, moonRadius, moonRotation,
  siteRotation, station } from './spaceMap';
import OrbitalEarth from './OrbitalEarth';
import { apparentRadius } from './missionScale.js';
import LunarBody from './LunarBody';
import ObservationDeck from './ObservationDeck';
import OrbitalStation from './OrbitalStation';
import SpaceTraveler from './SpaceTraveler';
import AssetBoundary from '../components/AssetBoundary';
import StationConcourse from './StationConcourse';
import LandingLights from './LandingLights';
const Saturn=React.lazy(()=>import('./Saturn.jsx'));

// These are actual scene objects under the same transform as the launchpad.
// Keep them out of the Seattle sky while the player is close to the street.
export default function SpaceDestinations({flight,walk,saturn,solar}) {
  const group=useRef(), disk=useRef(), lights=useRef();
  const point=useRef(new Vector3());
  useFrame(({invalidate},dt)=>{
    const height=distanceToHome(flight);
    flight.homeHeight=height;
    const target=flight.trueScale?1:0;
    const scale=MathUtils.damp(flight.referenceScale??target,target,8,dt);
    flight.referenceScale=Math.abs(scale-target)<.0005?target:scale;
    if(flight.referenceScale!==target) invalidate();
    const range=point.current.setFromMatrixPosition(flight.frame).distanceTo(moon);
    const apparent=apparentRadius('moon',range,flight.referenceScale);
    solar.glass.moonSphere.value.w=apparent;
    disk.current.scale.setScalar(apparent/moonRadius);
    lights.current.visible=range<158;
    flight.visibility=MathUtils.smoothstep(height,48,68);
    group.current.visible=flight.visibility>0;
  },-.8);
  return <group ref={group}>
    {saturn && <AssetBoundary id="Saturn"><Saturn flight={flight} system={saturn} solar={solar}/></AssetBoundary>}
    <OrbitalEarth flight={flight} solar={solar}/>
    <group ref={disk} position={moon} quaternion={moonRotation}>
      <LunarBody flight={flight} solar={solar} radius={moonRadius} walk={walk?.area==='moon' ? walk : null}/>
    </group>
    <group ref={lights} position={landingSite} quaternion={siteRotation}>
      <LandingLights solar={solar}/>
    </group>
    <group position={station} rotation-y={Math.PI} visible={walk?.area!=='concourse'}>
      <OrbitalStation flight={flight} solar={solar}/>
    </group>
    <group position={deckEye} quaternion={deckRotation}>
      <group position-y={-1.65}><ObservationDeck/></group>
    </group>
    {walk?.area==='concourse' && <StationConcourse solar={solar}/>}
    {walk && <AssetBoundary id="astronaut"><SpaceTraveler walk={walk} solar={solar}/></AssetBoundary>}
  </group>;
}
