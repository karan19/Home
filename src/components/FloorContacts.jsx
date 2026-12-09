import React, { useContext, useLayoutEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CENTER_X, CENTER_Z, WIDTH, DEPTH } from '../config/footprint';
import { LOFT_FURNITURE } from '../config/loft';
import { OUTSIDE } from '../config/outsideCoordinates';
import { PlacementContext } from './Placement';

const { yard } = OUTSIDE;
const indoor = { x: CENTER_X, z: CENTER_Z, width: WIDTH, depth: DEPTH };
const floors = [
  { x: yard.position[0], z: yard.position[2], width: yard.size[0], depth: yard.size[2], y: -.25, lift: .015 },
  { ...indoor, y: .1, lift: .003 },
  { ...indoor, y: 3, lift: .003 },
  { ...indoor, y: 6, lift: .012 },
];

// Look up from each floor. The depth buffer picks the closest underside.
// Two height falloffs give both tight feet and wider shade under larger pieces.
function bake(gl, house, floor, target) {
  const { x, y, z, width, depth } = floor;
  const camera = new THREE.OrthographicCamera(-width/2, width/2, depth/2, -depth/2, 0, .78);
  camera.position.set(x, y - .06, z);
  camera.rotation.x = Math.PI / 2;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0);
  const mask = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `
      varying float height;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        p.z = min(p.z, -.06); // Clamp feet that sit slightly inside the slab.
        height = -p.z - .06;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying float height;
      void main() {
        gl_FragColor = vec4(exp(-height*12.), exp(-height*3.3), 0., 1.);
      }`,
  });
  // Borrow only static geometry. Residents, flying mail and the replay stay
  // out of the bake, so a disappearing person never leaves a shadow behind.
  const bounds = new THREE.Box3();
  house.updateWorldMatrix(true, true);
  for (const name of ['Furniture', 'Creative_Loft', 'Outdoor_Car', 'Outdoor_Gym', 'Mailbox', 'Lamp_Posts']) {
    house.getObjectByName(name)?.traverseVisible(mesh => {
      if (!mesh.isMesh || !mesh.castShadow || mesh.isSkinnedMesh || mesh.isInstancedMesh) return;
      const { geometry } = mesh;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      bounds.copy(geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
      if (bounds.min.y < y - .13 || bounds.min.y > y + .68 || bounds.max.y < y + .04) return;
      // Keep ground-floor cabinets off the lawn shadow map.
      if (y < 0 && bounds.min.y >= 0) return;
      const proxy = new THREE.Mesh(geometry, mask);
      proxy.matrixAutoUpdate = false;
      proxy.matrix.copy(mesh.matrixWorld);
      scene.add(proxy);
    });
  }
  const previous = gl.getRenderTarget();
  try {
    gl.setRenderTarget(target);
    gl.render(scene, camera);
  } finally {
    gl.setRenderTarget(previous);
    mask.dispose();
  }
}

function ContactLayer({ house, floor, resolution }) {
  const gl = useThree(state => state.gl);
  const layout = useContext(PlacementContext);
  const { x, y, z, width, depth, lift } = floor;
  const target = useMemo(() => new THREE.WebGLRenderTarget(resolution, resolution, {
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  }), [resolution]);
  useLayoutEffect(() => () => target.dispose(), [target]);
  useLayoutEffect(() => {
    bake(gl, house.current, floor, target);
  }, [gl, house, floor, target, layout]);

  const uniforms = useMemo(() => ({
    contact: { value: target.texture },
    origin: { value: new THREE.Vector2(x, z) },
    extent: { value: new THREE.Vector2(width, depth) },
    level: { value: Math.log2(resolution * .036 / width) },
  }), [target, resolution, x, z, width, depth]);
  // The foosball rug sits above the boards. Reuse this floor's projection
  // on its raised surface so the legs make contact with the rug as well.
  const rug = LOFT_FURNITURE.foosball;
  const offset = layout.foosball ?? [0, 0, 0];
  const surface = (position, size) => <mesh position={position} rotation-x={-Math.PI/2} raycast={() => null}
    userData={{ skipExport: true }} renderOrder={-1}>
    <planeGeometry args={size} />
    <shaderMaterial transparent depthWrite={false} uniforms={uniforms}
      vertexShader={`
        uniform vec2 origin, extent;
        varying vec2 vUv;
        void main() {
          vec2 point = (modelMatrix * vec4(position, 1.)).xz;
          vUv = (point - origin) / extent + .5;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`}
      fragmentShader={`
        uniform sampler2D contact;
        uniform float level;
        varying vec2 vUv;
        void main() {
          float tight = textureLod(contact, vUv, level).r;
          float broad = textureLod(contact, vUv, level + 2.4).g;
          float shade = .47 * tight + .52 * broad;
          if (shade < .002) discard;
          gl_FragColor = vec4(0., 0., 0., shade);
        }`} />
  </mesh>;
  return <>
    {surface([x, y + lift, z], [width, depth])}
    {y === 6 && surface([rug[0] + offset[0], y + .04, rug[2] + offset[2]], [3.35, 3.05])}
  </>;
}

export default function FloorContacts({ house, resolution }) {
  return <group name="Floor_Contacts" userData={{ skipExport: true }}>
    {floors.map(floor => <ContactLayer key={floor.y} house={house} floor={floor} resolution={resolution} />)}
  </group>;
}
