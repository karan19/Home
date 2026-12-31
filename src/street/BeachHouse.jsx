import React, { memo, useMemo } from 'react';
import AssetBoundary from '../components/AssetBoundary';
import { useBuildingLights } from './useBuildingLights';
import { Object3D } from 'three';
import { LOFT_OBJECTS } from '../config/loft';
import FittedModel from '../components/FittedModel';
import { Parts, Glazing, Instances } from './Parts';
import { back, eaves, flights, floors, front, halfWidth, housePosition, houseScale, partitions,
  rise, risers, stairEnd, telescope, tread, upperSlabs, verandaSteps } from './beachPlan';
import BeachInterior from './BeachInterior';
import { railPitch, railZ, sideLength, terraceFinish } from './terrace.js';
import BeachDetails, { planters } from './BeachDetails';

const stone='#dfdcd1', lime='#f4eee2', ash='#ab805a', cedar='#815539';
const metal='#303233', aluminium='#858782', bark='#503b2e', basalt='#666862';
const [ground,suite]=floors, width=halfWidth*2;
const plank=['#bd9671','#b78a62','#bd9071','#b4845e','#b78964','#c49b77'];
const glass=[];
const pane=(x,y,z,w,h,d)=>glass.push([x,y+h/2,z,Math.max(w,d),h,1,'#a8bec2',w<d?Math.PI/2:0]);
// Openings are measured from the floor. Keep the galley splashback and
// both framed prints on solid wall. The high window serves the washstand.
const rearWindows=[
  [[-4.87,-3.48,.68,2.57],[.97,1.43,.785,2.57],[3.86,4.89,.785,2.57]],
  [[-4.87,-3.48,.52,2.57],[-3.06,-.39,1.51,2.57],[.768,1.248,.698,2.57],[3.714,4.192,.698,2.57]],
];
for(const [i,windows] of rearWindows.entries()) {
  for(const [lo,hi,sill,head] of windows) pane((lo+hi)/2,floors[i]+sill,back-.118,hi-lo,head-sill,.014);
}
for(const s of [-1,1]) {
  for(let j=0;j<3;j++) {
    for(const [i,start] of [.81,2.43].entries()) {
      const span=(6.08-start)/3;
      pane(s*5.25,floors[i]+.12,start+(j+.5)*span,.018,2.68,span-.005);
    }
    pane(s*5.24,suite+.043,.58+(j-1)*sideLength/3,.016,.93,sideLength/3-.009);
  }
}
for(let j=-4;j<4;j++)
  pane((j+.5)*railPitch,suite+.043,railZ,railPitch-.009,.93,.016);
pane(-3.37,suite,3.4,.018,.93,4.8);
pane(-4.21,suite,1,1.67,.93,.018);
for(const [i,items] of partitions.entries()) {
  for(const [x,z,w,d] of items) if(d<.1)
    for(const s of [-1,1]) pane(x+s*w*.25,floors[i]+.043,z,w*.5-.006,2.755,.014);
}

function planter({box,pad},x,y,z,w) {
  box(x,y+.17,z,w,.34,.48,basalt);
  pad(x,y+.322,z,w+.018,.045,.492,'#888379');
  box(x,y+.346,z,w-.062,.017,.423,bark);
}

function steps({box,tube,glow,night}) {
  const stair=flights[0],rake=-Math.atan2(suite-ground,stairEnd-stair.z);
  const length=Math.hypot(suite-ground,stairEnd-stair.z);
  for(let i=0;i<risers;i++) {
    const z=stair.z+(i+.5)*tread, y=ground+(i+1)*rise;
    box(stair.x,y-.078,z,1.55,.093,tread,cedar);
    box(stair.x,y-.024,z-.011,1.61,.049,tread+.021,plank[(3*i)%5]);
    box(stair.x,y-.06,z-.146,1.49,.028,.021,bark);
    if(i%2===0) glow(stair.x,y-.061,z-.159,1.36,.019,.012,night?'#ffd29a':ash);
    if(i%3===0) for(const s of [-1,1]) tube(stair.x+s*.777,y+.434,z,.019,.915,metal);
  }
  for(const s of [-1,1]) {
    const x=stair.x+s*.777;
    box(x,ground+2.53,3.4,.069,.073,length,cedar,0,rake);
    box(x,ground+1.45,3.4,.062,.157,length,metal,0,rake);
  }
  box(-3.37,suite+.968,3.4,.065,.064,4.86,ash);
  box(-4.21,suite+.968,1,1.745,.064,.062,ash);
  for(let i=0;i<5;i++) tube(-3.37,suite+.495,1+i*1.2,.022,.99,metal);
  tube(-5.046,suite+.495,1,.022,.99,metal);
}

