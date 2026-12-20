import {BufferAttribute,CanvasTexture,Color,LinearFilter,MathUtils,SRGBColorSpace} from 'three';
import {shirtAt} from '../loft/foosballFinish.js';

const {smoothstep}=MathUtils;
const tones=[0.51,1.24,.86,1.02,.34,.94,1.36,.65,.45,1.15,.74,.39,1.31,.59,1.26,.90,1.06,1.2,.48,.69,.37,1];
const boots=['#ff6040','#eeff59','#f4f4f4','#222a3a','#52d7fc'];
const hair=['#201610','#49291b','#141313','#855236','#392722','#bb8856'];

// Keep the UVs and bone weights intact. Morph in bind space so the head
// retains its shape when the neck turns or the player dives.
export function personalize(skin,index,keeper){
  const geometry=skin.geometry.clone();
  const position=geometry.attributes.position;
  const colors=new BufferAttribute(new Float32Array(position.count*3),3);
  const seed=k=>Math.sin((index+1)*k);
  const jaw=seed(3.75),nose=seed(1.57),brow=seed(6.81),width=seed(4.21);
  const crop=(index*7%11)/10;
  const beard=index%4===1 ? .86 : index%4===2 ? .54 : 0;
  const tone=tones[index],tint=new Color(),shoe=new Color(boots[index%boots.length]);
  const locks=new Color(hair[(index*7+Math.floor(index/4))%hair.length]).multiplyScalar(4.7);
  for(let i=0;i<position.count;i++){
    let x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const a=Math.abs(x);
    tint.setRGB(1,1,1);
    if(y>1.48 || (y>.43&&y<.624&&a<.23) || (a>.211&&y<1.205&&(!keeper||y>.94))){
      tint.setRGB(tone,tone**1.15,tone**1.24);
    }
    if(y<.116)tint.copy(shoe);
    if(y>1.49){
      const chin=smoothstep(y,1.49,1.54)*(1-smoothstep(y,1.54,1.62));
      const front=smoothstep(z,.035,.082);
      const bridge=front*Math.exp(-((x/.021)**2)-((y-1.596)/.026)**2);
      const hairline=1.678+.014*brow+.013*seed(1.41)*Math.sin(x*40)-.07*(1-front);
      const top=smoothstep(y,hairline,hairline+.018);
      x*=1+width*.097*smoothstep(y,1.49,1.56)+jaw*.165*chin+top*.12*crop;
      z+=.015*nose*bridge+.009*brow*front*Math.exp(-(((y-1.644)/.014)**2))+.013*jaw*chin;
      y+=.013*seed(2.67)*chin+.046*top*crop*(.82+.18*Math.sin(x*104+z*80));
      if(beard && z>.012 && y<1.548+.038*smoothstep(a,.025,.078))tint.multiplyScalar(1-beard*chin);
      if(top>0)tint.lerp(locks,top);
      position.setXYZ(i,x,y,z);
    }
    colors.setXYZ(i,tint.r,tint.g,tint.b);
  }
  geometry.setAttribute('color',colors);
  skin.geometry=geometry;
  skin.material=skin.material.clone();
  skin.material.vertexColors=true;
  // The resident's reflective maps shimmer at tabletop scale.
  skin.material.metalness=0;
  skin.material.roughness=.88;
  skin.material.normalMap=skin.material.roughnessMap=skin.material.metalnessMap=null;
  const map=skin.material.map;
  if(map && map.generateMipmaps){
    map.minFilter=LinearFilter;
    map.generateMipmaps=false;
    map.needsUpdate=true;
  }
  return ()=>{geometry.dispose();skin.material.dispose()};
}

// The second texture projects onto the undeformed chest and back. Swapping
// the number after a substitution does not require reloading a model.
export function numberShirt(skin,player,shirt=shirtAt){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  skin.material.onBeforeCompile=shader=>{
    shader.uniforms.shirtNumber={value:map};
    shader.vertexShader='varying vec3 kitPosition;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nkitPosition=position;');
    shader.fragmentShader='varying vec3 kitPosition; uniform sampler2D shirtNumber;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`#include <map_fragment>
      bool front=kitPosition.z>0.;
      vec2 label=vec2(kitPosition.x*(front?1.:-1.),kitPosition.y-(front?1.144:1.161))/(front ? .178 : .304)+.5;
      if(all(greaterThan(label,vec2(0.))) && all(lessThan(label,vec2(1.)))){
        vec4 printColor=texture2D(shirtNumber,label);
        diffuseColor.rgb=mix(diffuseColor.rgb,printColor.rgb,printColor.a);
      }`);
  };
  let previous;
  function update(minute){
    const number=shirt(player,minute);
    if(number===previous)return;
    previous=number;
    ctx.clearRect(0,0,128,128);
    ctx.textAlign='center';
    ctx.font='900 128px Arial, sans-serif';
    ctx.fillStyle=player.side===1||player.keeper||shirt!==shirtAt?'#101c32':'#ffda86';
    ctx.fillText(String(number),64,110,116);
    map.needsUpdate=true;
  }
  return {update,dispose:()=>map.dispose()};
}
