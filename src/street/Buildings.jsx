import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import Structure from '../components/Structure';
import Balcony from '../components/outside/Balcony';
import Compound from '../components/outside/Compound';
import { BACK, FRONT, WIDTH } from '../config/footprint';
import { Parts, Pool, Sign } from './Parts';
import { pavementY, places, road } from './plan';

const cream = '#efe5ce', green = '#16473c', iron = '#26383a', oak = '#ae6940', orange = '#ee662e';
const pi = Math.PI;

// Each storefront is built around its door. Its positive Z axis faces the street.
function windows({box, glow, night}, w, d, y, h, count, frame, frontDoor=false) {
  for (let side=0;side<4;side++) {
    const a=side*pi/2, sin=Math.sin(a), cos=Math.cos(a);
    const span=side%2?d:w, offset=(side%2?w:d)/2;
    const n=side%2?Math.max(3,Math.round(count*d/w)):count;
    const bay=(span-.52)/n;
    function panel(u,v,out,b,height,depth,color,paint=box) {
      paint(u*cos+(offset+out)*sin,v,-d/2-u*sin+(offset+out)*cos,b,height,depth,color,a);
    }
    for(let i=0;i<n;i++) {
      const u=(i-(n-1)/2)*bay;
      if(frontDoor && side===0 && Math.abs(u)<.2) continue;
      const lit=night && (side+i+Math.round(y))%4!==1;
      panel(u,y,.045,bay-.18,h+.17,.14,frame);
      panel(u,y,.12,bay-.3,h,.04,lit?['#ffdb99','#eab575','#ffc984'][i%3]:['#40656a','#517580','#36565e'][i%3],lit?glow:box);
      panel(u,y+h*.25,.15,bay-.25,.06,.06,frame);
      panel(u,y,.15,.055,h,.065,frame);
      panel(u,y-h/2-.08,.09,bay-.05,.09,.33,frame);
    }
  }
}

function entrance({box,glow,night}, frame) {
  box(0,1.35,.055,2.04,2.7,.21,frame);
  for(const x of [-.46,.46]) {
    glow(x,1.37,.175,.82,2.45,.04,night?'#ffd899':'#335456');
    box(x,1.01,.216,.82,.08,.06,frame);
    box(x*.22,1.31,.257,.044,.58,.075,'#d7aa5c');
  }
  box(0,.055,.31,2.22,.11,.63,'#bdad94');
}

// The moving leaves slide in front of the adjacent glass. Keep a real opening
// through the wall, including in the depth pass that casts the doorway shadow.
function frontWall({box}, width, height, color, center=0) {
  const top = 2.68;
  for (const side of [-1, 1]) {
    const edge = width / 2 + side * center;
    box(side * (edge + .86) / 2, height / 2, -.085, edge - .86, height, .17, color);
    box(side * .912, 1.35, .055, .106, 2.7, .21, iron);
  }
  box(center, (height + top) / 2, -.085, width, height - top, .17, color);
  box(0, 2.68, .06, 1.94, .105, .22, iron);
}

function SlidingDoors({ id, night, journey }) {
  const pair = useRef();
  const wood = id === 'home';
  const frame = wood ? oak : iron;
  const sill = wood ? .35 : .11;
  useFrame(() => {
    const motion = journey?.current?.motion;
    const open = motion ? (wood ? motion.homeDoor : motion.officeDoor) : 0;
    const gap = .444 + .865 * open;
    pair.current.children[0].position.x = -gap;
    pair.current.children[1].position.x = gap;
  });
  return <group ref={pair} position={[0, (sill + 2.66) / 2, .31]}>
    {[-1, 1].map(side => <group key={side} position-x={side * .444}>
      <mesh castShadow>
        <boxGeometry args={[.884, 2.66 - sill, .076]}/>
        <meshStandardMaterial color={frame}/>
      </mesh>
      <mesh position-z={.046}>
        <boxGeometry args={[.765, 2.5 - sill, .022]}/>
        <meshStandardMaterial color="#335456" emissive="#ffca84" emissiveIntensity={night ? .82 : 0}
          roughness={.23}/>
      </mesh>
      <mesh position={[-side * .31, -.04, .105]} castShadow>
        <boxGeometry args={[.036, .56, .068]}/>
        <meshStandardMaterial color="#dfae63" metalness={.35} roughness={.36}/>
      </mesh>
    </group>)}
  </group>;
}

