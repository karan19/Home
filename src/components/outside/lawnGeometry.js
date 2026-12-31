import { BoxGeometry, BufferGeometry, Float32BufferAttribute, MathUtils, PlaneGeometry } from 'three';
import { FRONT } from '../../config/footprint.js';
import { OUTSIDE } from '../../config/outsideCoordinates.js';

export const steppingStones = [4.96,5.55,6.14,6.73,7.32].map((z,i)=>[i%2 ? .025 : -.025,z]);
const gardenEnd = OUTSIDE.yard.position[2]+OUTSIDE.yard.size[2]/2;

// World-space UVs keep the area outside the house and the shorter garden lawn
// in register. The blade texture supplies fine detail, the vertex colours carry
// the softer mowing passes and changes of grass colour over several metres.
export function lawnGeometry(x,z,width,depth,thickness=0,night=false) {
  const spacing = thickness ? .26 : 1;
  const cols = Math.ceil(width/spacing), rows = Math.ceil(depth/spacing);
  const lawn = thickness ? new BoxGeometry(width,thickness,depth,cols,1,rows)
    : new PlaneGeometry(width,depth,cols,rows).rotateX(-Math.PI/2);
  const { position,uv,normal } = lawn.attributes;
  const colors = [];
  for (let i=0; i<position.count; i++) {
    const px = x+position.getX(i), pz = z+position.getZ(i);
    const u=px*.93+pz*.37, v=pz*.93-px*.37;
    uv.setXY(i,u/5.6,-v/5.6);
    const dry = .5+.25*Math.sin(.71*u+.9*Math.sin(1.3*v))+.25*Math.sin(1.7*v-.32*u);
    const pass = Math.tanh(3*Math.sin(px*1.57+.08*Math.sin(pz*.52)));
    const shade = 1+.06*pass+.08*Math.sin(u*3.8+v)*Math.cos(v*2.1)+.095*Math.cos(px*.32+pz*.59);
    let light = normal.getY(i) > .5 ? shade : .43;
    if (thickness && pz>FRONT-.2) {
      // Contact shade along the edges of the stones and under the porch.
      for (const [cx,cz] of steppingStones) {
        const d = Math.max(Math.abs(px-cx)-.56,Math.abs(pz-cz)-.25,0);
        light *= 1-.45*Math.exp(-d*12);
      }
      light *= 1-.28*Math.exp(-Math.abs(pz-FRONT)*3);
    }
    // Bake the four short lanterns into the garden's mowing grid. Keep
    // the path bollards independent and leave the outer terrain alone.
    let warm=0;
    if (night && thickness && normal.getY(i)>.5) {
      for (const [lx,lz] of OUTSIDE.yard.lamps) {
        const d2=(lx-px)**2+(lz-pz)**2;
        warm+=Math.max(0,1-d2/12)**3;
      }
      // Blend back into the shared meadow before the lawn mesh ends.
      const edge=Math.min(width/2-Math.abs(px-x),depth/2-Math.abs(pz-z));
      warm*=MathUtils.smoothstep(edge,0,1);
    }
    colors.push((.31+.31*dry)*light*(1+4.4*warm),(.74+.085*dry)*light*(1+1.48*warm),
      (.34+.075*dry)*light*(1+.21*warm));
  }
  lawn.setAttribute('color',new Float32BufferAttribute(colors,3));
  return lawn;
}

// The follow camera passes close to the garden edging. Give these tufts
// real silhouettes, with a single static mesh for the entire front walk.
export function pathGrass() {
  const positions=[], colors=[];
  let seed=651;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  function tuft(x,z) {
    if (z<FRONT+.36 || z>gardenEnd-.01 ||
        steppingStones.some(([cx,cz])=>Math.abs(x-cx)<.56 && Math.abs(z-cz)<.25)) return;
    const height=.031+.043*random(), dry=random();
    for(let j=0; j<6; j++) {
      const a=j*2.4+random(), dx=Math.cos(a), dz=Math.sin(a);
      const bx=x+dx*.015, bz=z+dz*.015, w=.003+.004*random();
      const h=height*(.55+random()*.54), reach=h*(.25+.62*random());
      positions.push(bx-w*dz,-.004,bz+w*dx, bx+w*dz,-.004,bz-w*dx, bx+reach*dx,h,bz+reach*dz);
      colors.push(.045,.09,.014, .06,.11,.022, .18+.19*dry,.38+.12*random(),.08+.04*dry);
    }
  }
  for (const [x,z] of steppingStones) for (const side of [-1,1]) {
    for(let i=0; i<48; i++) tuft(x+(random()-.5)*1.16,z+side*(.25+random()*.07));
    for(let i=0; i<25; i++) tuft(x+side*(.56+random()*.08),z+(random()-.5)*.56);
  }
  for(let i=0; i<525; i++) tuft(random()*9-4.5,gardenEnd-random()*.09);
  for(let i=0; i<1200; i++) tuft(random()*9-4.5,FRONT+random()*(gardenEnd-FRONT));
  const mesh = new BufferGeometry();
  mesh.setAttribute('position',new Float32BufferAttribute(positions,3));
  mesh.setAttribute('color',new Float32BufferAttribute(colors,3));
  mesh.computeVertexNormals();
  return mesh;
}
