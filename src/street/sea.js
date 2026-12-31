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
export function seaShader(clock,dark,swimmer,lab) {
  return shader=>{
    shader.uniforms.tide=clock;
    shader.uniforms.dark=dark;
    shader.uniforms.swimmer=swimmer;
    shader.uniforms.worldToLab=lab;
    const common='uniform mat4 worldToLab; varying vec3 labWaterPoint;\n';
    shader.vertexShader=common+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      labWaterPoint=(worldToLab*modelMatrix*vec4(transformed,1.)).xyz;
    `);
    shader.fragmentShader=common+'uniform float tide, dark; uniform vec4 swimmer;\n'+shader.fragmentShader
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
        // Resolve the lab silhouette against the reflected wave ray. A
        // box in deck coordinates follows the tangent at either world scale.
        // This adds no render targets or second pass through the street.
        vec3 pLab=labWaterPoint;
        if(max(abs(pLab.x),abs(pLab.z))<49. && abs(pLab.y)<12.) {
          vec2 edgeLab=abs(pLab.xz)-vec2(10.,7.4);
          float dLab=max(edgeLab.x,edgeLab.y);
          vec3 mirrorLab=mix(reflect(-geometryViewDir,nonPerturbedNormal),reflected,.56);
          vec3 dirLab=mat3(worldToLab)*(mirrorLab*mat3(viewMatrix));
          vec2 rayLab=sign(dirLab.xz+vec2(.00001))*max(abs(dirLab.xz),vec2(.0001));
          vec2 frontLab=(-sign(rayLab)*vec2(8.39,5.88)-pLab.xz)/rayLab;
          float rangeLab=max(frontLab.x,frontLab.y);
          vec3 hitLab=pLab+dirLab*rangeLab;
          vec2 gapLab=abs(hitLab.xz)-vec2(8.46,5.95);
          float heightLab=hitLab.y-.72;
          float buildingLab=(1.-smoothstep(.01,.42,max(gapLab.x,gapLab.y)))*step(0.,rangeLab)*
            smoothstep(-.63,.41,heightLab)*(1.-smoothstep(7.25,7.8,heightLab))*(1.-smoothstep(26.,48.,rangeLab));
          float acrossLab=frontLab.x>frontLab.y?hitLab.z:hitLab.x;
          float stripLab=mod(heightLab,3.66);
          float windowLab=smoothstep(.018,.16,abs(fract(acrossLab*.639)-.5));
          float ledLab=smoothstep(2.58,2.96,stripLab)*(1.-smoothstep(3.15,3.34,stripLab));
          vec3 noonLab=mix(vec3(.041,.068,.072),vec3(.175,.222,.235),windowLab);
          noonLab=mix(noonLab,vec3(.56,.477,.38),smoothstep(3.15,3.4,stripLab));
          vec3 duskLab=vec3(.019,.032,.052)+vec3(.24,.137,.061)*windowLab*(.22+ledLab*2.31);
          vec3 imageLab=mix(noonLab,duskLab,dark);
          float shadeLab=1.-smoothstep(-.25,1.47,dLab+.12*aSea.x);
          outgoingLight=mix(outgoingLight,imageLab,buildingLab*(.295+.45*fresnel));
          outgoingLight*=1.-shadeLab*.61;
          float lightLab=exp(-max(0.,dLab)*1.82)*smoothstep(-.11,.17,dLab);
          outgoingLight+=dark*lightLab*vec3(.163,.079,.028)*(.68+.39*aSea.x);
        }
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
