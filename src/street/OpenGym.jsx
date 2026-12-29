import React from 'react';
import SimReady from '../shared/SimReady';
import { Parts, Pool, Sign } from './Parts';

const ink = '#1f2a2b', steel = '#647374', chrome = '#cbd1c9', rubber = '#182123';
const orange = '#ec622d', pine = '#276353', oak = '#c68c5a', cream = '#fff0cb';
const half = Math.PI / 2, sides = [-1, 1];
const mats = [[2.11,'#347675',-.055], [3.53,'#ba6243',.04]];
const benchPadY = .455, benchPadThickness = .105;

function bench({ box }, x, z) {
  for (const d of sides) {
    box(x,.085,z+d*.54,.54,.07,.12,ink);
    box(x,.25,z+d*.54,.09,.36,.095,steel);
  }
  box(x,.376,z,.12,.084,1.38,ink);
  box(x,benchPadY,z-.23,.37,benchPadThickness,.98,rubber);
  box(x,benchPadY,z+.51,.37,benchPadThickness,.43,rubber);
}

function liftingStation(parts, x, plates) {
  const { box, tube } = parts;
  const z = -7.15;
  box(x,.044,z+.38,1.2,.026,2.32,oak);
  for (const d of sides) {
    const post = x+d*.57;
    box(post,.093,z,.115,.088,1.64,ink);
    for (const dz of [-.61,.29]) box(post,1.18,z+dz,.081,2.21,.081,orange);
    box(post,2.25,z-.16,.093,.101,1.02,ink);
    box(post,.74,z-.12,.083,.07,1,ink);
    box(post,1.215,z+.345,.083,.093,.24,steel);
    // A plate stack and collar on each end of the bar.
    for (let i = 0; i < 3; i++) {
      tube(x+d*(.7+i*.064),1.29,z+.38,.226-i*.013,.056,i===2 ? plates : rubber,0,0,half);
    }
    tube(x+d*.879,1.29,z+.38,.079,.045,steel,0,0,half);
  }
  tube(x,1.29,z+.38,.029,2.13,chrome,0,0,half);
  tube(x,2.25,z+.29,.035,1.15,ink,0,0,half);
  bench(parts,x,z+.77);
}

function weights({ box, tube }) {
  const x = -3.72;
  for (const d of sides) {
    box(x+d*1.63,.082,-3.36,.1,.08,.75,ink);
    box(x+d*1.63,.53,-3.36,.074,.96,.082,steel,0,-.33);
  }
  for (let row = 0; row < 3; row++) {
    const y = .31+row*.31, z = -3.22-row*.11;
    box(x,y,z,3.44,.064,.29,ink);
    for (let i = 0; i < 8; i++) {
      if (row === 2 && (i === 3 || i === 4)) continue; // Working pair in gymActivity.
      const cx = x+(i-3.5)*.407, r = .108-row*.014;
      tube(cx,y+r+.03,z,.021,.31,chrome,0,0,half);
      for (const d of sides) {
        tube(cx+d*.12,y+r+.03,z,r,.114,rubber,0,0,half);
        tube(cx+d*.18,y+r+.03,z,.04,.012,orange,0,0,half);
      }
    }
  }
}

function treadmill({ box, glow }, x) {
  const z = -6.48;
  box(x,.123,z,.96,.204,2.14,ink);
  box(x,.231,z,.678,.025,1.99,'#424b4e');
  box(x,.288,z-.84,.94,.17,.44,steel);
  for (const d of sides) {
    box(x+d*.423,.23,z,.046,.014,2.02,orange);
    box(x+d*.417,.78,z-.64,.077,1.16,.102,ink,0,.16);
    box(x+d*.417,1.07,z-.207,.064,.078,.804,ink,0,.11);
  }
  box(x,1.355,z-.55,.98,.37,.142,ink,0,-.32);
  glow(x,1.378,z-.465,.43,.188,.018,'#92dae0',0,-.32);
  glow(x,1.238,z-.429,.143,.039,.027,orange,0,-.32);
}

function planter({ tube, leaf }, x, z) {
  tube(x,.218,z,.239,.436,cream);
  tube(x,.436,z,.209,.024,'#594333');
  for (let i = 0; i < 9; i++) {
    const yaw = i*2.4;
    leaf(x+.116*Math.sin(yaw),.78+.046*(i%3),z+.116*Math.cos(yaw),
      .089,.434,.067,i%2 ? '#63905b' : '#385e41',yaw,.32+.12*(i%3));
  }
}

