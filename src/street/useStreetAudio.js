import { useEffect, useRef, useState } from 'react';
import { mediaManager } from '../utils/mediaManager';
import { createFootsteps, streetSound } from './atmosphere';

// Run in the page's input handler. Waiting for a canvas render or an effect
// can lose the browser's permission to start audio on that gesture.
export default function useStreetAudio(settings, update, night, visible, walking) {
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
    engine.current?.mix(weather, night, volume, ambientVolume, walking);
    engine.current?.steps.volume(walking ? volume * ambientVolume : 0);
  }, [weather, night, volume, ambientVolume, running, walking]);
  useEffect(() => () => {
    mediaManager.setMasterVolume(1);
    if (!engine.current) return;
    engine.current.context.onstatechange = null;
    engine.current.context.close();
    engine.current = null;
  }, []);

  function step(index, indoors) {
    if (visible && running && !muted && walking) engine.current?.steps.play(index, indoors);
  }
  return { onGesture, toggle, step, playing:running && !muted,
    label:muted ? 'Unmute sound' : running ? 'Mute sound' : 'Start sound' };
}
