import { JUGGLER } from '../../config/soccerJuggle';
import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import Placement, { PlacementContext, useOffset } from '../Placement';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { ACTIVITIES } from './standingActivities';
import HoodieActivity from './HoodieActivity';
import { scheduleResidentVisit } from './residentSpawning';
import { formationAmount } from './residentFormation';
import { COOKING_RESIDENT } from '../../config/cookingResident';
import { ISLAND_RESIDENT } from '../../config/islandResident';
import { MEDITATION_RESIDENT } from '../../config/meditationResident';
import { STARGAZER } from '../../config/stargazer';
import { COFFEE_RESIDENT } from '../../config/coffeeResident';
import { BOXING_RESIDENT } from '../../config/boxingResident';
import { STAIR_READER } from '../../config/stairReader';
import { OUTSIDE } from '../../config/outsideCoordinates';
import { CHARACTER_REVIEW_MODE } from '../../config/characterReview';
import { SEATED_VIEWS } from './seatedPoses';
import { useTVPlayback } from '../../context/TVPlaybackContext';
import { useResident } from '../../context/ResidentContext';
// Seated eye height above the couch, looking at the center of the TV.
// Keep the TV viewing camera ahead of the seated character’s face.
const TV_VIEW={ camera:[1.5,1.15,1.78], target:[1.5,.875,3.7] };
function setCamera(camera, controls, spot, offset = [0,0,0]) {
 const translate = point => point.map((v,i) => v + offset[i]);
 const target = translate(spot.target ?? [spot.position[0], spot.position[1]+.9, spot.position[2]]);
 camera.position.set(...translate(spot.camera));
 camera.lookAt(...target);
 controls?.target.set(...target);
 controls?.update();
}
function focusTV(camera,controls,offset){
 window.dispatchEvent(new CustomEvent('house-tv-view',{detail:true}));
 if(controls)controls.minDistance=.75;
 setCamera(camera,controls,TV_VIEW,offset);
}
// Share direct-link previews and manual focus so both follow moved furniture.
const ROOM_PREVIEWS={
 desk:{...SEATED_VIEWS.desk,camera:[1.2,5.4,1.25],target:[-2.94,3.55,-2]},
 meditation:{...MEDITATION_RESIDENT,label:"Meditation",camera:[1.4,4.8,.2],target:[-.5,3.5,-2.5]},
 island:{...ISLAND_RESIDENT,label:"Island stool",camera:[-4.4,2.2,1.7],target:[-2,.95,-.45]},
 cooking:{...COOKING_RESIDENT,label:"Cooking",camera:[-.3,2.5,-.5],target:[-2.55,1,-3]},
 coffee:{...COFFEE_RESIDENT,label:"Morning coffee",camera:[3.4,5.1,1.2],target:[2.3,3.85,-2.1]},
 sofa:{label:"Watching TV",camera:[3.45,2.1,3.6],target:[1.5,.8,1.2],tv:true},
};
const PINNED_VIEWS={...ACTIVITIES, juggle:JUGGLER};
const VIEWS={
 ...PINNED_VIEWS,
 ...ROOM_PREVIEWS,
 stargazer:{...STARGAZER,label:"Stargazing",camera:[-.6,1.5,8]},
 boxing:{...BOXING_RESIDENT,label:"Balcony rest",camera:[3.8,5.2,8.3]},
 reading:SEATED_VIEWS.reading,
 dips:{label:"Dips machine",position:OUTSIDE.gym.position,heading:OUTSIDE.gym.rotation,camera:[-9,2.4,3]},
 stairs:{label:"Reading on the steps",position:STAIR_READER.position,heading:0,camera:[-4,2.7,5]},
 bookshelf:{position:[3.20,.1,-2.91],heading:Math.PI,camera:[.5,2.3,.9]},
};

