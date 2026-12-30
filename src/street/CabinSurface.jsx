import React from 'react';
import { DoubleSide } from 'three';
import { surfaceLibrary, surfaceUniforms } from '../shared/surfaceLibrary.js';

// These rooms use precomputed lighting at the vertices, independent of
// Seattle time. Add a view-dependent highlight and metre-scale relief
// while retaining the original pool of light under every reading lamp.
const vertexShader=`
  #ifdef TAGGED
    attribute float cabinFinish;
    varying float finish;
  #endif
  varying vec3 tint,local,eye;
  void main() {
    #ifdef TAGGED
      finish=cabinFinish;
    #endif
    tint=color;
    local=position;
    vec4 p=modelViewMatrix*vec4(position,1.);
    eye=-p.xyz;
    gl_Position=projectionMatrix*p;
  }
`;
const fragmentShader=`
  ${surfaceLibrary}
  #ifdef TAGGED
    varying float finish;
  #else
    const float finish=0.;
  #endif
  varying vec3 tint,local,eye;
  void main() {
    vec3 n=normalize(cross(dFdx(-eye),dFdy(-eye)));
    vec3 v=normalize(eye);
    bool timber=finish<.5 && tint.r>tint.g*1.4 && tint.g>tint.b*1.4;
    bool fabric=(finish>.5 && finish<2.5) || (finish<.5 && tint.g>tint.r*1.17 && tint.g>tint.b*.96);
    bool leaf=finish>2.5 && finish<3.5;
    float id=timber ? 0. : fabric ? 3. : 2.;
    vec2 uv=projectFace(local)*(fabric?3.2:timber?.82:1.15);
    vec4 sheet=materialAt(id,uv);
    n=finishNormal(n,-eye,uv,sheet.rg*(leaf?.17:finish>3.5?.09:fabric?.74:.88));
    vec3 softbox=normalize(vec3(-.33,.79,.46));
    float edge=1.-max(0.,dot(n,v));
    float rough=clamp((fabric?.78:leaf?.37:finish>3.5?.19:.42)+sheet.a*.38,.17,.89);
    float gloss=pow(max(0.,dot(reflect(-v,n),softbox)),19./rough);
    vec3 room=tint*(.92+.52*sheet.b+.13*max(0.,dot(n,softbox)));
    room+=vec3(.98,.89,.81)*((fabric?.034:leaf?.049:.135)*gloss+(fabric?.052:.034)*pow(edge,4.));
    if(leaf) room+=tint*max(0.,-dot(n,softbox))*.39;
    if(finish<.5) room=mix(room,tint,smoothstep(.52,.92,max(tint.r,max(tint.g,tint.b))));
    gl_FragColor=vec4(room,1.);
    #include <colorspace_fragment>
  }
`;
const tags={TAGGED:1},plain={};
export default function CabinSurface({tagged=false}) {
  return <shaderMaterial defines={tagged?tags:plain} side={DoubleSide} vertexColors toneMapped={false}
    uniforms={surfaceUniforms} vertexShader={vertexShader} fragmentShader={fragmentShader}/>;
}
