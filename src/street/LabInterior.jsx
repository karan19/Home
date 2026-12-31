import React, { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Color, Float32BufferAttribute } from 'three';
import { Contact, Plant, Prop, RoomSurface } from '../shared/Furniture';
import SimReady from '../shared/SimReady';
import { draw } from '../studio/art';
import { chairSize } from '../studio/officePlan';
import { Parts, Glazing, Sign } from './Parts';
import { chairOffset, createDeskPose } from './officeActivity';
import { createWalker } from './walker';
import { board, chairPark, coworkers, desk, labLevels, labX, meetingChairs, pots, rackXs, studioDesk } from './labPlan';
import { labSite } from './piers';
import { MeetingBoard, Monitors } from './LabDisplays';

const [deck,upper]=labLevels;
const {PI}=Math,half=PI/2;
const sides=[-1,1];
const iron='#25393a',steel='#808d90',porcelain='#ebe8df',wood='#a9744d',aluminium='#b5bdbb';
const files=['resident','walk'].map(id=>'/models/lofi-resident-v4/'+id+'.glb');

// A walker owns its stabilised skin. Vary just the fabric influenced by
// the spine and upper arms without modifying the shared resident texture.
function shirt(scene,tint) {
  const pigment=new Color(tint);
  scene.traverse(mesh=>{
    if(!mesh.isSkinnedMesh) return;
    const bones=mesh.skeleton.bones.map(b=>/^(Spine|LeftArm|RightArm|LeftShoulder|RightShoulder)/.test(b.name));
    const {position,skinIndex,skinWeight}=mesh.geometry.attributes;
    const colors=new Float32BufferAttribute(new Float32Array(position.count*3),3);
    for(let i=0;i<position.count;i++){
      let w=0;
      for(let k=0;k<4;k++) if(bones[skinIndex.getComponent(i,k)]) w+=skinWeight.getComponent(i,k);
      colors.setXYZ(i,1-w+w*pigment.r,1-w+w*pigment.g,1-w+w*pigment.b);
    }
    mesh.geometry.setAttribute('color',colors);
    mesh.material.vertexColors=true;
  });
}
function Researcher({run,id}){
  const [body,walk]=useGLTF(files);
  const actor=useRef(),sample=useRef(),last=useRef(-1);
  useLayoutEffect(()=>{
    const root=actor.current;
    const rig=createWalker(body.scene,walk.animations[0]);
    shirt(rig.scene,id?'#d2a080':'#83b7c9');
    root.add(rig.scene);
    const type=createDeskPose(rig.scene,root);
    sample.current=t=>{
      rig.pose({speed:0,distance:0,t,glance:0});
      type(3.6+(t+id*4.5)%8.4);
    };
    sample.current(0);
    return ()=>{root.remove(rig.scene);rig.dispose();};
  },[body,walk,id]);
  useFrame(({clock})=>{
    const t=clock.elapsedTime;
    const near=!!run?.manual && Math.abs(run.z-labSite.z)<28 && Math.abs(labX(run.distance))<29;
    actor.current.visible=near;
    if(!near || t-last.current<1/18) return;
    last.current=t;
    sample.current(t*(id?.87:1.12));
  },-.59);
  return <group ref={actor} name="Researcher"/>;
}
function Chair({run,occupied=false}) {
  const ref=useRef();
  useFrame(()=>{
    const time=run?.motion?.deskTime;
    const {pull,seatZ}=chairOffset(occupied?4:time??0);
    const parked=occupied?0:1-pull;
    ref.current.position.set(chairPark.x*parked,0,seatZ+parked*(chairPark.z+.67));
    ref.current.rotation.y=-.18*parked;
  },-.61);
  return <group ref={ref}>
    <Prop id="chair" path="studio/chair" x={0} z={0} s={chairSize}/>
  </group>;
}
function Station({site,run,main=false,id}) {
  return <group position={[site.x,labLevels[site.floor??0],site.z]} name={main?'Vision workstation':'Research workstation'}>
    <Prop id="workstation" path="studio/workstation" x={0} z={.785} yaw={PI} s={[1.81,1.317,.873]}/>
    {main ? <>
      <Chair run={run}/>
      <SimReady id="notebook" position={[.677,.803,.591]} size={[.223,.014,.166]} yaw={-.143}/>
      <Prop id="latte" x={-.698} y={.803} z={.741} s={[.157,.085,.157]}/>
      <Sign text="01     /     VISION DESK" width={1.159} height={.069} position={[0,.753,.341]} yaw={PI}/>
      <Monitors run={run}/>
    </>:id!=null?<>
      <Chair occupied/>
      <Researcher run={run} id={id}/>
    </>:<Prop id="chair" path="studio/chair" x={0} z={-.014} yaw={-.11} s={chairSize}/>}
  </group>;
}

