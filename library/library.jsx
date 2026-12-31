// Local Vite tool only. The street does not import the viewer or its thumbnails.
import React, { Suspense, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Html, useGLTF } from '@react-three/drei';
import { Box3, Vector3 } from 'three';
import RoomRig from '../src/shared/RoomRig.jsx';
import { bakery } from '../src/cafe/bakery.js';

const base = '/models/simready/';
const roomLinks = {
  House:'/?home&view=kitchen', Office:'/?studio&view=reception',
  Gym:'/?street&view=gym', Café:'/?coffee&view=bakery', Street:'/?street&view=lamps&time=17:00&date=2026-12-30',
};
const names = {
  fridge:'Refrigerator', hood:'Extractor hood', toaster:'Toaster', cooler:'Water cooler',
  'coffee-table':'Coffee table', 'desk-chair':'Desk chair', 'meeting-chair':'Meeting chair',
  keyboard:'Keyboard', monitor:'Monitor', mouse:'Mouse and pad', notebook:'Notebook',
  bulb:'Clear P21W bulb', lockers:'Locker bench', towel:'Folded towel', 'towel-stack':'Towel stack', thermos:'Thermos',
};
const inventory = catalog => [
  ...Object.entries(names).map(([id,name])=>({id,name,...catalog.models[id],file:id+'.glb'})),
  ...bakery.map(({id,label})=>({id,name:label,asset:'food_prepared_'+id,rooms:['Café'],file:'bakery.glb'})),
];

function Preview({item}) {
  const {nodes} = useGLTF(base+item.file);
  const model = nodes[item.id];
  const {scale,y} = useMemo(()=>{
    const size = new Box3().setFromObject(model).getSize(new Vector3());
    const scale = 1.72/Math.max(size.x,size.y,size.z);
    return {scale,y:-size.y*scale/2};
  },[model]);
  return <>
    <group scale={scale} position-y={y}><primitive object={model} dispose={null}/></group>
    <ContactShadows position-y={y-.002} scale={4} far={1.5} opacity={.53} blur={2.7} color="#533b24" frames={1}/>
  </>;
}

const views = [
  ['Front',[0,0,0],[.55,.28,1],4.1,4.5],
  ['Above',[0,0,0],[.55,.87,1],4.1,4.5],
];

function Library({models}) {
  const [room,filter] = useState('All');
  const [item,select] = useState(()=>models.find(m=>m.id===location.hash.slice(1)) ?? models[0]);
  const [reset,reframe] = useState(0);
  const camera = useMemo(()=>{
    const [w,h,d] = item.metres ?? [1,1,1];
    return {index:h<.42*Math.max(w,d) ? 1 : 0,reset};
  },[item,reset]);
  const shown = room==='All' ? models : models.filter(m=>m.rooms.includes(room));
  const open = m=>{
    select(m);
    history.replaceState(null,'','#'+m.id);
  };
  return <main>
    <header><a href="/">Street 19</a><span>Model library</span><small>{models.length} local models</small></header>
    <aside>
      <nav aria-label="Filter by room">{['All',...Object.keys(roomLinks)].map(r=>
        <button key={r} aria-pressed={room===r} onClick={()=>{
          filter(r);
          if (r!=='All' && !item.rooms.includes(r)) open(models.find(m=>m.rooms.includes(r)));
        }}>{r}</button>)}</nav>
      <div className="inventory">{shown.map(m=>
        <button key={m.id} aria-pressed={m===item} onClick={()=>open(m)}>
          <img src={'./thumbs/'+m.asset+'.webp'} alt=""/><span>{m.name}</span>
        </button>)}</div>
    </aside>
    <section>
      <div className="title"><h1>{item.name}</h1>
        <button onClick={()=>reframe(n=>n+1)}>Reset view</button>
      </div>
      <div className="stage">
        <Canvas frameloop="demand" dpr={[1,2]} camera={{fov:32,near:.02,far:60}}>
          <hemisphereLight args={['#fff9ed','#e7dac9',1.3]}/>
          <directionalLight position={[4,6,4]} intensity={2.1}/>
          <RoomRig current={camera} views={views}/>
          <Suspense fallback={<Html center>Loading…</Html>}>
            <Preview key={item.id} item={item}/>
          </Suspense>
        </Canvas>
      </div>
      <div className="info">
        <div className="details"><strong>{item.file}</strong>
          {item.bytes ? <span>{Math.round(item.bytes/1000)} KB · {item.triangles.toLocaleString('en-US')} triangles</span> :
            <span>Shared pastry collection</span>}
        </div>
        <div className="links">{item.rooms.map(r=>
          <a key={r} href={item.id==='bulb' && r==='House' ? '/?street&view=home&outside&time=22:00' :
            item.id==='coffee-table' ? '/?home&view=living' :
            item.id==='meeting-chair'||item.id==='notebook' ? '/?studio&view=meeting' : roomLinks[r]}>View in {r.toLowerCase()} ↗</a>
        )}</div>
      </div>
    </section>
    <footer><a href="/models/simready/credits.txt">NVIDIA SimReady · CodePawl · CC BY 4.0</a>
      <span>Drag to rotate · Scroll to zoom</span></footer>
  </main>;
}
// Vite may re-evaluate this entry when a preview component changes.
const root = import.meta.hot?.data.root ?? createRoot(document.getElementById('root'));
if (import.meta.hot) import.meta.hot.data.root = root;
fetch(base+'catalog.json').then(r=>r.json()).then(inventory)
  .then(models=>root.render(<Library models={models}/>))
  .catch(()=>root.render(<p role="alert">Couldn’t load the local catalog. <a href="./">Try again</a></p>));