function roof({box},w,d,y,trim) {
  box(0,y,-d/2,w+.54,.25,d+.56,trim);
  box(0,y+.14,-d/2,w-.28,.06,d-.26,'#929b94');
  for(const side of [-1,1]){
    box(side*w/2,y+.25,-d/2,.18,.36,d+.18,trim);
    box(0,y+.25,-d/2+side*d/2,w,.36,.18,trim);
  }
  // Slatted rooftop ventilation units.
  for(const x of [-w*.31,-w*.31+1.62]) {
    box(x,y+.56,-d+.99,1.42,.82,1.16,'#d4cebd');
    for(let k=-3;k<=3;k++) box(x+k*.16,y+.98,-d+.99,.085,.04,.83,'#5e6766');
  }
}

function home(p) {
  const { box, leaf }=p, depth=FRONT-BACK;
  // Close the two cutaway sides of the original house for its street view.
  frontWall(p, WIDTH, 9.36, '#adc1aa', -.1);
  box(-5.34,4.73,-depth/2,.17,9.24,depth,'#adc1aa');
  for (let i=0;i<3;i++) {
    const y=1.67+3*i;
    windows(p, WIDTH,depth,y,1.87,5,iron,i===0);
    box(-.1,y+1.39,-depth/2,WIDTH+.28,.17,depth+.3,cream);
  }
  box(0,.175,.165,2.05,.35,.33,oak);
  box(0,.0875,.485,2.16,.175,.31,'#bdad94');
  box(0,.36,-.65,1.59,.02,1.12,green);
  box(0,1.61,-3,3.2,2.55,.11,'#ead0a5');
  for (const side of [-1,1]) box(side*1.55,1.61,-1.58,.1,2.55,2.88,'#e0c09a');
  box(0,1.96,-2.9,1.24,1.15,.085,oak);
  box(0,1.96,-2.85,1.06,.96,.023,green);
  for(let i=0;i<12;i++) box(3.43+i*.142,4.8,.28,.09,8.95,.24,oak);
  roof(p,WIDTH,depth,9.67,cream);
  for(const side of [-1,1]) {
    box(side*2.39,.31,.57,1.86,.62,.67,'#967550');
    for(let i=-2;i<=2;i++) leaf(side*2.39+i*.32,.77,.57,.35,.39,.34,'#58793d',i);
  }
  for (let i=0;i<5;i++) box(-1.4,9.96,-2-i*.88,4.5,.09,.83,'#374f59',0,.14);
}

