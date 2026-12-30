import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { equatorialDirection, seattleClock, seattleInstant, skyDirection, skyView } from '../src/street/seattleSky.js';
import { initialSettings, streetTime } from '../src/street/streetSettings.js';
import { freeWalk, advanceFreeWalk } from '../src/street/freeWalk.js';
import { leaveSkyView } from '../src/street/streetScale.js';

const near=(x,y,eps=.01)=>assert.ok(Math.abs(x-y)<eps,x+' vs '+y);

test('Seattle wall clock is independent of the device zone, including gaps and repeats',()=>{
  assert.deepEqual(seattleClock(new Date('2026-01-01T07:59Z')),{date:'2025-12-31',time:'23:59',zone:'PST'});
  for (const [day,time,utc] of [
    ['2026-03-08','01:59','09:59'],['2026-03-08','02:30','10:30'],['2026-03-08','03:01','10:01'],
    ['2026-11-01','01:30','08:30'],['2026-11-01','02:30','10:30'],
  ]) assert.equal(seattleInstant(day,time).toISOString(),day+'T'+utc+':00.000Z');
  for (const utc of ['08:30','09:30']) {
    const instant=new Date('2026-11-01T'+utc+'Z');
    assert.equal(streetTime('real',instant).local.time,'01:30');
  }
  for (const date of ['2026-02-29','1000-01-02','2026-06-42','not-a-date'])
    assert.equal(initialSettings(new URLSearchParams('time=12:30&date='+date)).date,null);
  assert.equal(initialSettings(new URLSearchParams('time=04:35&date=2028-02-29')).date,'2028-02-29');
});

// NASA/JPL Horizons observer quantity 4, geodetic -122.3321,47.6062,0,
// APPARENT=REFRACTED, IDs 10 and 301. https://ssd-api.jpl.nasa.gov/doc/horizons.html
test('apparent Sun and Moon bearings and elevations match Seattle Horizons observations',()=>{
  for (const [utc,name,az,alt] of [
    ['2026-03-20T18:00Z','sun',137.379413,33.975437],
    ['2026-03-20T18:00Z','moon',110.198358,32.379055],
    ['2026-06-21T23:00Z','sun',249.213106,48.784415],
    ['2026-06-21T23:00Z','moon',126.028453,24.168777],
    ['2026-06-21T20:00Z','sun',173.730040,65.734090],
    ['2026-12-21T20:00Z','sun',178.166600,18.982067],
    ['2026-01-03T08:00Z','moon',173.412214,69.187226],
    ['2026-12-24T08:00Z','moon',163.550087,68.299360],
  ]) {
    const body=streetTime('real',new Date(utc))[name];
    near(body.azimuth,az);
    near(body.altitude,alt);
    near(body.direction.length(),1,1e-8);
    assert.ok(body.radius>.004 && body.radius<.0052);
    const {yaw,pitch}=skyView(body);
    const view=new Vector3(Math.cos(yaw),-Math.tan(pitch),Math.sin(yaw)).normalize();
    near(view.distanceTo(body.direction),0,1e-8);
  }
});

test('the shadow light points at the visible body and goes dark on moonless nights',()=>{
  const full=streetTime('00:00',undefined,'2026-01-03');
  const dark=streetTime('00:00',undefined,'2026-01-19');
  const noon=streetTime('12:00',undefined,'2026-06-21');
  assert.ok(full.moon.fraction>.99 && full.intensity>.6);
  // The central ray should see the near side, with a small libration.
  const center=full.moon.direction.clone().negate().applyMatrix3(full.moon.frame);
  near(center.length(),1,1e-7);
  near(Math.asin(center.z)*180/Math.PI,-5.6,1);
  near(Math.atan2(center.y,center.x)*180/Math.PI,3.1,1);
  assert.ok(dark.moon.fraction<.02 && dark.moon.altitude<0);
  near(dark.intensity,0);
  for (const sky of [full,noon]) {
    const source=sky.night?sky.moon:sky.sun;
    const direction=new Vector3(...sky.position).sub(new Vector3(8,0,11)).normalize();
    near(source.direction.distanceTo(direction),0,1e-9);
  }
  assert.ok(noon.ambient>dark.ambient);
  assert.ok(skyDirection(90,0).x>.999);
  assert.ok(skyDirection(0,0).z<-.999);
});

test('the catalog rotates about the north celestial pole as Earth turns',()=>{
  const stars=JSON.parse(readFileSync(new URL('../public/bright-stars.json',import.meta.url)));
  assert.ok(stars.length>5000 && stars.every(s=>s.length===4 && s.every(Number.isFinite)));
  const pole=stars.find(([,dec])=>dec>89.26);
  const sirius=stars[0];
  const start=streetTime('real',new Date('2026-01-01T08:00Z'));
  const later=streetTime('real',new Date('2026-01-01T14:00Z'));
  for (const sky of [start,later]) {
    const v=equatorialDirection(...pole).applyMatrix3(sky.stars);
    near(v.distanceTo(sky.polaris.direction),0,1e-6);
    near(sky.polaris.altitude,47.6062,1);
    near(Math.min(sky.polaris.azimuth,360-sky.polaris.azimuth),0,1.5);
    near(sky.stars.determinant(),1,1e-7);
  }
  const star=equatorialDirection(...sirius);
  assert.ok(star.clone().applyMatrix3(start.stars).y>.4);
  assert.ok(star.clone().applyMatrix3(later.stars).y<0);
});

test('returning from sky view restores the previous walking direction before movement',()=>{
  const run=freeWalk();
  const {pitch,yaw,boom}=run;
  Object.assign(run,{beforeSky:{pitch,yaw,boom},skyTarget:'moon',skyZoom:3,pitch:-1,yaw:1.7});
  run.keys.add('w');
  advanceFreeWalk(run,.05);
  assert.ok(run.distance>0);
  assert.equal(run.yaw,yaw);
  assert.equal(run.pitch,pitch);
  assert.equal(run.skyZoom,1);
  leaveSkyView(run);
  assert.equal(run.skyTarget,null);
});
