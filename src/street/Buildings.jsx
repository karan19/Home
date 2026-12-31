import { useFrame } from '@react-three/fiber';
import { useBuildingLights } from './useBuildingLights';
import { wrappedX } from './addresses';
import { DoubleSide, Object3D } from 'three';
import { bayTrees } from './borderPlants.js';
import React, { memo, useEffect, useMemo, useRef } from 'react';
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
import { pavementY, places, officeCenter, cafeCenter, cafePots, gymEntrance, shopRugs } from './plan';
import { platform, platforms, gymFinish } from './gymPlan';
import { paving } from '../config/outsideCoordinates';

// Floor finish and raised rugs in each building's local frame.
const overRugs=id=>shopRugs[id].map(([x,y,z,w,d])=>[x,y+.003,z,w,d]);
const cafeFloors=[
  {x:.6,z:.85,y:0,width:11.44,depth:9.12,lift:.003,raised:overRugs('cafe')},
  {x:-.28,z:-1.41,y:1.0745,width:6.62,depth:1.075,lift:.002},
];
const patioFloors=[{x:0,z:1.068,y:.015,width:12.997,depth:2.326,lift:.003}];
const officeFloors=[{x:0,z:0,y:0,width:16.33,depth:10.73,lift:.003,raised:overRugs('office')}];
const gymFloors=[{x:0,z:-4.5,y:0,width:12.8,depth:9,lift:.006,
  raised:platforms.map(x=>[x,platform.top-gymFinish+.004,platform.z,platform.width,platform.depth])}];
const green = '#16473c';

function porch({ box }) {
  for(const [z,top,w] of [[.165,.35,2.05],[.485,.175,2.16]]) {
    box(0,(top-.04)*.5,z,w-.055,top-.04,.296,'#746652');
    for(const s of [-1,1]) box(s*w*.25,top-.022,z,w*.5-.004,.044,.323,'#ccbfaa');
    box(0,top-.052,z+.155,w-.062,.014,.019,'#47392b');
  }
  box(0,.36,-.52,1.36,.02,.88,green);
  for(const s of [-1,1]) {
    box(0,.371,-.52+s*.409,1.308,.003,.014,'#b39761');
    box(s*.652,.371,-.52,.014,.003,.81,'#b39761');
  }
}

const patioTables=[-4.23,-2.08,2.08,4.23];
function terrace({box,metal}) {
  box(0,.04,.18,2.6,.08,.36,'#d4b990');
  metal(0,.075,.347,2.58,.017,.024,'#a4865c');
  for(let i=0;i<12;i++) box(-5.959+i*1.084,.008,1.057,1.076,.012,2.353,i%3?'#cdbda6':'#c5b7a4');
}
function Patio() {
  const patio=useRef();
  const bay=useMemo(()=>bayTrees(cafePots),[]);
  useEffect(()=>()=>bay.dispose(),[bay]);
  return <group name="Sidewalk café" ref={patio}>
    <FloorContacts house={patio} levels={patioFloors} resolution={384} strength={.89}/>
    <Parts build={terrace} architecture/>
    <mesh name="Bay trees in terracotta" geometry={bay} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={.76} side={DoubleSide} userData={{surface:'leaf'}}/>
    </mesh>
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
// Downward cones keep the light in the room and off the panel backs.
// Both ends live under the same lot, even during the longitude wrap.
function RoomLight({x,y,z,color,power,night}) {
  const target=useMemo(()=>new Object3D(),[]);
  return <group position={[x,y,z]}>
    <primitive object={target} position-y={-2.4}/>
    <spotLight position={[0,0,0]} target={target} angle={1.38} penumbra={.404}
      color={color} intensity={night?power:0} decay={1.96} distance={9}/>
  </group>;
}

function Lot({ id, street, loop, night, cutaway, children }) {
  const [ref,rig]=useBuildingLights(id,night,cutaway==='all' || cutaway===id);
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
  return <group ref={ref} userData={rig} matrixAutoUpdate={false} matrix={lot.matrix}>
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
      for(const {size,color,positions} of paving) for(const p of positions) box(...p,...size,color);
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
    <Lot id="home" street={street} loop={loop} night={night} cutaway={cutaway}>
      <StreetHouse open={cutaway==='home' || cutaway==='all'} ready={ready} night={night} onReady={onReady} mail={mail} newspaper={newspaper} showRoof={showRoof}/>
      <group position-y={pavementY}><Parts build={homeGround}/></group>
      <group position={[0,pavementY,places.home.door[1]]}><Parts build={porch} architecture/></group>
    </Lot>
    <Lot id="cafe" street={street} loop={loop} night={night} cutaway={cutaway}>
      <Shopfront id="cafe" night={night} open={cutaway}/>
      <group ref={cafe} name="Chapter 19" position={cafeCenter}>
        <AssetBoundary onReady={onReady} id="café"><Interior street/></AssetBoundary>
        {ready && <FloorContacts house={cafe} levels={cafeFloors} strength={.67}/>}
      </group>
      <group position-y={pavementY}><Parts build={cafeGround}/></group>
      <group position={[cafeX,pavementY,cafeZ]}><AssetBoundary id="patio" onReady={onReady}><Patio/></AssetBoundary></group>
      <RoomLight x={17} y={3.123} z={2.1} color="#ffd49e" power={16} night={night}/>
    </Lot>
    <Lot id="gym" street={street} loop={loop} night={night} cutaway={cutaway}>
      <Shopfront id="gym" night={night} open={cutaway}/>
      <group ref={gym} position={gymEntrance} rotation-y={Math.PI}>
        <AssetBoundary onReady={onReady} id="gym"><OpenGym night={night}/></AssetBoundary>
        {ready && <FloorContacts house={gym} levels={gymFloors} strength={.82}/>}
      </group>
      <group position-y={pavementY}><Parts build={gymGround}/></group>
      <RoomLight x={0} y={3.367} z={25} color="#ffefdb" power={26} night={night}/>
    </Lot>
    <Lot id="office" street={street} loop={loop} night={night} cutaway={cutaway}>
      <Shopfront id="office" night={night} open={cutaway}/>
      <group ref={office} name="Studio 19" position={officeCenter} rotation-y={Math.PI}>
        <AssetBoundary onReady={onReady} id="office">
          <Office view="Overview" live={false}/>
          <Sign text="Studio" position={[-5.5,2,-5.35]} yaw={Math.PI} width={4.24} height={1.02}/>
        </AssetBoundary>
        {ready && <FloorContacts house={office} levels={officeFloors} strength={.69}/>}
      </group>
      <group position-y={pavementY}><Parts build={officeGround}/></group>
      {[12.4,20.7].map(x=><RoomLight key={x} x={x} y={3.056} z={25} color="#fff0dc" power={22} night={night}/>)}
    </Lot>
  </>;
});
