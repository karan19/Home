import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Bake the little parts into vertex-coloured meshes to keep draw calls low.
function batch() {
  const parts = [];
  function add(shape, color, x, y, z) {
    const geometry = shape.index ? shape.toNonIndexed() : shape;
    geometry.deleteAttribute('uv');
    const tint = new THREE.Color(color);
    const rgb = new Float32Array(3 * geometry.attributes.position.count);
    for (let i = 0; i < rgb.length; i += 3) tint.toArray(rgb, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    parts.push(geometry.translate(x, y, z));
  }
  return {
    add,
    box: (color, x, y, z, w, h, d) => add(new THREE.BoxGeometry(w, h, d), color, x, y, z),
    finish: () => mergeGeometries(parts),
  };
}

function stand() {
  const { box, finish } = batch();
  box('#413129', 0, .06, 0, 1.68, .12, .48);
  box('#563727', 0, .43, 0, 1.84, .62, .56);
  box('#a8714f', 0, .765, 0, 1.89, .05, .61);
  for (const x of [-.6, 0, .6]) {
    box('#895436', x, .43, .285, .588, .59, .025);
    for (let i = -7; i <= 7; i++) {
      box('#a26b46', x + i * .037, .43, .302, .022, .55, .012);
    }
    box('#deb476', x, .65, .32, .16, .016, .026);
  }
  // Black silicone trim, slim light bar and its two mounting arms.
  box('#243735', 0, .805, 0, 1.8, .03, .56);
  // Leave the water open beneath the feeding hand and the light bar.
  for (const z of [-.267, .267]) box('#243735', 0, 1.505, z, 1.8, .018, .026);
  for (const x of [-.887, .887]) box('#243735', x, 1.505, 0, .026, .018, .508);
  for (const x of [-.59, .59]) {
    box('#263b39', x, 1.55, -.274, .025, .14, .022);
    box('#263b39', x, 1.62, -.14, .025, .018, .29);
  }
  box('#243735', 0, 1.62, 0, 1.45, .035, .09);
  return finish();
}

function plantedBed() {
  const { box, add, finish } = batch();
  box('#c1a77d', 0, .85, 0, 1.77, .06, .53);
  // A low valley between two planted banks leaves open water at the front.
  for (let i = 0; i < 35; i++) {
    const x = .81 * Math.sin(i * 7.4);
    const size = .022 + .085 * Math.abs(x) * (1 + Math.sin(i * 2.2));
    const stone = new THREE.DodecahedronGeometry(size).scale(1, .78, .56).rotateY(i * .45);
    add(stone, ['#76847a', '#526461', '#9e9784'][i % 3], x * .88, .884, -.01 + .11 * Math.cos(i));
  }
  for (const [x, height, spread] of [[-.71,.51,.13],[-.54,.39,.2],[-.31,.22,.16],
    [.24,.23,.16],[.53,.44,.19],[.73,.33,.12]]) {
    for (let i = 0; i < 13; i++) {
      const length = height * (.72 + .26 * Math.sin(i * 2));
      const blade = new THREE.SphereGeometry(1, 6, 8);
      const pos = blade.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const t = (pos.getY(v) + 1) / 2;
        pos.setXYZ(v, pos.getX(v) * .026 + spread * Math.sin(i * 4) * t * t,
          length * t, pos.getZ(v) * .007 + .08 * Math.cos(i) * t);
      }
      blade.computeVertexNormals();
      add(blade, ['#4b925c', '#91bd55', '#2e8068', '#bbce69'][i % 4], x, .876, -.13 + .04 * Math.sin(i));
    }
  }
  return finish();
}

function fishBody() {
  const { add, finish } = batch();
  add(new THREE.SphereGeometry(1, 16, 10).scale(.069, .032, .019), '#ffa545', 0, 0, 0);
  for (const side of [-1, 1]) {
    add(new THREE.SphereGeometry(.005, 8, 6), '#232627', .044, .007, side * .014);
    add(new THREE.SphereGeometry(1, 8, 6).scale(.009, .028, .004), '#ffebbc', .017, 0, side * .015);
  }
  return finish();
}

function Shoal() {
  const group = useRef();
  const body = useMemo(fishBody, []);
  const tail = useMemo(() => new THREE.ConeGeometry(.034, .053, 5)
    .rotateZ(-Math.PI / 2).scale(1, 1, .2).translate(-.0265, 0, 0), []);
  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    group.current.children.forEach((fish, i) => {
      const phase = time * (.36 + i * .016) + i * 1.37;
      const radius = .66 - .03 * i;
      fish.position.set(radius * Math.sin(phase), 1.09 + i * .065 + .023 * Math.sin(phase * 2), .13 + .055 * Math.cos(phase));
      fish.rotation.y = Math.atan2(.055 * Math.sin(phase), radius * Math.cos(phase));
      fish.children[1].rotation.y = .45 * Math.sin(time * 10 + i);
    });
  });
  return <group ref={group}>
    {[.95, .72, .83, 1, .65].map((scale, i) => <group key={i} scale={scale}>
      <mesh geometry={body}><meshBasicMaterial vertexColors /></mesh>
      <mesh geometry={tail} position-x={-.055}><meshBasicMaterial color="#f8753c" /></mesh>
    </group>)}
  </group>;
}

export default function Aquarium({ dayMode, position }) {
  const cabinet = useMemo(stand, []);
  const bed = useMemo(plantedBed, []);
  const backdrop = useMemo(() => {
    const pane = new THREE.PlaneGeometry(1.78, .68);
    const top = new THREE.Color('#67c0bc'), bottom = new THREE.Color('#113d46');
    pane.setAttribute('color', new THREE.Float32BufferAttribute(
      [top, top, bottom, bottom].flatMap(color => color.toArray()), 3));
    return pane;
  }, []);
  return <group name="Planted_Aquarium" position={position}>
    <mesh geometry={cabinet} castShadow receiveShadow><meshStandardMaterial vertexColors /></mesh>
    <mesh geometry={backdrop} position-z={-.269} position-y={1.16}><meshBasicMaterial vertexColors /></mesh>
    <mesh geometry={bed}><meshLambertMaterial vertexColors emissive="#153622" emissiveIntensity={dayMode ? .12 : .65} /></mesh>
    <Shoal />
    <mesh position-y={1.16}>
      <boxGeometry args={[1.8, .68, .56]} />
      <meshStandardMaterial color="#a2eae6" transparent opacity={.13} roughness={.18} depthWrite={false} />
    </mesh>
    <mesh position-y={1.458}>
      <boxGeometry args={[1.785, .006, .545]} />
      <meshBasicMaterial color="#a6efee" transparent opacity={.42} depthWrite={false} />
    </mesh>
    <mesh position-y={1.597}>
      <boxGeometry args={[1.41, .012, .078]} />
      <meshBasicMaterial color="#d0fffa" toneMapped={false} />
    </mesh>
    {!dayMode && <pointLight position={[0, 1.44, .12]} color="#96ede3" intensity={.55} distance={1.6} />}
  </group>;
}
