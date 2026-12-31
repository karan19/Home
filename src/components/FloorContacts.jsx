import React, { useContext, useLayoutEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CENTER_X, CENTER_Z, WIDTH, DEPTH } from '../config/footprint';
import { LOFT_FURNITURE } from '../config/loft';
import { OUTSIDE, driveway, lawnY } from '../config/outsideCoordinates';
import { PlacementContext } from './Placement';
import { contactCasters } from './contactCasters.js';

const { yard } = OUTSIDE;
const indoor = { x: CENTER_X, z: CENTER_Z, width: WIDTH, depth: DEPTH };
const sources=['Furniture','Creative_Loft','Outdoor_Car','Outdoor_Gym','Mailbox','Lamp_Posts'];
const floors = [
  { x: yard.position[0], z: yard.position[2], width: yard.size[0], depth: yard.size[2], y: lawnY, lift: .015,
    raised:[[driveway.x,lawnY+driveway.rise+.002,driveway.z,driveway.width,driveway.depth]] },
  { ...indoor, y: .1, lift: .003 },
  { ...indoor, y: 3, lift: .003 },
  { ...indoor, y: 6, lift: .012, loft:true },
].map((floor,i)=>({...floor,sources:i===0?[...sources,'Ground_Floor']:sources}));

// Look up from each floor. The depth buffer picks the closest underside.
// Two height falloffs give both tight feet and wider shade under larger pieces.
function bake(gl, house, floor, target) {
  const { x, y, z, width, depth } = floor;
  const camera = new THREE.OrthographicCamera(-width/2, width/2, depth/2, -depth/2, 0, .97);
  camera.position.set(x, y - .06, z);
  camera.rotation.x = Math.PI / 2;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0);
  const mask = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `
      varying float height;
      void main() {
        vec4 point=vec4(position,1.);
        #ifdef USE_INSTANCING
          point=instanceMatrix*point;
        #endif
        vec4 p = modelViewMatrix * point;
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
  const batches=[];
  for (const [geometry,poses] of contactCasters(house,floor)) {
    const batch=poses.length>1;
    const proxy=batch ? new THREE.InstancedMesh(geometry,mask,poses.length) : new THREE.Mesh(geometry,mask);
    proxy.matrixAutoUpdate=false;
    proxy.frustumCulled=false;
    if(batch) {
      poses.forEach((matrix,i)=>proxy.setMatrixAt(i,matrix));
      batches.push(proxy);
    } else proxy.matrix.copy(poses[0]);
    scene.add(proxy);
  }
  const previous = gl.getRenderTarget();
  try {
    gl.setRenderTarget(target);
    gl.render(scene, camera);
  } finally {
    gl.setRenderTarget(previous);
    for(const batch of batches) batch.dispose();
    mask.dispose();
  }
}

function ContactLayer({ house, floor, resolution, strength,active }) {
  const gl = useThree(state => state.gl);
  const layout = useContext(PlacementContext);
  const { x, y, z, width, depth, lift } = floor;
  const target = useMemo(() => new THREE.WebGLRenderTarget(resolution, resolution, {
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  }), [resolution]);
  useLayoutEffect(() => () => target.dispose(), [target]);
  const pending=React.useRef(true);
  useLayoutEffect(()=>{pending.current=true;},[gl,house,floor,target,layout]);
  // The ref of a newly mounted parent is available at the first frame.
  // Reuse the result through every lighting change and camera move.
  useFrame(()=>{
    if(!pending.current || !house.current || !active) return;
    bake(gl,house.current,floor,target);
    pending.current=false;
  },-.55);

  const uniforms = useMemo(() => ({
    contact: { value: target.texture },
    strength:{value:strength},
    level: { value: Math.log2(resolution * .036 / width) },
  }), [target, resolution, width, strength]);
  // The foosball rug sits above the boards. Reuse this floor's projection
  // on its raised surface so the legs make contact with the rug as well.
  const rug = LOFT_FURNITURE.foosball;
  const offset = layout.foosball ?? [0, 0, 0];
  const surface = (position, size) => <mesh position={position} rotation-x={-Math.PI/2} raycast={() => null}
    userData={{ skipExport: true }} renderOrder={-1}>
    <planeGeometry args={size} />
    <shaderMaterial transparent depthWrite={false} uniforms={{...uniforms,
      offsetUV:{value:new THREE.Vector2((position[0]-x)/width,(position[2]-z)/depth)},
      extent:{value:new THREE.Vector2(width,depth)},
    }}
      vertexShader={`
        uniform vec2 offsetUV, extent;
        varying vec2 vUv;
        void main() {
          vUv=vec2(position.x,-position.y)/extent+offsetUV+.5;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`}
      fragmentShader={`
        uniform sampler2D contact;
        uniform float level,strength;
        varying vec2 vUv;
        void main() {
          float tight = textureLod(contact, vUv, level).r;
          float soft = textureLod(contact, vUv, level + 1.5).g;
          float broad = textureLod(contact, vUv, level + 3.05).g;
          float shade = strength*(.41*tight+.26*soft+.32*broad);
          if (shade < .002) discard;
          gl_FragColor = vec4(0., 0., 0., shade);
        }`} />
  </mesh>;
  return <>
    {surface([x, y + lift, z], [width, depth])}
    {floor.raised?.map(([px,py,pz,w,d])=><React.Fragment key={px+'-'+pz}>
      {surface([px,py,pz],[w,d])}
    </React.Fragment>)}
    {floor.loft && surface([rug[0] + offset[0], y + .04, rug[2] + offset[2]], [3.35, 3.05])}
  </>;
}

export default function FloorContacts({ house, resolution=512, levels=floors, strength=1, active=true }) {
  return <group name="Floor_Contacts" userData={{ skipExport: true }}>
    {levels.map(floor => <ContactLayer key={floor.y} house={house} floor={floor} resolution={resolution} strength={strength} active={active}/> )}
  </group>;
}
