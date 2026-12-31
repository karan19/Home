import React, { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MathUtils, Vector3 } from 'three';
import AssetBoundary from '../components/AssetBoundary';
import { useBuildingLights } from './useBuildingLights';
import { Glazing, Parts, Pool, Sign } from './Parts';
import { Letters } from './ShopCraft';
import { labSite } from './piers';
import { foliage } from './borderPlants';
import { labLevels, labX, opening, wallZ } from './labPlan';
import { gardenBeds, guardGlass, labBridge, labGlass, labStructure } from './labStructure';
import LabInterior from './LabInterior';
import LabRobotics from './LabRobotics';

const {PI,abs}=Math;
const [deck,upper,roof]=labLevels;
const sides=[-1,1];
const panes=[[0,1.263,0,opening-.037,2.43,1,'#aec8c9']];

function grasses() {
  const ferns=['#3d714c','#566e3e','#4c6b37','#648045','#487249'];
  const rushes=['#909557','#81954f','#698042','#62783d'];
  return foliage((crown,bloom,rnd)=>{
    for(const [x,z,w,d,base] of gardenBeds){
      const length=Math.max(w,d),n=Math.ceil(length/.305),y=base+.616;
      for(let i=0;i<n;i++) {
        const u=((i+.21+rnd()*.58)/n-.5)*length;
        const side=rnd()>.5?1:-1;
        const a=x+(w>d?u:side*(.04+rnd()*.103)),b=z+(w>d?side*(.04+rnd()*.103):u);
        const h=.385+.307*rnd()+.105*Math.sin(u*2.36+z);
        const sedge=rnd()<.36, spread=.209+rnd()*.116;
        crown(a,y,b,h,spread,sedge?.014:.045,sedge?21:15,sedge?rushes:ferns,sedge?1:0);
        const edge=side*(.172+.09*rnd());
        crown(a-(w>d?0:edge),y,b-(w>d?edge:0),.164+rnd()*.188,.167,.021,12,rushes,1);
        if(rnd()<.34) for(let k=0;k<5;k++) bloom(a+rnd()*.151-.076,y,b+rnd()*.162-.081,h*(.76+.43*rnd()));
      }
    }
  });
}
function Beds(){
  const geometry=useMemo(grasses,[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh name="Coastal sedges and flowering perennials" geometry={geometry} castShadow receiveShadow>
    <meshStandardMaterial vertexColors side={DoubleSide} roughness={.84}/>
  </mesh>;
}

function doorTrim({box}){
  for(const a of sides) {
    box(a*(opening-.044)*.5,1.261,0,.039,2.514,.055,'#47575b');
    box(0,1.262+a*1.224,0,opening,.074,.074,'#374448');
    box(0,1.15+a*.046,0,opening-.1,.019,.015,'#d9e2dd');
  }
}
function Entrance({run,sign,night}){
  const doors=useRef();
  const open=useRef(0);
  const eye=useMemo(()=>new Vector3(),[]);
  useFrame(({invalidate,camera},delta)=>{
    // Keep the portal open until the trailing camera clears the track.
    // A wall behind the walker can otherwise close across their view.
    const dz=run?.z-labSite.z-sign*wallZ;
    let target=0;
    if(run?.manual && !run.boat.aboard && !run.swim && run.elevation<deck+.34 && abs(labX(run.distance))<2.28) {
      doors.current.worldToLocal(eye.copy(camera.position));
      if(abs(dz)<2.58 || (abs(eye.x)<1.69 && (abs(eye.z)<.45 || eye.z*dz<0))) target=1;
    }
    const dt=Math.min(delta,.08);
    open.current+=MathUtils.clamp(target-open.current,-dt*1.37,dt*2.06);
    const gap=opening/2+1.216*MathUtils.smoothstep(open.current,0,1);
    doors.current.children[0].position.x=-gap;
    doors.current.children[1].position.x=gap;
    if(open.current!==target) invalidate();
  },-.47);
  return <>
    <group ref={doors} name="Automatic sliding glass entrance" position={[0,deck,sign*(wallZ-.107)]}>
      {sides.map(s=><group key={s} position-x={s*opening/2}>
        <Glazing items={panes} opacity={.117} coastal/>
        <Parts build={doorTrim}/>
      </group>)}
    </group>
    <Letters text="TIDELINE   AI LAB" width={3.814} height={.233} spacing={.154} night={night}
      color="#ffecd3" yaw={sign===-1?PI:0} position={[0,deck+2.883,sign*7.22]}/>
    {night && <Pool x={0} y={deck+.035} z={sign*6.31} width={6.26} depth={2.085} opacity={.21} color="#ffda9f"/>}
  </>;
}

function marker({box,glow}) {
  box(0,.669,0,1.19,1.45,.185,'#233638');
  box(0,.156,0,1.24,.277,.231,'#93958f');
  box(0,1.418,0,1.201,.05,.211,'#ab8764');
  glow(0,1.352,-.102,1.112,.018,.02,'#ffdda7');
  box(0,.812,-.095,.986,.008,.011,'#a5916c');
}
export function LabMarker({night}) {
  return <group position={[2.57,0,0]}>
    <Parts build={marker} night={night}/>
    <Sign text="TIDELINE" position={[0,1.074,-.099]} yaw={PI} width={1.036} height={.226}/>
    <Sign text="AI LAB    ↑    32 m" position={[0,.602,-.099]} yaw={PI} width={1.056} height={.179}/>
  </group>;
}

export default memo(function AiLab({street,run,night,onReady}) {
  const [ref,rig]=useBuildingLights('lab',night);
  const bridge=useMemo(()=>labBridge(street),[street]);
  return <>
    <Parts build={bridge.build} frame={bridge.transform} night={night}/>
    <group name="Tideline AI Lab" ref={ref} userData={rig}>
      <Parts build={labStructure} night={night} architecture/>
      <Glazing items={labGlass} opacity={.146} coastal/>
      <Glazing items={guardGlass} opacity={.087} coastal/>
      {sides.map(s=><Entrance key={s} sign={s} run={run} night={night}/>)}
      <Beds/>
      <Sign position={[-6.84,deck+2.684,-3.196]} yaw={PI} width={1.583} height={.173} text="↑   RESEARCH STUDIO"/>
      <Sign position={[6.84,upper+2.684,3.196]} width={1.551} height={.173} text="↑   ROOF GARDEN"/>
      <Sign position={[-6.84,upper-1.82,3.066]} width={1.462} height={.23} text="02   RESEARCH"/>
      <Sign position={[6.84,roof-1.82,-3.066]} yaw={PI} width={1.475} height={.23} text="03   ROOF GARDEN"/>
      <AssetBoundary id="AI lab" onReady={onReady}>
        <LabInterior run={run} night={night}/>
        <LabRobotics run={run} night={night}/>
      </AssetBoundary>
    </group>
  </>;
});
