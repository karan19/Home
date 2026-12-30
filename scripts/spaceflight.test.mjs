import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BoxGeometry, Float32BufferAttribute, Matrix4, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { constellations, lightYears, nearestStar, obscured } from '../src/street/starPick.js';
import { equatorialDirection, seattleSky } from '../src/street/seattleSky.js';
import { advanceFreeWalk, freeWalk } from '../src/street/freeWalk.js';
import { lapLength, midX, midZ, radius, streetFrame } from '../src/street/planet.js';
import { pavementY } from '../src/street/plan.js';
import { island, landAt, nearbyPort, onFootpath, waterLabel } from '../src/street/waterfront.js';
import { padSite } from '../src/street/islandLayout.js';
import { homeCenter, homeRadius } from '../src/street/spaceMap.js';
import { createFlight, flightBase, flightCamera, flightDuration, nearShuttle, pad, sampleFlight } from '../src/street/shuttleFlight.js';
import { kestrelGeometry } from '../src/street/spaceplaneGeometry.js';

const catalog=file=>JSON.parse(readFileSync(new URL('../public/'+file+'.json',import.meta.url),'utf8'));
const stars=catalog('bright-stars'), details=catalog('star-details');
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);

test('each rendered star has an ID, constellation and explicit missing values',()=>{
  assert.equal(details.length,stars.length);
  assert.equal(new Set(details.map(d=>d[1])).size,stars.length);
  for (const [name,id,code,pc,type] of details) {
    assert.ok(name && id && constellations[code]);
    assert.ok(pc===null || (Number.isFinite(pc) && pc>0 && pc<100000));
    assert.equal(typeof type,'string');
  }
  assert.equal(lightYears(null),'Unknown');
  assert.equal(details[0][0],'Sirius');
  assert.equal(lightYears(details[0][3]),'8.6 ly');
});

function observation() {
  const sky=seattleSky(new Date('2026-01-03T08:00Z'));
  const uniforms={stars:{value:sky.stars},ground:{value:1},starlight:{value:1}};
  for (const body of ['moon','sun']) {
    uniforms[body]={value:sky[body].direction};
    uniforms[body+'Radius']={value:sky[body].radius};
  }
  const attributes={
    position:new Float32BufferAttribute(stars.flatMap(([ra,dec])=>equatorialDirection(ra,dec).toArray()),3),
    magnitude:new Float32BufferAttribute(stars.map(row=>row[2]),1),
  };
  const camera=new PerspectiveCamera(56,1.5,.1,310);
  const world=streetFrame(34,12);
  const direction=sky.polaris.direction.clone().transformDirection(world);
  camera.position.set(4,-2,12);
  camera.lookAt(camera.position.clone().add(direction));
  camera.setViewOffset(1200,800,0,25,1200,800);
  camera.updateMatrixWorld();
  const pick=(x=600,y=375)=>nearestStar(attributes,uniforms,world,camera,{width:1200,height:800},x,y,8);
  return {sky,camera,pick,uniforms,direction};
}

test('the visible dot maps to Polaris despite camera offset and globe rotation',()=>{
  const {sky,pick,camera,direction}=observation();
  const hit=pick(604,374);
  assert.equal(details[hit.index][0],'Polaris');
  assert.equal(details[hit.index][1],'HIP 11767');
  near(hit.alt,sky.polaris.altitude,.001);
  near(hit.az,sky.polaris.azimuth,.001);
  const box=new Mesh(new BoxGeometry(3,3,3));
  box.position.copy(camera.position).addScaledVector(direction,4);
  box.updateMatrixWorld();
  assert.ok(obscured(hit,camera,box));
  box.visible=false;
  assert.ok(!obscured(hit,camera,box));
  box.visible=true;
  box.material.depthWrite=false;
  assert.ok(!obscured(hit,camera,box));
});

