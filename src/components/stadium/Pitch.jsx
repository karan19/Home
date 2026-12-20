import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stadiumBallAt } from './stadiumMotion.js';
import { makeAdvertising, makeNetMap, makeTurf } from './pitchTextures.js';

const ends = [-1, 1];

// Static hardware shares a single vertex-coloured mesh. The inset LED
// faces are separate so the ad ribbon can stay bright under floodlights.
function fittings() {
  const pieces = [], panels = [];
  function add(geometry, color, x, y, z) {
    const rgb = new T.Color(color);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
    pieces.push(geometry.translate(x, y, z));
  }
  function post(x, z, h, radius, color) {
    add(new T.CylinderGeometry(radius, radius, h, 12), color, x, h / 2, z);
  }
  for (const s of ends) {
    const x = 52.5 * s;
    for (const end of ends) {
      const z = 3.72 * end;
      post(x, z, 2.5, .06, '#ffffff');
      post(x + 2.1*s, z, 2.5, .025, '#697e88');
      add(new T.BoxGeometry(2.1, .045, .05), '#d5d9d8', x + 1.05*s, .023, z);
      add(new T.BoxGeometry(2.1, .022, .022), '#d8dfdb', x + 1.05*s, 2.47, z);
      post(x, 34 * end, 1.58, .02, '#fff6c5');
      // Stagger the free edge of each corner flag into a shallow fold.
      const flag = new T.PlaneGeometry(.49, .32, 8, 2);
      const verts = flag.attributes.position;
      for (let i = 0; i < verts.count; i++) {
        const f = verts.getX(i) / .49 + .5;
        verts.setY(i, verts.getY(i) - .07 * f * f);
        verts.setZ(i, .07 * Math.sin(8 * f) - f * .13);
      }
      flag.computeVertexNormals();
      add(flag, '#ffcf20', x + .245, 1.41, 34 * end);
    }
    add(new T.CylinderGeometry(.06, .06, 7.56, 16).rotateX(Math.PI/2), '#ffffff', x, 2.5, 0);
    for (const y of [.025, 2.47]) add(new T.BoxGeometry(.04, .036, 7.46), '#dce9ef', x + 2.1*s, y, 0);
  }

  // Two technical areas just beyond the touchline.
  for(const side of ends){
    const x=side*10;
    add(new T.BoxGeometry(10,.12,1.65),'#1c2c42',x,.06,36.85);
    add(new T.BoxGeometry(10,.09,1.9),'#6b1931',x,2.22,36.85);
    for(const dx of [-4.92,4.92])
      add(new T.BoxGeometry(.08,2.16,.08),'#c3c9cb',x+dx,1.1,37.44);
    for(let i=0;i<12;i++){
      const seat=x+(i-5.5)*.8;
      add(new T.BoxGeometry(.7,.16,.65),'#324966',seat,.52,36.9);
      add(new T.BoxGeometry(.7,.94,.14).rotateX(.12),'#481627',seat,.99,37.23);
    }
  }
  const rim = [[-53,-38], [53,-38], [56,-35], [56,35], [53,38], [-53,38], [-56,35], [-56,-35]];
  rim.forEach(([x,z], i) => {
    const [u,v] = rim[(i+1) % rim.length];
    const width = Math.hypot(u-x, v-z);
    const yaw = Math.atan2(z-v, u-x);
    const cx = (x+u)/2, cz = (z+v)/2;
    add(new T.BoxGeometry(width, 1.09, .19).rotateY(yaw), '#1c2331', cx, .545, cz);
    const screen = new T.PlaneGeometry(width-.035, 1);
    const uv = screen.attributes.uv;
    const repeats = width < 5 ? .25 : Math.round(width / 25);
    for (let j = 0; j < uv.count; j++) uv.setX(j, uv.getX(j) * repeats);
    panels.push(screen.rotateY(yaw).translate(cx + .115*Math.sin(yaw), .55, cz + .115*Math.cos(yaw)));
  });
  return { hardware: mergeGeometries(pieces), ribbon: mergeGeometries(panels) };
}

// Match cell counts across all four sheets so the knots align at the seams.
function goalNet() {
  const vertices = [], uv = [], triangles = [];
  function panel(cols, rows, pointAt) {
    const base = vertices.length / 3;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        vertices.push(...pointAt(i / cols, j / rows));
        uv.push(i, j);
        if (j && i) {
          const n = base + j * (cols + 1) + i;
          triangles.push(n-1, n, n-cols-1, n-1, n-cols-1, n-cols-2);
        }
      }
    }
  }
  panel(60, 20, (u,v) => [2.1, 2.47*v, 7.44*u-3.72]);
  panel(60, 17, (u,v) => [2.1*v, 2.47, 7.44*u-3.72]);
  for (const s of ends) panel(17, 20, (u,v) => [2.1*u, 2.47*v, s*3.72]);
  const mesh = new T.BufferGeometry();
  mesh.setAttribute('position', new T.Float32BufferAttribute(vertices, 3).setUsage(T.DynamicDrawUsage));
  mesh.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  mesh.setIndex(triangles);
  return mesh;
}

function Net({ side, map, playback }) {
  const net = useMemo(goalNet, []);
  useEffect(() => () => net.dispose(), [net]);
  const pulse = useRef(false);
  const hit = useMemo(() => new T.Vector3(), []);
  useFrame(() => {
    const { goal, seconds } = playback.current;
    const t = seconds - goal.goalTime - .105;
    const active = goal.scored !== false && goal.side === side && t >= 0 && t < 1.45;
    if (!active && !pulse.current) return;
    pulse.current = active;
    stadiumBallAt(goal, goal.goalTime + .115, hit);
    const pos = net.attributes.position;
    // Only the back sheet moves. Keep its four edges pinned.
    for (let i = 1; i < 60; i++) {
      for (let j = 1; j < 20; j++) {
        const index = j * 61 + i;
        const d = Math.hypot(pos.getY(index)-hit.y, pos.getZ(index)-hit.z);
        const age = t - d / 13;
        const weight = Math.min(1, i/5, (60-i)/5, j/3, (20-j)/3);
        const ripple = active && age > 0
          ? .58 * weight * Math.exp(-age*4.9 - d*.78) * Math.sin(age*23) : 0;
        pos.setX(index, 2.1 + ripple);
      }
    }
    pos.needsUpdate = true;
  });
  return <mesh geometry={net} position-x={52.5 * side} scale-x={side}>
    <meshBasicMaterial alphaMap={map} transparent opacity={.78} depthWrite={false}
      side={T.DoubleSide} forceSinglePass toneMapped={false} />
  </mesh>;
}

export default function Pitch({ playback, quarter }) {
  const parts = useMemo(() => ({
    ...fittings(), turf: makeTurf(),  net: makeNetMap(),
  }), []);
  const ads=useMemo(()=>makeAdvertising(quarter),[quarter]);
  useEffect(()=>()=>ads.dispose(),[ads]);
  useEffect(() => () => Object.values(parts).forEach(part => part.dispose()), [parts]);
  return <group name="Lusail_Pitch">
    <mesh rotation-x={-Math.PI / 2}>
      <planeGeometry args={[124, 86]} />
      <meshBasicMaterial map={parts.turf} toneMapped={false} />
    </mesh>
    <mesh geometry={parts.hardware}>
      <meshStandardMaterial vertexColors roughness={.65} side={T.DoubleSide} />
    </mesh>
    <mesh geometry={parts.ribbon}>
      <meshBasicMaterial map={ads} toneMapped={false} />
    </mesh>
    {ends.map(side => <Net key={side} side={side} playback={playback} map={parts.net} />)}
  </group>;
}
