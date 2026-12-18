import test from 'node:test';
import assert from 'node:assert/strict';
import {aspenStops,aspenSurface,homes,paths,height} from '../src/utils/aspen.js';
import {architecture,land,mountain} from '../src/components/outside/aspenGeometry.js';

test('West Bleeker is located at the mapped North 4th intersection',()=>{
  assert.ok(paths.length>=140 && homes.length>=315);
  for(const street of ['W BLEEKER ST','N 4TH ST']){
    assert.ok(paths.some(([name,line])=>name===street&&line.some(([x,z])=>Math.hypot(x-53.22,z-14.98)<.1)));
  }
});
test('Aspen landmarks and the walk from home are clear',()=>{
  for(const s of aspenStops) assert.equal(aspenSurface(s.x,s.z),s.y);
  for(let z=4;z<=15;z+=.1)assert.equal(aspenSurface(0,z),height(0,z));
  for(let x=-53;x<=53;x+=.1)assert.equal(aspenSurface(x,15),height(x,15));
  assert.equal(aspenSurface(225,12),null);
  assert.equal(aspenSurface(19,-10),null);
});
test('Aspen buildings, grade and mountain profiles have finite vertices',()=>{
  for(const geo of [...architecture(),land(),mountain(0),mountain(1)]){
    assert.ok(geo.attributes.position.array.every(Number.isFinite));
    geo.dispose();
  }
});

test('survey profiles cover the mapped outlines and reject unsupported fits',async()=>{
  const {default:fits}=await import('../src/config/aspenRoofs.json',{with:{type:'json'}});
  assert.equal(Object.keys(fits).length,266);
  for(const [id,[outer]] of homes){
    if(!fits[id])continue;
    const {section,axis,returns,support}=fits[id];
    assert.ok(support>=18 && support/returns>=.36);
    const coords=outer.map(p=>p[axis]);
    assert.equal(section[0][0],Math.min(...coords));
    assert.equal(section.at(-1)[0],Math.max(...coords));
    assert.ok(section.every(([x,y],i)=>y>2 && (!i||x>section[i-1][0])));
  }
  assert.deepEqual(fits[10644].section.map(p=>p[1]),[3.55,3.55]);
});
