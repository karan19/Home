import React, { memo, useEffect, useMemo } from 'react';
import { DoubleSide } from 'three';
import { Parts, Pool, Sign } from './Parts';
import { launchShore, coastalGrass, pierGrade } from './launchShore';
import { padSite, servicePanels } from './islandLayout';

const navy='#223441',iron='#53646b',ivory='#f5efe0',amber='#eb912f',ice='#a2ecff';

// Flush deck markers lead from the boat berth to the gap in the pad lights.
// Keep the +X edge of the pier clear beside the boat.
function jetty({box,tube,glow},street) {
  const grade=pierGrade(street), tilt=-Math.atan(grade), scale=Math.hypot(1,grade);
  const level=z=>grade*(z+padSite.radius);
  function slab(x,y,z,w,h,d,tone,draw=box) {
    draw(x,level(z)+y,z,w,h,d*scale,tone,0,tilt);
  }
  slab(0,.185,-13,3.2,.29,10,navy);
  for (let i=0;i<20;i++) {
    const z=-17.75+.5*i;
    slab(0,.353,z,3.16,.064,.485,i%3 ? '#849298' : '#929ea1');
    for (const s of [-1,1]) {
      slab(s*1.14,.39,z,.076,.015,.49,amber);
      slab(s*1.37,.39,z,.27,.02,.48,navy);
      if(i%2===0) slab(s*1.37,.407,z,.076,.017,.32,ice,glow);
    }
  }
  for (const side of [-1,1]) {
    const x=side*1.48;
    for (const z of [-17.76,-15.28,-12.8,-10.32]) {
      const y=level(z);
      tube(x,y-3.775,z,.122,8.45,iron);
      if (side>0 && z<-13) continue;
      tube(x,y+.66,z,.096,.52,navy);
      tube(x,y+.8,z,.099,.054,amber);
      glow(x,y+.988,z,.14,.136,.14,'#fff0bf');
      tube(x,y+1.08,z,.12,.055,navy);
    }
    for(const z of [-17.5,-14.6]) {
      tube(side*1.25,level(z)+.46,z,.07,.14,iron);
      box(side*1.25,level(z)+.535,z,.12,.056,.32,navy);
    }
  }
  // Identification board and a recessed strip of warm light.
  for(const x of [-3.64,-1.84]) box(x,.34,-9.94,.09,2.5,.1,iron);
  box(-2.74,1.47,-9.94,2.36,.67,.17,navy);
  box(-2.74,1.82,-9.94,2.42,.065,.31,iron);
  glow(-2.74,1.778,-10.041,2.26,.018,.047,'#ffdf99');
  box(-1.65,1.465,-10.033,.095,.59,.025,amber);
}

function markers({box,tube,glow}) {
  const tau=2*Math.PI;
  for(let i=0;i<24;i++) {
    const a=tau*i/24;
    if (i===12) continue;
    const x=Math.sin(a)*9.73,z=Math.cos(a)*9.73;
    box(x,.402,z,.51,.052,.32,iron,a);
    box(x,.485,z,.42,.132,.22,navy,a);
    glow(x,.556,z,.32,.049,.16,i%3===0 ? '#ffb053' : ice,a);
    for(const side of [-1,1]) {
      const dx=side*.214;
      tube(x+dx*Math.cos(a),.435,z-dx*Math.sin(a),.021,.022,'#a5aa9f');
    }
  }
  // A striped aviation windsock beyond the apron, with a small red beacon.
  const x=-8.5,z=5.27;
  tube(x,.45,z,.37,.39,iron);
  tube(x,2.65,z,.055,4.5,ivory);
  for(let i=0;i<5;i++) tube(x,.91+.85*i,z,.059,.42,amber);
  tube(x,4.8,z,.106,.17,navy);
  glow(x,4.95,z,.133,.16,.133,'#ff4b31');
  tube(x-.117,4.42,z,.021,.23,navy,0,0,Math.PI/2);
  for(let i=0;i<16;i++) {
    const a=tau*(i+.5)/16;
    tube(x-.215,4.42+.235*Math.cos(a),z+.235*Math.sin(a),.012,.094,iron,0,a+Math.PI/2);
  }
}