// The selected character uses authored poses fitted to each furniture contact.
export default function BookReachResident({ fixedView } = {}){
 const {camera,controls}=useThree();
 const offsets=useContext(PlacementContext);
 const [sofaX,,sofaZ]=useOffset('sofa');
 const showDevTools=!fixedView&&!CHARACTER_REVIEW_MODE&&import.meta.env.DEV&&new URLSearchParams(window.location.search).get('debug')==='1';
 const resident=useResident();
 const root=useRef();
 const tvActive=Boolean(useTVPlayback()?.active);
 const [preview]=useState(()=>{
  const id=new URLSearchParams(window.location.search).get('view');
  return !fixedView && (Object.hasOwn(PINNED_VIEWS,id)||Object.hasOwn(ROOM_PREVIEWS,id)) ? id : null;
 });
 const initialOffset=useRef(offsets[preview]);
 const [selectedView,setView]=useState(preview??'sofa');
 const view=fixedView??(tvActive||CHARACTER_REVIEW_MODE?'sofa':selectedView);
 const [userHidden,setHidden]=useState(false);
 const hidden=CHARACTER_REVIEW_MODE||tvActive?false:userHidden;
 const [roamingEnabled,setAutomatic]=useState(!Object.hasOwn(PINNED_VIEWS,preview));
 const automatic=roamingEnabled&&!tvActive&&!CHARACTER_REVIEW_MODE&&!fixedView;
 const [roamingDeparture,setDeparting]=useState(false);
 const departing=roamingDeparture&&!tvActive&&!CHARACTER_REVIEW_MODE&&!fixedView;
 const transitionTime=useRef(0);
 const reducedMotion=useMemo(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches,[]);
 const formation=useMemo(()=>({value:0}),[]);
 const focus=(id=view)=>{
  if(tvActive){focusTV(camera,controls,offsets.sofa);return;}
  window.dispatchEvent(new CustomEvent('house-tv-view',{detail:false}));
  setCamera(camera,controls,VIEWS[id],offsets[id]);
 };
 useEffect(()=>{
  // Applying this once keeps layout edits from dragging the camera along.
  if(preview&&controls) setCamera(camera,controls,VIEWS[preview],initialOffset.current);
 },[preview,camera,controls]);
 useEffect(()=>{
  if(fixedView)return;
  const returnToTV=()=>focusTV(camera,controls,[sofaX,0,sofaZ]);
  // Do not reset a visitor's camera if unrelated furniture changes.
  if(tvActive)returnToTV();
  window.addEventListener('house-tv-focus',returnToTV);
  return()=>window.removeEventListener('house-tv-focus',returnToTV);
 },[tvActive,camera,controls,fixedView,sofaX,sofaZ]);
 useEffect(()=>{
  if(!automatic||hidden){setDeparting(false);return;}
  let stop=()=>{};
  const resume=()=>{
   stop();setDeparting(false);
   if(document.hidden)return;
   stop=scheduleResidentVisit(view,()=>setDeparting(true),next=>{
    setView(next);setDeparting(false);
   });
  };
  resume();document.addEventListener('visibilitychange',resume);
  return()=>{stop();document.removeEventListener('visibilitychange',resume);};
 },[automatic,hidden,view]);
 useEffect(()=>{transitionTime.current=0;},[view,departing,automatic]);
 useFrame((_,delta)=>{
  transitionTime.current+=Math.min(delta,.1)*1000;
  const amount=automatic&&!reducedMotion?formationAmount(transitionTime.current,departing):departing?0:1;
  formation.value=amount;
  if(!fixedView)resident.current={formation:amount,laptop:'desk',tv:!!VIEWS[view].tv&&!hidden&&!departing,paused:!automatic,location:view,hidden:hidden||amount<=0.001};
  if(root.current)root.current.visible=!hidden&&amount>0.001;
 },-1);
 const changeView=e=>{setAutomatic(false);setDeparting(false);setView(e.target.value);setHidden(false);focus(e.target.value);};
 const buttonStyle={font:'inherit',cursor:'pointer',padding:'5px 8px',borderRadius:5,border:'1px solid #ffffff40',background:'#41483d',color:'inherit'};
 return <>
  {ACTIVITIES[view] && <Placement id={view}><group ref={root} visible={false} name="Hoodie_Resident" userData={{skipExport:true}}
    position={ACTIVITIES[view].position} rotation-y={ACTIVITIES[view].heading}>
    <HoodieActivity pose={ACTIVITIES[view].pose ?? view} amount={formation}/>
  </group></Placement>}
  {showDevTools && <Html fullscreen calculatePosition={(_,__,size)=>[size.width/2,size.height/2]} zIndexRange={[10,0]} style={{pointerEvents:'none'}}>
   <div style={{position:'absolute',bottom:20,left:20,maxWidth:310,pointerEvents:'auto',display:'flex',gap:7,flexWrap:'wrap',alignItems:'center',padding:'10px 14px',borderRadius:12,background:'rgba(45,49,44,.92)',color:'#f6f3ec',font:'12px system-ui'}}>
    <span>Resident</span>
    <select aria-label="Resident view" value={view} disabled={tvActive} onChange={changeView} style={buttonStyle}>
     <option value="cooking">Cooking</option><option value="island">Island stool</option><option value="meditation">Meditation</option><option value="stargazer">Stargazing</option><option value="coffee">Morning coffee</option><option value="boxing">Balcony rest</option><option value="dips">Dips machine</option><option value="stairs">Reading on the steps</option><option value="bookshelf">Bookshelf reach</option><option value="sofa">Watching TV</option>
     {Object.entries({...SEATED_VIEWS,...PINNED_VIEWS}).map(([id,spot])=><option key={id} value={id}>{spot.label}</option>)}
    </select>
    <button style={buttonStyle} aria-pressed={automatic} disabled={tvActive} onClick={()=>{setAutomatic(v=>!v);setDeparting(false);}}>{tvActive?'Watching TV…':automatic?'Pause roaming':'Auto roam'}</button>
    <button style={buttonStyle} onClick={()=>focus()}>Focus</button>
    <button style={buttonStyle} disabled={tvActive} onClick={()=>setHidden(v=>!v)}>{hidden?'Show':'Hide'}</button>
   </div>
  </Html>}
 </>;
}
