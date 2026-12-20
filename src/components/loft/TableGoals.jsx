import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FIGURE_SCALE, GOAL_HALF, NET_DEPTH, tableMotion } from "./tableMotion";
import { PITCH_Y, stadiumStage } from './goalReplay.js';

// Keep the posts behind the painted line and the net inside the curved
// end stands when the playing surface lifts out of the cabinet.
const front = .704, back = front + NET_DEPTH;
const half = GOAL_HALF, high = GOAL_HALF * 2.44 / 3.66;
const sides = [-1, 1];

function makeGoals() {
  const pipes = [], strands = [];
  const rod = (x, y, z, radius, length, axis) => {
    const pipe = new T.CylinderGeometry(radius, radius, length, 10);
    if (axis === 'z') pipe.rotateX(Math.PI / 2);
    if (axis === 'x') pipe.rotateZ(Math.PI / 2);
    pipes.push(pipe.translate(x, y, z));
  };

  // Matching lattice spacing at each seam keeps the mesh closed as it flexes.
  function panel(cols, rows, sample) {
    for (let i = 0; i <= cols; i++) {
      for (let j = 0; j <= rows; j++) {
        const a = sample(i / cols, j / rows);
        if (i) strands.push(...a, ...sample((i - 1) / cols, j / rows));
        if (j) strands.push(...a, ...sample(i / cols, (j - 1) / rows));
      }
    }
  }

  for (const s of sides) {
    rod(s * front, high, 0, .00135, 2 * half + .0027, 'z');
    rod(s * back, high, 0, .0006, 2 * half, 'z');
    rod(s * back, .0025, 0, .0014, 2 * half, 'z');
    for (const end of sides) {
      rod(s * front, high / 2, end * half, .00135, high, 'y');
      rod(s * back, high / 2, end * half, .0006, high, 'y');
      for (const y of [.0025, high]) rod(s * (front + back) / 2, y, end * half, .0006, back - front, 'x');
      panel(12, 8, (u,v) => [s * (front + u * (back - front)), v * high, end * half]);
    }
    panel(20, 8, (u,v) => [s * back, v * high, half * (2*u - 1)]);
    panel(20, 12, (u,v) => [s * (front + v * (back - front)), high, half * (2*u - 1)]);
  }
  const frame = mergeGeometries(pipes);
  const net = new T.BufferGeometry();
  const position = new T.Float32BufferAttribute(strands, 3).setUsage(T.DynamicDrawUsage);
  net.setAttribute('position', position);
  return { frame, net, rest: position.array.slice(), hit: new T.Vector3() };
}

function ripple({ net, rest, hit }, side, elapsed) {
  const attr = net.attributes.position;
  attr.array.set(rest);
  if (elapsed >= 0) {
    for (let i = 0; i < rest.length; i += 3) {
      const x = side * rest[i], y = rest[i+1], z = rest[i+2];
      if (x <= front + .0001 || y <= 0 || Math.abs(z) > half - .0001) continue;
      const d = Math.hypot(x - back, y - hit.y + PITCH_Y, z - hit.z);
      const age = elapsed - d * 1.25;
      if (age < 0) continue;
      const tension = Math.min(1, (x-front)/.026, y/.012, (half-Math.abs(z))/.018,
        Math.hypot(back-x, high-y)/.017);
      const wave = tension * Math.sin(age * 25) * Math.exp(-5 * age - 6 * d);
      // The back bows out, the roof pulls down. Keep both inside the pocket.
      attr.array[i] += side * .004 * wave;
      attr.array[i+1] -= .005 * wave * (y/high);
    }
  }
  attr.needsUpdate = true;
}

export default function TableGoals({ playback }) {
  const root = useRef(), moving = useRef(false);
  const parts = useMemo(makeGoals, []);
  useEffect(() => () => {
    parts.frame.dispose();
    parts.net.dispose();
  }, [parts]);
  useFrame(() => {
    const { goal, seconds } = playback.current;
    const size = stadiumStage(playback.current.blend, 'nets');
    root.current.visible = size > .001;
    root.current.scale.y = size;
    const elapsed = seconds == null ? -1 : seconds - goal.goalTime - .265;
    const active = goal.scored !== false && elapsed >= 0 && elapsed < 1.2;
    if (!active && !moving.current) return;
    if (active) {
      tableMotion.ballAt(goal, goal.goalTime + .265, parts.hit).multiplyScalar(FIGURE_SCALE);
      parts.hit.y+=PITCH_Y;
    }
    ripple(parts, goal.side, active ? elapsed : -1);
    moving.current = active;
  });
  return <group ref={root} name="Replay_Goals" visible={false} position-y={PITCH_Y} userData={{ skipExport: true }}>
    <mesh geometry={parts.frame}>
      <meshBasicMaterial color="#fffef5" toneMapped={false} />
    </mesh>
    <lineSegments geometry={parts.net}>
      <lineBasicMaterial color="#ecf5ff" transparent opacity={.34} depthWrite={false} toneMapped={false} />
    </lineSegments>
  </group>;
}
