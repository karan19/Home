import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide } from 'three';
import { TIME_BASED_CONFIG, isMailTime } from '../../config/timeBasedSettings';
import { DELIVERY_SECONDS, PAPER_SIZE, sampleMailFlight } from './mailFlight';

function FlyingPaper() {
  const paper = useRef();
  const start = useRef(null);
  const nextCheck = useRef(0);
  const preview = new URLSearchParams(window.location.search).get('view') === 'mail';
  const interval = TIME_BASED_CONFIG.mail.intervalMinutes * 60;

  useFrame(({ clock }) => {
    // Start when the house is ready and recheck hours even on a long-lived tab.
    const now = clock.elapsedTime;
    if (now >= nextCheck.current) {
      nextCheck.current = now + 1;
      if (preview || isMailTime(import.meta.env.DEV)) start.current ??= now;
      else start.current = null;
    }
    if (start.current === null) {
      paper.current.visible = false;
      return;
    }
    const elapsed = now - start.current;
    // The dedicated close-up replays the last five seconds plus a short pause.
    const time = preview ? DELIVERY_SECONDS - 5 + elapsed % 7 : elapsed % interval;
    sampleMailFlight(paper.current, time);
  });

  return (
    <mesh ref={paper} name="Flying_Letter" visible={false} castShadow>
      <planeGeometry args={PAPER_SIZE} />
      <meshStandardMaterial color={0xFFFFF0} roughness={0.9} side={DoubleSide} />
    </mesh>
  );
}

export default FlyingPaper;