// Recessed windows, plaster returns, timber rainscreen and drip rails
// on the side visible from Launch Island. The fixed panes maintain
// the existing walking boundary along the full width of the wall.
function gardenWall({box},i,y) {
  function wall(lo,hi,h0,h1) {
    box((lo+hi)/2,y+(h0+h1)/2,back-.115,hi-lo,h1-h0,.23,lime);
  }
  let start=-halfWidth;
  for(const [lo,hi,sill,head] of rearWindows[i]) {
    wall(start,lo,-.021,2.919);
    wall(lo,hi,-.021,sill);
    wall(lo,hi,head,2.919);
    start=hi;
    const w=hi-lo,h=head-sill,x=(lo+hi)/2,middle=y+(head+sill)/2;
    for(const post of [lo+.032,hi-.032]) box(post,middle,back-.112,.064,h,.12,metal);
    for(const rail of [sill+.033,head-.033]) box(x,y+rail,back-.112,w,.066,.123,metal);
    if(w>1.25) {
      box(x,middle,back-.112,.041,h,.083,metal);
      box(x,y+head-.42,back-.112,w,.036,.092,metal);
    }
    box(x,y+sill-.024,back-.102,w+.094,.051,.377,ash);
    box(x,y+head+.032,back+.058,w+.176,.067,.274,cedar);
    box(x,y+head+.064,back+.089,w+.212,.017,.253,metal);
  }
  wall(start,halfWidth,-.021,2.919);
  box(0,y+.052,back-.252,width-.31,.104,.039,ash);
  box(0,y-.157,back+.026,width-.026,.215,.128,i?stone:basalt);
  box(0,y-.035,back+.055,width-.012,.048,.112,metal);
  // The cedar panel over the galley continues below the louvred window.
  const top=i?1.418:2.792;
  box(-1.734,y+top/2,back+.014,3.126,top,.044,bark);
  for(let j=0;j<23;j++) {
    box(-3.22+j*.1351,y+top/2,back+.063,.124,top,.062,plank[(j*17+i)%5]);
  }
  if(i) {
    for(let j=0;j<7;j++) box(-1.725,y+1.564+j*.149,back+.073,2.73,.043,.18,cedar,0,.387);
    for(const x of [-3.08,-1.725,-.37]) box(x,y+2.04,back+.022,.043,1.08,.048,metal);
  }
  // Ventilated screen over the stairwell shades the afternoon sun.
  for(let j=0;j<9;j++) {
    box(-4.853+j*.17,y+1.404,back+.064,.05,2.819,.187,j%3?cedar:ash,-.382);
  }
  for(const h of [.168,2.717]) box(-4.174,y+h,back+.028,1.612,.043,.066,metal);
}

