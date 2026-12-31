import { Vector4 } from 'three';
import { midX, midZ, radius } from './planet.js';
import { pavementY } from './plan.js';
import { benches, benchFrameX, benchFootZ, lantern } from './streetFurniture.js';
import { walkingRadius } from './streetScale.js';

// Use the same meridian as streetFrame. The two alternating rows mirror
// each other across the centre line, so one latitude serves both sides.
export function lanternArc(street,night,out=new Vector4()) {
  const r=street ? walkingRadius : radius;
  const latitude=(lantern.rows[1]-midZ)/r;
  return out.set(r,(r+lantern.bulbY)*Math.cos(latitude),(r+lantern.bulbY)*Math.sin(latitude),night ? 23 : 0);
}

// Use the paving mesh's continuous coordinates so the four contact
// patches follow both globe radii and never float above a kerb or ramp.
const benchShade=benches.map(([x,z])=>{
  const row=z<midZ?0:1;
  const centerX=x-lantern.offset-row*lantern.interval;
  return `
    {
      vec2 seat=abs(curb-vec2(${centerX.toFixed(5)},${(z-lantern.rows[row]).toFixed(5)}));
      if(seat.x<1.47 && seat.y<.86) {
        vec2 foot=max(vec2(0.),abs(seat-vec2(${benchFrameX},${benchFootZ}))-vec2(.063,.052));
        vec2 below=max(vec2(0.),seat-vec2(.731,.116));
        float shade=.29*exp(-14.*dot(below,below))+.61*exp(-16.*length(foot));
        diffuseColor.rgb*=1.-shade;
      }
    }
  `;
}).join('\n');

// Contact under the octagonal foot plus softer shade beneath the tray.
// Project into the actual paving so the shadow hugs the spherical curb.
export function postContact(shader) {
  shader.vertexShader='attribute vec2 postOffset; varying vec2 curb;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\ncurb=postOffset;');
  shader.fragmentShader='varying vec2 curb;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float postX=mod(curb.x+${lantern.interval},${2*lantern.interval})-${lantern.interval};
    float reach=max(0.,length(vec2(postX,curb.y))-${lantern.foot});
    diffuseColor.rgb*=1.-.58*exp(-13.*reach)-.28*exp(-2.5*reach);
    ${benchShade}
  `);
}

// A light's reach is shorter than the gap between successive longitudes.
// Only the posts immediately before/after a surface point can illuminate it.
// Reconstruct these two in globe space, including across the wrap, and let
// Three's standard BRDF light the normal maps, paint and polished metal.
export const lanternLight=`
  #if defined( RE_Direct )
  if (lanternArc.w>0.) {
    vec3 globeOrigin=vec3(${midX},${pavementY}-lanternArc.x,${midZ.toFixed(1)});
    vec3 streetPoint=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec3 p=streetPoint-globeOrigin;
    if (abs(p.z)<lanternArc.z+8.) {
      float origin=${(midX-lantern.offset).toFixed(4)};
      float stepMetres=${lantern.interval};
      float before=floor((atan(p.x,p.y)*lanternArc.x+origin)/stepMetres);
      for(int i=0;i<2;i++) {
        float post=before+float(i);
        float angle=(post*stepMetres-origin)/lanternArc.x;
        vec3 source=vec3(lanternArc.y*vec2(sin(angle),cos(angle)),lanternArc.z*(mod(post,2.)*2.-1.));
        vec3 delta=source-p;
        float d2=dot(delta,delta);
        if (d2>=64. || d2<.0001) continue;
        vec3 direction=mat3(viewMatrix)*delta*inversesqrt(d2);
        if (dot(direction,geometryNormal)<=0.) continue;
        // The opaque hood cuts off upward spill. A finite source avoids
        // a singular highlight on the four corner bars and socket.
        float hood=smoothstep(-.28,.04,dot(delta,source)/(lanternArc.x+${lantern.bulbY}));
        float decay=pow2(1.-pow2(d2/64.))/max(1.6,d2);
        #ifdef LANTERN_SHADOW
          if(shadowBulb.w>0. && distance(globeOrigin+source,shadowBulb.xyz)<.2) {
            vec4 projection=bulbView*vec4(streetPoint,1.);
            if(projection.w>0. && all(lessThan(abs(projection.xy),projection.ww))) {
              vec2 coord=.5+.5*projection.xy/projection.w;
              decay*=1.-shadowBulb.w*textureLod(residentMask,coord,1.35).r;
            }
          }
        #endif
        directLight.direction=direction;
        directLight.color=vec3(1.,.505,.19)*(lanternArc.w*decay*hood);
        directLight.visible=true;
        RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
      }
    }
  }
  #endif
`;
