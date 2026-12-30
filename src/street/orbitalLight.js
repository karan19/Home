import { DepthTexture, DoubleSide, LessEqualCompare, LinearFilter, Matrix3, Matrix4, MeshBasicMaterial, OrthographicCamera,
  Scene, Vector3, Vector4, WebGLRenderTarget } from 'three';
import { dock, homeCenter, homeRadius, homeTilt, landingSite, moon, moonRadius, moonRotation, orbitalSun, station } from './spaceMap.js';
import { nearSaturn } from './saturnSystem.js';
import { saturnLightFrame } from './saturnLight.js';

// One direct source for the metal, fabric, visor and regolith. The depth
// pass contains only nearby flight hardware. It never sees street lights,
// houses or trees, and is not run at all when flying between destinations.
export function createOrbitalLight() {
  const size=1536;
  const depthTexture=new DepthTexture(size,size);
  depthTexture.compareFunction=LessEqualCompare;
  depthTexture.minFilter=depthTexture.magFilter=LinearFilter;
  const buffer=new WebGLRenderTarget(size,size,{depthTexture});
  // Even when shadowsActive is zero, WebGL validates sampler2DShadow.
  // A direct visit to the deck skips the hardware shadow pass entirely.
  // Give it a complete depth sampler until the first real pass runs.
  const fallback=new DepthTexture(1,1);
  fallback.compareFunction=LessEqualCompare;
  fallback.needsUpdate=true;
  const scene=new Scene(), camera=new OrthographicCamera(-1,1,1,-1,1,110);
  const material=new MeshBasicMaterial({colorWrite:false,side:DoubleSide});
  const objects=new Map();
  const uv=new Matrix4(), inverse=new Matrix4(), sun=new Vector3(), focus=new Vector3();
  // Share the actual surface textures and instantaneous apparent radii
  // with the visor and the canopy. No second scene or cube camera.
  const glass={
    mirrorEarth:{value:null},mirrorMoon:{value:null},
    earthSphere:{value:new Vector4(homeCenter.x,homeCenter.y,homeCenter.z,homeRadius)},
    moonSphere:{value:new Vector4(moon.x,moon.y,moon.z,moonRadius)},
    toEarth:{value:new Matrix3().setFromMatrix4(new Matrix4().makeRotationX(-homeTilt))},
    toMoon:{value:new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromQuaternion(moonRotation)).transpose()},
  };
  const uniforms={
    vacuum:{value:0},solarVector:{value:orbitalSun},worldToOrbit:{value:inverse},sunDepth:{value:fallback},
    sunProjection:{value:uv},sunPixel:{value:1/size},sunBias:{value:.04},shadowsActive:{value:0},
  };
  const saturn={
    saturnGas:{value:null},saturnIce:{value:null},worldToSaturn:{value:new Matrix4()},inSaturnLight:{value:false},
  };
  function update(renderer,root,f) {
    uniforms.shadowsActive.value=0;
    uniforms.vacuum.value=f.visibility??0;
    root.updateWorldMatrix(true,false);
    inverse.copy(root.matrixWorld).invert();
    saturn.inSaturnLight.value=nearSaturn(f) && !!saturn.saturnIce.value;
    if(saturn.inSaturnLight.value) saturnLightFrame(saturn.worldToSaturn.value,f.saturn.center,inverse);
    if (!f.visibility || f.walk?.area==='concourse' || f.walk?.area==='lounge' || f.observing) return;
    const atStation=f.position.distanceTo(dock)<175;
    const onMoon=f.walk?.area==='moon' || f.position.distanceTo(landingSite)<65;
    if (!atStation && !onMoon) return;
    const span=atStation ? 34 : 13;
    uniforms.sunBias.value=span*2/size;
    if (atStation) focus.copy(station);
    else if (f.walk) focus.setFromMatrixPosition(f.walk.frame);
    else focus.copy(landingSite);
    focus.applyMatrix4(root.matrixWorld);
    sun.copy(orbitalSun).transformDirection(root.matrixWorld);
    camera.position.copy(focus).addScaledVector(sun,54);
    camera.lookAt(focus);
    camera.left=camera.bottom=-span;
    camera.right=camera.top=span;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    uv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    // Lock the shadow grid to the terrain. Following a jumping astronaut
    // should not slide shadow samples across the parked ship and rocks.
    for(const i of [12,13]) {
      const pixel=uv.elements[i]*size/2;
      camera.projectionMatrix.elements[i]+=(Math.round(pixel)-pixel)*2/size;
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    uv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    for(const proxy of objects.values()) proxy.visible=false;
    root.updateWorldMatrix(false,true);
    root.traverse(node=>{
      const domain=node.userData.sunCaster;
      if (!domain || domain==='moon' && !onMoon || domain==='station' && !atStation) return;
      if (node.isInstancedMesh && !node.count) return;
      if (domain==='bridge' && (!atStation || !f.bridge)) return;
      if (domain==='gear' && f.gear<.01) return;
      if (domain==='ladder' && !node.visible) return;
      if (domain==='probe' && f.probe<.001) return;
      let proxy=objects.get(node);
      if (!proxy) {
        proxy=node.clone(false);
        proxy.material=material;
        proxy.matrixAutoUpdate=false;
        // Instanced terrain and skinned space suits retain the exact
        // transforms of the displayed rocks, fingers and boots.
        if (node.isInstancedMesh) proxy.instanceMatrix=node.instanceMatrix;
        objects.set(node,proxy);
        scene.add(proxy);
      }
      proxy.visible=true;
      if (node.isInstancedMesh) proxy.count=node.count;
      proxy.matrix.copy(node.matrixWorld);
      proxy.matrixWorldNeedsUpdate=true;
    });
    for(const [node,proxy] of objects) {
      if (proxy.visible) continue;
      objects.delete(node);
      scene.remove(proxy);
      if (proxy.isInstancedMesh) proxy.dispose();
    }
    const previous=renderer.getRenderTarget(),auto=renderer.autoClear;
    try {
      renderer.setRenderTarget(buffer);
      renderer.autoClear=true;
      renderer.render(scene,camera);
      uniforms.sunDepth.value=buffer.depthTexture;
      uniforms.shadowsActive.value=1;
    } finally {
      renderer.setRenderTarget(previous);
      renderer.autoClear=auto;
    }
  }
  function dispose() {
    for(const proxy of objects.values()) if (proxy.isInstancedMesh) proxy.dispose();
    objects.clear();
    material.dispose();
    fallback.dispose();
    buffer.dispose();
  }
  return {uniforms,glass,saturn,update,dispose};
}

