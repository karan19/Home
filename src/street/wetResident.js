import { Vector4 } from 'three';

// Patch the walker's own cloned material only. Use the actual water plane
// in world coordinates so the change in light follows each moving limb.
export function wetResident(root) {
  const plane={value:new Vector4(0,0,0,100)}, clock={value:0}, damp={value:0};
  root.traverse(mesh=>{
    if (!mesh.isSkinnedMesh) return;
    const mat=mesh.material;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.seaLevel=plane;
      shader.uniforms.clockSea=clock;
      shader.uniforms.dampCloth=damp;
      shader.vertexShader='uniform vec4 seaLevel; varying vec3 wetPosition;\n'+shader.vertexShader
        .replace('#include <project_vertex>',`
          #include <project_vertex>
          vec4 swimmerVertex=modelMatrix*vec4(transformed,1.);
          wetPosition=vec3(swimmerVertex.xz,dot(seaLevel,swimmerVertex));
        `);
      shader.fragmentShader='varying vec3 wetPosition; uniform float clockSea,dampCloth;\n'+shader.fragmentShader
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,.42,dampCloth);
        `)
        .replace('#include <opaque_fragment>',`
          outgoingLight*=1.-.19*dampCloth;
          float depthSea=-wetPosition.z;
          if (depthSea>0.) {
            vec2 p=wetPosition.xy*11.;
            float a=sin(p.x+sin(p.y*1.49+clockSea)*2.2-clockSea*1.45);
            float b=cos(p.y+cos(p.x*1.37-clockSea)*1.7+clockSea);
            float fleck=pow(max(0.,1.-abs(a+b)),5.);
            float wet=smoothstep(0.,.105,depthSea);
            vec3 transmission=exp(-vec3(.56,.21,.12)*min(depthSea,3.5));
            vec3 pool=outgoingLight*transmission*vec3(.78,.98,1.06)*(.98+.49*fleck);
            pool+=vec3(.003,.033,.043)*min(1.,depthSea);
            outgoingLight=mix(outgoingLight,pool,wet);
          }
          #include <opaque_fragment>
        `);
    };
  });

  return m=>{
    const w=m.water;
    const dt=Math.max(0,Math.min(.08,m.t-clock.value));
    clock.value=m.t;
    if (w) {
      const c=Math.cos(m.latitude);
      const x=-Math.sin(m.angle)*c, y=Math.cos(m.angle)*c, z=Math.sin(m.latitude);
      plane.value.set(x,y,z,w.drop-(m.x*x+m.y*y+m.z*z));
    } else plane.value.set(0,0,0,100);
    const target=w?Math.max(0,Math.min(1,-w.drop)):0;
    damp.value=Math.max(target,damp.value-dt*.078);
  };
}
