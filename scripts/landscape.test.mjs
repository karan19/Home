import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { rise, bend, elevation, grade, lots, planting, roads, halfRoad, terrainGeometry } from '../src/components/outside/streets.js';
import { moveTraffic, homeGeometry } from '../src/components/outside/residential.js';

test('the house and neighboring lots sit at street level and leave clear sidewalks',()=>{
  assert.equal(elevation(0,0),grade);
  for(const lot of lots){
    assert.equal(elevation(lot.x,lot.z),grade+rise(lot.x));
    assert.ok(Math.abs(lot.x)>15 || Math.abs(lot.z)>12);
    assert.ok(lot.setback-6.4>halfRoad+1.7);
    const home=homeGeometry(lot);
    for(const mesh of Object.values(home)){
      mesh.computeBoundingBox();
      assert.ok(mesh.boundingBox.min.y<=2);
      assert.ok(mesh.attributes.position.array.every(Number.isFinite));
      mesh.dispose();
    }
  }
});

test('terrain normals face up, including the distant hills',()=>{
  const geometry=terrainGeometry();
  const {normal}=geometry.attributes;
  for(let i=0;i<normal.count;i++) assert.ok(normal.getY(i)>0);
  geometry.dispose();
});

test('planting is stable and keeps roads and sidewalks clear',()=>{
  const {pines,trunks,branches,shrubs}=planting();
  assert.deepEqual(planting().trunks,trunks);
  assert.ok(branches.length>trunks.length);
  for(const {x,z} of [...pines,...trunks,...shrubs]){
    for(const road of roads) assert.ok(Math.abs(z-road-bend(x))>halfRoad+1.7);
  }
});

test('leaf sprays surround the trunk and have usable texture coordinates',async()=>{
  const { crownGeometry }=await import('../src/components/outside/vegetation.js');
  for(const pine of [true,false]){
    const geometry=crownGeometry(pine);
    geometry.computeBoundingBox();
    const {min,max}=geometry.boundingBox;
    assert.ok(min.x<-.15 && max.x>.15 && min.z<-.15 && max.z>.15);
    assert.ok(geometry.attributes.uv.array.every(x=>x>=0 && x<=1));
    assert.equal(geometry.attributes.normal.count,geometry.attributes.position.count);
    geometry.dispose();
  }
});

test('traffic keeps cars on opposite sides of the street',()=>{
  const traffic=new Group();
  for(let i=0;i<4;i++) traffic.add(new Group());
  for(let t=0;t<=60;t++){
    moveTraffic(traffic,[t,t]);
    for(const [i,car] of traffic.children.entries()){
      const {x,y,z}=car.position;
      assert.ok(Math.abs(x)<=80 && y===grade+.035+rise(x));
      const offset=(z-roads[0]-bend(x))*(i%2?1:-1);
      assert.ok(offset>1 && offset<halfRoad-1);
    }
  }
});

test('both pavements stay walkable along the bends and slopes',async()=>{
  const {streetSurface}=await import('../src/utils/streetWalk.js');
  for(const road of roads) for(const side of [-1,1]){
    for(let x=-73;x<=73;x+=.125){
      const z=road+bend(x)+side*(halfRoad+.85);
      assert.equal(streetSurface(x,z),grade+rise(x)+.08);
    }
  }
});
