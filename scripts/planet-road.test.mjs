import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, Raycaster, Vector3 } from 'three';
import { streetCrossings as crossings } from '../src/street/addresses.js';
import { road } from '../src/street/plan.js';
import { parkingLines, streetVehicles } from '../src/street/parkedCars.js';
import { lapLength, midX, midZ, radius, streetFrame } from '../src/street/planet.js';
import { planetRoadGeometry } from '../src/street/planetRoad.js';

const {asphalt,concrete,paint} = planetRoadGeometry();
const surface = new Mesh(asphalt), walks = new Mesh(concrete), markings = new Mesh(paint);
function height(mesh, at, z) {
  const frame=streetFrame(at,z);
  const down=new Vector3(0,-1,0).transformDirection(frame);
  const ray=new Raycaster(new Vector3(0,1,0).applyMatrix4(frame),down,0,2);
  const hit = ray.intersectObject(mesh,false)[0];
  assert.ok(hit, `missing surface at ${at}, ${z}`);
  return 1-hit.distance;
}
const close = (a,b,eps=1e-5) => assert.ok(Math.abs(a-b)<eps, `${a} vs ${b}`);

// A chord can dip below the sphere in both directions. Bound the error
// from the longest segments along the road and across each paving course.
const chordError=width=>(.75**2+width**2)/(8*radius)+.00002;

test('road and both sidewalks face outward and meet across the back of the planet',()=>{
  for (const at of [-lapLength/2+.015,-60,-25,-23,-19,0,19,23,25,60,lapLength/2-.015]) {
    const x = midX+at;
    close(height(surface,x,midZ),-.105,.0015);
    for (const side of [-1,1]) for (const dz of [3.55,4.85,5.98]) {
      close(height(walks,x,midZ+side*dz),0,chordError(1.11));
    }
  }
  for (const geometry of [asphalt,concrete]) {
    const {position,uv,normal,color} = geometry.attributes;
    const first = [], last = [];
    for (let i=0; i<position.count; i++) {
      if (position.getY(i)>-1 || position.getX(i)!==midX) continue;
      const seam = uv.getX(i)===0 ? first : last;
      assert.ok(Number.isInteger(uv.getX(i)));
      seam.push(...[position,normal,color].flatMap(a=>[a.getX(i),a.getY(i),a.getZ(i)]),uv.getY(i));
    }
    assert.ok(first.length>0);
    assert.deepEqual(first,last);
  }
  assert.ok((asphalt.index.count+concrete.index.count+paint.index.count)/3 < 38000);
});

test('the crossings are level with both curbs and keep nine zebra bars each',()=>{
  for (const x of crossings) {
    for (const side of [-1,1]) {
      close(height(walks,x,midZ+side*3.51),0);
      close(height(surface,x+side*1.5,midZ),0);
      close(height(surface,x+side*1.855,midZ),-.0525);
      close(height(surface,x+side*2.21,midZ),-.105);
    }
    for (let i=0; i<9; i++) {
      const z = road.near+.5+i*.75;
      close(height(surface,x,z),0);
      close(height(markings,x,z),.0155);
    }
  }
});

test('parking marks track the existing vehicles, including bays on the bends',()=>{
  parkingLines((x,y,z,w,h,d)=>{
    close(height(surface,x,z),-.105,chordError(.75));
    close(height(markings,x,z),y+h/2,.0015);
  },streetVehicles);
});
