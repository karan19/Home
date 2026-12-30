import {
  BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  Mesh, Points, ShaderMaterial, Vector3,
} from 'three';

const wakeVS=`
  attribute vec2 state;
  varying vec2 phase, local;
  void main() {
    phase=state;
    local=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const wakeFS=`
  varying vec2 phase, local;
  uniform sampler2D ripples;
  uniform float time,daylight;
  void main() {
    float life=phase.x;
    vec3 grain=texture2D(ripples,local*.39+vec2(.021,-.03)*time).rgb;
    float radius=length(local)+.13*(grain.g-.37);
    float front=radius-.61;
    float crest=exp(-abs(front)*28.)+.34*exp(-abs(front+.17)*32.);
    float foam=(grain.r*.74+max(0.,grain.b-.59)*.8)*(1.-smoothstep(.09,.71,radius));
    float shadow=.22*exp(-abs(front-.046)*21.);
    float alpha=(crest*.48+foam*1.5+shadow)*phase.y*(1.-life);
    vec3 color=mix(vec3(.90,1.,1.),vec3(.003,.117,.136),smoothstep(.012,.06,front));
    gl_FragColor=vec4(color*(.34+.66*daylight),min(.83,alpha));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const dropletVS=`
  attribute vec3 sizes;
  uniform float pixelHeight;
  varying vec2 kind;
  void main() {
    vec4 p=modelViewMatrix*vec4(position,1.);
    kind=sizes.yz;
    gl_PointSize=clamp(sizes.x*pixelHeight/max(.2,-p.z),1.,25.);
    gl_Position=projectionMatrix*p;
  }
`;
const dropletFS=`
  varying vec2 kind;
  uniform float daylight;
  void main() {
    vec2 p=gl_PointCoord*2.-1.;
    float r=length(p);
    float edge=1.-smoothstep(.74,1.,r);
    float bubble=.099+.89*smoothstep(.48,.83,r);
    float glint=1.-smoothstep(.0,.35,length(p+vec2(.31,.38)));
    float alpha=kind.x*edge*(mix(.72,bubble,kind.y)+glint);
    vec3 color=mix(vec3(.66,.91,1.),vec3(1.),glint+.28);
    gl_FragColor=vec4(color*(.48+.52*daylight),alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
function attribute(geometry,name,n,size) {
  const field=new Float32BufferAttribute(new Float32Array(n*size),size);
  field.setUsage(DynamicDrawUsage);
  geometry.setAttribute(name,field);
  return field;
}

const nRings=40, nDrops=288;
export function createSwimWake(shared) {
  const surface=new BufferGeometry(), spray=new BufferGeometry();
  const position=attribute(surface,'position',4*nRings,3);
  const phase=attribute(surface,'state',4*nRings,2);
  const uv=[],indices=[];
  for (let i=0;i<nRings;i++) {
    const j=i*4;
    uv.push(-1,-1,1,-1,1,1,-1,1);
    indices.push(j,j+2,j+1,j,j+3,j+2);
  }
  surface.setAttribute('uv',new Float32BufferAttribute(uv,2));
  surface.setIndex(indices);
  const points=attribute(spray,'position',nDrops,3);
  const sizes=attribute(spray,'sizes',nDrops,3);
  const pixelHeight={value:800};
  const rings=new Mesh(surface,new ShaderMaterial({
    vertexShader:wakeVS,fragmentShader:wakeFS,uniforms:shared,
    transparent:true,side:DoubleSide,forceSinglePass:true,depthWrite:false,
  }));
  const drops=new Points(spray,new ShaderMaterial({
    vertexShader:dropletVS,fragmentShader:dropletFS,uniforms:{...shared,pixelHeight},
    transparent:true,depthWrite:false,
  }));
  rings.renderOrder=4;
  drops.renderOrder=5;
  rings.frustumCulled=drops.frustumCulled=false;
  const ripples=Array.from({length:nRings},()=>({t:-10}));
  const droplets=Array.from({length:nDrops},()=>({t:-10,life:0}));
  let ring=0,drop=0,stamp=-1,beat=-1,breath=-1,previous=null;
  let hands,feet;
  const p=new Vector3();
  const rand=Math.random;
  function update(run,actor,root,height) {
    const {distance:x,z,motion:m}=run;
    const {t,water:w}=m;
    if (run.swim!==previous) {
      previous=run.swim;
      for (const item of ripples) item.t=-10;
      for (const item of droplets) item.t=-10;
      stamp=beat=breath=-1;
    }
    pixelHeight.value=height;
    const pulse=(dx,dz,size,power)=>{
      const row=ripples[ring++%nRings];
      Object.assign(row,{t,x:x+dx,z:z+dz,size,power});
    };
    const burst=(dx,dy,dz,count,scale,under)=>{
      for(let i=0;i<count;i++) {
        const a=rand()*Math.PI*2;
        const v=scale*(.34+rand()*1.36);
        const r=scale*(.07+rand()*.12);
        Object.assign(droplets[drop++%nDrops],{
          t,x:x+dx+r*Math.sin(a),y:dy,z:z+dz+r*Math.cos(a),
          vx:Math.sin(a)*v,vy:under?.32+rand()*.39:(.34+rand()*2.16)*scale,
          vz:Math.cos(a)*v,size:(.007+rand()*.029)*(under?1:.71+scale*.38),
          under,life:under?1.2+rand()*2.2:.55,
        });
      }
    };
    // Emit from the skinned wrists as they enter the water, not from a
    // screen-space decal. Every disturbance stays where that stroke landed.
    const movement=Math.min(1,w.effort);
    if (w.depth<.23 && w.drop<-.03) {
      hands??=['LeftHand','RightHand'].map(n=>actor.getObjectByName(n));
      feet??=['LeftFoot','RightFoot'].map(n=>actor.getObjectByName(n));
      if (t-stamp>.32-.215*movement) {
        stamp=t;
        pulse(0,0,.38+.16*movement,.56);
        for (const part of w.weight>.55 ? hands : feet) {
          root.worldToLocal(part.getWorldPosition(p));
          if (p.y<.066 && p.y>-.49) pulse(p.x,p.z,.19+.14*movement,.52);
        }
        if (movement>.38 && w.weight>.66) {
          for (const part of feet) {
            root.worldToLocal(part.getWorldPosition(p));
            pulse(p.x,p.z,.26,.75);
          }
        }
      }
      const strike=Math.floor(2*(w.stroke+.041));
      if (beat!==strike) {
        beat=strike;
        const hand=hands[strike%2];
        root.worldToLocal(hand.getWorldPosition(p));
        if (movement>.42 && w.weight>.66) {
          pulse(p.x,p.z,.4,1.16);
          burst(p.x,.018,p.z,26,.88*movement,false);
        } else if (movement>.26 && w.weight<.66) burst(0,0,0,17,.54,false);
      }
    }
    if (w.depth>=.23 && t-breath>.18) {
      breath=t;
      root.worldToLocal(actor.getObjectByName('Head').getWorldPosition(p));
      burst(p.x,p.y+.06,p.z,4,.2,true);
      if (w.effort>.32) burst(0,-w.depth-.31,0,2,.34,true);
    }
    if (w.transfer>.56 && w.transfer<.9 && !run.swim?.crossing?.splashed && run.swim?.crossing?.enter) {
      run.swim.crossing.splashed=true;
      pulse(0,0,.78,1.54);
      burst(0,0,0,108,1.48,false);
    }

    let j=0;
    if (!run.underwater) for(const r of ripples) {
      const life=(t-r.t)/1.63;
      if (life<0 || life>=1) continue;
      const u=r.x-x,v=r.z-z;
      const span=r.size+1.07*life;
      for(let k=0;k<4;k++) {
        position.setXYZ(j,u+span*uv[2*k],.014,v+span*uv[2*k+1]);
        phase.setXY(j++,life,r.power);
      }
    }
    surface.setDrawRange(0,j*1.5);
    position.needsUpdate=phase.needsUpdate=true;
    rings.visible=j>0;
    j=0;
    for (const part of droplets) {
      const age=t-part.t;
      if (age<0 || age>=part.life) continue;
      const v=part.y+part.vy*age-(part.under?0:4.905*age*age);
      if (part.under?v>=0:v<0) continue;
      const u=part.x-x+part.vx*age+(part.under?.038*Math.sin(age*8+part.vz*5):0);
      points.setXYZ(j,u,v,part.z-z+age*part.vz);
      sizes.setXYZ(j++,part.size,.9*(1-age/part.life),part.under?1:0);
    }
    spray.setDrawRange(0,j);
    points.needsUpdate=sizes.needsUpdate=true;
    drops.visible=j>0;
  }
  function dispose() {
    surface.dispose();
    spray.dispose();
    rings.material.dispose();
    drops.material.dispose();
  }
  return {rings,drops,update,dispose};
}