// Keep both the illuminated glass and the light source on the ground.
const mast=[-5.9,6.84,8.04];
function serviceApron({box,tube,glow,metal,rod}) {
  const [x,y,z]=mast, bearing=Math.atan2(-x,-z);
  box(x,.246,z,.82,.665,.78,'#777b76',bearing);
  metal(x,.61,z,.53,.066,.53,iron,bearing);
  rod(x,3.53,z,.096,5.83,'#969fa2');
  for(const h of [.67,1.16,3.81,5.94,6.28]) tube(x,h,z,h<1.2?.157:.116,.086,iron);
  for(const i of [-1,1]) for(const j of [-1,1]) {
    rod(x+.14*i,.663,z+.14*j,.026,.061,ivory);
  }
  metal(x,6.28,z,1.96,.105,.096,iron,bearing);
  for(const i of [-1,1]) {
    const u=x+.48*i*Math.cos(bearing), v=z-.48*i*Math.sin(bearing);
    metal(u,6.48,v,.063,.395,.12,navy,bearing);
    metal(u,y,v,.85,.61,.172,navy,bearing,.58);
    for(let j=-2;j<=2;j++) {
      const dx=.142*j,dz=.098*Math.cos(.58);
      glow(u+dx*Math.cos(bearing)+dz*Math.sin(bearing),y-.098*Math.sin(.58),
        v-dx*Math.sin(bearing)+dz*Math.cos(bearing),.121,.48,.031,'#ecf6ff',bearing,.58);
    }
  }
  // Weatherproof service enclosures sit outside the walking circle.
  for(const a of servicePanels) {
    function panel(part,dx,h,dz,w,height,d,color) {
      part((10.08+dz)*Math.sin(a)+dx*Math.cos(a),h,(10.08+dz)*Math.cos(a)-dx*Math.sin(a),
        w,height,d,color,a);
    }
    panel(box,0,.24,0,1.25,.55,.78,'#727776');
    panel(metal,0,.96,0,1.07,.91,.56,'#a9aea9');
    panel(metal,0,1.426,0,1.12,.055,.61,iron);
    for(const s of [-1,1]) {
      panel(box,s*.255,.976,-.286,.49,.80,.022,iron);
      panel(box,s*.255,.976,-.30,.47,.78,.017,'#a5a9a1');
      panel(metal,s*.075,.936,-.323,.028,.136,.035,navy);
      for(let k=0;k<5;k++) panel(box,s*.255,1.205+.026*k,-.317,.314,.012,.023,iron);
    }
    panel(box,.301,.73,-.312,.194,.085,.014,amber);
  }
}

export default memo(function LaunchIsland({street,night}) {
  const grade=pierGrade(street);
  const coast=useMemo(()=>launchShore(street),[street]);
  const details=useMemo(coastalGrass,[]);
  useEffect(()=>()=>coast.dispose(),[coast]);
  useEffect(()=>()=>details.dispose(),[details]);
  const build=useMemo(()=>parts=>{
    jetty(parts,street);
    markers(parts);
    serviceApron(parts);
  },[street]);
  return <group name="Launch Island">
    <mesh geometry={coast} receiveShadow castShadow>
      <meshStandardMaterial vertexColors roughness={.92} userData={{surface:'launch'}}/>
    </mesh>
    <mesh geometry={details} receiveShadow castShadow name="Sea grass and windsock">
      <meshStandardMaterial vertexColors side={DoubleSide} roughness={.87} userData={{surface:'leaf'}}/>
    </mesh>
    <pointLight position={mast} color="#e1f3ff" distance={23} intensity={night?178:0}/>
    <Parts build={build} night={night}/>
    <Sign text="LAUNCH ISLAND" width={1.9} height={.38} position={[-2.82,1.46,-10.035]} yaw={Math.PI}/>
    {night && <group position={[0,.414,-padSite.radius]} rotation-x={-Math.atan(grade)}>
      {[-17,-13,-9].map(z=><Pool key={z} x={0} y={0} z={(z+padSite.radius)*Math.hypot(1,grade)}
        width={3.2} depth={5.5} color="#91dbff" opacity={.19}/>)}
    </group>}
  </group>;
});
