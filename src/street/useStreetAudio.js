import { useEffect, useRef, useState } from 'react';
import { mediaManager } from '../utils/mediaManager';
import { boatSound, createFootsteps, streetSound } from './atmosphere';
import { carSound } from './carSound.js';
import { labInterior, labSound } from './labSound.js';
import { swimSound } from './swimSound.js';

// Run in the page's input handler. Waiting for a canvas render or an effect
// can lose the browser's permission to start audio on that gesture.
export default function useStreetAudio(settings, update, night, visible, walking, loop, spaceWalk) {
  const {enabled, masterVolume, ambientVolume, weather} = settings;
  const engine = useRef(null);
  const [running, setRunning] = useState(false);
  const volume = visible && enabled ? masterVolume : 0;
  const muted = !enabled || !masterVolume;

  function start() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio || !visible) return;
    if (!engine.current) {
      const context = new Audio();
      engine.current = {context, mix:streetSound(context), steps:createFootsteps(context)};
      context.onstatechange = () => setRunning(context.state === 'running');
      context.onstatechange();
    }
    const {context} = engine.current;
    if (context.state !== 'running') context.resume().catch(() => setRunning(false));
  }

  function onGesture(event) {
    if (!muted && !running && !event.target.closest('.street-sound')) start();
  }
  function toggle() {
    if (muted || !running) {
      start();
      update({enabled:true, masterVolume:masterVolume || .7});
    } else update({enabled:false});
  }

  useEffect(() => {
    mediaManager.setMasterVolume(volume);
    engine.current?.mix(weather, night, spaceWalk ? 0 : volume, ambientVolume, walking);
    const suit=spaceWalk?.area==='moon' || spaceWalk?.area==='berth';
    engine.current?.steps.volume(walking || suit ? volume * ambientVolume * (suit ? .42 : 1) : 0);
  }, [weather, night, volume, ambientVolume, running, walking, spaceWalk]);
  useEffect(()=>{
    if (!running || !loop?.manual || !walking || !volume || !ambientVolume) return;
    const audio=engine.current;
    let previous,air;
    function updateVehicleSounds() {
      if (loop.drive) audio.car ??= carSound(audio.context);
      audio.car?.(loop.drive,loop.keys,volume*ambientVolume);
      const w=loop.motion?.water;
      if (w) audio.water ??= swimSound(audio.context);
      if (w || air<1) audio.water?.(w,volume*ambientVolume);
      const inside=labInterior(loop);
      if(inside || loop.lab?.flight!=null) audio.lab??=labSound(audio.context);
      audio.lab?.(loop,volume*ambientVolume,inside);
      const exposure=inside ? 1-.79*inside : loop.drive?.cockpit?.34:loop.drive?.73:!w?1:w.depth>.31?.045:.44;
      if (air!==exposure) {
        audio.mix(weather,night,volume*exposure,ambientVolume,walking);
        air=exposure;
      }
      const speed=loop.boat.aboard ? Math.round(loop.boat.speed*10)/10 : null;
      if (speed===previous) return;
      previous=speed;
      if (speed===null) audio.boat?.(0,0);
      else {
        audio.boat ??= boatSound(audio.context);
        audio.boat(speed,volume*ambientVolume);
      }
    }
    updateVehicleSounds();
    const timer=setInterval(updateVehicleSounds,60);
    return ()=>{clearInterval(timer);audio.car?.(null,null,0);audio.boat?.(0,0);audio.water?.(null,0);audio.lab?.(null,0);};
  },[running,walking,loop,volume,ambientVolume,weather,night]);
  useEffect(() => () => {
    mediaManager.setMasterVolume(1);
    if (!engine.current) return;
    engine.current.context.onstatechange = null;
    engine.current.context.close();
    engine.current = null;
  }, []);

  function step(index, indoors) {
    if (visible && running && !muted && (walking || spaceWalk)) engine.current?.steps.play(index, indoors);
  }
  return { onGesture, toggle, step, playing:running && !muted,
    label:muted ? 'Unmute sound' : running ? 'Mute sound' : 'Start sound' };
}
