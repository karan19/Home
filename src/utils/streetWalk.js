import { grade, poles, halfRoad, lots, planting, roads, rise, bend, gateZ, isCafe } from '../components/outside/streets.js';
import { OUTSIDE } from '../config/outsideCoordinates.js';

// Index fixed obstacles once at walking scale. Each cell stores the nearby
// footprints, so walking a few centimetres never scans the whole block.
const cells=new Map();
const cell=n=>Math.floor(n/4);
const key=(x,z)=>x+100*z;
function block(x,z,w,d) {
  const left=x-w/2-.2, right=x+w/2+.2, back=z-d/2-.2, front=z+d/2+.2;
  const bounds={left,right,back,front};
  for(let i=cell(left);i<=cell(right);i++) for(let j=cell(back);j<=cell(front);j++){
    const id=key(i,j);
    if(!cells.has(id)) cells.set(id,[]);
    cells.get(id).push(bounds);
  }
}

function indexStreet() {
  for(const lot of lots){
    const {x,z,face}=lot;
    if(isCafe(lot)){
      block(x,z+1,11,7);
      block(x,z+5.67,8.6,1.42);
      for(const side of [-5,5]) block(x+side,z+7,.12,.12);
    } else {
      block(x,z,14.25,9.14);
      block(x,z+face*gateZ(lot),19.65,.36);
      block(x,z+face*6.63,14.3,4.25);
    }
  }
  block(-4.895,8.23,7.7,.39);
  block(5.335,8.23,8.6,.39);
  for(const side of [-1,1]) block(-5+side*.55,8.74-side*.7,.11,.11);
  for(const [x,,z] of poles) block(x,z,.19,.19);
  block(-13,8,3,1.53);
  const {trunks,pines,shrubs}=planting();
  for(const {x,z} of [...trunks,...pines]) block(x,z,.48,.48);
  for(const {x,z} of shrubs) block(x,z,.92,.92);
  block(.3,-10.8,20,.24);
  for(const [x,z] of OUTSIDE.yard.lamps) block(x,z,.12,.12);
  const [mx,,mz]=OUTSIDE.mailbox.position;
  block(mx,mz,.3,.42);
  for(const x of [-1.05,1.05]) for(const z of [4.65,6.3]) block(x,z,.1,.1);
}

export function streetSurface(x,z) {
  if(Math.abs(x)>73 || z < -51 || z>36) return null;
  if(!cells.size) indexStreet();
  const nearby=cells.get(key(cell(x),cell(z)));
  if(nearby?.some(b=>x>b.left && x<b.right && z>b.back && z<b.front)) return null;
  const ground=grade+rise(x);
  for(const road of roads){
    const distance=Math.abs(z-road-bend(x));
    if(distance<halfRoad) return ground+.035;
    if(distance<halfRoad+1.7) return ground+.08;
  }
  if(Math.abs(x-OUTSIDE.car.position[0])<1.69 && z>=-3.2 && z<=roads[0]-halfRoad) return grade+.1;
  return ground;
}
