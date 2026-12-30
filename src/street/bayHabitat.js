import {
  BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  IcosahedronGeometry, InstancedMesh, Object3D, ShaderMaterial, Vector2, Vector3,
} from 'three';
import { lapLength } from './planet.js';
import { bayFloor } from './bay.js';
import { hullClearance, ports, nearestX, marina, island, launchIsland } from './waterfront.js';

const {cos,sin,PI}=Math,tau=PI*2;
const fraction=x=>x-Math.floor(x);
const hash=n=>fraction(sin(n*13.713+4.41)*2813.17);
const grid=lapLength/104;

function geometryBuilder() {
  const points=[],colors=[],indices=[],flex=[];
  const tint=new Color();
  function vertex(x,y,z,hex,k=1,bend=0) {
    const i=points.length/3;
    points.push(x,y,z);
    tint.set(hex).multiplyScalar(k).toArray(colors,3*i);
    flex.push(bend);
    return i;
  }
  const tri=(a,b,c)=>indices.push(a,b,c);
  const quad=(a,b,c,d)=>indices.push(a,b,c,c,b,d);
  function finish() {
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(points,3));
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    g.setAttribute('bend',new Float32BufferAttribute(flex,1));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  return {vertex,tri,quad,finish};
}

// Beds of ribbon grass around mottled, partly buried shore stones.
// One clump is instanced with a different slope, heading and scale at
// each site. Tall tips bend more than the leaves near the root.
export function reefPatch() {
  const {vertex,quad,tri,finish}=geometryBuilder();
  const stone=new IcosahedronGeometry(1,2), gravel=new IcosahedronGeometry(1,1);
  const colors=['#a59979','#787658','#78736a','#70756d','#83785e'];
  for(let i=0;i<8;i++) {
    const p=(i?gravel:stone).attributes.position;
    const r=i?.067+.23*hash(8*i):.41;
    const u=i?cos(i*2.4)*(.34+.41*hash(i)):0, v=i?sin(i*2.4)*(.18+.43*hash(17*i)):0;
    for(let j=0;j<p.count;j++) {
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
      const form=1+.091*cos(x*8+z*7+y*14)+.077*sin(z*11+y*7);
      const shade=Math.max(.15,.55+.32*y+.13*cos(47*x+38*z+19*y));
      const k=vertex(u+1.27*r*x*form,r*(Math.min(.76+y*.1,y*form)+.03),v+.91*r*z*form,colors[i%colors.length],shade);
      if(j%3===2) tri(k-2,k-1,k);
    }
  }
  stone.dispose();gravel.dispose();
  for (let i=0;i<45;i++) {
    const base=Math.floor(i/9)*2.38-.74;
    const n=hash(2*i)*tau, side=hash(i+81)*tau;
    const x=.57*cos(base)+.21*cos(n),z=.38*sin(base)+.19*sin(n);
    const h=.17+.87*hash(i+52)**1.8+.22*cos(base);
    const w=.009+.018*hash(19*i);
    const leaf=['#8ba944','#c2a958','#658346','#45855f','#619553'][i%5];
    let prev;
    for (let j=0;j<=4;j++) {
      const t=j/4;
      const drift=t*t*h*(.18+.5*hash(i)), a=side+t*2;
      const u=x+drift*cos(n)+.11*t*t,v=z+drift*sin(n);
      const l=w*(1-t*t*.95), y=-.058+h*t*(1-.21*t*t);
      const left=vertex(u-l*cos(a),y,v-l*sin(a),leaf,.23+.88*t,t*t*h);
      const right=vertex(u+l*cos(a),y,v+l*sin(a),leaf,.19+.61*t,t*t*h);
      if(j) quad(prev,prev+1,left,right);
      prev=left;
    }
  }
  return finish();
}

// A fusiform body with a narrow caudal peduncle, a forked tail and a
// dark back over a silver flank. Positive Z is forward on this skeleton.
export function forageFish() {
  const {vertex,quad,tri,finish}=geometryBuilder();
  const profile=[[.53,.006,.011],[.44,.048,.064],[.34,.074,.095],[.21,.086,.116],
    [.04,.079,.109],[-.14,.051,.078],[-.295,.024,.031],[-.39,.02,.03]];
  const band=['#1b4d56','#335e5e','#6c9b9d','#e7e2bb','#91afb3','#fcf1d5',
    '#ece6db','#fcf1d5','#91afb3','#e7e2bb','#6c9b9d','#335e5e'];
  for(const [j,[z,w,h]] of profile.entries()) {
    for(let i=0;i<12;i++) {
      const a=i*tau/12, k=vertex(w*sin(a),h*cos(a),z,band[i],1,Math.max(0,.3-z)**2);
      const next=i===11?k-11:k+1;
      if(j) quad(k-12,next-12,k,next);
    }
  }
  for (const d of [-1,1]) {
    const root=vertex(0,0,-.31,'#526759',1,.38);
    const wing=vertex(.004,d*.137,-.539,'#d0b25e',1,.88);
    const notch=vertex(.003,0,-.467,'#879185',1,.65);
    const base=vertex(0,d*.036,-.344,'#909375',1,.4);
    quad(base,root,wing,notch);
    tri(vertex(d*.067,0,.25,'#bda870'),vertex(d*.129,-.063,.069,'#d1bb73'),vertex(d*.088,-.025,.19,'#a9945e'));
    const eye=vertex(d*.075,.023,.352,'#060f16');
    for (let i=0;i<=8;i++) {
      const a=i*PI/4;
      const j=vertex(d*.074,.023+.019*sin(a),.352+.019*cos(a),'#102025');
      if(i) tri(eye,j-1,j);
    }
  }
  tri(vertex(0,.11,.16,'#4b675d'),vertex(0,.181,.034,'#4b675d'),vertex(0,.075,-.145,'#4b675d'));
  return finish();
}

