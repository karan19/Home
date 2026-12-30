import { Float32BufferAttribute, IcosahedronGeometry, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { moonRadius } from './spaceMap.js';
import { lunarRadiusAt } from './lunarWalk.js';

const centre=new Vector3(), east=new Vector3(), north=new Vector3(), up=new Vector3();
const at=new Vector3(), axes=new Matrix4(), scale=new Vector3(), turn=new Quaternion();

function ground(geometry,p) {
  return p.normalize().multiplyScalar(lunarRadiusAt(geometry,p));
}

// Rest prints and stones on the triangles the traveller actually walks on.
// Sample a small patch to keep the normal steady across triangle edges.
export function stamp(geometry,point,forward) {
  ground(geometry,centre.copy(point));
  east.crossVectors(centre,forward).normalize();
  north.crossVectors(east,centre).normalize();
  ground(geometry,at.copy(centre).addScaledVector(east,.095));
  east.subVectors(at,centre).normalize();
  ground(geometry,at.copy(centre).addScaledVector(north,.15));
  north.subVectors(at,centre).normalize();
  up.crossVectors(north,east).normalize();
  north.crossVectors(east,up);
  return axes.makeBasis(east,up,north).setPosition(centre.addScaledVector(up,.006));
}

// Each size has its own fracture planes. Keep the broad faces readable,
// rounding their edges and breaking up the silhouette with smaller chips.
export const stoneTypes=[
  {count:1820,local:228,detail:2,min:.129,max:.575,range:37},
  {count:3820,local:568,detail:1,min:.034,max:.138,range:25},
  {count:4930,local:1100,detail:0,min:.009,max:.042,range:14},
];

export function basaltGeometry(type) {
  const {detail}=stoneTypes[type];
  const mesh=new IcosahedronGeometry(1,detail);
  const {position,normal}=mesh.attributes;
  const p=new Vector3(), n=new Vector3(), radial=new Vector3();
  const colors=[];
  for (let i=0;i<position.count;i++) {
    p.fromBufferAttribute(position,i).normalize();
    const {x,y,z}=p;
    const erosion=.165*Math.sin(x*4.7+z*3.5+type)*Math.cos(y*5+z*2)
      +.062*Math.cos(12*x-13*y+7*z)+.044*Math.sin(16*z-17*y+11*x);
    p.multiplyScalar(1+erosion);
    p.y=Math.min(p.y,.76-.27*x+.1*z);
    p.x=Math.max(p.x,-.81+.22*z+.16*y);
    p.z=Math.min(p.z,.82-.24*y-.19*x);
    position.setXYZ(i,p.x,p.y,p.z);
    const shade=.6+.34*y+.12*erosion+.055*Math.sin(x*19+z*16);
    colors.push(shade*1.01,shade,shade*.98);
  }
  mesh.computeVertexNormals();
  for(let i=0;i<position.count;i++) {
    radial.fromBufferAttribute(position,i).normalize();
    n.fromBufferAttribute(normal,i).lerp(radial,.43).normalize();
    normal.setXYZ(i,n.x,n.y,n.z);
  }
  mesh.setAttribute('color',new Float32BufferAttribute(colors,3));
  mesh.computeBoundingSphere();
  return mesh;
}

// All batches use a reproducible catalogue. Generate it on the first low
// approach, never on a remote station visit. Stones stay put on return.
const stride=19;
export function stoneField(geometry,type) {
  let seed=19+7301*type;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const position=new Vector3(), forward=new Vector3();
  const {count,local,min,max,range}=stoneTypes[type];
  const records=new Float32Array(count*stride);
  for(let i=0;i<count;i++) {
    const angle=rand()*2*Math.PI;
    const arc=i<local ? (6.58+rand()**1.37*30)/moonRadius : Math.acos(1.996*rand()-1);
    const r=Math.sin(arc);
    position.set(r*Math.cos(angle),r*Math.sin(angle),Math.cos(arc));
    const variation=.56+.44*MathUtils.smoothstep(arc*moonRadius,8,18);
    const size=(min+(max-min)*rand()**2.85)*variation;
    forward.set(-Math.sin(angle),Math.cos(angle),0);
    forward.applyQuaternion(turn.setFromAxisAngle(position,2*Math.PI*rand()));
    const m=stamp(geometry,position,forward);
    m.scale(scale.set(size,size*(.32+.6*rand()),size*(.58+.85*rand())));
    const offset=i*stride;
    m.toArray(records,offset);
    const tint=.16+rand()*.29;
    records[offset+16]=tint;
    records[offset+17]=tint*(.94+.08*rand());
    records[offset+18]=tint*(.92+.13*rand());
  }
  return {range,records};
}

// Stream only a neighbourhood around the observer to the GPU. The
// far-side stones otherwise cost just as much in both the depth and colour
// passes. Ease the outermost stones into the dust as the astronaut moves.
export function nearbyStones(field,observer,matrices,colors) {
  const {range,records}=field;
  const outer=range*range;
  let count=0;
  for(let i=0;i<records.length;i+=stride) {
    const dx=records[i+12]-observer.x, dy=records[i+13]-observer.y, dz=records[i+14]-observer.z;
    const d2=dx*dx+dy*dy+dz*dz;
    if (d2>=outer) continue;
    const k=1-MathUtils.smoothstep(d2,outer*.55,outer);
    if(k<.025) continue;
    const offset=count*16;
    for(let j=0;j<12;j++) matrices[offset+j]=k*records[i+j];
    for(let j=12;j<16;j++) matrices[offset+j]=records[i+j];
    for(let j=0;j<3;j++) colors[count*3+j]=records[i+16+j];
    count++;
  }
  return count;
}
