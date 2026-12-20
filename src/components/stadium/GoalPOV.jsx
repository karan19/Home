import {replayById} from "./replays";
import React,{Suspense,lazy,useEffect,useRef} from 'react';
import {usePageVisible} from '../../hooks/usePageVisible';
import './stadium.css';

const Stadium=lazy(()=>import('./Stadium'));

export default function GoalPOV({onClose,replay=replayById("36")}){
  const visible=usePageVisible();
  const dialog=useRef();
  useEffect(()=>{
    const node=dialog.current;
    node.showModal();
    return ()=>node.close();
  },[]);
  useEffect(()=>{
    const escape=e=>{
      if(e.key==='Escape'){e.stopImmediatePropagation();onClose()}
    };
    window.addEventListener('keydown',escape,true);
    return ()=>window.removeEventListener('keydown',escape,true);
  },[onClose]);
  return <dialog className="goal-pov" ref={dialog} aria-label="World Cup final first-person replay" onCancel={onClose}>

      <Suspense fallback={<div className="stadium-view">Entering Lusail…</div>}>
        <Stadium initial={replay} visible={visible} onClose={onClose}/>
      </Suspense>

  </dialog>;
}
