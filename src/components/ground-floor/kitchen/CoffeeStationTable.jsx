import React from 'react';
import { RoundedBox } from '@react-three/drei';
import { KITCHEN } from '../../../config/groundFloorCoordinates';
import { Parts } from '../../../street/Parts';
import { Prop } from '../../../shared/Furniture';

const {dimensions,tabletop}=KITCHEN.coffeeStationTable;
const {tableWidth:w,tableHeight:h,tableDepth:d}=dimensions;
const walnut='#78523c',nickel='#b49c76';
function consoleFrame({box,rod}) {
  // Leave space below the drip tray for a drawer and a slatted cup shelf.
  const x=w/2-.029,z=d/2-.03;
  for(const i of [-1,1]) {
    for(const j of [-1,1]) {
      box(x*i,.453,z*j,.044,.646,.044,walnut);
      box(x*i,.119,z*j,.046,.038,.046,nickel);
    }
    box(x*i,.242,0,.037,.037,d-.064,walnut);
    box(x*i,.695,0,.035,.141,d-.092,walnut);
  }
  for(let i=-3;i<=3;i++) box(i*.07,.269,0,.063,.022,d-.05,'#92674a');
  box(0,.687,0,w-.093,.174,d-.078,'#3b342d');
  box(0,.689,d/2-.024,w-.11,.148,.03,'#906044');
  rod(0,.694,d/2+.014,.006,.184,nickel,0,0,Math.PI/2);
  for(const i of [-1,1]) rod(.07*i,.694,d/2,.006,.029,nickel,0,Math.PI/2);
  box(0,.772,0,w-.012,.011,d-.011,'#493e32');

  // The rack stands on the console so it moves with the coffee station.
  // The lower shelf clears the espresso machine and leaves its lid free.
  for(const s of [-1,1]) {
    const u=s*x;
    rod(u,1.22,-.207,.012,.79,nickel);
    rod(u,.831,-.207,.023,.012,nickel);
    rod(u,1.619,-.207,.016,.017,nickel);
    for(const y of [1.35,1.59]) {
      rod(u,y-.026,-.121,.01,.194,nickel,0,Math.PI/2);
      rod(u,y-.026,-.026,.014,.027,nickel,0,Math.PI/2);
    }
  }
  for(const y of [1.35,1.59]) {
    box(0,y-.012,-.126,w-.025,.024,.22,walnut);
    box(0,y+.01,-.23,w-.025,.021,.011,'#996c4c');
    rod(0,y+.038,-.207,.005,w-.058,nickel,0,0,Math.PI/2);
  }
}

export default function CoffeeStationTable({ position = [0, 0, 0] }) {
  return <group position={position} name="Furniture_CoffeeStationTable">
    <Parts build={consoleFrame} architecture/>
    <Prop id="jars" x={0} y={1.59} z={-.114} s={[.488,.214,.145]}/>
    {[-.167,0,.167].map(x=><Prop key={x} id="cups" x={x} y={1.35} z={-.112}
      yaw={x*1.37} s={[.135,.176,.135]}/>)}
    <RoundedBox args={[w,tabletop.height,d]} radius={tabletop.radius} smoothness={1}
      position-y={h} castShadow receiveShadow>
      <meshStandardMaterial color="#dbd2c3" roughness={.32} userData={{surface:'quartz'}}/>
    </RoundedBox>
  </group>;
}
