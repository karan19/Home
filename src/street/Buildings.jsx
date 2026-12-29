import React, { memo } from 'react';
import Interior from '../cafe/Interior';
import Office from '../studio/Office';
import AssetBoundary from '../components/AssetBoundary';
import StreetHouse from './StreetHouse';
import OpenGym from './OpenGym';
import { Parts, Pool, Sign } from './Parts';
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

// None of the rooms depend on the selected view or the progress of a walk.
export default memo(function Buildings({ night, onReady, mail, newspaper, showRoof }) {
  const [homeX, homeZ] = places.home.door;
  const [cafeX, cafeZ] = places.cafe.door;
  return <>
    <StreetHouse night={night} onReady={onReady} mail={mail} newspaper={newspaper} showRoof={showRoof}/>
    <group position={[homeX,pavementY,homeZ]}><Parts build={porch}/></group>
    <group name="Chapter 19" position={cafeCenter}>
      <AssetBoundary onReady={onReady} id="café"><Interior/></AssetBoundary>
    </group>
    <group position={[cafeX,pavementY,cafeZ]}><Parts build={terrace}/></group>
    <group position={gymEntrance} rotation-y={Math.PI}>
      <AssetBoundary onReady={onReady} id="gym"><OpenGym night={night}/></AssetBoundary>
    </group>
    <group name="Studio 19" position={officeCenter} rotation-y={Math.PI}>
      <AssetBoundary onReady={onReady} id="office">
        <Office view="Overview" live={false}/>
        <Sign text="Studio 19" position={[-5.5,2,-5.35]} yaw={Math.PI} width={4.24} height={1.02}/>
      </AssetBoundary>
    </group>
    {night && <>
      {Object.values(places).map(({door:[x,z]}) =>
        <Pool key={x+':'+z} x={x} z={z} y={pavementY+.025} width={5.8} depth={5.5} opacity={.32}/>)}
      <pointLight position={[17,3.2,2.1]} color="#ffd49e" intensity={17} distance={9}/>
      <pointLight position={[0,3.5,25]} color="#ffe4ba" intensity={26} distance={10}/>
      {[12.4,20.7].map(x=><pointLight key={x} position={[x,3.4,25]} color="#ffe1bc" intensity={25} distance={10}/>)}
    </>}
  </>;
});