// The suite sits back behind a glass guard. The thin mono-pitch roof
// drains to the garden and shades the bedroom without covering the deck.
function structure(parts) {
  const {box,tube,glow,night}=parts;
  function slab(x1,x2,z1,z2,y) {
    const w=x2-x1,d=z2-z1,x=(x1+x2)/2,z=(z1+z2)/2;
    box(x,y-.159,z,w,.26,d,lime);
    const rows=Math.max(1,Math.round(d/.196));
    for(let i=0;i<rows;i++) {
      box(x,y-.015,z1+(i+.5)*d/rows,w,.031,d/rows-.0038,plank[(i*17)%6]);
    }
  }
  box(0,.407,3.22,width-.28,.53,back-front-.27,basalt);
  slab(-halfWidth,halfWidth,front,back,ground);
  upperSlabs.forEach(bounds=>slab(...bounds,suite));
  verandaSteps.forEach((y,i)=>{
    const z=front-(2.5-i)*.32;
    box(0,(y+.281)/2,z,4.23-i*.1,y-.419,.314,bark);
    box(0,y-.034,z-.018,4.29-i*.1,.068,.348,ash);
    glow(0,y-.078,z-.166,3.86,.015,.012,night?'#ffdd9c':cedar);
  });
  for (const [i,y] of floors.entries()) {
    box(0,y-.14,front-.038,width+.19,.255,.114,i?stone:basalt);
    box(0,y-.033,front-.097,width+.21,.055,.03,i?metal:ash);
    gardenWall(parts,i,y);
    for(const s of [-1,1]) {
      const x=s*5.25,z=i?2.43:.81;
      // Solid corner returns on both sides of the rear windows.
      box(x,y+1.45,6.88,.197,2.9,1.62,lime);
      box(x,y+.071,(6.09+z)/2,.204,.142,6.09-z,ash);
      box(x,y+2.81,(6.09+z)/2,.215,.105,6.09-z,metal);
      for(let j=0;j<4;j++) box(x,y+1.435,z+(6.08-z)*j/3,.11,2.87,.071,metal);
      box(s*5.351,y-.142,3.225,.077,.24,8.95,stone);
      if(i) continue;
      box(x,y+1.399,-.99,.18,2.798,.18,cedar);
      box(s*5.25,y+2.75,-.098,.195,.123,2.09,cedar);
      for(let n=0;n<8;n++) box(x,y+1.403,-.795+n*.21,.092,2.81,.129,ash,s*.46);
    }
    // Pocket sliders leave the center clear for people coming from the pier.
    for(const [x,z,w,d] of partitions[i]) {
      if(d>=.1) {
        box(x,y+1.414,z,w,2.86,d,stone);
        continue;
      }
      for(const u of [-.5,0,.5]) box(x+u*w,y+1.415,z,.055,2.83,.082,metal);
      for(const h of [.034,2.778]) box(x,y+h,z,w,.062,.082,metal);
    }
  }
  // The vertical weather screen shades only the dressing room.
  for(let j=0;j<21;j++) {
    box(-3.29+j*.141,suite+1.426,2.297,.073,2.85,.146,j%3?cedar:ash,-.36);
  }
  for(let j=0;j<26;j++) box(-5.332,suite+1.412,2.51+j*.185,.153,2.824,.064,j%4?ash:cedar,.32);
  for(const x of [-5.23,-3.368,5.23]) box(x,suite+1.45,2.442,.138,2.9,.138,cedar);
  box(.9,suite+2.81,2.43,8.68,.111,.143,metal);
  for(let i=0;i<8;i++) box(2.92+i*.069,suite+1.388,2.529,.038,2.749,.122,stone,.68);
  box(0,suite+.987,-1.159,10.485,.047,.062,cedar);
  for(const s of [-1,1]) box(s*5.237,suite+.987,.604,.062,.047,3.535,cedar);
  for(let i=-4;i<=4;i++) tube(i*railPitch,suite+.494,railZ,.016,.988,metal);
  for(let i=0;i<14;i++) box(-4.37,suite+2.848,1.16+i*.105,1.975,.08,.043,cedar);
  for(const x of [-5.27,-3.46]) box(x,suite+2.774,1.822,.11,.148,1.54,cedar);
  const slope=.052;
  box(0,eaves,4.807,11.42,.206,6.614,metal,0,slope);
  box(0,eaves-.113,4.807,11.31,.041,6.484,cedar,0,slope);
  for(let n=0;n<=28;n++) box(-5.58+n*.397,eaves+.111,4.807,.026,.039,6.574,basalt,0,slope);
  box(0,eaves+.136,1.497,11.51,.246,.111,metal);
  box(0,eaves-.171,8.107,11.53,.231,.107,metal);
  box(0,eaves+.033,1.552,11.38,.049,.12,ash);
  for(const x of [-5.376,5.376]) {
    tube(x,3.495,7.752,.057,6.192,metal);
    for(let j=0;j<4;j++) tube(x,1.05+j*1.61,7.752,.067,.037,aluminium);
  }
  for(const [x,y,z,r] of ceilingLights) {
    tube(x,y+.018,z,r*1.32,.034,aluminium);
    tube(x,y+.009,z,r*1.17,.019,metal);
  }
  terraceFinish(parts);
  glow(0,suite-.312,front+.052,width-.47,.009,.033,night?'#ffd594':ash);
  glow(1.12,eaves-.028,2.248,7.83,.036,.036,night?'#ffdfae':cedar);
  for(const lot of planters) planter(parts,...lot);
  steps(parts);
}

