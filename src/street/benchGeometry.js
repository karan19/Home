import { CatmullRomCurve3, Color, CylinderGeometry, Float32BufferAttribute, TubeGeometry, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { benchFrameX, benchFootZ } from './streetFurniture.js';

// One reusable seat, facing +Z. The boards follow a shallow seat pan and
// reclined back. Small radii catch the grazing light from the street lamps.
export function benchGeometry() {
  const pieces=[];
  const iron='#323b39',brass='#a18d67';
  const oak=['#906245','#8a5537','#926044','#855339','#8a5b3d'];
  function add(shape,tint) {
    const piece=shape.index?shape.toNonIndexed():shape;
    const color=new Color(tint), n=piece.attributes.position.count;
    const values=new Float32Array(n*3);
    for(let i=0;i<n;i++) color.toArray(values,i*3);
    piece.setAttribute('color',new Float32BufferAttribute(values,3));
    pieces.push(piece);
    if(piece!==shape) shape.dispose();
  }
  function beam(x,y,z,w,h,d,r,tint,tilt=0) {
    add(new RoundedBoxGeometry(w,h,d,1,r).rotateX(tilt).translate(x,y,z),tint);
  }
  function fixing(x,y,z,tilt=0,r=.0095) {
    add(new CylinderGeometry(r*.81,r,.005,8).rotateX(tilt).translate(x,y,z),brass);
  }
  function curved(x,points,r,n=12) {
    const path=new CatmullRomCurve3(points.map(([z,y])=>new Vector3(x,y,z)));
    add(new TubeGeometry(path,n,r,8,false),iron);
  }
  for(let i=0;i<5;i++) {
    const z=.043+(i-2)*.1,y=.448+.0055*(i-1.3)**2;
    const tilt=-.11*(i-1.3);
    beam(0,y,z,1.932,.043,.09,.006,oak[i],tilt);
    for(const x of [-benchFrameX,benchFrameX]) fixing(x,y+.022*Math.cos(tilt),z+.022*Math.sin(tilt),tilt);
  }
  for(let i=0;i<4;i++) {
    const y=.572+i*.104,z=-.187-i*.022;
    beam(0,y,z,1.932,.094,.042,.006,oak[4-i],-.207);
    for(const x of [-benchFrameX,benchFrameX]) fixing(x,y+.0046,z+.0211,Math.PI/2-.207);
  }
  for(const x of [-benchFrameX,benchFrameX]) {
    for(const s of [-1,1]) {
      const z=s*benchFootZ;
      beam(x,.011,z,.129,.029,.108,.005,iron);
      for(const k of [-1,1]) fixing(x+k*.044,.026,z,0,.011);
    }
    curved(x,[[-benchFootZ,.018],[-.168,.206],[-.156,.406],[-.214,.529],[-.286,.92]],.029,15);
    curved(x,[[benchFootZ,.018],[.164,.273],[.19,.427],[.224,.571],[.185,.656],[.053,.682],[-.233,.69]],.023,19);
    curved(x,[[-.213,.441],[-.074,.419],[.063,.408],[.17,.412],[.277,.444]],.025);
    curved(x,[[-.168,.251],[-.114,.335],[.002,.364],[.112,.337],[.167,.251]],.0155,10);
    beam(x,.705,-.011,.068,.028,.339,.013,'#774a34',.031);
    beam(x,.92,-.285,.066,.014,.066,.006,iron,-.207);
  }
  add(new CylinderGeometry(.017,.017,benchFrameX*2,8).rotateZ(Math.PI*.5).translate(0,.36,0),iron);
  const result=mergeGeometries(pieces);
  for(const g of pieces) g.dispose();
  result.computeBoundingBox();
  return result;
}
