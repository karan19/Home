import React, { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CatmullRomCurve3, MathUtils, TubeGeometry, Vector3 } from 'three';
import { Contact } from '../shared/Furniture';
import { Glazing, Parts, Sign } from './Parts';
import { drone, labLevels, labX, robot } from './labPlan.js';
import { labSite } from './piers.js';
import { armState, baseZ, benchHeight, forearm, shoulder, surveyPose, tool, upperArm } from './labKinematics.js';
import { benchFrame, trialCount } from './labVision.js';

const {PI}=Math, half=PI/2;
const [deck,,roof]=labLevels;
const sides=[-1,1];
const ink='#1b2c31',graphite='#344449',aluminium='#a4afac',chrome='#c5c9c9',polymer='#e4e4dc';
const orange='#dd6a2e', blue='#337990',led='#6ce5c3',rubber='#172327';

const safetyGlass=[[0,1.49,1.018,2.733,1.155,1,'#acced4']];
function cell({box,rod,tube,metal,glow}) {
  const h=benchHeight;
  box(0,h-.055,0,2.68,.11,1.872,aluminium);
  box(0,h-.113,0,2.694,.025,1.882,ink);
  for(let j=0;j<13;j++) box(0,h-.001,(j-6)*.14,2.651,.004,.009,graphite);
  box(0,h*.48,0,1.2,h-.165,1.53,ink);
  for(const s of sides){
    for(const a of sides){
      box(1.241*s,.43,a*.821,.079,.831,.077,graphite);
      box(1.24*s,.448,a*.858,.012,.777,.009,aluminium);
      tube(1.241*s,.047,a*.821,.065,.089,rubber);
    }
    box(.291*s,.398,-.77,.562,.682,.044,'#d0d5d1');
    metal(.091*s,.596,-.806,.038,.172,.044,ink);
    for(let j=0;j<8;j++) box(.291*s,.146+j*.023,-.794,.438,.009,.011,graphite);
    box(s*1.235,.187,0,.075,.083,1.69,ink);
    rod(s*1.14,h+.005,.731,.047,.015,graphite);
    // Removable aluminium hoppers with colour coded inserts.
    const x=s*.793,col=s>0?blue:orange;
    metal(x,h+.024,-.139,.684,.046,.659,graphite);
    box(x,h+.045,-.139,.624,.002,.595,'#687676');
    for(const f of sides) {
      box(x+f*.331,h+.097,-.139,.026,.121,.669,col);
      box(x,h+.097,-.139+f*.316,.641,.121,.026,col);
    }
    box(x,h+.098,-.47,.371,.087,.008,ink);
    box(1.356*s,1.463,1.02,.053,1.274,.057,steel);
    // The camera bar and scanner look down into the feed.
    box(.253*s,h+.169,-.477,.046,.338,.078,graphite);
    glow(.251*s,h+.24,-.521,.022,.052,.011,led);
  }
  box(0,2.071,1.02,2.76,.056,.057,steel);
  box(0,h+.043,1.02,2.76,.121,.084,graphite);
  box(0,h+.035,-.56,.418,.071,.693,rubber);
  for(const s of sides) box(s*.215,h+.047,-.56,.028,.088,.694,aluminium);
  for(let i=0;i<7;i++) box(0,h+.072,-.842+i*.095,.387,.004,.009,graphite);
  // Bolted mounting flange, vertical drive and a latching emergency stop.
  tube(0,h+.027,baseZ,.241,.053,ink);
  rod(0,h+.073,baseZ,.195,.065,graphite);
  for(let i=0;i<8;i++) rod(.214*Math.cos(i*.785),h+.062,baseZ+.214*Math.sin(i*.785),.016,.018,chrome);
  rod(0,h+.116,baseZ,.157,.049,chrome);
  glow(0,h+.135,baseZ,.188,.014,.265,led);
  metal(1.176,h+.044,-.744,.218,.089,.221,'#edae3e');
  tube(1.176,h+.114,-.744,.055,.091,'#a73420');
  tube(1.176,h+.167,-.744,.079,.05,'#dc3925');
}
const steel='#66757b';

