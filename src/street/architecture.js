import {
  Data3DTexture, Euler, LinearFilter, LinearMipmapLinearFilter, Matrix4, RedFormat, Vector3,
} from 'three';
import { surfaceLibrary, surfaceUniforms } from '../shared/surfaceLibrary.js';

// A building moves as a rigid body on the planet. Voxelise only its small
// structural batch, once, in building coordinates. The mip levels give
// progressively wider estimates of how much sky is blocked near a joint.
// No extra camera, depth pass or full-screen blur during the walk.
export function buildOccupancy(boxes) {
  const lo=new Vector3(Infinity,Infinity,Infinity),hi=new Vector3(-Infinity,-Infinity,-Infinity);
  const rot=new Matrix4(),euler=new Euler(),p=new Vector3();
  const forms=[];
  for (const [x,y,z,w,h,d,,yaw=0,pitch=0,roll=0] of boxes) {
    if(w*h*d<.001 || y+h/2<-.6) continue;
    const r=rot.makeRotationFromEuler(euler.set(pitch,yaw,roll,'YXZ')).elements;
    const a=w*.5,b=h*.5,c=d*.5;
    const dx=Math.abs(r[0])*a+Math.abs(r[4])*b+Math.abs(r[8])*c;
    const dy=Math.abs(r[1])*a+Math.abs(r[5])*b+Math.abs(r[9])*c;
    const dz=Math.abs(r[2])*a+Math.abs(r[6])*b+Math.abs(r[10])*c;
    lo.min(p.set(x-dx,y-dy,z-dz));
    hi.max(p.set(x+dx,y+dy,z+dz));
    forms.push({x,y,z,a,b,c,dx,dy,dz,r:yaw||pitch||roll?r.slice():null});
  }
  if(!forms.length) {lo.setScalar(0);hi.setScalar(1);}
  lo.addScalar(-.7);
  hi.addScalar(.7).sub(lo);
  const pitch=Math.max(.065,hi.x/144,hi.y/112,hi.z/144);
  const cells=hi.clone().divideScalar(pitch).ceil();
  const {x:nx,y:ny,z:nz}=cells;
  const data=new Uint8Array(nx*ny*nz);
  const start=(v,r,origin)=>Math.max(0,Math.floor((v-r-origin)/pitch));
  const end=(v,r,origin,n)=>Math.min(n,Math.ceil((v+r-origin)/pitch));
  for (const {x,y,z,a,b,c,dx,dy,dz,r} of forms) {
    const x0=start(x,dx,lo.x),x1=end(x,dx,lo.x,nx);
    const y0=start(y,dy,lo.y),y1=end(y,dy,lo.y,ny);
    const z0=start(z,dz,lo.z),z1=end(z,dz,lo.z,nz);
    for(let k=z0;k<z1;k++) {
      const w=lo.z+(k+.5)*pitch-z;
      for(let j=y0;j<y1;j++) {
        const v=lo.y+(j+.5)*pitch-y;
        let index=(k*ny+j)*nx+x0;
        for(let i=x0;i<x1;i++,index++) {
          const u=lo.x+(i+.5)*pitch-x;
          const gap=r ? Math.min(a-Math.abs(u*r[0]+v*r[1]+w*r[2]),
            b-Math.abs(u*r[4]+v*r[5]+w*r[6]),c-Math.abs(u*r[8]+v*r[9]+w*r[10]))
            : Math.min(a-Math.abs(u),b-Math.abs(v),c-Math.abs(w));
          if(gap>-.5*pitch) data[index]=Math.max(data[index],Math.min(255,Math.round(255*(.5+gap/pitch))));
        }
      }
    }
  }
  const volume=new Data3DTexture(data,nx,ny,nz);
  volume.format=RedFormat;
  volume.magFilter=LinearFilter;
  volume.minFilter=LinearMipmapLinearFilter;
  volume.generateMipmaps=true;
  volume.needsUpdate=true;
  return {
    structureField:{value:volume},structureStart:{value:lo},
    structureScale:{value:new Vector3(1,1,1).divide(cells.multiplyScalar(pitch))},
    structurePitch:{value:pitch},
  };
}

