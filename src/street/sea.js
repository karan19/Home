import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';

// Periodic wave slopes. Integer frequencies keep the derivatives seamless
// across all four edges. Cache the spectrum once instead of evaluating a
// dozen waves per pixel every frame.
export function rippleMap() {
  const n=192, data=new Uint8Array(n*n*4);
  const slopes=new Float32Array(n*n*2);
  for (let i=0;i<36;i++) {
    const kx=Math.round(Math.sin(i*i*1.17+12)*(3+i*.6));
    const ky=Math.round(2+i*.7+3*Math.abs(Math.sin(8.7*i)));
    const scale=.17/Math.hypot(kx,ky);
    for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
      const j=2*(y*n+x);
      const slope=Math.cos((kx*x+ky*y)*(2*Math.PI/n)+i*i*4.31)*scale;
      slopes[j]+=kx*slope;
      slopes[j+1]+=ky*slope;
    }
  }
  for (let i=0;i<n*n;i++) {
    const sx=slopes[i*2], sy=slopes[i*2+1], scale=127/Math.hypot(sx,sy,1);
    data[4*i]=128+sx*scale;
    data[4*i+1]=128+sy*scale;
    data[4*i+2]=128+scale;
    data[4*i+3]=255;
  }
  const map=new DataTexture(data,n,n);
  map.wrapT=map.wrapS=RepeatWrapping;
  map.generateMipmaps=true;
  map.magFilter=LinearFilter;
  map.minFilter=LinearMipmapLinearFilter;
  map.needsUpdate=true;
  return map;
}

// Blend two independently travelling wave trains. The grazing reflection
// follows the sky through twilight, preserving the single sun
// and the existing dock and palm shadows without a second scene render.
export function seaShader(clock,dark,swimmer) {
  return shader=>{
    shader.uniforms.tide=clock;
    shader.uniforms.dark=dark;
    shader.uniforms.swimmer=swimmer;
    shader.fragmentShader='uniform float tide, dark; uniform vec4 swimmer;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        vec2 uvSea=vNormalMapUv;
        vec2 swell=texture2D(normalMap,uvSea*.5+vec2(.008,.012)*tide).rg-.5;
        vec2 aSea=texture2D(normalMap,uvSea+swell*.034+vec2(.024,.035)*tide).rg*2.-1.;
        vec2 bSea=texture2D(normalMap,uvSea.yx*vec2(1.48,2.)-vec2(.039,.029)*tide).gr*2.-1.;
        vec2 slope=(aSea*.155+bSea*.10+swell*.145);
        normal=normalize(tbn * vec3(slope,1.));
      `)
      .replace('#include <opaque_fragment>',`
        float viewCos=saturate(dot(normal,geometryViewDir));
        float fresnel=.028+.86*pow(1.-viewCos,4.);
        vec3 reflected=reflect(-geometryViewDir,normal);
        float elevation=smoothstep(.02,.76,dot(reflected,nonPerturbedNormal));
        vec3 daylight=mix(vec3(.65,.84,.98),vec3(.105,.36,.71),elevation);
        vec3 moonlight=mix(vec3(.07,.12,.24),vec3(.012,.026,.075),elevation);
        outgoingLight=mix(outgoingLight,mix(daylight,moonlight,dark),fresnel);
        // Reveal submerged limbs and the local sand shelf. The distant
        // sea remains solid even where no underwater geometry is loaded.
        if(swimmer.w>.5) {
          vec3 relative=vViewPosition+(viewMatrix*vec4(swimmer.xyz,1.)).xyz;
          float waterRange=length(relative);
          float clarity=(1.-smoothstep(2.,8.,waterRange))*(1.-.68*fresnel);
          diffuseColor.a=1.-clarity*.57;
        }
        #include <opaque_fragment>
      `);
  };
}
