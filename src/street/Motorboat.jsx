import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DataTexture,
  DoubleSide, Float32BufferAttribute, LinearFilter, RepeatWrapping, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Join two edges sampled at corresponding stations along the hull.
function strip(a,b) {
  const points=[], indices=[];
  for (let i=0;i<a.length;i++) {
    points.push(...a[i],...b[i]);
    const n=2*i;
    if (i) indices.push(n-2,n-1,n, n,n-1,n+1);
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(points,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

const navy='#143655', ivory='#fff3da', gold='#e9b56b', steel='#c8d4d8', teak='#bd7146';
const rubber='#182433', leather='#e4ccb0';
const beam=z=>1.037-.135*Math.max(0,(-z-.2)/2.1)**2-1.027*Math.max(0,(z+.14)/2.84)**2.3;
const rail=z=>.818+.019*(z+.6)**2;
const rake=(z,y)=>z-.605*Math.max(0,z/2.7)**3*(1-y/rail(z));
const stations=(from,to,count)=>Array.from({length:count+1},(_,i)=>from+(to-from)*i/count);

function launch() {
  const paint=[], metal=[], lights=[], glass=[];
  function add(geometry,color,list=paint) {
    const g=geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    const shade=new Color(color), values=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<values.length;i+=3) shade.toArray(values,i);
    g.setAttribute('color',new Float32BufferAttribute(values,3));
    list.push(g);
  }
  function box(x,y,z,w,h,d,color,radius=0,tilt=0,list=paint) {
    const g=radius ? new RoundedBoxGeometry(w,h,d,1,radius) : new BoxGeometry(w,h,d);
    add(g.rotateX(tilt).translate(x,y,z),color,list);
  }
  function pipe(path,r=.016,color=steel) {
    const curve=new CatmullRomCurve3(path.map(p=>new Vector3(...p)));
    add(new TubeGeometry(curve,Math.max(1,path.length-1),r,7),color,metal);
  }

  // A continuous swept sheer with a narrow boot stripe at the waterline.
  // The inner liner ends level with the cockpit sole, 45 cm above the water.
  const cockpit=stations(-2.3,1.07,27), bowDeck=stations(1.07,2.7,14);
  const zs=[...cockpit.slice(0,-1),...bowDeck], ends=[];
  for(const side of [-1,1]) {
    const edge=(w,h)=>zs.map(z=>[side*w*beam(z),h(z),rake(z,h(z))]);
    const outer=[edge(0,()=>-.29),edge(.86,()=>-.09),edge(.91,()=>.104),edge(.92,()=>.145),
      edge(.997,z=>rail(z)-.113),edge(1,z=>rail(z)-.089),edge(1,z=>rail(z)-.03),edge(1,rail)];
    ends.push(outer);
    [navy,navy,ivory,navy,gold,ivory,steel].forEach((color,i)=>{
      add(strip(outer[i],outer[i+1]),color,color===steel || color===gold ? metal : paint);
    });
    add(strip(outer.at(-1),edge(.875,rail)),teak);
    const liner=h=>cockpit.map(z=>[side*.875*beam(z),h(z),z]);
    const seam=liner(z=>rail(z)-.054);
    add(strip(liner(rail),seam),ivory);
    add(strip(seam,liner(()=>.45)),leather);
    // A raised bow pulpit, hand grips, two mooring cleats and sidelights.
    const bow=stations(.67,2.7,16).map(z=>[side*.935*beam(z),rail(z)+.23,z]);
    pipe(bow,.019);
    for(const i of [0,6,12]) {
      const [x,y,z]=bow[i];
      pipe([[x,y-.24,z],[x,y,z]]);
    }
    for(const z of [-1.86,.27]) {
      const x=side*.938*beam(z), y=rail(z);
      box(x,y+.05,z,.045,.031,.212,steel,.012,0,metal);
      for(const dz of [-.045,.045]) box(x,y+.027,z+dz,.03,.056,.03,steel,0,0,metal);
    }
    pipe([-.98,-.92,-.84,-.49,-.41,-.35].map((z,i)=>{
      const end=i===0 || i===5;
      return [side*(end ? .885 : .818)*beam(z),end ? .708 : .765,z];
    }));
    box(side*.893,.888,.94,.096,.067,.166,side>0 ? '#ff4336' : '#33ffaf',.028,0,lights);
  }
  pipe([[0,rail(2.7),2.7],[0,rail(2.7)+.23,2.7]]);
  for(const i of [0,zs.length-1]) add(strip(...ends.map(rows=>rows.map(row=>row[i]))),navy);

  // Caulked teak boards follow the narrowing bow. The seams are part of
  // the surface itself so the distant boat doesn't shimmer as the view moves.
  function planks(rows,height) {
    const width=.875/8;
    const edge=u=>rows.map(z=>[u*beam(z),height(z),z]);
    for(let i=-8;i<8;i++) {
      const l=width*i, r=l+width-.002;
      add(strip(edge(l),edge(r)),[teak,'#ca8655','#b67349','#ce8d5c'][i & 3]);
      add(strip(edge(r),edge(l+width)),'#704330');
    }
  }
  planks(cockpit,()=>.45);
  planks(bowDeck,rail);
  box(0,.657,1.07,1.58,.427,.038,ivory);
  box(0,.65,1.038,.65,.32,.034,teak,.013);
  box(0,.746,1.01,.156,.034,.028,steel,.013,0,metal);
  box(0,1.008,2.381,.085,.058,.174,steel,.025,0,metal);

  // Tufted aft bench, teak swim steps and an outboard with a vented cowl.
  box(0,.566,-1.765,1.57,.246,.887,ivory,.055);
  box(0,.738,-1.624,1.52,.145,.54,leather,.065);
  box(0,.887,-2.088,1.57,.494,.324,navy,.085,-.16);
  for(let i=-4;i<=4;i++) box(i*.167,.962,-1.89,.17,.324,.133,ivory,.041,-.16);
  box(0,1.125,-2.008,1.521,.04,.169,teak,.018,-.16);
  for(const side of [-1,1]) {
    box(side*.562,.252,-2.47,.577,.082,.34,ivory,.039);
    for(let j=0;j<3;j++) box(side*.562,.301,-2.36-j*.11,.544,.019,.099,teak,.008);
    box(side*.56,.825,-2.307,.655,.062,.02,ivory);
    box(side*.55,.869,-2.266,.653,.03,.134,teak,.01);
    pipe([.376,.4,.423,.67,.693,.717].map((x,i)=>[side*x,.672,i===0||i===5 ? -2.29 : -2.381]));
    box(side*.55,.518,-2.308,.147,.059,.043,steel,.02,0,metal);
    box(side*.55,.518,-2.334,.086,.037,.034,'#fff0c5',.015,0,lights);
  }
  box(0,.239,-2.462,.288,1.026,.32,rubber,.084);
  box(0,.796,-2.413,.5,.594,.573,'#2e4256',.127,-.09);
  box(0,.849,-2.684,.39,.115,.055,rubber,.026);
  for(let i=-1;i<=1;i++) box(0,.85+i*.03,-2.716,.297,.008,.018,steel,0,0,metal);
  box(0,.717,-2.691,.275,.024,.033,gold,0,0,metal);

  // The pilot stands at z=-.45. Keep the console ahead of the wheel so
  // the two hands meet its rim with the elbows free of the dashboard.
  box(0,.94,.557,.75,.99,.568,ivory,.071);
  box(0,1.413,.486,.998,.299,.66,teak,.048);
  box(0,1.453,.168,.899,.203,.068,rubber,.024,.18);
  box(0,1.455,.122,.291,.138,.02,'#5ba9be',.006,.18,lights);
  for(const x of [-.32,-.211,.211,.32]) {
    add(new CylinderGeometry(.05,.05,.026,16).rotateX(Math.PI/2).translate(x,1.46,.12),steel,metal);
    add(new CylinderGeometry(.04,.04,.028,16).rotateX(Math.PI/2).translate(x,1.46,.111),navy);
    box(x,1.47,.094,.007,.041,.01,ivory);
  }
  pipe([[.374,1.39,.14],[.374,1.44,-.014],[.374,1.582,-.066]],.017);
  box(.374,1.6,-.066,.053,.089,.063,rubber,.026);
  add(new TorusGeometry(.193,.018,8,36).rotateX(.28).translate(0,1.48,.03),'#774127');
  for(const angle of [-Math.PI/2,Math.PI/6,5*Math.PI/6]) {
    const dh=.19*Math.sin(angle);
    pipe([[0,1.48,.03],[.19*Math.cos(angle),1.48+.961*dh,.03+.276*dh]],.014);
  }
  pipe([[0,1.48,.012],[0,1.429,.177]],.044,gold);
  const xs=stations(-.485,.485,16);
  const bottom=xs.map(x=>[x,1.56,.77-.9*x*x]), top=xs.map(x=>[x,1.904-.24*x*x,.59-.9*x*x]);
  add(strip(bottom,top),'#90d7e6',glass);
  pipe(top,.013);
  for(const i of [0,16]) pipe([bottom[i],top[i]],.014);

  // Feather the waterline with a local contact shadow. The launch never
  // needs to redraw the street's cached directional shadow as it moves.
  const right=[[.185,.011,-2.66],...zs.map(z=>[.88*beam(z),.011,rake(z,0)])];
  const outline=[...right,...right.slice().reverse().map(([x,y,z])=>[-x,y,z]),right[0]];
  const contact=strip(outline,outline.map(([x,y,z])=>[x*1.56,y,z*1.19]));
  contact.setAttribute('color',new Float32BufferAttribute(outline.flatMap(()=>[1,1,1,.67,1,1,1,0]),4));
  return { paint:mergeGeometries(paint), metal:mergeGeometries(metal), contact,
    glass:mergeGeometries(glass), lights:mergeGeometries(lights) };
}

// Scroll a repeating foam pattern down two bow waves and the prop wash.
// Vertex alpha feathers both sides of each ribbon and fades its wake astern.
function spray() {
  const pixels=new Uint8Array(128*128*4), step=2*Math.PI/128;
  for(let i=0;i<128*128;i++) {
    const x=i%128*step, y=Math.floor(i/128)*step;
    const curl=2.7*Math.sin(4*x+3*y)+1.7*Math.cos(5*x-4*y);
    const wave=Math.sin(6*x+9*y+curl)+Math.sin(13*y-4*x+curl)+Math.cos(25*y+17*x+2*curl);
    pixels.set([255,255,255,Math.min(255,Math.max(0,120+wave*88))],i*4);
  }
  const texture=new DataTexture(pixels,128,128);
  texture.wrapT=texture.wrapS=RepeatWrapping;
  texture.magFilter=texture.minFilter=LinearFilter;
  texture.needsUpdate=true;
  const points=[],colors=[],uv=[],indices=[];
  for(const side of [-1,0,1]) {
    const rows=side ? [[.41,1.82,.05,0],[.89,.72,.26,.82],[1.22,-1.56,.44,.61],
      [1.36,-2.36,.51,.53],[2.33,-5.53,.74,.32],[3.1,-8.4,1.05,0]]
      : [[0,-2.42,.14,0],[0,-2.78,.44,1],[0,-4.4,1.22,.8],[0,-8.9,2.82,0]];
    rows.forEach(([x,z,w,a],i)=>{
      for(let j=-1;j<=1;j++) {
        const n=points.length/3;
        points.push(side*x+j*w,.017,z);
        colors.push(1,1,1,j===0 ? a : 0);
        uv.push((j+1)*.5,z*.35);
        if(i && j>-1) indices.push(n-4,n-3,n,n-4,n,n-1);
      }
    });
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,4));
  geometry.setIndex(indices);
  return {geometry,texture};
}

export default function Motorboat({night,run}) {
  const hull=useMemo(launch,[]), wake=useMemo(spray,[]), trail=useRef(), body=useRef();
  useEffect(()=>()=>{
    for(const g of Object.values(hull)) g.dispose();
    wake.texture.dispose();
    wake.geometry.dispose();
  },[hull,wake]);
  useFrame((_,dt)=>{
    const speed=run?.boat?.speed ?? 0;
    body.current.position.y=run?.boat?.swell ?? 0;
    body.current.rotation.set(run?.boat?.trim ?? 0,0,run?.boat?.bank ?? 0);
    trail.current.visible=speed>.1;
    if(speed<=.1) return;
    wake.texture.offset.y=(wake.texture.offset.y+speed*Math.min(.08,dt)*.35)%1;
    trail.current.material.opacity=Math.min(1,speed*.21)*(night ? .46 : .9);
  });
  return <group name="Motor launch">
    <group ref={body}>
    <mesh geometry={hull.paint} receiveShadow>
      <meshStandardMaterial vertexColors side={DoubleSide} roughness={.43}/>
    </mesh>
    <mesh geometry={hull.metal} receiveShadow>
      <meshStandardMaterial vertexColors side={DoubleSide} roughness={.24} metalness={.35}/>
    </mesh>
    <mesh geometry={hull.glass}>
      <meshStandardMaterial vertexColors side={DoubleSide} transparent forceSinglePass opacity={.39} depthWrite={false} roughness={.16}/>
    </mesh>
    <mesh geometry={hull.lights}>
      <meshBasicMaterial vertexColors toneMapped={false} color={night ? '#ffffff' : '#b7bbc5'}/>
    </mesh>
    </group>
    <mesh geometry={hull.contact} userData={{skipExport:true}}>
      <meshBasicMaterial vertexColors color="#082435" side={DoubleSide} transparent forceSinglePass depthWrite={false}/>
    </mesh>
    <mesh ref={trail} geometry={wake.geometry} visible={false} userData={{skipExport:true}}>
      <meshBasicMaterial vertexColors map={wake.texture} transparent depthWrite={false} color={night ? '#97c2e0' : '#ecffff'}/>
    </mesh>
  </group>;
}