const ceilingLights=[
  ...[-4.28,-1.47,1.47,4.28].map(x=>[x,suite-.31,-.436,.076]),
  [.09,ground+2.781,3.51,.114],[1.81,eaves-.164,4.88,.114],
];
function Downlight({x,y,z,night}) {
  const target=useMemo(()=>new Object3D(),[]);
  return <group position={[x,y,z]}>
    <primitive object={target}/>
    <spotLight position-y={2.69} target={target} angle={1.39} penumbra={.41}
      intensity={(night?29:9)*houseScale**1.85} distance={7.83*houseScale} decay={1.85}
      color={night?'#ffd5a4':'#fff1d9'}/>
  </group>;
}

// Use the same construction coordinates as the wall and deck instances.
// Skylight falls off under the overhangs and at the three-way corners.
function beachBounce(shader) {
  const varying='varying vec3 villaPoint;\n';
  shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>',`
    villaPoint=(instanceMatrix*vec4(position,1.)).xyz;
    #include <project_vertex>
  `);
  shader.fragmentShader=varying+shader.fragmentShader.replace('#include <lights_fragment_maps>',`
    #include <lights_fragment_maps>
    vec3 pVilla=villaPoint;
    vec3 nVilla=abs(normalize(cross(dFdx(pVilla),dFdy(pVilla))));
    bool upperVilla=pVilla.y>3.876;
    float altitudeVilla=pVilla.y-(upperVilla?3.93:.83);
    float insideVilla=smoothstep(upperVilla?1.49:-1.19,upperVilla?3.78:1.94,pVilla.z);
    float ceilingVilla=upperVilla ? 2.997-.052*(pVilla.z-4.807) : 2.811;
    float cutVilla=min(altitudeVilla,ceilingVilla-altitudeVilla);
    float edgeVilla=min(7.47-pVilla.z+nVilla.z,5.16-abs(pVilla.x)+nVilla.x);
    edgeVilla=min(edgeVilla,cutVilla+nVilla.y);
    float shelterVilla=smoothstep(-.055,.06,cutVilla+.07)*insideVilla;
    if (abs(pVilla.x)<5.31 && pVilla.z<7.485 && pVilla.y<7.08) {
      float diffuseVilla=1.-shelterVilla*(.21+.56*exp(-5.1*max(edgeVilla,0.)));
      irradiance*=diffuseVilla;
      irradiance+=vec3(.19,.127,.069)*insideVilla*(1.-nVilla.y)*exp(-1.4*max(0.,altitudeVilla));
    }
  `);
}

export default memo(function BeachHouse({night,onReady}) {
  const scope=LOFT_OBJECTS.telescope;
  const [ref,rig]=useBuildingLights('beach',night);
  return <group ref={ref} userData={rig} name="Beach house" position={housePosition} scale={houseScale}>
    <Parts build={structure} night={night} architecture illuminate={beachBounce}/>
    <Glazing items={glass} opacity={.179} coastal/>
    <Instances items={ceilingLights.map(([x,y,z,r])=>[x,y-.002,z,r,.006,r,night?'#ffedcb':'#ddd9cc'])} luminous={night}>
      <cylinderGeometry args={[1,1,1,40]}/>
    </Instances>
    <AssetBoundary id="beach" onReady={onReady}>
      <BeachInterior night={night}>
        <group position={[telescope[0],suite,telescope[2]]} rotation-y={-2.35}>
          <FittedModel modelPath={scope.modelPath} targetSize={scope.targetSize/houseScale} name="Terrace telescope"/>
        </group>
        <BeachDetails/>
      </BeachInterior>
    </AssetBoundary>
    <Downlight x={.09} y={ground} z={3.51} night={night}/>
    <Downlight x={1.81} y={suite} z={4.88} night={night}/>
    <pointLight position={[-1.76,ground+1.86,4.32]} distance={2.25} intensity={night?3.4:0} color="#ffd69d"/>
    <pointLight position={[1.01,suite+1.01,6.65]} distance={1.93} intensity={night?1.64:0} color="#ffbe74"/>
    <pointLight position={[3.95,suite+1.01,6.65]} distance={1.93} intensity={night?1.64:0} color="#ffbe74"/>
  </group>;
});