function gym(parts) {
  const { box, glow, tube, leaf } = parts;
  // Local +Z leads onto the sidewalk. Keep both sides and the front open.
  box(0,-.16,-4.53,12.78,.32,9.04,ink);
  box(0,-.076,-4.53,12.8,.028,9.06,orange);
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 9; j++) {
      box(-5.87+i*1.06,.015,-.5-j,1.048,.03,.99,(i+j)%2 ? '#414c4d' : '#3a4748');
    }
  }
  for (let i = 0; i < 24; i++) {
    box(1.21+i*.22,.015,-4.5,.216,.03,9,['#d8b58c','#d9af7f','#d2a879'][i%3]);
  }
  // A turf lane marks the entrance and leaves the full route clear.
  box(0,.015,-4.5,2.2,.03,9,pine);
  for (const d of sides) {
    box(d*.98,.033,-4.49,.046,.005,8.97,cream);
    for (let i = 0; i < 16; i++) {
      const w = i%2 ? .15 : .34;
      box(d*(.98-w/2),.033,-.43-i*.5,w,.005,.043,cream);
    }
    for (let j = 0; j < 3; j++) box(d*.17,.034,-1.27-j*.32,.403,.006,.085,cream,-d*.5);
  }

  // A timber screen and double-sided marquees keep the gym identifiable
  // when the camera rotates to the far side of the street.
  box(0,1.5,-8.942,4.78,3,.206,ink);
  for (let i = -15; i <= 15; i++) box(i*.148,.84,-8.8,.078,1.68,.105,oak);
  box(0,2.39,-8.79,4.79,1.12,.116,ink);
  glow(0,1.81,-8.727,4.76,.052,.056,orange);
  for (const d of sides) {
    box(d*4.395,.23,-8.954,4,.46,.191,steel);
    for (let i = 0; i < 4; i++) box(d*(3.39+i*.977),1.6,-8.954,.072,2.77,.097,ink);
    box(d*4.395,2.836,-8.87,4,.203,.24,ink);
    glow(d*4.395,2.727,-8.779,3.84,.049,.094,cream);
    planter(parts,d*1.58,-8.136);
    planter(parts,d*5.95,-.54);
  }
  box(0,3.013,-8.873,12.8,.162,.34,ink);
  glow(0,2.89,-9.051,4.71,.058,.018,orange);

  liftingStation(parts,-4.95,orange);
  liftingStation(parts,-2.52,'#407eb8');
  weights(parts);
  for (const x of [-4.66,-2.78]) bench(parts,x,-1.64);
  for (const x of [1.78,3.08,4.38]) treadmill(parts,x);
  // Stretching mats, foam rollers and balance balls.
  for (const [x,c] of mats) {
    box(x,.05,-2.31,.81,.04,2.04,c);
    tube(x,.127,-3.28,.083,.81,c,0,0,half);
  }
  for (const d of sides) {
    leaf(5.19,.405,-2.88+d*.405,.379,.379,.379,d===1 ? '#7d9fa7' : '#c56b47');
    tube(5.21+d*.16,.366,-1.47,.125,.67,ink);
    tube(5.21+d*.16,.708,-1.47,.097,.017,orange);
  }
}

export default function OpenGym({ night }) {
  // The 3 cm floor finish meets the entrance at local y=0.
  return <group name="Gym 19" position-y={-.03}>
    <Parts build={gym} night={night}/>
    {/* Set the lockers beside the treadmills so there’s room to step off each belt. */}
    <group position={[5.65,.03,-8.36]}>
      <SimReady id="lockers" position={[0,0,0]} size={[1.08,2.1,.7]}/>
      {/* Scale the model's bench seat with the locker unit. */}
      <SimReady id="towel-stack" position={[-.27,.423*2.1/2.09,.25*.7/.83]} size={[.44,.15,.27]}/>
    </group>
    <SimReady id="cooler" position={[5.97,.03,-5.49]} size={[.4,1.6,.35]} yaw={-.48}/>
    <SimReady id="thermos" position={[-4.64,benchPadY+benchPadThickness/2,-2.08]}
      size={[.1,.26,.08]} yaw={-.22}/>
    {mats.map(([x,,yaw]) => <SimReady key={x} id="towel" position={[x,.07,-1.55]}
      size={[.409,.017,.209]} yaw={yaw}/>)}
    <Sign text="GYM 19" position={[0,2.39,-8.721]} width={4.26} height={1.16} face="bold italic 139px Arial"/>
    <Sign text="GYM 19" position={[0,2.17,-9.052]} width={4.26} height={1.16} face="bold italic 139px Arial" yaw={Math.PI}/>
    {night && [-3.7,3.7].map(x => <Pool key={x} x={x} z={-6.53} y={.062}
      width={5.17} depth={5.05} color="#ffcd8b" opacity={.32}/>)}
  </group>;
}
