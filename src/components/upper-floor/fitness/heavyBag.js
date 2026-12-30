import {
  BoxGeometry, Color, CylinderGeometry, Float32BufferAttribute, LatheGeometry,
  TorusGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Two material batches preserve a soft shell and polished hardware even
// when animated. All heights here are relative to the suspension eye.
export function heavyBag({chain,bag,materials}) {
  const leather=[], hardware=[];
  const center=bag.positionY-chain.positionY-chain.height/2;
  const radius=bag.radius, half=bag.length/2;
  const black='#241e1c',binding='#4d2720',thread='#c08c64',steel='#9fa8ac';
  function add(list,g,color,position=[0,0,0]) {
    const count=g.attributes.position.count;
    const data=new Float32Array(count*3),tone=new Color(color);
    for(let i=0;i<count;i++) tone.toArray(data,i*3);
    g.setAttribute('color',new Float32BufferAttribute(data,3));
    list.push(g.translate(...position));
  }
  function finish(parts) {
    const g=mergeGeometries(parts);
    parts.forEach(part=>part.dispose());
    g.computeBoundingSphere();
    return g;
  }
  function lathe(profile,tone) {
    const g=new LatheGeometry(profile.map(([r,y])=>new Vector2(r,y)),bag.radialSegments);
    add(leather,g,tone,[0,center,0]);
  }
  // The fill bears against the leather at the two welt seams.
  lathe([[radius-.006,-half],[radius+.002,-half+.029],[radius,-half+.066],
    [radius+.002,-.21],[radius-.001,0],[radius+.002,.26],
    [radius,half-.072],[radius+.002,half-.023],[radius-.006,half]],materials.bag.color);
  for(const sign of [-1,1]) {
    const profile=[[radius+.002,half-.037],[radius+.005,half-.028],
      [radius+.004,half+.024],[radius-.007,half+.048],[radius-.043,half+.062],[0,half+.062]]
      .map(([r,y])=>[r,sign*y]);
    lathe(sign<0?profile.reverse():profile,black);
    for(const [dy,r,tone] of [[-.039,.004,binding],[-.051,.0013,thread],[.019,.003,binding]]) {
      add(leather,new TorusGeometry(radius+.003,r,5,bag.radialSegments).rotateX(Math.PI/2),tone,
        [0,center+sign*(half+dy),0]);
    }
  }
  function radial(a,y,r,x=0) {
    return new Vector3(x,y,r).applyAxisAngle(new Vector3(0,1,0),a);
  }
  function tab(a,y,r,w,h,d,color,x=0,tilt=0) {
    const g=new BoxGeometry(w,h,d).rotateX(tilt).rotateY(a);
    add(leather,g,color,radial(a,y,r,x).toArray());
  }
  const top=center+half, clasp=-chain.height*.59;
  for(let i=0;i<4;i++) {
    const a=Math.PI*(.25+i/2);
    const inset=radius-.023, rise=clasp-top-.015;
    // Sewn webbing runs up the sides and through the steel swivel.
    tab(a,top-.082,radius+.006,.051,.203,.012,black);
    tab(a,(clasp+top+.015)/2,radius+.006-inset/2,.051,Math.hypot(rise,inset)+.008,
      .01,black,0,-Math.atan2(inset,rise));
    for(const side of [-1,1]) tab(a,top-.086,radius+.012,.0018,.179,.0015,thread,side*.019);
    for(const dy of [-.058,-.152]) {
      const g=new CylinderGeometry(.007,.007,.009,10).rotateX(Math.PI/2).rotateY(a);
      add(hardware,g,'#c49357',radial(a,top+dy,radius+.013).toArray());
    }
    // Recessed join between the four large leather panels.
    tab(a,center-.065,radius+.001,.007,bag.length-.22,.003,binding);
  }
  // Woven makers' patches, on opposite sides of the shell.
  for(const a of [0,Math.PI]) {
    const y=top-.198;
    tab(a,y,radius+.001,.113,.123,.008,binding);
    tab(a,y,radius+.005,.102,.112,.004,black);
    for(const offset of [-.043,.043]) tab(a,y+offset,radius+.008,.079,.003,.002,thread);
    const letters=[[-.023,0,.008,.054],[.017,.024,.03,.007],[.017,0,.03,.007],
      [.005,.012,.007,.03],[.029,0,.007,.053],[.017,-.024,.03,.007]];
    for(const [x,dy,w,h] of letters) tab(a,y+dy,radius+.008,w,h,.002,'#e7c99b',x);
  }
  for(let i=0;i<11;i++) {
    const g=new TorusGeometry(.017,.0042,6,14).scale(1,1.46,1).rotateY(i%2*Math.PI/2);
    add(hardware,g,steel,[0,-.031+i*(clasp+.053)/10,0]);
  }
  add(hardware,new TorusGeometry(.033,.007,8,18),steel,[0,clasp,0]);
  add(hardware,new CylinderGeometry(.024,.033,.033,16),'#5a5b57',[0,clasp-.009,0]);
  return {shell:finish(leather),metal:finish(hardware)};
}