function fitOut({box,metal,glow,rod}) {
  // Label plate fastened to the underside of the desk's front edge.
  box(0,deck+.749,desk.z+.355,1.209,.101,.024,iron);
  // A low acoustic island in the arrival lounge.
  box(4.96,deck+.021,-3.961,3.968,.019,2.519,'#998877');
  box(4.96,deck+.434,-3.19,1.289,.064,.681,wood);
  for(const s of sides) box(4.96+s*.466,deck+.207,-3.19,.075,.413,.494,iron);
  // Materials library. Sliding, flush fronted drawers, aluminium grips.
  box(-4.06,deck+.5,-2.6,2.685,.96,.61,iron);
  box(-4.06,deck+1.01,-2.6,2.715,.049,.653,porcelain);
  for(let i=0;i<5;i++) {
    const x=-4.06+(i-2)*.523;
    box(x,deck+.542,-2.925,.517,.843,.038,wood);
    box(x,deck+.92,-2.954,.276,.024,.055,iron);
    box(x,deck+.542,-2.275,.517,.843,.038,wood);
  }
  // Enclosed compute room with raised plinth, overhead cable ladder,
  // return air duct, long distribution rails and a glazed maintenance door.
  box(-3.84,deck+.041,2.62,3.735,.077,2.418,iron);
  box(-3.84,deck+3.077,2.62,3.7,.472,2.403,iron);
  box(-3.84,deck+1.61,3.781,3.732,3.136,.089,'#526365');
  box(-3.84,deck+2.738,1.419,3.679,.209,.092,iron);
  glow(-3.84,deck+2.681,1.621,3.499,.053,.068,'#b7ecf7');
  for(const x of [-5.667,-3.84,-2.984,-2.016]){
    box(x,deck+1.426,1.443,.043,2.81,.07,iron);
    if(x===-2.984) rod(x+.065,deck+1.249,1.341,.017,.52,aluminium);
  }
  for(let i=0;i<51;i++) box(-5.598+i*.07,deck+3.084,1.409,.019,.309,.035,steel);
  for(let i=0;i<5;i++) rod(-3.84,deck+2.584,2.03+i*.126,.03,3.49,i%2?iron:'#985529',0,0,half);
  for(let j=0;j<10;j++) box(-5.44+j*.357,deck+2.519,2.31,.047,.048,.796,steel);
  for(const x of rackXs){
    box(x,deck+.126,2.665,.671,.105,1.066,steel);
    box(x,deck+1.194,2.713,.692,2.098,1.032,'#1b272e');
    for(const s of sides){
      box(x+s*.29,deck+1.181,2.18,.052,2.078,.104,iron);
      box(x+s*.272,deck+1.193,2.111,.019,1.839,.035,steel);
    }
    metal(x+.309,deck+1.127,2.083,.048,.25,.063,aluminium);
    box(x,deck+2.163,2.12,.562,.109,.096,iron);
    glow(x,deck+2.218,2.111,.506,.013,.018,'#6bbfc4');
    for(let j=0;j<13;j++) box(x,deck+.282+j*.142,2.137,.524,.014,.085,iron);
    for(let i=0;i<4;i++) rod(x-.192+i*.123,deck+2.408,2.416,.023,.339,steel);
  }
  // Meeting suite wall framing and writing surface.
  for(const x of [-5.73,-.4]) {
    for(const z of [-5.265,-3.625,-2.001,-.43,1.651])
      box(x,upper+1.635,z,.078,3.275,.04,iron);
    box(x,upper+3.209,-1.8,.093,.16,6.923,iron);
    if(x===-5.73) box(x,upper+.064,-1.8,.098,.108,6.923,steel);
  }
  for(const x of [-4.07,-2.336]) box(x,upper+1.623,1.65,.042,3.22,.079,iron);
  for(const y of [.059,3.209]) box(-3.06,upper+y,1.65,5.351,.11,.092,iron);
  box(board.x,upper+1.54,board.z,3.789,1.979,.177,iron);
  metal(board.x,upper+1.537,board.z-.094,3.492,1.569,.06,steel);
  box(board.x,upper+.721,board.z-.124,2.15,.046,.112,aluminium);
  for(let i=0;i<3;i++) rod(board.x+.522+i*.216,upper+.761,board.z-.158,.014,.184,[iron,'#b5473d','#314786'][i],0,0,half);
  // Kitchen, tall storage, backsplash and recessed task lighting.
  box(2.7,upper+1.327,5.255,4.289,2.602,.088,'#69817f');
  box(2.7,upper+.959,4.818,4.284,.066,.893,porcelain);
  for(let j=0;j<7;j++) {
    const x=2.7+(j-3)*.605;
    box(x,upper+2.133,5.023,.599,.748,.471,wood);
    box(x,upper+.514,4.789,.599,.824,.736,j===4?steel:wood);
    box(x,upper+.855,4.402,.254,.021,.029,iron);
  }
  box(2.7,upper+.068,4.823,4.106,.136,.721,iron);
  glow(2.7,upper+1.742,4.87,4.157,.024,.058,'#ffdaa4');
}

