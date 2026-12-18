import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { getCurrentHour } from '../config/timeBasedSettings';
import { cycleHour, sunlight } from '../config/sunlight';
import * as THREE from 'three';
import { CENTER_X, CENTER_Z } from '../config/footprint';

// Draw the horizon below eye level too, since the cutaway is viewed from above.
const skyVertex = `
  varying vec3 direction;
  void main() {
    direction = position;
    vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
    gl_Position = p.xyww;
  }`;
const skyFragment = `
  varying vec3 direction;
  uniform vec3 sun;
  uniform float twilight, daylight;
  void main() {
    vec3 ray = normalize(direction);
    float facing = max(dot(ray, sun), 0.);
    float height = smoothstep(-.08, .53, ray.y);
    float below = smoothstep(.0, .78, -ray.y);
    vec3 night = mix(vec3(.026,.046,.097), vec3(.004,.010,.036), height);
    vec3 dawn = mix(vec3(1.45,.55,.245), vec3(.105,.16,.41), height);
    dawn = mix(dawn, vec3(.16,.115,.21), below);
    vec3 noon = mix(vec3(.87,1.15,1.44), vec3(.11,.38,.85), height);
    noon = mix(noon, vec3(.34,.53,.76), below);
    vec3 sky = mix(night, mix(dawn, noon, daylight), twilight);
    sky += vec3(1.,.66,.30) * twilight * (.25 * pow(facing, 6.) + .7 * pow(facing, 70.));
    sky += vec3(4.,3.1,1.9) * smoothstep(.99980,.99987,facing) * smoothstep(-.02,.025,sun.y);
    gl_FragColor = vec4(sky, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const amber = new THREE.Color('#ffb363'), midday = new THREE.Color('#fff2dd');
const cool = new THREE.Color('#c6dafa'), dusk = new THREE.Color('#ebc6b4');
const moon = new THREE.Vector3(-.44, .74, .51).normalize();

export default function Sunlight({ preview, cycle, shadowSize, follow=false, onDayChange }) {
  const key = useRef(), ambient = useRef(), hemisphere = useRef(), fill = useRef(), sky = useRef();
  const elapsed = useRef(0);
  const last = useRef({});
  const target = useMemo(() => {
    const center = new THREE.Object3D();
    center.position.set(CENTER_X, 3.4, CENTER_Z);
    return center;
  }, []);
  const uniforms = useMemo(() => ({
    sun: { value: new THREE.Vector3() }, twilight: { value: 0 }, daylight: { value: 0 },
  }), []);

  // Change light uniforms only. Re-render the house only at dawn and dusk.
  useFrame(({ gl,camera }, delta) => {
    const p=camera.position;
    const outside=follow && (Math.abs(p.x)>9||Math.abs(p.z)>9);
    const x=outside?Math.round(p.x/4)*4:CENTER_X;
    const z=outside?Math.round(p.z/4)*4:CENTER_Z;
    const y=outside?Math.round(p.y)+2:3.4;
    if(target.position.x!==x||target.position.y!==y||target.position.z!==z){
      target.position.set(x,y,z);
      last.current.hour=null;
    }
    if (cycle) elapsed.current += Math.min(delta, .1);
    const hour = cycle ? cycleHour(elapsed.current) : preview ?? getCurrentHour(import.meta.env.DEV);
    if (last.current.hour === hour && last.current.key === key.current) return;
    const { sun, day, twilight, daylight, golden, intensity } = sunlight(hour);
    if (last.current.day !== day) onDayChange(day);
    last.current = { hour, day, key: key.current };
    const u = sky.current.uniforms;
    u.sun.value.fromArray(sun);
    u.twilight.value = twilight;
    u.daylight.value = daylight;
    key.current.position.copy(target.position).addScaledVector(day ? u.sun.value : moon, 26);
    key.current.intensity = intensity;
    if (day) key.current.color.copy(amber).lerp(midday, daylight);
    else key.current.color.set('#bbd3ff');
    ambient.current.intensity = .19 + .25 * twilight - .10 * golden;
    hemisphere.current.color.copy(cool).lerp(dusk, golden * .35);
    hemisphere.current.intensity = .32 + .78 * twilight - .22 * golden;
    fill.current.color.copy(cool).lerp(dusk, golden);
    fill.current.intensity = .18 + .59 * twilight - .24 * golden;
    gl.toneMappingExposure = .85 + .15 * twilight;
  });

  return <>
    <mesh frustumCulled={false} renderOrder={-1000} raycast={() => null}>
      <sphereGeometry args={[1, 48, 24]} />
      <shaderMaterial ref={sky} uniforms={uniforms} vertexShader={skyVertex} fragmentShader={skyFragment}
        side={THREE.BackSide} depthWrite={false} />
    </mesh>
    <ambientLight ref={ambient} />
    <hemisphereLight ref={hemisphere} groundColor="#af8364" />
    <primitive object={target} />
    <directionalLight ref={key} key={shadowSize} target={target} castShadow
      shadow-mapSize-width={shadowSize} shadow-mapSize-height={shadowSize}
      shadow-camera-left={-12.5} shadow-camera-right={12.5}
      shadow-camera-top={12.5} shadow-camera-bottom={-12.5}
      shadow-camera-near={8} shadow-camera-far={44}
      shadow-bias={-.00016} shadow-normalBias={.018} />
    <directionalLight ref={fill} position={[-4, 4, 9]} />
  </>;
}
