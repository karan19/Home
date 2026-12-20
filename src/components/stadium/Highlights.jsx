import React,{useEffect,useRef,useState} from 'react';
import Button from './ReplayButton';

const finalMoments=[
  ['opening','Opening ceremony'],
  ['low-save','Lloris down low'],
  ['stoppage','Stoppage-time save'],
  ['trophy','Trophy lift'],
];

export default function Highlights({onBack,onKeeper,visible,muted,quarter}){
  const moments=quarter?[
    ['opening','Walkout'],['molina','Molina scores'],['equalizer','The free kick'],['victory','Winning penalty']
  ]:finalMoments;
  const [index,setIndex]=useState(0);
  const [id,title]=moments[index];
  const video=useRef(),quiet=useRef(muted);
  useEffect(()=>{
    const player=video.current;
    if(!visible) player.pause();
    else if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      player.play().catch(()=>{}); // Native controls also work if autoplay is blocked.
    }
    return ()=>player.pause();
  },[index,visible]);
  return <section className="final-highlights" aria-label="Match highlights">
    <header>
      <strong>World Cup {quarter?'Quarter-final':'Final'} · 2022</strong>
      {quarter?<><Button icon="eye" label="Save against Van Dijk" onClick={()=>onKeeper('ned-save1')}>Van Dijk save</Button>
      <Button icon="eye" label="Save against Berghuis" onClick={()=>onKeeper('ned-save3')}>Berghuis save</Button></>:<>
      <Button icon="eye" label="Lloris POV" onClick={()=>onKeeper('lloris')}>Lloris POV</Button>
      <Button icon="eye" label="Martínez POV" onClick={()=>onKeeper('martinez')}>Martínez POV</Button></>}
      <Button autoFocus icon="eye" label="Back to POV" onClick={onBack}>Back</Button>
    </header>
    <video key={id} ref={video} controls playsInline muted={quiet.current}
      onVolumeChange={e=>{quiet.current=e.currentTarget.muted}}
      aria-label={title} src={(quarter?'/netherlands/':'/final/')+id+'.mp4'}
      onEnded={()=>{if(index+1<moments.length)setIndex(index+1)}}/>
    <nav aria-label="Choose highlight">
      {moments.map(([key,name],i)=>
        <button key={key} aria-pressed={i===index} onClick={()=>setIndex(i)}>{name}</button>)}
    </nav>
  </section>;
}
