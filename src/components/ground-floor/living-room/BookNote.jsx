import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CanvasTexture, MathUtils, SRGBColorSpace, Vector3 } from 'three';
import { useOffset } from '../../Placement';
import { BACK } from '../../../config/footprint';
import { readingNotes } from './readingNotes';

const wallZ = BACK + .25 + .006;
const width = 1.96;
const height = width * .75;

function wrap(ctx, words, limit) {
  const lines = [''];
  for (const word of words) {
    const line = lines.at(-1);
    const next = line ? line + ' ' + word : word;
    if (line && ctx.measureText(next).width > limit) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}

function linesFor(ctx, text, font, size, maxLines) {
  const words = text.split(' ');
  for (; ; size -= 2) {
    ctx.font = font.replace('SIZE', size);
    let lines = wrap(ctx, words, 1420);
    if (lines.length > maxLines && size > 40) continue;
    // Balance the centered lines without shrinking the type or adding a line.
    for (let limit = 1390; limit > 720 && lines.length > 1; limit -= 30) {
      const balanced = wrap(ctx, words, limit);
      if (balanced.length > lines.length) break;
      lines = balanced;
    }
    return { lines, font: ctx.font, size };
  }
}

function drawNote(title, dayMode) {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 1152;
  const ctx = canvas.getContext('2d');
  const heading = linesFor(ctx, title, 'bold SIZEpx Georgia, serif', 120, 2);
  const body = linesFor(ctx, readingNotes[title], 'SIZEpx Arial, sans-serif', 73, 5);
  const ink = dayMode ? '#13291f' : '#fff7df';
  const accent = dayMode ? '#674521' : '#ffd492';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const headerHeight = heading.lines.length * heading.size * 1.1;
  const bodyHeight = body.lines.length * body.size * 1.31;
  let y = (canvas.height - headerHeight - bodyHeight - 146) / 2;
  function paragraph({ lines, font, size }, spacing) {
    ctx.font = font;
    ctx.fillStyle = ink;
    for (const line of lines) {
      ctx.fillText(line, 768, y + size * spacing / 2, 1420);
      y += size * spacing;
    }
  }
  paragraph(heading, 1.1);
  // A small open book separates the title from the reading prompt. The
  // canvas remains transparent so the actual painted wall shows through.
  ctx.save();
  ctx.translate(768, y + 70);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(side * 76, 0);
    ctx.lineTo(side * 272, 0);
    ctx.moveTo(0, -19);
    ctx.quadraticCurveTo(side * 20, -36, side * 43, -29);
    ctx.lineTo(side * 43, 18);
    ctx.quadraticCurveTo(side * 20, 13, 0, 29);
    ctx.lineTo(0, -19);
  }
  ctx.stroke();
  ctx.restore();
  y += 146;
  paragraph(body, 1.31);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function BookNote({ title, dayMode, position, onClose }) {
  const material = useRef();
  const texture = useMemo(() => drawNote(title, dayMode), [title, dayMode]);
  useEffect(() => () => texture.dispose(), [texture]);
  useLayoutEffect(() => {
    material.current.opacity = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;
  }, [texture]);
  useFrame((_, delta) => {
    const m = material.current;
    if (m.opacity < 1) m.opacity = Math.min(1, m.opacity + delta * 3);
  });
  return (
    <mesh name="Book_Reading_Note" position={position} userData={{ skipExport: true }}
      onClick={event => {
        event.stopPropagation();
        if (event.delta <= 4) onClose();
      }}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial ref={material} map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

export function useReadingView(position) {
  const { camera, controls, gl } = useThree();
  const [dx, , dz] = useOffset('bookshelf');
  const [stationX] = useOffset('station');
  const [selected, setSelected] = useState(null);
  const previous = useRef(null);
  const motion = useRef(null);
  const x = position[0] + dx;
  // Anchor to the back wall even when Arrange pulls the cabinet forward.
  // Lift the inscription above the water cooler if the two are moved together.
  const noteY = x - 2.52 < 1.48 + stationX ? 1.84 : 1.23;
  const notePosition = [-1.60, noteY, wallZ - position[2] - dz];

  function moveTo(eye, target) {
    motion.current = {
      from: camera.position.clone(), focus: controls.target.clone(), eye, target,
      elapsed: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? .55 : 0,
    };
  }

  function close() {
    setSelected(null);
    if (previous.current && controls) moveTo(previous.current.eye, previous.current.target);
    previous.current = null;
  }

  function choose(volume) {
    if (volume === selected) return close();
    setSelected(volume);
    if (!controls) return;
    previous.current ??= { eye: camera.position.clone(), target: controls.target.clone() };
    const narrow = camera.aspect < .76;
    const center = new Vector3(x - (narrow ? 1.6 : 1), narrow ? noteY : (noteY + 1) / 2, wallZ);
    const visibleHeight = Math.max(2.13, (narrow ? 2.04 : 3.35) / camera.aspect);
    const distance = visibleHeight / (2 * Math.tan(MathUtils.degToRad(camera.getEffectiveFOV() / 2)));
    const eye = center.clone();
    eye.z += distance + (narrow ? 0 : position[2] + dz + .15 - wallZ);
    moveTo(eye, center);
  }

  useEffect(() => {
    const interrupt = () => { motion.current = null; };
    const wheel = event => { if (event.target === gl.domElement) interrupt(); };
    const reset = () => {
      interrupt();
      previous.current = null;
      setSelected(null);
    };
    controls?.addEventListener('start', interrupt);
    window.addEventListener('wheel', wheel, true);
    window.addEventListener('house-view-reset', reset);
    window.addEventListener('house-tv-view', reset);
    return () => {
      controls?.removeEventListener('start', interrupt);
      window.removeEventListener('wheel', wheel, true);
      window.removeEventListener('house-view-reset', reset);
      window.removeEventListener('house-tv-view', reset);
    };
  }, [controls, gl]);

  useFrame((_, delta) => {
    const m = motion.current;
    if (!m || !controls) return;
    m.elapsed += delta;
    const t = MathUtils.smootherstep(m.elapsed, 0, .55);
    camera.position.lerpVectors(m.from, m.eye, t);
    controls.target.lerpVectors(m.focus, m.target, t);
    controls.update();
    if (t === 1) motion.current = null;
  });
  return { selected, choose, close, notePosition };
}