const varyings=`
  varying vec3 partPoint, partNormal;
  varying vec2 facePoint, halfSpan;
  varying float piece;
`;

// Work in metres per face, including tilted rafters. Keep grain along
// the long edge, and soften the sharp box normals over just a few mm.
export function architecturalFinish(shader,field) {
  Object.assign(shader.uniforms,surfaceUniforms,field);
  shader.vertexShader=varyings+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec3 sizeB=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vec3 pointB=position*sizeB;
    partPoint=(instanceMatrix*vec4(position,1.)).xyz;
    partNormal=normalize(mat3(instanceMatrix)*normal);
    piece=fract(dot(instanceMatrix[3].xyz,vec3(3.73,7.71,2.13)));
    facePoint=abs(normal.y)>.5 ? pointB.xz : abs(normal.x)>.5 ? pointB.zy : pointB.xy;
    halfSpan=.5*(abs(normal.y)>.5 ? sizeB.xz : abs(normal.x)>.5 ? sizeB.zy : sizeB.xy);
  `);
  shader.fragmentShader=varyings+surfaceLibrary+`
    uniform highp sampler3D structureField;
    uniform vec3 structureStart,structureScale;
    uniform float structurePitch;
  `+shader.fragmentShader
    .replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      vec3 baseB=diffuseColor.rgb;
      bool woodB=baseB.r>baseB.g*1.36 && baseB.g>baseB.b*1.32 && baseB.r>.061;
      bool metalB=!woodB && (max(max(baseB.r,baseB.g),baseB.b)<.173 || baseB.b>baseB.r*1.12);
      vec2 boardB=(halfSpan.x>halfSpan.y ? facePoint.yx : facePoint)*vec2(.97,.47);
      vec2 uvB=(woodB ? boardB : facePoint*(metalB?.79:.512))+piece*vec2(2.89,1.76);
      vec4 finishB=materialAt(woodB?0.:metalB?2.:5.,uvB);
      vec4 microB=materialAt(woodB?0.:metalB?2.:1.,uvB*3.24);
      // Limewash retains its fine texture. Keep the larger, darker
      // inclusions for exposed concrete, stone and weathered surfaces.
      float plasterB=smoothstep(.47,.708,min(baseB.r,min(baseB.g,baseB.b)));
      float tintB=finishB.b*(1.-.78*plasterB)+(woodB?.42:.61)*microB.b;
      diffuseColor.rgb*=max(.33,1.+tintB*(woodB?1.68:metalB?.59:1.17));
      roughnessFactor=clamp((woodB?.54:metalB?.36:.71)+finishB.a*.38+microB.b*.12,.21,.95);
      metalnessFactor=metalB?.31:.015;
    `)
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 gapB=max(halfSpan-abs(facePoint),vec2(0.));
      vec2 aaB=clamp(fwidth(facePoint)*.51,vec2(.00015),vec2(.05));
      float radiusB=min(min(halfSpan.x,halfSpan.y)*.24,metalB?.0028:.0055);
      vec2 edgeB=(1.-smoothstep(vec2(0),radiusB+aaB,gapB))*radiusB/max(vec2(radiusB),aaB);
      normal=finishNormal(normal,-vViewPosition,facePoint,sign(facePoint)*edgeB*.89);
      normal=finishNormal(normal,-vViewPosition,uvB,(finishB.rg+.45*microB.rg)*(metalB?.41:woodB?1.12:.91-.63*plasterB));
    `)
    .replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      vec3 uvwB=(partPoint-structureStart)*structureScale;
      vec3 nextB=partNormal*structurePitch*structureScale;
      float nearB=textureLod(structureField,uvwB+1.42*nextB,.55).r;
      float midB=textureLod(structureField,uvwB+2.6*nextB,1.53).r;
      float farB=textureLod(structureField,uvwB+5.1*nextB,2.55).r;
      float aoB=clamp(.84*nearB+.69*midB+.64*farB,0.,.78);
      reflectedLight.indirectDiffuse*=1.-aoB;
      reflectedLight.indirectSpecular*=1.-aoB;
      reflectedLight.directDiffuse*=1.-.29*aoB;
    `);
}
