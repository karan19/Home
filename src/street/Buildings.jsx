import { useFrame } from '@react-three/fiber';
import { wrappedX } from './addresses';
import React, { memo, useRef } from 'react';
import { Prop,Plant } from '../shared/Furniture';
import Interior from '../cafe/Interior';
import Office from '../studio/Office';
import AssetBoundary from '../components/AssetBoundary';
import FloorContacts from '../components/FloorContacts';
import StreetHouse from './StreetHouse';
import Shopfront from './Shopfront';
import OpenGym from './OpenGym';
import { Parts, Pool, Sign } from './Parts';
import { buildingLots, foundationDepth, nearbyLot } from './buildingLots';
import { pavementY, places, officeCenter, cafeCenter, gymEntrance } from './plan';

// Floor finish and raised rugs in each building's local frame.
const cafeFloors=[{x:.6,z:.85,y:0,width:11.44,depth:9.12,lift:.003,raised:[[-2.02,.012,2.59,3.61,2.95]]}];
const officeFloors=[{x:0,z:0,y:0,width:16.33,depth:10.73,lift:.003,raised:[
  [-5.45,.034,-2.79,4.88,4.66],[.37,.042,-1.74,5.78,4.1],
  [5.65,.024,-1.51,3.19,2.26],[-3.64,.04,3.06,4.58,3.57],
]}];
const gymFloors=[{x:0,z:-4.5,y:0,width:12.8,depth:9,lift:.006,raised:[
  [-4.95,.031,-6.77,1.2,2.32],[-2.52,.031,-6.77,1.2,2.32],
]}];
const green = '#16473c', oak = '#ae6940';

function porch({ box }) {
  box(0,.175,.165,2.05,.35,.33,oak);
  box(0,.0875,.485,2.16,.175,.31,'#bdad94');
  box(0,.36,-.52,1.36,.02,.88,green);
}

const patioTables=[-4.23,-2.08,2.08,4.23];
function terrace({box,metal}) {
  box(0,.04,.18,2.6,.08,.36,'#d4b990');
  metal(0,.075,.347,2.58,.017,.024,'#a4865c');
  for(let i=0;i<12;i++) box(-5.959+i*1.084,.008,1.057,1.076,.012,2.353,i%3?'#cdbda6':'#c5b7a4');
}
function Patio() {
  return <group name="Sidewalk café">
    <Parts build={terrace}/>
    {patioTables.map((x,i)=><group key={x} position={[x,.017,1.38]}>
      <Prop id="marble" x={0} z={0} s={[.74,.742,.74]}/>
      {[-1,1].map(d=><Prop key={d} id="bentwood" x={d*.65} z={d*.045} yaw={-d*Math.PI/2+.091*(i-1)}
        s={[.439,.885,.451]}/>)}
      <Plant x={-.082} z={-.097} h={.304} y={.741}/>
      {i%2===0 && <Prop id="latte" x={.158} z={.062} y={.741} yaw={.64} s={[.184,.092,.184]}/>}
    </group>)}
  </group>;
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

export default memo(function Buildings({ street, loop, night, ready, onReady, mail, newspaper, showRoof, cutaway }) {
  const cafe=useRef(),office=useRef(),gym=useRef();
  const [cafeX, cafeZ] = places.cafe.door;
  return <>
    <Lot id="home" street={street} loop={loop} night={night}>
      <StreetHouse ready={ready} night={night} onReady={onReady} mail={mail} newspaper={newspaper} showRoof={showRoof}/>
      <group position-y={pavementY}><Parts build={homeGround}/></group>
      <group position={[0,pavementY,places.home.door[1]]}><Parts build={porch}/></group>
    </Lot>
    <Lot id="cafe" street={street} loop={loop} night={night}>
      <Shopfront id="cafe" night={night} open={cutaway}/>
      <group ref={cafe} name="Chapter 19" position={cafeCenter}>
        <AssetBoundary onReady={onReady} id="café"><Interior street/></AssetBoundary>
        {ready && <FloorContacts house={cafe} levels={cafeFloors} strength={.67}/>}
      </group>
      <group position-y={pavementY}><Parts build={cafeGround}/></group>
      <group position={[cafeX,pavementY,cafeZ]}><AssetBoundary id="patio" onReady={onReady}><Patio/></AssetBoundary></group>
      <pointLight position={[17,3.2,2.1]} color="#ffd49e" intensity={night?17:0} distance={9}/>
    </Lot>
    <Lot id="gym" street={street} loop={loop} night={night}>
      <Shopfront id="gym" night={night} open={cutaway}/>
      <group ref={gym} position={gymEntrance} rotation-y={Math.PI}>
        <AssetBoundary onReady={onReady} id="gym"><OpenGym night={night}/></AssetBoundary>
        {ready && <FloorContacts house={gym} levels={gymFloors} strength={.82}/>}
      </group>
      <group position-y={pavementY}><Parts build={gymGround}/></group>
      <pointLight position={[0,3.5,25]} color="#ffe4ba" intensity={night?26:0} distance={10}/>
    </Lot>
    <Lot id="office" street={street} loop={loop} night={night}>
      <Shopfront id="office" night={night} open={cutaway}/>
      <group ref={office} name="Studio 19" position={officeCenter} rotation-y={Math.PI}>
        <AssetBoundary onReady={onReady} id="office">
          <Office view="Overview" live={false}/>
          <Sign text="Studio 19" position={[-5.5,2,-5.35]} yaw={Math.PI} width={4.24} height={1.02}/>
        </AssetBoundary>
        {ready && <FloorContacts house={office} levels={officeFloors} strength={.69}/>}
      </group>
      <group position-y={pavementY}><Parts build={officeGround}/></group>
      {[12.4,20.7].map(x=><pointLight key={x} position={[x,3.4,25]} color="#ffe1bc" intensity={night?25:0} distance={10}/>)}
    </Lot>
  </>;
});
