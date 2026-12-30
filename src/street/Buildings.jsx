import { useFrame } from '@react-three/fiber';
import { wrappedX } from './addresses';
import React, { memo, useRef } from 'react';
import Interior from '../cafe/Interior';
import Office from '../studio/Office';
import AssetBoundary from '../components/AssetBoundary';
import StreetHouse from './StreetHouse';
import OpenGym from './OpenGym';
import { Parts, Pool, Sign } from './Parts';
import { buildingLots, foundationDepth, nearbyLot } from './buildingLots';
import { pavementY, places, officeCenter, cafeCenter, gymEntrance } from './plan';

const cream = '#efe5ce', green = '#16473c', iron = '#26383a', oak = '#ae6940';

function porch({ box }) {
  box(0,.175,.165,2.05,.35,.33,oak);
  box(0,.0875,.485,2.16,.175,.31,'#bdad94');
  box(0,.36,-.52,1.36,.02,.88,green);
}

function terrace({ box, tube, leaf }) {
  box(0,.04,.18,2.6,.08,.36,'#d4b990');
  for(const x of [-4.2,-2.1,2.1,4.2]) {
    tube(x,.78,1.47,.42,.07,cream);
    tube(x,.39,1.47,.062,.78,iron);
    for(const dx of [-.68,.68]) {
      tube(x+dx,.48,1.47,.23,.07,oak);
      tube(x+dx,.24,1.47,.07,.45,iron);
      box(x+dx*1.27,.73,1.47,.06,.53,.42,green);
    }
    tube(x,.9,1.47,.078,.2,oak);
    leaf(x,1.05,1.47,.11,.13,.11,'#588748');
  }
}

// Every entrance, light and outdoor prop shares its room's rigid frame.
function Lot({ id, street, loop, night, children }) {
  const ref=useRef();
  const lot=buildingLots(street)[id];
  useFrame(()=>{
    const root=ref.current;
    const projection=street && loop ? nearbyLot(id,wrappedX(loop.distance)) : lot;
    if (!root.matrix.equals(projection.matrix)) {
      root.matrix.copy(projection.matrix);
      root.matrixWorldNeedsUpdate=true;
    }
  },-.75);
  const [x,z]=places[id].door;
  return <group ref={ref} matrixAutoUpdate={false} matrix={lot.matrix}>
    {children}
    {night && <Pool x={x} z={z} y={pavementY+.025} width={5.8} depth={5.5} opacity={.32}/>}
  </group>;
}

// Continue the sides of each floor into the ground at its outer corners.
// The driveway and café seating follow their building, as do both aprons.
function exterior(id) {
  const {center,width,middle,length}=buildingLots(false)[id];
  return ({box})=>{
    const skirt=(x,z,w,d,color)=>box(x,-(foundationDepth+.02)/2,z,w,foundationDepth-.02,d,color);
    if (id==='home') {
      skirt(center,middle,width-.02,length-.02,'#726146');
      box(7.28,-.003,2.3,3.45,.04,11.4,'#bcb9ac');
      for(let i=0;i<12;i++) box(7.28,.018,-2.55+i*.89,3.4,.012,.87,'#d2cdbc');
    } else if (id==='cafe') {
      skirt(17,1.2,11.5,9.18,'#998673');
      skirt(17,6.8,12.98,2.38,'#b49d7b');
      box(17,-.015,6.8,13,.04,2.4,'#cbb89b');
    } else {
      skirt(center,middle,width-.02,length-.02,'#968e81');
      box(center,-.015,20.35,width,.04,.7,'#d9cfb9');
      if (id==='gym') box(center,.03,20.24,2.6,.06,.52,'#bdad94');
      else box(center,.055,20.19,2.22,.11,.62,'#bdad94');
    }
  };
}
const homeGround=exterior('home'), cafeGround=exterior('cafe');
const gymGround=exterior('gym'), officeGround=exterior('office');

export default memo(function Buildings({ street, loop, night, onReady, mail, newspaper, showRoof }) {
  const [cafeX, cafeZ] = places.cafe.door;
  return <>
    <Lot id="home" street={street} loop={loop} night={night}>
      <StreetHouse night={night} onReady={onReady} mail={mail} newspaper={newspaper} showRoof={showRoof}/>
      <group position-y={pavementY}><Parts build={homeGround}/></group>
      <group position={[0,pavementY,places.home.door[1]]}><Parts build={porch}/></group>
    </Lot>
    <Lot id="cafe" street={street} loop={loop} night={night}>
      <group name="Chapter 19" position={cafeCenter}>
        <AssetBoundary onReady={onReady} id="café"><Interior/></AssetBoundary>
      </group>
      <group position-y={pavementY}><Parts build={cafeGround}/></group>
      <group position={[cafeX,pavementY,cafeZ]}><Parts build={terrace}/></group>
      {night && <pointLight position={[17,3.2,2.1]} color="#ffd49e" intensity={17} distance={9}/>}
    </Lot>
    <Lot id="gym" street={street} loop={loop} night={night}>
      <group position={gymEntrance} rotation-y={Math.PI}>
        <AssetBoundary onReady={onReady} id="gym"><OpenGym night={night}/></AssetBoundary>
      </group>
      <group position-y={pavementY}><Parts build={gymGround}/></group>
      {night && <pointLight position={[0,3.5,25]} color="#ffe4ba" intensity={26} distance={10}/>}
    </Lot>
    <Lot id="office" street={street} loop={loop} night={night}>
      <group name="Studio 19" position={officeCenter} rotation-y={Math.PI}>
        <AssetBoundary onReady={onReady} id="office">
          <Office view="Overview" live={false}/>
          <Sign text="Studio 19" position={[-5.5,2,-5.35]} yaw={Math.PI} width={4.24} height={1.02}/>
        </AssetBoundary>
      </group>
      <group position-y={pavementY}><Parts build={officeGround}/></group>
      {night && [12.4,20.7].map(x=><pointLight key={x} position={[x,3.4,25]} color="#ffe1bc" intensity={25} distance={10}/>)}
    </Lot>
  </>;
});
