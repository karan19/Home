import React from 'react';
import { Shape } from 'three';
import { Parts } from '../../street/Parts';
import { OUTSIDE } from '../../config/outsideCoordinates';
import FlyingPaper from './FlyingPaper';

const {position,height,depth,slotWidth,slotHeight,slotOffset}=OUTSIDE.mailbox;
const iron='#364043',red='#953c2e',brass='#c1a169',half=Math.PI/2;
function arch(radius) {
  const shape=new Shape();
  shape.moveTo(-radius,-.122);
  shape.lineTo(radius,-.122);
  shape.lineTo(radius,0);
  shape.absarc(0,0,radius,0,Math.PI);
  shape.closePath();
  return shape;
}
const shell=arch(.143),door=arch(.135);
const rolled={depth:depth-.013,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelSegments:2,curveSegments:18};
const panel={...rolled,depth:.004,bevelThickness:.001};

// The hinged door closes flush at the existing mail animation plane.
function brackets({box,rod}) {
  box(0,.595,0,.091,1.19,.091,'#76513a');
  box(0,.095,0,.111,.19,.111,iron);
  box(0,.017,0,.176,.034,.176,iron);
  box(0,.189,0,.115,.016,.115,brass);
  box(0,1.154,0,.266,.039,depth-.034,iron);
  for(const side of [-1,1]) {
    box(0,1.081,side*.084,.051,.043,.183,iron,0,-side*.663);
    rod(side*.096,height-.118,depth/2,.011,.058,brass,0,0,half);
  }
  rod(0,height-.074,depth/2+.003,.014,.009,brass,0,half);
  box(0,height-.075,depth/2+.008,.003,.013,.002,'#262b29');
  rod(.157,height-.051,.019,.029,.026,iron,0,0,half);
  rod(.171,height-.051,.019,.012,.013,brass,0,0,half);
  box(.166,height+.046,.019,.008,.204,.019,red);
  box(.166,height+.128,.049,.011,.049,.071,'#bb4736');
  box(0,height+slotOffset+slotHeight/2+.005,depth/2+.014,slotWidth+.013,.009,.03,iron,0,-.115);
}

export default function Mailbox({ready,scheduled}) {
  return <group name="Mailbox" position={position}>
    <Parts build={brackets}/>
    <mesh position={[0,height,-depth/2+.004]} castShadow receiveShadow>
      <extrudeGeometry args={[shell,rolled]}/>
      <meshStandardMaterial color={red} roughness={.36} metalness={.32} userData={{surface:'metal'}}/>
    </mesh>
    <mesh position={[0,height,depth/2-.004]} castShadow receiveShadow>
      <extrudeGeometry args={[door,panel]}/>
      <meshStandardMaterial color="#85342a" roughness={.39} metalness={.37} userData={{surface:'metal'}}/>
    </mesh>
    <group name="Mail_Slot" position={[0,height+slotOffset,depth/2+.003]}>
      <mesh>
        <boxGeometry args={[slotWidth,slotHeight,.002]}/>
        <meshStandardMaterial color="#160f0d" roughness={.84}/>
      </mesh>
      {ready && <FlyingPaper scheduled={scheduled}/>}
    </group>
  </group>;
}
