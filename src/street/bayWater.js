import {
  BackSide, BoxGeometry, DataTexture, Float32BufferAttribute, LinearFilter,
  LinearMipmapLinearFilter, Mesh, PlaneGeometry, RepeatWrapping, ShaderMaterial, Vector2,
} from 'three';
import { bayFloor } from './bay.js';
import { coastDistance, lapLength } from './planet.js';
import { walkingRadius } from './streetScale.js';

// A repeatable cell-edge texture for light focused by ripples. Two
// drifting samples give moving intersections without a second scene pass.
export function causticMap() {
  const n=256, count=9, bytes=new Uint8Array(n*n*4);
  let seed=103;
  const rand=()=>((seed=16807*seed%2147483647)/2147483647);
  const cells=Array.from({length:count*count},()=>[.06+.88*rand(),.06+.88*rand()]);
  for (let j=0;j<n;j++) for (let i=0;i<n;i++) {
    const x=i/n*count,y=j/n*count;
    const a=Math.floor(x),b=Math.floor(y);
    let first=9,second=9;
    for (let v=b-1;v<=b+1;v++) for (let u=a-1;u<=a+1;u++) {
      const [du,dv]=cells[(v+count)%count*count+(u+count)%count];
      const d=(x-u-du)**2+(y-v-dv)**2;
      if (d<first) {second=first;first=d;}
      else if(d<second) second=d;
    }
    const id=(j*n+i)*4;
    bytes[id]=255*Math.exp(-12*(Math.sqrt(second)-Math.sqrt(first)));
    bytes[id+1]=Math.min(255,Math.sqrt(first)*224);
    bytes[id+2]=255*rand();
    bytes[id+3]=255;
  }
  const tex=new DataTexture(bytes,n,n);
  tex.wrapS=tex.wrapT=RepeatWrapping;
  tex.generateMipmaps=true;
  tex.magFilter=LinearFilter;
  tex.minFilter=LinearMipmapLinearFilter;
  tex.needsUpdate=true;
  return tex;
}

const waterVaryings=`
  uniform float time, daylight;
  uniform vec2 chart;
  uniform sampler2D ripples;
  varying vec2 site;
  varying vec3 ray;
  varying float depth;
`;
const lightField=waterVaryings+`
  vec3 haze() {return vec3(.006,.111,.144)*(.30+.7*daylight);}
  // Each wave train bends the other into slowly stretching lenses.
  vec3 pattern(vec2 xy) {
    vec2 a=xy*.183+vec2(.017,-.023)*time;
    vec2 b=xy.yx*.247-vec2(.038,.027)*time;
    vec2 sway=.046*vec2(sin(11.*b.y+3.*a.x),cos(13.*a.y-6.*b.x));
    vec3 p=texture2D(ripples,a+sway).rgb;
    vec3 q=texture2D(ripples,b+sway.yx+.04*p.g).rgb;
    return vec3(p.r*q.r,p.g+q.g,p.r+q.r);
  }
  vec3 castLight(vec3 albedo,float distanceToEye,float d,float sun) {
    vec3 fade=exp(-max(0.,d)*vec3(.245,.093,.069));
    float nearLight=(1.-daylight)*(1.-smoothstep(2.,10.,distanceToEye));
    vec3 color=albedo*fade*(.30+.95*daylight+nearLight*.68)*sun;
    float far=smoothstep(2.,19.,distanceToEye);
    return mix(color,haze(),.18+far*.82);
  }
`;

const bedVertex=waterVaryings+`
  varying vec3 slope;
  attribute float shade;
  varying float ao;
  void main(){
    ao=shade;
    site=position.xz+chart;
    slope=normal;
    depth=-position.y;
    vec4 p=modelViewMatrix*vec4(position,1.);
    ray=p.xyz;
    gl_Position=projectionMatrix*p;
  }
`;
const bedFragment=lightField+`
  varying vec3 slope;
  varying float ao;
  void main(){
    vec3 p=pattern(site);
    vec2 q=site*.054;
    vec3 f=texture2D(ripples,q).rgb;
    float grain=texture2D(ripples,site*.57+f.g*.034).b;
    float ripple=dot(site,vec2(4.,25.))+.85*sin(4.*site.x+f.g)+f.g*3.6;
    float dune=sin(ripple)+.42*sin(2.*ripple-1.);
    float warm=smoothstep(.11,.67,texture2D(ripples,q.yx*1.68).g*.67+f.g*.61);
    vec3 sand=mix(vec3(.19,.25,.20),vec3(.76,.71,.53),warm);
    sand*=.77+grain*.39+dune*.061;
    float shade=clamp(dot(normalize(slope),vec3(-.32,.9,-.25)),.18,1.);
    float caustic=(p.r*2.25+p.b*.27+p.g*.11)*exp(-.096*depth)*(.24+.76*daylight);
    vec3 color=castLight(sand*ao,length(ray),depth,.24+shade*(.52+caustic*.77));
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const ceilingVertex=waterVaryings+`
  void main(){
    site=position.xz+chart;
    vec4 p=modelViewMatrix*vec4(position,1.);
    ray=transpose(mat3(modelViewMatrix))*p.xyz;
    depth=-position.y;
    gl_Position=projectionMatrix*p;
  }
