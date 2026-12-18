import {Color, Float32BufferAttribute, PlaneGeometry, Vector3, MathUtils} from 'three';

export function seeded(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

export const street=14.5, halfRoad=3.4, grade=-.25, lotWidth=20;
export const roads=[street,street-44];
// The approach is level around the existing house. Both ends of the lane
// curve out of sight, with a higher ridge to the east.
export const bend=x=>Math.sign(x)*3.8*MathUtils.smoothstep(Math.abs(x),27,83);
export const rise=x=>(x<0?-2.5:4.1)*MathUtils.smoothstep(Math.abs(x),12,78);
export const poles=[-70,-49,-29,-9,11,31,51,71].map(x=>[x,grade+rise(x),street+bend(x)-5.36]);
export const chaiX=-20;
export const isCafe=lot=>lot.face===1 && lot.x===chaiX && lot.z>-5;
export const gateZ=lot=>lot.setback-halfRoad-2.85;
export const isParked=lot=>lot.id%3===0 && !isCafe(lot);
const rand=seeded(721);
export const lots=[];
for(const road of roads) for(const face of [1,-1]){
  for(let j=-3;j<=3;j++){
    if(road===street && face===1 && j===0) continue;
    const x=j*lotWidth+(face<0 ? 3 : 0);
    const setback=14.2+rand()*1.3;
    lots.push({x,z:road+bend(x)-face*setback,face,setback,id:lots.length});
  }
}

export function elevation(x,z) {
  const r=Math.hypot(x,z);
  return grade+rise(x)+MathUtils.smoothstep(r,86,137)*
    (10+4*Math.sin(.13*x)+6*Math.cos(.09*z)+1.2*Math.sin(.5*x+.23*z));
}

export function terrainGeometry() {
  const ground=new PlaneGeometry(300,300,240,240).rotateX(-Math.PI/2);
  const {position,uv}=ground.attributes, colors=[];
  for(let i=0;i<position.count;i++){
    const x=position.getX(i), z=position.getZ(i);
    position.setY(i,elevation(x,z));
    uv.setXY(i,x/3,-z/3);
    let light=1.12+.1*Math.cos(x*.83)+.07*Math.sin(z*1.8+x*.4);
    for(const lot of lots){
      const d=Math.max(Math.abs(x-lot.x)-6,Math.abs(z-lot.z)-4);
      if(d<2) light*=.4+.6*MathUtils.smoothstep(d,0,2);
    }
    const soil=MathUtils.smoothstep(Math.abs(x),8,15);
    colors.push(light*(1+soil*.85),light*1.17,light*.92);
  }
  ground.setAttribute('color',new Float32BufferAttribute(colors,3));
  ground.computeVertexNormals();
  return ground;
}

export function planting(){
  const random=seeded(229), pines=[], trunks=[], branches=[], clusters=[], shrubs=[];
  const item=(x,y,z,w,h,d,yaw,color)=>({x,y,z,w,h,d,yaw,color});
  const {sin,cos}=Math;
  function pine(x,z,h){
    pines.push(item(x,elevation(x,z)-.16,z,h*.8,h,h*.8,random()*6,
      new Color('#93b697').multiplyScalar(.65+random()*.55)));
  }
  function tree(x,z,h){
    const y=elevation(x,z);
    trunks.push(item(x,y,z,.034*h,h*.84,.034*h,0,'#e3d8c8'));
    const phase=random()*6;
    for(let i=0;i<19;i++){
      const a=phase+i*2.4,t=i/19,length=h*(.16+random()*.18)*(1-.64*t);
      const size=h*(.24+random()*.15);
      const direction=new Vector3(length*cos(a),h*.2,length*sin(a));
      const b=item(x,y+h*(.29+.5*t),z,.081,direction.length(),.081,0,'#614933');
      const tint=new Color(i%3?'#eeffc5':'#b1d3ae').multiplyScalar(.75+t*.67);
      clusters.push(item(x+direction.x,b.y+direction.y,z+direction.z,size,size,size,a,tint));
      b.direction=direction.normalize();
      branches.push(b);
    }
  }
  function hedge(x,z,n,dx,dz){
    for(let i=0;i<n;i++){
      const h=.94+random()*.44;
      shrubs.push(item(x+i*dx,elevation(x+i*dx,z+i*dz),z+i*dz,1.42,h,1.42,random()*6,'#c2de92'));
    }
  }
  for(let i=0;i<470;i++){
    const a=random()*6.283,r=76+random()*52,x=r*cos(a),z=r*sin(a);
    if(roads.some(road=>Math.abs(road+bend(x)-z)<7)) continue;
    pine(x,z,4+random()*6);
  }
  for(const lot of lots){
    const {x,z,face}=lot;
    const side=x+8.35*face;
    tree(side,z+face*5.8,7+random()*4);
    if(isCafe(lot)) continue;
    tree(x-8*face,z-face*4,7+random()*4);
    const wing=(lot.id%2?1:-1)*face;
    hedge(x+3*wing,z+face*6.3,5,.74*wing,0);
    hedge(x-9.7*face,z-face*4,14,0,.8*face);
  }
  for(const x of [-9.25,9.85]) hedge(x,-9.8,23,0,.78);
  hedge(-9,-10.15,26,.74,0);
  hedge(-6.9,7.6,6,.75,0);
  hedge(2.05,7.6,5,.74,0);
  tree(-8.83,-5,7.8);
  tree(8.4,-6.4,6.7);
  tree(-6.5,-9.9,8.8);
  tree(3.1,-10,7.8);
  return {trunks,branches,clusters,pines,shrubs};
}

export function parkedCar(lot) {
  const {x,z,face,id}=lot;
  return [x-face*(id%2?1:-1)*4.25,grade+rise(x)+.19,z+face*5.72];
}