const partitions=[
  [-5.73,upper+1.63,-1.8,6.86,3.119,1,'#b6d4d1',half],
  [-3.06,upper+1.63,1.65,5.29,3.119,1,'#b6d4d1'],
  [-.4,upper+1.63,-3.65,3.293,3.119,1,'#b6d4d1',half],
  [-.4,upper+1.63,.611,2.048,3.119,1,'#b6d4d1',half],
  [-3.84,deck+1.356,1.437,3.693,2.577,1,'#90aebc',PI],
  ...[-5.668,-2.014].map(x=>[x,deck+1.415,2.622,2.368,2.691,1,'#90aebc',half]),
];
function rackSignals({glow}){
  rackXs.forEach((x,k)=>{
    for(let i=0;i<13;i++) if((i+k)%4!==0){
      glow(x+.193,deck+.349+i*.142,2.081,.021,.01,.006,i%5?'#a0f6cc':'#ffd67d');
    }
  });
}
function Compute(){
  const nodes=useMemo(()=>draw('servers'),[]);
  const blink=useRef();
  useEffect(()=>()=>nodes.dispose(),[nodes]);
  useFrame(({clock})=>{
    blink.current.visible=Math.sin(clock.elapsedTime*13.57)>-.41;
  },-.61);
  return <>
    <Sign text="03     /     GPU COMPUTE" width={1.873} height={.159} position={[-3.84,deck+2.735,1.368]} yaw={PI}/>
    {rackXs.map((x,i)=><group key={x} position={[x,deck,2.086]} rotation-y={PI}>
      <Sign text={'GPU    /    0'+(i+1)} width={.373} height={.076} position={[0,2.163,.016]}/>
      <mesh position-y={1.192}><planeGeometry args={[.529,1.846]}/>
        <meshBasicMaterial map={nodes} color="#c9dde0" toneMapped={false}/></mesh>
    </group>)}
    <group ref={blink}><Parts build={rackSignals} night/></group>
  </>;
}