`;
// The refracted window is visible from below. Outside the critical
// angle, the swimmer sees blue reflected water and soft moving glints.
const ceilingFragment=lightField+`
  void main(){
    vec3 dir=normalize(ray);
    vec3 p=pattern(site);
    float up=dir.y+.055*(p.g-.7);
    float windowLight=smoothstep(.635,.70,up);
    float glow=pow(max(0.,dot(dir,normalize(vec3(-.35,1.,.42)))),24.);
    vec3 blue=mix(vec3(.02,.26,.31),vec3(.17,.63,.72),windowLight);
    blue*=.63+p.g*.41+p.r*.68;
    blue+=vec3(.55,.88,.95)*(glow*(1.+p.b)*.76+.14*p.b);
    float sun=smoothstep(.01,.58,up)*(1.-smoothstep(14.,23.,length(ray)));
    vec3 color=mix(haze(),blue*(.19+.81*daylight),sun);
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Keep a small, reusable mesh around the camera. The patch follows a grid
// in unrolled coordinates so sliding the window never drags the seabed.
const grid=lapLength/640,steps=96,tile=grid*12;
export function createBayWater() {
  const ripples=causticMap();
  const shared={time:{value:0},daylight:{value:1},ripples:{value:ripples}};
  const geometry=new PlaneGeometry(steps*grid,steps*grid,steps,steps).rotateX(-Math.PI/2);
  geometry.setAttribute('shade',new Float32BufferAttribute(new Float32Array((steps+1)**2).fill(1),1));
  const origin=new Vector2(),center=new Vector2(Infinity,Infinity);
  const bed=new Mesh(geometry,new ShaderMaterial({
    uniforms:{...shared,chart:{value:origin}},vertexShader:bedVertex,fragmentShader:bedFragment,
  }));
  const extent=23;
  const ceiling=new Mesh(new BoxGeometry(2*extent,22,2*extent).translate(0,-11.008,0),
    new ShaderMaterial({uniforms:{...shared,chart:{value:new Vector2()}},
      vertexShader:ceilingVertex,fragmentShader:ceilingFragment,side:BackSide}));
  bed.name='Submerged sand shelf';
  ceiling.name='Underside of waves';
  bed.frustumCulled=ceiling.frustumCulled=false;
  function update(run,daylight) {
    const {distance:x,z,motion:m}=run;
    const cx=Math.round(x/tile)*tile, cz=Math.round(z/tile)*tile;
    const shifted=center.x!==cx || center.y!==cz;
    if (shifted) {
      center.set(cx,cz);
      origin.set(cx,cz);
      const pos=geometry.getAttribute('position');
      for (let i=0;i<pos.count;i++) {
        const u=pos.getX(i),v=pos.getZ(i);
        const bottom=bayFloor(cx+u,cz+v);
        // Land rolls below sea level in the hollows between trees. Tuck
        // the interior of the shelf under even the lowest meadow point.
        const inland=Math.min(0,coastDistance(cx+u,cz+v)*.51);
        pos.setY(i,Math.min(-.05+inland,bottom)-(u*u+v*v)/(2*walkingRadius));
      }
      pos.needsUpdate=true;
      geometry.computeVertexNormals();
    }
    shared.time.value=m.t;
    shared.daylight.value=daylight;
    ceiling.material.uniforms.chart.value.set(x,z);
    ceiling.visible=!!run.underwater;
    bed.position.set(cx-x,0,cz-z);
    return shifted;
  }
  function dispose() {
    for (const item of [bed,ceiling]) {
      item.material.dispose();
      item.geometry.dispose();
    }
    ripples.dispose();
  }
  return {bed,ceiling,update,dispose,shared,center};
}