test('daylight and the lunar disc prevent selecting invisible stars',()=>{
  const {sky,uniforms,pick}=observation();
  uniforms.starlight.value=0;
  assert.equal(pick(),undefined);
  uniforms.starlight.value=1;
  uniforms.moon.value=sky.polaris.direction;
  assert.equal(pick(),undefined);
});

test('the island pier leads to the shuttle, and the old marina spur is gone on every lap',()=>{
  for (const start of [0,lapLength,-lapLength]) {
    const run=landAt(freeWalk(start),island);
    function walk(key,metres) {
      run.keys.add(key);
      for(let i=0;i<Math.round(metres/.055);i++) advanceFreeWalk(run,1/30);
      run.keys.clear();
    }
    assert.ok(!nearShuttle(run));
    assert.ok(!onFootpath(start+4,38));
    assert.ok(!onFootpath(start+17,38));
    walk('w',padSite.z-island.berthZ);
    near(run.z,pad.z,.05);
    walk('a',4);
    assert.ok(nearShuttle(run));
    near(run.elevation,pad.y);
    assert.match(waterLabel(run),/Launch pad/);
    assert.ok(run.distance-start<pad.x-4.9);
    assert.ok(!onFootpath(start+pad.x,pad.z));
    assert.equal(createFlight(run).previous,run);
    walk('d',run.distance-start-island.x-.45);
    walk('s',padSite.z-island.berthZ);
    assert.equal(nearbyPort(run),island);
    assert.ok(!nearShuttle(run));
  }
});

test('grounded shuttle shares the island plane and the flight axis points away from the globe',()=>{
  const f=createFlight();
  const islandFrame=new Matrix4().makeTranslation(0,pavementY,0).multiply(streetFrame(island.x,island.z));
  const site=new Vector3(padSite.x,padSite.y,padSite.z).applyMatrix4(islandFrame);
  const base=flightBase(f,new Matrix4());
  near(site.distanceTo(new Vector3().setFromMatrixPosition(base)),0);
  near(new Vector3().setFromMatrixColumn(base,1).dot(new Vector3().setFromMatrixColumn(islandFrame,1)),1);
  sampleFlight(f,12);
  const center=new Vector3(midX,pavementY-radius,midZ);
  near(homeCenter.clone().applyMatrix4(flightBase(f,base)).distanceTo(center),0);
});

test('Kestrel launches vertically, orbits once, and sets all three feet back on its pad',()=>{
  const f=createFlight();
  const base=new Matrix4();
  const camera=new PerspectiveCamera(48,1,.12,310);
  const landed=f.pose.clone();
  let previous,angle=0;
  for(let frame=0;frame<=flightDuration*20;frame++) {
    sampleFlight(f,frame/20);
    flightBase(f,base);
    const origin=new Vector3().setFromMatrixPosition(f.pose).sub(homeCenter);
    near(origin.length(),homeRadius+f.altitude);
    if (previous) angle+=previous.angleTo(origin);
    previous=origin;
    if (f.phase==='In orbit') {
      assert.equal(f.gear,0);
      assert.ok(f.power>0);
      near(f.altitude,43);
    }
    if (f.altitude<3) {
      near(origin.z,0);
      assert.equal(f.gear,1);
    }
    for(const aspect of [.45,1,1.8]) {
      flightCamera(f,camera,aspect);
      const target=new Vector3(0,1.62,0).applyMatrix4(f.frame).applyMatrix4(base).project(camera);
      near(target.x,0);
      near(target.y,0);
      assert.ok(target.z>0 && target.z<1);
    }
  }
  near(angle,2*Math.PI,.00001);
  assert.equal(f.phase,'Landed');
  assert.equal(f.gear,1);
  assert.equal(f.power+f.lift,0);
  f.pose.elements.forEach((v,i)=>near(v,landed.elements[i]));
  const {legs}=kestrelGeometry();
  assert.equal(legs.length,3);
  for (const {geometry,position} of legs) {
    geometry.computeBoundingBox();
    near(geometry.boundingBox.min.y+position[1],0);
  }
});