const vertexShader=`
  attribute float bend;
  varying vec3 pigment;
  varying float distanceToEye;
  varying vec3 samplePoint;
  uniform float time, daylight;
  uniform vec2 chart;
  uniform sampler2D ripples;
  void main() {
    vec3 site=instanceMatrix[3].xyz;
    vec2 fixedXZ=site.xz+chart;
    vec3 p=position;
    #ifdef SILVER
      p.x+=bend*.242*sin(time*13.65+position.z*5.6+fixedXZ.x*.43);
    #endif
    vec3 local=(instanceMatrix*vec4(p,1.)).xyz;
    #ifndef SILVER
      local.xz+=bend*vec2(.118*sin(time*1.8+fixedXZ.x*.63),.126*cos(time*1.2+fixedXZ.y));
    #endif
    vec4 v=modelViewMatrix*vec4(local,1.);
    samplePoint=local+vec3(chart.x,0.,chart.y);
    distanceToEye=length(v.xyz);
    vec3 n=normalize(mat3(instanceMatrix)*normal);
    float light=.59+.4*abs(dot(n,vec3(.29,.93,-.34)));
    vec2 uv=(local.xz+chart)*.19;
    float glint=texture2D(ripples,uv+.017*time).r*texture2D(ripples,uv.yx-.025*time).r;
    pigment=color*(light+glint*2.*daylight)*exp(min(0.,local.y)*vec3(.19,.082,.054));
    #ifdef SILVER
      vec3 vn=normalize(normalMatrix*n);
      pigment+=vec3(.4,.53,.52)*pow(abs(dot(vn,normalize(vec3(.2,.26,.84)))),16.);
    #endif
    pigment*=.27+.94*daylight+.48*(1.-daylight)*(1.-smoothstep(1.,10.,distanceToEye));
    gl_Position=projectionMatrix*v;
  }
`;
const fragmentShader=`
  uniform float daylight;
  uniform sampler2D ripples;
  varying vec3 pigment;
  varying vec3 samplePoint;
  varying float distanceToEye;
  void main() {
    vec3 water=vec3(.006,.111,.144)*(.3+.7*daylight);
    float haze=smoothstep(1.6,15.,distanceToEye);
    vec3 color=pigment;
    #ifndef SILVER
      vec2 uv=samplePoint.xz+samplePoint.y*vec2(.63,.91);
      vec3 fleck=texture2D(ripples,uv*.69).rgb;
      vec3 mottling=texture2D(ripples,.17*uv+.027*fleck.gb).rgb;
      color*=.56+.55*fleck.b+.48*mottling.g;
      color+=vec3(.062,.053,.024)*smoothstep(.7,.98,fleck.b)*mottling.g*daylight;
    #endif
    gl_FragColor=vec4(mix(color,water,.084+.916*haze),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Project short, soft shadows on the actual slope. Scatter and silhouettes
// remain in the same unrolled metres when the camera crosses the map seam.
function contact(geometry,x,z,radius,strength) {
  const shadow=geometry.attributes.shade;
  const {widthSegments:n,width}=geometry.parameters;
  const cx=(x/width+.5)*n,cz=(z/width+.5)*n,r=radius*n/width;
  const endX=Math.min(n,cx+r),endZ=Math.min(n,cz+r);
  for(let j=Math.max(0,Math.floor(cz-r));j<=endZ;j++) for(let i=Math.max(0,Math.floor(cx-r));i<=endX;i++) {
    const d=((i-cx)**2+(j-cz)**2)/(r*r);
    if (d>=1) continue;
    const k=j*(n+1)+i;
    shadow.setX(k,shadow.getX(k)*(1-strength*(1-d)**2));
  }
}

function pierShade(geometry,cx,cz) {
  for(const p of ports) {
    const x=nearestX(p.x,cx)-cx,z=p.z-cz;
    if(Math.abs(x)>36 || Math.abs(z)>44) continue;
    const reversed=p===island || p===launchIsland;
    const end=reversed?-18:8;
    for(let i=0;i<9;i++) {
      const v=z+end+(reversed?1:-1)*i;
      contact(geometry,x+.28,v,2.7,.36);
      if(i%2===0) for (const side of [-1,1]) contact(geometry,x+1.5*side,v,.86,.77);
    }
    if (p===marina) contact(geometry,x-5,z+3,7.5,.89);
  }
}

export function createHabitat({shared,bed,center}) {
  const mat=(fish,chart)=>new ShaderMaterial({vertexShader,fragmentShader,side:DoubleSide,vertexColors:true,
    uniforms:{...shared,chart:{value:chart}},defines:fish?{SILVER:1}:{}});
  const roots=new InstancedMesh(reefPatch(),mat(false,center),256);
  const fish=new InstancedMesh(forageFish(),mat(true,new Vector2()),126);
  fish.instanceMatrix.setUsage(DynamicDrawUsage);
  roots.frustumCulled=fish.frustumCulled=false;
  roots.name='Tide-worn rocks and eelgrass';
  fish.name='Coastal shoals';
  const pose=new Object3D(),up=new Vector3(0,1,0),normal=new Vector3();

  function reef() {
    const {x:cx,y:cz}=center;
    const ix=Math.floor(cx/grid),iz=Math.floor(cz/grid);
    const ground=bed.geometry,shade=ground.attributes.shade;
    shade.array.fill(1);
    pierShade(ground,cx,cz);
    let count=0;
    for(let i=ix-7;i<=ix+7;i++) for(let j=iz-7;j<=iz+7;j++) {
      const seed=((i%104+104)%104)+104*j;
      if(hash(seed*24)<.32) continue;
      const x=(i+hash(seed))*grid,z=(j+hash(seed*5))*grid;
      const y=bayFloor(x,z);
      if(y>-.76) continue;
      const scale=Math.min(-y*.62,.37+hash(seed*2)**1.6*1.26);
      pose.position.set(x-cx,y-.04,z-cz);
      normal.set(bayFloor(x-.32,z)-bayFloor(x+.32,z),.64,bayFloor(x,z-.32)-bayFloor(x,z+.32)).normalize();
      pose.quaternion.setFromUnitVectors(up,normal);
      pose.rotateY(hash(seed*8)*tau);
      pose.scale.set(scale,scale*(.59+.89*hash(seed*7)),scale);
      pose.updateMatrix();
      roots.setMatrixAt(count++,pose.matrix);
      contact(ground,x-cx+.16*scale,z-cz,1.28*scale+.24,.88);
    }
    roots.count=count;
    roots.instanceMatrix.needsUpdate=true;
    shade.needsUpdate=true;
  }

  function school(run) {
    const {distance:x,z,motion:{t}}=run;
    const step=lapLength/27;
    const ix=Math.round(x/step),iz=Math.round(z/step);
    let count=0;
    fish.material.uniforms.chart.value.set(x,z);
    for(let i=ix-1;i<=ix+1;i++) for(let j=iz-1;j<=iz+1;j++) {
      const seed=(i%27+27)%27+j*27, dir=hash(seed)>.5?1:-1;
      const a=t*(.207+.122*hash(seed*2))*dir+seed*.84;
      const u=(i+.076)*step,v=(j-.084)*step;
      if (Math.hypot(u-x,v-z)>17.4) continue;
      const middle=bayFloor(u,v);
      if (middle>-1.66) continue;
      const level=Math.max(middle*.56,-3.4);
      const n=7+Math.floor(hash(seed*4)*8);
      for(let k=0;k<n;k++) {
        const id=seed*21+k,b=a-hash(id)*1.14*dir;
        const radius=2.42+hash(id*7)*1.31;
        let dx=u-x+radius*sin(b)+.23*sin(t*1.14+k);
        let dz=v-z+.62*radius*cos(b)+hash(id*8)-.5;
        if (dx*dx+dz*dz>16.5**2) continue;
        const y=level+.73*(hash(id*3)-.45)+.17*sin(b*3+id+t*.81);
        const gap=Math.hypot(dx,dz,y+run.motion.water.depth);
        const avoid=Math.max(0,2.2-gap)*.63;
        dx+=dx/Math.max(.2,gap)*avoid;
        dz+=dz/Math.max(.2,gap)*avoid;
        const floor=bayFloor(x+dx,z+dz);
        const scale=(.235+hash(id*9)*.193)*Math.min(1,Math.max(0,(-floor-.76)*1.5));
        if (scale<.04 || hullClearance(run.boat,x+dx,z+dz)<.45) continue;
        pose.position.set(dx,Math.max(floor+.54,y),dz);
        pose.rotation.set(-.13*cos(b*3+t*.81+id),Math.atan2(dir*cos(b),-.62*dir*sin(b))+.115*sin(t*2.17+id),.12*sin(b),'YXZ');
        pose.scale.setScalar(scale);
        pose.updateMatrix();
        fish.setMatrixAt(count++,pose.matrix);
      }
    }
    fish.count=count;
    fish.instanceMatrix.needsUpdate=true;
  }
  return {roots,fish,update(run,shifted){
    if (shifted) reef();
    roots.position.copy(bed.position);
    fish.visible=!!run.underwater;
    if(fish.visible) school(run);
  },dispose(){
    for(const m of [fish,roots]) {
      m.geometry.dispose();
      m.material.dispose();
      m.dispose();
    }
  }};
}
