import React from 'react';
import { Shape, Vector2, BackSide } from 'three';
import { BACK, WEST, EAST, FRONT, SECOND_FLOOR_OUTLINE } from '../config/footprint';

const outlines = [
  SECOND_FLOOR_OUTLINE,
  [[WEST,BACK],[EAST,BACK],[EAST,FRONT],[WEST,FRONT],[WEST,3],[-4,3],[-4,0],[WEST,0]],
  [[WEST,BACK],[EAST,BACK],[EAST,FRONT],[WEST,FRONT]],
].map(points => new Shape(points.map(([x,z]) => new Vector2(x,-z))));

// Broad pools of bounced light in plaster, without the specular highlights
// of the upper floor's varnished timber on the underside of the slab.
function Ceiling({ index, dayMode }) {
  return <mesh position-y={[2.695,5.695,8.995][index]} rotation-x={-Math.PI/2}>
    <shapeGeometry args={[outlines[index]]}/>
    <shaderMaterial side={BackSide} uniforms={{day:{value:dayMode?1:0}}}
      vertexShader={`
        varying vec2 point;
        void main() {
          point = vec2(position.x,-position.y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`}
      fragmentShader={`
        varying vec2 point;
        uniform float day;
        void main() {
          vec2 lamp = clamp(round((point-vec2(.2,-.6))/vec2(3.1,3.)),vec2(-1.),vec2(1.));
          if (lamp.x < 0. && lamp.y > 0.) lamp.y = 0.;
          vec2 d = point - lamp*vec2(3.1,3.) - vec2(.2,-.6);
          float edge = min(4.95-point.x,4.95+point.y);
          vec3 light = mix(vec3(.21,.15,.10),vec3(.58,.53,.46),day);
          light *= .65+.35*smoothstep(.0,.8,edge);
          light += vec3(.5,.32,.16)*exp(-3.*dot(d,d))*(1.-.85*day);
          gl_FragColor=vec4(light,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}/>
  </mesh>;
}

export default function WalkScenery({ dayMode }) {
  return <group userData={{skipExport:true}}>
    {outlines.map((_,i)=><Ceiling key={i} index={i} dayMode={dayMode}/>)}
  </group>;
}