function cafe(p) {
  const { box, tube, leaf }=p;
  box(0,2.04,-4.6,11.5,4.08,9.2,'#be6e4b');
  windows(p,11.5,9.2,1.68,2.13,5,green,true);
  entrance(p,green);
  box(0,3.56,.11,11.78,.96,.34,green);
  for(const y of [3.12,3.99]) box(0,y,.29,11.79,.045,.06,'#d8ab65');
  for(let i=-14;i<=14;i++) {
    const c=i%2?cream:'#347060';
    box(i*.388,2.86,.68,.389,.089,1.27,c,0,.32);
    box(i*.388,2.55,1.27,.389,.25,.062,c);
  }
  // Two pitched, standing-seam roof slopes.
  for(const side of [-1,1]) {
    const z=-4.6+side*2.44;
    box(0,4.85,z,12.26,.2,5.21,'#a64c32',0,side*.33);
    for(let i=-15;i<=15;i++) box(i*.39,4.96,z,.045,.054,5.21,'#cb7047',0,side*.33);
    for(let i=0;i<21;i++) box(side*5.68,4.02+i*.08,-4.6,.14,.1,9.2-i*.444,'#be6e4b');
  }
  box(0,5.8,-4.6,12.36,.19,.25,'#c2704b');
  box(-3.96,5.52,-5.8,.87,1.89,.95,'#af6243');
  box(-3.96,6.5,-5.8,1.03,.18,1.1,cream);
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

function office(p) {
  const { box, leaf }=p;
  frontWall(p, 16.36, 3.6, '#395655');
  box(0,5.44,-5.36,16.36,3.68,10.72,'#395655');
  box(0,1.8,-10.62,16.36,3.6,.2,'#395655');
  for (const side of [-1,1]) box(side*8.08,1.8,-5.36,.2,3.6,10.72,'#395655');
  for(const y of [1.79,5.5]) {
    windows(p,16.36,10.72,y,2.9,9,iron,y<2);
    for(let i=-4;i<=4;i++) box(i*1.77+.84,y,.27,.105,3.44,.5,oak);
    box(0,y+1.81,-5.36,16.96,.32,11.42,cream);
  }
  for(const side of [-1,1]) for(let i=0;i<6;i++) box(side*8.43,3.68,-.98-i*1.71,.52,7.48,.15,cream);
  box(0,3.11,.51,5.8,.97,1.31,green);
  for(let i=0;i<3;i++) box(-2.22+i*.22,3.11,1.18,.15,.53,.03,orange,0,0,-.35);
  roof(p,16.36,10.72,7.43,cream);
  box(3,7.71,-5.4,5.8,.22,7.6,'#bd9164');
  for(let i=-3;i<=3;i++) {
    box(5.6,8.07,-5.4+i,1,.63,.96,green);
    leaf(5.6,8.53,-5.4+i,.53,.59,.6,i%2?'#6f9045':'#89a756',i);
  }
  for(const x of [1.1,4.6]) for(const z of [-2.5,-8.4]) box(x,8.92,z,.11,2.22,.11,iron);
  for(let i=0;i<18;i++) box(2.85,10.06,-2.26-i*.38,3.99,.13,.18,oak);
}

function gym(p) {
  const { box }=p;
  box(0,2.34,-4.53,12.8,4.68,9.06,'#3a4749');
  windows(p,12.8,9.06,1.78,2.39,5,iron,true);
  entrance(p,iron);
  for(const side of [-1,1]) {
    for(let i=0;i<6;i++) box(side*(5.26+.19*i),2.39,.235,.105,4.7,.44,orange);
    box(0,3.9,side>0?.16:-9.22,13,.97,.12,iron);
    box(0,3.34,side>0?.19:-9.25,13,.1,.15,orange);
  }
  box(0,2.86,.7,2.85,.12,1.49,orange);
  roof(p,12.8,9.06,4.8,iron);
  for (let i=-2;i<=2;i++) {
    box(i*1.66,5.03,-4.04,1.27,.17,4.89,cream);
    box(i*1.66,5.13,-4.04,1.09,.065,4.71,'#5e838a');
    for(let j=-1;j<=1;j++) box(i*1.66,5.18,-4.04+j*1.25,1.17,.05,.07,cream);
  }
}

const builders = { home, cafe, office, gym };
export default function Building({ id, night, choose, visible, journey }) {
  const [x,z] = places[id].door;
  const south = z > road.far;
  const building = useRef();
  useFrame(() => {
    const motion = journey?.current?.motion;
    // Preserve the street's cutaway convention on the tracking shot. Only
    // remove the row behind the camera, never the destination ahead.
    building.current.visible = motion
      ? (south ? motion.turn > .21 : motion.turn < .72)
      : visible;
    if (id === 'office') {
      building.current.position.y = (motion?.cutaway ?? 0) * 13;
      if (motion?.cutaway === 1) building.current.visible = false;
    }
  });
  function select(e) {
    if (e.delta >= 5) return;
    e.stopPropagation();
    choose(id);
  }
  return <group ref={building} name={id} visible={visible} onClick={visible && !journey ? select : undefined}>
    {id==='home' && <>
      <Structure/><Balcony position={[.9,3,4.5]}/><Compound dayMode={!night} interactive={false}/>
    </>}
    <group position={[x,pavementY,z]} rotation-y={south?Math.PI:0}>
      <Parts build={builders[id]} night={night}/>
      {(id==='home'||id==='office') && <SlidingDoors id={id} night={night} journey={journey}/>}
      {id==='cafe' && <Sign text="Chapter 19" face="italic 135px Georgia" position={[0,3.56,.293]} width={5} height={.84}/>}
      {id==='office' && <Sign text="Studio 19" position={[.25,3.11,1.19]} width={4.15} height={.93}/>}
      {id==='gym' && <>
        <Sign text="G Y M   1 9" position={[0,3.91,.23]} width={5.65} height={1.02}/>
        <Sign text="G Y M   1 9" position={[0,3.91,-9.29]} yaw={pi} width={5.65} height={1.02}/>
      </>}
      {night && <Pool x={0} z={.72} width={5.6} depth={4.5} opacity={.45}/>}
    </group>
  </group>;
}