// A tent kernel with continuous subpixel weights. Adjacent taps are paired
// using WebGL2's hardware depth comparison and bilinear interpolation.
export const directSun=`
  uniform mat4 sunProjection,worldToOrbit;
  uniform vec3 solarVector;
  uniform sampler2DShadow sunDepth;
  uniform float sunPixel,sunBias,shadowsActive;
  float sunlightAt(vec3 world,vec3 n) {
    if(shadowsActive<.5) return 1.;
    vec3 light=solarVector*mat3(worldToOrbit);
    vec3 p=world+sunBias*(1.2*n+.79*light);
    vec3 coord=(sunProjection*vec4(p,1.)).xyz*.5+.5;
    vec3 edge=abs(2.*coord-1.);
    float outside=max(edge.x,max(edge.y,edge.z));
    if(outside>1.) return 1.;
    vec2 q=coord.xy/sunPixel-.5;
    vec2 w=fract(q);
    vec2 left=3.-2.*w,right=1.+2.*w;
    vec2 a=(floor(q)-.5+(2.-w)/left)*sunPixel;
    vec2 b=(floor(q)+1.5+w/right)*sunPixel;
    float lightFraction=(
       texture(sunDepth,vec3(a,coord.z))*left.x*left.y
      +texture(sunDepth,vec3(b.x,a.y,coord.z))*right.x*left.y
      +texture(sunDepth,vec3(a.x,b.y,coord.z))*left.x*right.y
      +texture(sunDepth,vec3(b,coord.z))*right.x*right.y)/16.;
    return mix(lightFraction,1.,smoothstep(.87,1.,outside));
  }
`;