function shoulderHousing({rod,metal}){
  rod(0,-.195,0,.149,.041,ink);
  rod(0,-.131,0,.139,.102,polymer);
  metal(0,-.058,0,.235,.182,.24,polymer);
  rod(0,0,0,.132,.284,polymer,0,0,half);
  for(const s of sides){
    rod(s*.146,0,0,.111,.026,graphite,0,0,half);
    rod(s*.165,0,0,.084,.022,orange,0,0,half);
    rod(s*.177,0,0,.042,.008,aluminium,0,0,half);
  }
}
function link(length,scale){
  return ({rod,metal,box})=>{
    const r=.091*scale;
    metal(0,0,length*.5,2*r,1.65*r,length-.068,polymer);
    for(const s of sides) {
      metal(s*r,-.006,length*.496,.014,.067,length-.244,aluminium);
      box(s*(r+.008),-.006,length*.482,.004,.032,length*.32,ink);
      box(s*(r+.008),-.006,length*.68,.006,.032,.018,orange);
    }
    rod(0,0,length,r*1.177,r*2.21,polymer,0,0,half);
    for(const s of sides){
      rod(s*1.16*r,0,length,r*.93,.022,ink,0,0,half);
      rod(s*(1.16*r+.016),0,length,r*.777,.016,steel,0,0,half);
      rod(s*(1.16*r+.03),0,length,r*.62,.015,orange,0,0,half);
      for(let k=0;k<6;k++){
        const a=k*PI/3;
        rod(s*(1.16*r+.04),.47*r*Math.sin(a),length+.47*r*Math.cos(a),.005,.009,chrome,0,0,half);
      }
    }
  };
}
const proximal=link(upperArm,1),distal=link(forearm,.744);
function Cable({length,offset,radius=.011}){
  const geometry=useMemo(()=>{
    const path=new CatmullRomCurve3([[offset,.048,.075],[offset,.126,.183],[offset,.134,length-.145],[offset,.061,length-.038]]
      .map(p=>new Vector3(...p)));
    return new TubeGeometry(path,19,radius,8);
  },[length,offset,radius]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh geometry={geometry} castShadow><meshStandardMaterial color={offset<0?'#294951':rubber} roughness={.68}/></mesh>;
}
function nozzle({rod,tube,box}){
  rod(0,-.078,0,.058,.083,graphite);
  rod(0,-.128,0,.042,.026,orange);
  rod(0,-.173,0,.023,.078,chrome);
  for(let i=0;i<4;i++) tube(0,-tool+.009+i*.013,0,.043-i*.003,.015,rubber);
  box(.058,-.092,0,.052,.039,.054,ink);
}
function Arm({run}){
  const swivel=useRef(),arm=useRef(),elbow=useRef(),hand=useRef(),cup=useRef();
  const parts=useRef(),last=useRef();
  useFrame(()=>{
    const job=run?.lab?.job;
    const token=benchFrame(job);
    if(token===last.current) return;
    last.current=token;
    const state=armState(job);
    swivel.current.rotation.y=state.yaw;
    arm.current.rotation.x=-state.a;
    elbow.current.rotation.x=state.a-state.b;
    hand.current.rotation.x=state.b;
    cup.current.color.set(state.grip?led:'#ffa764');
    parts.current.children.forEach((node,i)=>{
      const part=state.parts[i];
      node.visible=!!part;
      if(!part) return;
      node.position.set(part.x,part.y-.023+part.fall,part.z);
      node.rotation.y=part.angle;
      node.children[0].visible=!part.kind;
      node.children[1].visible=!!part.kind;
    });
  },-.6);
  return <group position-y={benchHeight}>
    <group ref={swivel} position={[0,shoulder,baseZ]}>
      <Parts build={shoulderHousing}/>
      <group ref={arm}>
        <Parts build={proximal}/>
        <Cable length={upperArm} offset={.031}/>
        <Cable length={upperArm} offset={-.028} radius={.008}/>
        <group ref={elbow} position-z={upperArm}>
          <Parts build={distal}/>
          <Cable length={forearm} offset={.023}/>
          <group ref={hand} position-z={forearm}>
            <Parts build={nozzle}/>
            <mesh position={[.086,-.092,0]}><boxGeometry args={[.006,.017,.019]}/>
              <meshBasicMaterial ref={cup} color={led} toneMapped={false}/></mesh>
          </group>
        </group>
      </group>
    </group>
    <group ref={parts}>
      {Array.from({length:trialCount},(_,i)=><group key={i}>
        <mesh castShadow receiveShadow><cylinderGeometry args={[.094,.094,.046,48]}/>
          <meshStandardMaterial color="#76b8c8" roughness={.37} metalness={.32}/></mesh>
        <mesh castShadow receiveShadow><boxGeometry args={[.184,.046,.184]}/>
          <meshStandardMaterial color="#f7ae54" roughness={.37} metalness={.32}/></mesh>
      </group>)}
    </group>
  </group>;
}

const rotors=sides.flatMap(x=>sides.map(z=>[x*.312,z*.279]));
function surveyDrone({box,metal,rod,tube,glow,pad}){
  pad(0,.236,0,.275,.122,.382,polymer);
  pad(0,.182,0,.233,.051,.329,ink);
  pad(0,.297,.046,.178,.031,.215,'#ced4d1');
  for(let i=0;i<5;i++) box(0,.314,.028+i*.019,.083,.005,.009,graphite);
  for(const [x,z] of rotors){
    const yaw=Math.atan2(x,z);
    metal(x*.57,.229,z*.57,.064,.045,.377,graphite,yaw);
    metal(x*.63,.25,z*.63,.042,.024,.263,aluminium,yaw);
    rod(x,.245,z,.048,.073,ink);
    rod(x,.285,z,.041,.015,chrome);
    rod(x,.297,z,.036,.008,orange);
    glow(x,.207,z,.054,.016,.054,x>0?'#ff553d':led);
    rod(x*.51,.114,z*.42,.011,.203,graphite,yaw,0,.22);
  }
  for(const s of sides) {
    rod(s*.16,.025,0,.018,.398,rubber,0,half);
    box(s*.139,.23,-.071,.006,.028,.081,orange);
  }
  tube(0,.139,-.146,.049,.047,steel);
  metal(0,.094,-.175,.123,.085,.096,ink);
  rod(0,.093,-.236,.043,.04,graphite,0,half);
  rod(0,.093,-.261,.032,.013,'#233d53',0,half);
}
function blades({pad,rod}){
  for(const s of sides) pad(s*.105,0,0,.174,.008,.036,rubber,0,s*.193);
  rod(0,.004,0,.022,.028,steel);
}
function padDetails({box,tube,glow}) {
  tube(0,.028,0,1.752,.045,'#434e4f');
  tube(0,.054,0,1.704,.017,'#596667');
  for(const s of sides) {
    box(.378*s,.066,0,.136,.006,1.27,'#e7e4ce');
    for(const a of sides) box(.751*s,.066,a*.749,.168,.005,.124,orange);
  }
  box(0,.066,0,.623,.005,.132,'#e7e4ce');
  for(let i=0;i<12;i++) {
    const t=i*PI/6;
    glow(1.565*Math.sin(t),.072,1.565*Math.cos(t),.122,.026,.043,'#ffcf91',t);
  }
}
function Drone({run,night}) {
  const aircraft=useRef(),fans=useRef(),shadow=useRef();
  const active=useRef(false);
  useFrame(()=>{
    const t=run?.lab?.flight;
    if(!active.current && t==null) return;
    active.current=t!=null;
    const p=surveyPose(t);
    aircraft.current.position.set(p.x,.067+p.y,p.z);
    aircraft.current.rotation.set(p.pitch,p.yaw,p.roll,'YXZ');
    shadow.current.position.set(p.x,.072,p.z);
    shadow.current.scale.setScalar(1-MathUtils.smoothstep(p.y,0,1.67));
    fans.current.children.forEach((fan,i)=>{
      fan.children[0].rotation.y=(i===0 || i===3?-1:1)*p.spin+i*1.31;
      fan.children[1].visible=!!t && t>.86 && p.spin>16;
    });
  },-.6);
  return <group name="Rooftop survey quadcopter" position={[drone.x,roof,drone.z]}>
    <Parts build={padDetails} night={night}/>
    <mesh position-y={.066} rotation-x={-half}><ringGeometry args={[1.28,1.357,80]}/>
      <meshStandardMaterial color="#e1dfc9" roughness={.87}/></mesh>
    <group ref={shadow} position-y={.072}><Contact x={0} y={0} z={0} w={1.08} d={.858}/></group>
    <group name="Survey aircraft" ref={aircraft} position-y={.067}>
      <Parts build={surveyDrone} night/>
      <group ref={fans}>
        {rotors.map(([x,z],i)=><group key={i} position={[x,.311,z]}>
          <group rotation-y={i*1.31}><Parts build={blades}/></group>
          <mesh visible={false} rotation-x={-half}><circleGeometry args={[.191,32]}/>
            <meshBasicMaterial transparent depthWrite={false} opacity={.17} color="#202832"/></mesh>
        </group>)}
      </group>
    </group>
  </group>;
}

export default memo(function LabRobotics({run,night}) {
  const details=useRef();
  useFrame(()=>{
    const show=!!run?.manual && Math.abs(labX(run.distance))<37 && Math.abs(run.z-labSite.z)<39;
    details.current.visible=show || run?.lab?.flight!=null;
  },-.65);
  return <>
    <group name="Optical sorting cell" position={[robot.x,deck,robot.z]}>
      <Parts build={cell} night/>
      <Glazing items={safetyGlass} opacity={.114} coastal/>
      <Contact x={0} y={.018} z={0} w={3.7} d={2.75}/>
      <Sign position={[0,.831,-.947]} width={1.854} height={.091} text="02     /     VISION SORTING CELL" yaw={PI}/>
      <Sign position={[.793,.996,-.476]} width={.33} height={.071} text="DISC" yaw={PI}/>
      <Sign position={[-.793,.996,-.476]} width={.33} height={.071} text="BLOCK" yaw={PI}/>
      <Arm run={run}/>
    </group>
    <group ref={details}><Drone run={run} night={night}/></group>
  </>;
});