function Lounge(){
  return <group position-y={deck}>
    <Prop id="sofa" path="sofa/sofa" x={4.993} y={.032} z={-4.49} s={[3.424,.91,.982]} tint="#6f8d83"/>
    <Prop id="latte" x={5.287} y={.47} z={-3.173} s={[.173,.094,.173]}/>
    <SimReady id="notebook" position={[4.721,.468,-3.101]} size={[.231,.016,.174]} yaw={.214}/>
    <SimReady id="thermos" position={[-4.594,1.038,-2.625]} size={[.091,.282,.089]}/>
    <SimReady id="notebook" position={[-4.04,1.04,-2.571]} size={[.235,.016,.179]} yaw={-.143}/>
    <Plant x={-3.071} z={-2.657} y={1.041} h={.592}/>
    <Plant x={6.89} z={-4.44} h={1.106}/>
    {pots.map(([x,z,h])=><Plant key={x} x={x} z={z} h={h}/>)}
  </group>;
}
function Studio() {
  return <group position-y={upper}>
    <RoomSurface kind="rug" color="#696c62" p={[-3.16,.008,-1.62]} s={[3.296,3.796]} flat/>
    <RoomSurface kind="rug" color="#a19b88" p={[-3.16,.01,-1.62]} s={[3.191,3.691]} flat/>
    <Contact x={-3.16} z={-1.62} y={.014} w={2.587} d={3.697}/>
    <Prop id="conference" path="studio/conference" x={-3.16} z={-1.62} yaw={half} s={[2.93,.76,1.27]}/>
    {meetingChairs.map(([x,z],i)=><SimReady key={i} id="meeting-chair" position={[x,.012,z]}
      size={[.55,.84,.59]} yaw={(x< -3?half:-half)+(i%3-1)*.054}/>)}
    <Prop id="latte" x={-3.418} z={-2.874} y={.766} s={[.18,.09,.18]}/>
    <Prop id="latte" x={-2.938} z={-.41} y={.766} s={[.18,.09,.18]}/>
    <SimReady id="notebook" position={[-3.414,.764,-1.63]} size={[.245,.015,.179]} yaw={half+.05}/>
    <SimReady id="thermos" position={[-3.39,.764,-1.314]} size={[.094,.269,.094]}/>
    <Plant x={-5.16} z={-4.79} h={1.54}/>
    <Plant x={.54} z={-4.77} h={1.73}/>
    <Plant x={4.94} z={-4.7} h={1.55}/>
    <SimReady id="fridge" position={[5.252,.013,4.851]} yaw={PI} size={[.701,1.935,.771]}/>
    <Prop id="espresso" x={1.527} y={1} z={4.808} yaw={PI} s={[.99,.61,.68]}/>
    <Prop id="grinder" x={2.287} y={1} z={4.917} yaw={PI} s={[.28,.665,.35]}/>
    <Prop id="cups" x={2.66} y={1} z={4.817} yaw={PI} s={[.204,.28,.215]}/>
    <SimReady id="toaster" position={[4.18,1,4.868]} yaw={PI} size={[.394,.261,.282]}/>
    <Plant x={3.51} z={4.969} h={.511} y={1}/>
    <Sign text="DESIGN REVIEW" position={[-3.06,2.139,1.671]} height={.168} width={1.519}/>
  </group>;
}
export default memo(function LabInterior({run,night}) {
  return <>
    <Parts build={fitOut} night={night} architecture/>
    <Glazing items={partitions} opacity={.109} coastal/>
    <RoomSurface kind="stoneFlags" color="#d4d1c8" p={[0,deck+.012,0]} s={[15.95,10.76]} flat/>
    <Contact x={0} y={deck+.016} z={1.71} w={3.82} d={2.483}/>
    <Compute/>
    <Lounge/>
    <Station site={desk} run={run} main/>
    {coworkers.map((site,i)=><Station key={i} site={site} id={i} run={run}/>)}
    <Station site={studioDesk} run={run}/>
    <Studio/>
    <MeetingBoard run={run}/>
  </>;
});
