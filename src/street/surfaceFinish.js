import { finishRoomSurface, roomFinishes } from './roomSurfaces.js';
import { surfaceLibrary, surfaceUniforms } from '../shared/surfaceLibrary.js';

export const reflection={garden:{value:null},skyPower:{value:.5}};

export function installReflection(shader) {
  if (!shader.vertexShader) return;
  Object.assign(shader.uniforms,reflection);
  shader.fragmentShader='uniform sampler2D garden;\nuniform float skyPower;\n'+shader.fragmentShader
    .replace('#include <opaque_fragment>',`
      vec3 panoramaRay=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
      vec2 panorama=vec2(atan(panoramaRay.z,panoramaRay.x)*.159154943+.5,asin(clamp(panoramaRay.y,-1.,1.))*.318309886+.5);
      vec3 panoramaLight=textureLod(garden,panorama,roughnessFactor*roughnessFactor*7.7+.4).rgb;
      panoramaLight=8.*panoramaLight*panoramaLight;
      float panoramaRim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),5.);
      vec3 panoramaSpecular=mix(vec3(.053+.76*panoramaRim),diffuseColor.rgb,metalnessFactor);
      outgoingLight+=skyPower*panoramaLight*panoramaSpecular*(1.-.85*roughnessFactor);
      #include <opaque_fragment>
    `);
}

// Plank seams, varying grain direction and a narrow catchlight on the
// bevel. Use room coordinates to span the return stair's three slabs.
const planks=`
  vec3 board=(worldToRoom*vec4(cameraPosition-vViewPosition*mat3(viewMatrix),1.)).xyz;
  float course=floor((board.z+.035)/.182);
  float run=board.x+mod(course*1.732,2.36);
  vec2 cell=vec2(floor(run/2.36),course);
  float cut=fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
  vec2 f=fract(vec2(run/2.36,(board.z+.035)/.182));
  vec2 gap=min(f,1.-f)*vec2(2.36,.182);
  float joint=min(gap.x,gap.y);
  vec2 footprint=fwidth(board.xz);
  float aa=clamp(.42*max(footprint.x,footprint.y),.00025,.05);
  float seam=(1.-smoothstep(.00065-aa,.00065+aa,joint))*.00065/max(aa,.00065);
  float lip=(1.-smoothstep(.0016-aa,.0016+aa,joint))*.0016/max(aa,.0016);
  float face=normalize(cross(dFdx(board),dFdy(board))).y;
  // The same solid slab supplies both an oak floor and the plaster
  // ceiling downstairs. Do not mirror the parquet onto its underside.
  if(face<-.5) {
    diffuseColor.rgb=vec3(.777,.744,.681);
    roughnessFactor=.86;
    surfaceID=1.;
    finishUV=board.xz*.745;
    finishScale=1.;
  } else {
    diffuseColor.rgb*=1.+step(.5,face)*((cut-.5)*.171-.83*seam-.31*lip);
    surfaceID=0.;
    finishUV=vec2(board.z*.9,board.x*.39)+cut*vec2(1.71,3.062);
  }
`;

// Expansion joints on the exposed apron, then sand, rock and a wet band
// above sea level. The jetty and the rocks share the globe's waterline.
const apronFinish=`
  float apronRange=length(finishPosition.xz);
  float basalt=max(shoreSurface.y,step(10.66,apronRange));
  float wet=1.-smoothstep(.03,.46,shoreSurface.x);
  surfaceID=basalt>.5 ? 7. : apronRange>9.82 ? 6. : 5.;
  float turn=atan(finishPosition.x,finishPosition.z)*5.092958;
  float along=abs(fract(turn+.5)-.5)*apronRange*.19635;
  float seam=min(along,abs(apronRange-9.48));
  float pixel=clamp(.52*max(fwidth(finishPosition.x),fwidth(finishPosition.z)),.001,.085);
  float joint=(1.-smoothstep(.007-pixel,.007+pixel,seam))*.007/max(.007,pixel);
  float lip=(1.-smoothstep(.025-pixel,.025+pixel,seam))*.025/max(.025,pixel);
  float variation=fract(17.232*fract(sin(floor(turn))*5.916));
  diffuseColor.rgb*=surfaceID==5. ? .95+.103*variation-.59*joint-.11*lip : 1.-.22*wet;
  roughnessFactor-=.55*wet*basalt;
`;

