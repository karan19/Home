import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { DoubleSide } from 'three';
import { TIME_BASED_CONFIG, isMailTime } from '../../config/timeBasedSettings';
import { DELIVERY_SECONDS, PAPER_SIZE, sampleMailFlight } from './mailFlight';

function FlyingPaper({ scheduled = false }) {
  const paper = useRef();
  const start = useRef(null);
  const nextCheck = useRef(0);
  const preview = new URLSearchParams(window.location.search).get('view') === 'mail';
  const interval = TIME_BASED_CONFIG.mail.intervalMinutes * 60;
  const invalidate = useThree(state => state.invalidate);

  // The street clock mounts the letter during delivery hours only. Wake
  // the demand renderer for each flight and let it rest between deliveries.
  useEffect(() => {
    if (!scheduled) return;
    const timer = setInterval(() => {
      start.current = null;
      nextCheck.current = 0;
      invalidate();
    }, interval * 1000);
    return () => clearInterval(timer);
  }, [scheduled, interval, invalidate]);

  useFrame(({ clock }) => {
    // Start when the house is ready and recheck hours even on a long-lived tab.
    const now = clock.elapsedTime;
    if (now >= nextCheck.current) {
      nextCheck.current = now + 1;
      if (scheduled || preview || isMailTime(import.meta.env.DEV)) start.current ??= now;
      else start.current = null;
    }
    if (start.current === null) {
      paper.current.visible = false;
      return;
    }
    const elapsed = now - start.current;
    // The dedicated close-up replays the last five seconds plus a short pause.
    const time = scheduled ? elapsed : preview ? DELIVERY_SECONDS - 5 + elapsed % 7 : elapsed % interval;
    sampleMailFlight(paper.current, time);
    if (scheduled && paper.current.visible) invalidate();
  });

  return (
    <mesh ref={paper} name="Flying_Letter" visible={false} castShadow>
      <planeGeometry args={PAPER_SIZE} />
      <meshStandardMaterial color={0xFFFFF0} roughness={0.9} side={DoubleSide} />
    </mesh>
  );
}

export default FlyingPaper;
