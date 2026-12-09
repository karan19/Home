import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { PITCH_Y, stadiumStage } from './goalReplay';

const navy = '#0a2034', gold = '#f4d69b', ivory = '#fffaf0';

function makeDisplay() {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 164;
  const ctx = canvas.getContext('2d');
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const box = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const label = (text, x, size, color) => {
    ctx.font = `bold ${size}px Arial, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, 86);
  };
  let lastClock, lastScore;
  function update(seconds, replay) {
    const goal = seconds >= replay.goalTime;
    const score = goal ? replay.after : replay.before;
    const clock = replay.kick ? -2 * replay.kick + Number(goal) : Math.floor(replay.clock + Math.max(0, Math.min(seconds, replay.goalTime)));
    if (lastClock === clock && lastScore === score) return;
    lastClock = clock;
    lastScore = score;
    box(navy, 0, 0, 1200, 164);
    box(goal ? gold : '#163950', 0, 0, 228, 164);
    const result = replay.kick ? (goal ? replay.result : replay.team === 1 ? 'ARG' : 'FRA') :
      goal ? `GOAL ${replay.minute}′` : '▶ REPLAY';
    label(result, 114, 40, goal ? navy : ivory);
    box('#80cdff', 259, 53, 81, 57);
    box(ivory, 259, 72, 81, 19);
    box('#e3ab3d', 294, 76, 11, 11);
    label('ARG', 427, 59, ivory);
    box(gold, 515, 0, 170, 164);
    label(score, 600, 80, navy);
    label('FRA', 773, 59, ivory);
    ['#3154af', ivory, '#ef4558'].forEach((color, i) => box(color, 860 + 27 * i, 53, 27, 57));
    box('#416074', 971, 35, 3, 94);
    if (replay.kick) label(replay.kick === 8 && goal ? 'FINAL' : `PK ${replay.kick}/8`, 1085, 48, gold);
    else label(`${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')}`, 1085, clock >= 6000 ? 55 : 62, gold);
    texture.needsUpdate = true;
  }
  return { texture, update };
}

export default function ReplayScore({ playback }) {
  const board = useRef();
  const display = useMemo(makeDisplay, []);
  useEffect(() => () => display.texture.dispose(), [display]);
  useFrame(() => {
    const seconds = playback.current?.seconds;
    const amount = stadiumStage(playback.current.blend, 'scoreboard');
    board.current.visible = amount > .001 && !playback.current.closeUp;
    board.current.position.y = PITCH_Y + .205 + .119 * amount;
    board.current.scale.setScalar(amount * 1.14);
    if (board.current.visible) display.update(seconds, playback.current.goal);
  });
  return <group name="Replay_Score" ref={board} visible={false} position={[0, PITCH_Y, -.676]}
    userData={{ skipExport: true }}>
    {[-.33, .33].map(x => <mesh key={x} position={[x, -.071, 0]}>
      <boxGeometry args={[.012, .114, .012]} />
      <meshStandardMaterial color="#ba945d" metalness={.5} roughness={.35} />
    </mesh>)}
    <group rotation-x={-.74}>
      <mesh>
        <boxGeometry args={[.81, .12, .022]} />
        <meshStandardMaterial color="#caa66b" metalness={.46} roughness={.34} />
      </mesh>
      <mesh position-z={.0112}>
        <planeGeometry args={[.8, .11]} />
        <meshBasicMaterial map={display.texture} toneMapped={false} />
      </mesh>
    </group>
  </group>;
}