// Keep full PBR sets and authored colour maps intact. Unmapped and
// colour-only surfaces get a single shared sample. The local coordinate
// follows the object through globe rotation, scaling and street wrapping.
export function finishKind(material) {
  if (['glaze','leaf','architecture'].includes(material.userData.surface)) return null;
  if (material.userData.flight || material.normalMap || material.bumpMap ||
    material.opacity<.95 || material.transmission>0 || material.alphaTest>0 ||
    material.map?.isVideoTexture || material.map?.isCanvasTexture ||
    material.emissive?.getHex() || material.emissiveMap || material.wireframe) return null;
  if (material.userData.surface) return material.userData.surface;
  if(material.map) return 'mapped';
  return 'auto';
}

export function installSurface(shader,kind) {
  if(!kind || !shader.vertexShader) return;
  if(roomFinishes.has(kind)) return finishRoomSurface(shader,kind);
  Object.assign(shader.uniforms,surfaceUniforms);
  const launch=kind==='launch';
  const varying='varying vec3 finishPosition; varying vec2 grainAxis;\n'+
    (launch?'varying vec2 shoreSurface;\n':'');
  shader.vertexShader=varying+(launch?'attribute vec2 shoreData;\n':'')+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    ${launch?'shoreSurface=shoreData;':''}
    vec4 bindSurface=vec4(position,1.);
    vec3 sizeSurface=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
    grainAxis=vec2(step(sizeSurface.y,sizeSurface.x),0.);
    #ifdef USE_INSTANCING
      bindSurface=instanceMatrix*bindSurface;
      vec3 dimensions=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      // The renderer can reorder street instances as the camera moves.
      // Anchor texture variation to the object instead of its draw slot.
      grainAxis=vec2(step(max(dimensions.y,dimensions.z),dimensions.x),
        fract(dot(instanceMatrix[3].xyz,vec3(.237,.621,.417))));
    #endif
    finishPosition=bindSurface.xyz*sizeSurface;
  `);
  shader.fragmentShader=varying+surfaceLibrary+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec3 cSurface=diffuseColor.rgb;
      float surfaceValue=dot(cSurface,vec3(.21,.72,.07));
      float surfaceID=1.;
      bool warmWood=cSurface.r>cSurface.g*1.29 && cSurface.g>cSurface.b*1.38 &&
                    cSurface.r>.046 && cSurface.r<cSurface.g*4.3;
      bool woven=cSurface.g>1.45*cSurface.r || cSurface.r>cSurface.g*4.3;
      if(warmWood) surfaceID=0.;
      else if(metalness>.29 || roughnessFactor<.34 || surfaceValue<.067) surfaceID=2.;
      else if(woven) surfaceID=3.;
      else if(surfaceValue<.415) surfaceID=5.;
      ${kind==='coast'?'if(finishPosition.y<.412) surfaceID=6.;':''}
      ${launch?apronFinish:''}
      ${kind==='deck'?'if(warmWood) surfaceID=4.;':''}
      ${kind==='linen'?'surfaceID=3.;':''}
      ${kind==='metal'?'surfaceID=2.;':''}
      ${kind==='rubber' || kind==='leather'?'surfaceID=1.;':''}
      vec2 finishUV=projectFace(finishPosition);
      float finishScale=surfaceID==3. ? 3.2 : surfaceID==2. ? .91 : surfaceID>=5. ? .52 : .63;
      ${launch?'finishScale=mix(finishScale,.91,basalt);':''}
      if(surfaceID==0.) {
        if(grainAxis.x>.5) finishUV=finishUV.yx;
        finishUV=finishUV*vec2(.83,.53)+grainAxis.y*vec2(1.28,2.79);
      }
      ${kind==='hardwood'?planks:''}
      finishUV*=${kind==='rubber'?'3.1':kind==='leather'?'5.7':'finishScale'};
      vec4 details=materialAt(surfaceID,finishUV);
      ${launch?'details+=basalt*.66*materialAt(7.,finishUV*.317);':''}
      float coverage=${kind==='mapped'?'.39':'1.'};
      float grainStrength=surfaceID==0. ? .91 : surfaceID==6. ? 1.16 : surfaceID==1. ? .37 : .81;
      diffuseColor.rgb*=max(.35,1.+details.b*grainStrength*coverage);
      roughnessFactor=clamp(roughnessFactor+details.a*.37*coverage,.08,.996);
    `)
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float depthGain=surfaceID==6. ? 1.56 : surfaceID==1. ? .47 : 1.03;
      normal=finishNormal(normal,-vViewPosition,finishUV,details.rg*depthGain*coverage);
    `);
}
