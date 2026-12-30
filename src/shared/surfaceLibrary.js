import { LinearMipmapLinearFilter, TextureLoader } from 'three';

// Shared by the street, buildings and flight scene. Materials sample only
// their own strip of the atlas. Texture data is linear, not sRGB colour.
export const surfaceUniforms={finishSheet:{value:null},hasFinishes:{value:false}};
let map;
const listeners=new Set();
export function retainSurfaces(invalidate) {
  const entry={invalidate};
  listeners.add(entry);
  if (!map) {
    map=new TextureLoader().load('/surfaces/materials.webp',loaded=>{
      if (loaded!==map) return;
      loaded.anisotropy=4;
      loaded.minFilter=LinearMipmapLinearFilter;
      surfaceUniforms.finishSheet.value=map;
      surfaceUniforms.hasFinishes.value=true;
      for (const item of listeners) item.invalidate();
    });
  }
  return ()=>{
    listeners.delete(entry);
    if (listeners.size || !map) return;
    map.dispose();
    map=null;
    surfaceUniforms.finishSheet.value=null;
    surfaceUniforms.hasFinishes.value=false;
  };
}

export const surfaceLibrary=`
  uniform sampler2D finishSheet;
  uniform bool hasFinishes;

  // Material IDs correspond to wood, plaster, metal, linen, decking,
  // concrete, sand and basalt in the offline surface packer.
  vec4 materialAt(float id,vec2 metres) {
    const vec2 cell=vec2(.25,.5);
    vec2 origin=vec2(mod(id,4.),1.-floor(id*.25))*cell;
    vec2 dx=dFdx(metres), dy=dFdy(metres);
    float amount=1.-smoothstep(.046,.218,max(length(dx),length(dy)));
    vec2 sampleUV=origin+cell*(vec2(.015625)+.96875*fract(metres));
    vec4 material=textureGrad(finishSheet,sampleUV,dx*cell*.96875,dy*cell*.96875);
    return hasFinishes ? (material-.5)*amount : vec4(0.);
  }
  vec2 projectFace(vec3 p) {
    vec3 face=abs(cross(dFdx(p),dFdy(p)));
    return face.y>max(face.x,face.z) ? p.xz : face.x>face.z ? p.zy : p.xy;
  }
  // Derivative tangent frame works on fitted, batched and skinned meshes,
  // including opposite sides of the same thin metal sheet.
  vec3 finishNormal(vec3 n,vec3 p,vec2 st,vec2 bump) {
    vec3 a=cross(dFdy(p),n),b=cross(n,dFdx(p));
    vec2 du=dFdx(st),dv=dFdy(st);
    vec3 t=a*du.x+b*dv.x, s=a*du.y+b*dv.y;
    float inv=inversesqrt(max(1.e-18,max(dot(t,t),dot(s,s))));
    return normalize(n+(t*bump.x+s*bump.y)*inv);
  }
`;
