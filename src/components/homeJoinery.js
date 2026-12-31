import { BoxGeometry, CylinderGeometry, Matrix4, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STAIRCASE, STAIR_TREADS } from '../config/staircase.js';
import { STAIR_RAIL } from '../config/stairRailing.js';
import { LOFT } from '../config/loft.js';
import { BACK, EAST, WEST, FRONT, stairwell } from '../config/footprint.js';

// All trim is measured from the same surfaces as the walking rig. One
// static batch per material avoids a draw per step, screw or brass strip.
function batch() {
  const pieces=[];
  function add(shape,x,y,z) {
    const g=shape.index ? shape.toNonIndexed() : shape;
    if(g!==shape) shape.dispose();
    pieces.push(g.translate(x,y,z));
  }
  function box(x,y,z,w,h,d,bevel=0) {
    add(bevel ? new RoundedBoxGeometry(w,h,d,1,bevel) : new BoxGeometry(w,h,d),x,y,z);
  }
  function cylinder(x,y,z,r,h) {
    add(new CylinderGeometry(r,r,h,14),x,y,z);
  }
  function bar(a,b,r) {
    const from=new Vector3(...a), to=new Vector3(...b);
    const centre=from.clone().lerp(to,.5);
    const g=new CylinderGeometry(r,r,from.distanceTo(to),12);
    const rotation=new Matrix4().lookAt(to,from,new Vector3(1,0,0));
    g.rotateX(Math.PI/2).applyMatrix4(rotation);
    add(g,centre.x,centre.y,centre.z);
  }
  function finish() {
    const g=mergeGeometries(pieces);
    pieces.forEach(p=>p.dispose());
    g.computeBoundingSphere();
    return g;
  }
  return {box,cylinder,bar,finish};
}

export function stairJoinery(upper) {
  const treads=batch(),risers=batch(),brass=batch(),rail=batch();
  const steps=upper?LOFT.steps:STAIR_TREADS;
  const x=upper?LOFT.stairX:STAIRCASE.x;
  const w=upper?LOFT.stairWidth:STAIRCASE.width;
  const d=upper?LOFT.treadDepth:STAIRCASE.depth;
  const h=upper?.08:STAIRCASE.thickness;
  const side=upper?-1:1;
  const guard=[];
  for(const [i,{y,z}] of steps.entries()) {
    const lip=z+side*d/2;
    treads.box(x,y-h/2,z,w,h,d,.005);
    const below=steps[i-1]?.y ?? (upper?STAIRCASE.upper:STAIRCASE.ground);
    risers.box(x,(below+y-h)/2,lip-.01*side,w,y-h-below,.02);
    // A rounded tongue shields the top of the riser. The inset strips
    // sit flush with the walking plane, just visible at grazing angles.
    treads.box(x,y-.017,lip+.006*side,w+.003,.033,.023,.005);
    for(const gap of [.018,.035]) brass.box(x,y-.001,lip-gap*side,w-.088,.004,.007);
    brass.box(x,y-.025,lip+.018*side,w-.048,.005,.002);
    if(!upper) {
      const px=x+w/2-.027;
      const top=[px,y+STAIR_RAIL.height,z];
      if(i%2===0 || i===steps.length-1) {
        rail.cylinder(px,y+STAIR_RAIL.height/2,z,.016,STAIR_RAIL.height);
        brass.cylinder(px,y+.009,z,.045,.018);
        brass.cylinder(px,y+STAIR_RAIL.height-.049,z,.019,.039);
      }
      guard.push(top);
    }
  }
  if(!upper) {
    const end=stairwell.rear-.06;
    guard.push([guard[0][0],STAIRCASE.upper+STAIR_RAIL.height,end]);
    rail.cylinder(guard[0][0],STAIRCASE.upper+STAIR_RAIL.height/2,end,.016,STAIR_RAIL.height);
    for(let i=1;i<guard.length;i++) rail.bar(guard[i-1],guard[i],.027);
  }
  for(const [x,y,z] of STAIR_RAIL.posts) {
    if(upper!==(y>=STAIRCASE.upper)) continue;
    brass.cylinder(x,y+.008,z,.043,.016);
    brass.cylinder(x,y+STAIR_RAIL.height-.047,z,.021,.029);
  }
  const result={treads:treads.finish(),risers:risers.finish(),inlays:brass.finish()};
  if(!upper) result.rail=rail.finish();
  return result;
}

export function wallTrim() {
  const wood=batch(), reveal=batch();
  const east=EAST-.25,back=BACK+.25;
  for(const y of [.1,3]) {
    const end=y===3?3.8:FRONT;
    const rear=(east+WEST)/2, side=(end+back)/2;
    wood.box(rear,y+.054,back+.018,east-WEST,.108,.036,.004);
    wood.box(east-.018,y+.054,side,.036,.108,end-back,.004);
    reveal.box(rear,y+.112,back+.013,east-WEST,.009,.027);
    reveal.box(east-.013,y+.112,side,.027,.009,end-back);
    // Recess beneath the lip of the slab, offset from the tread opening.
    const soffit=y===3?5.698:2.698, lip=y===3?FRONT:3.8;
    const start=y===3?stairwell.divider:stairwell.east;
    wood.box((start+EAST)/2,soffit+.131,lip+.004,EAST-start,.238,.029,.006);
    reveal.box((start+EAST)/2,soffit+.023,lip+.02,EAST-start,.013,.006);
  }
  return {wood:wood.finish(),reveal:reveal.finish()};
}
