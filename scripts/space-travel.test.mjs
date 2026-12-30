import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { createFlight, flightBase, flightCamera } from '../src/street/shuttleFlight.js';
import { advanceFlight, clearance, orbitMoon, pauseFlight, pilotInput, resumeFlight,
  returnToPad, takeOver } from '../src/street/pilotFlight.js';
import { arrive, cycleTarget, observe, setCourse, transferMotion } from '../src/street/spaceFlight.js';
import { flightLabel, modelRange } from '../src/street/missionScale.js';
import { approachPoint, canDock, deckEye, dock, homeCenter, homeRadius,
  landingSite, lunarGate, moon, moonRadius, nearSide, station, stationClearance } from '../src/street/spaceMap.js';

const near=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,a+' vs '+b);
const position=f=>new Vector3().setFromMatrixPosition(f.pose);
function run(f,time,key) {
  if (key) pilotInput(f,key,true);
  for (let i=0;i<Math.round(60*time);i++) advanceFlight(f,1/60);
  if (key) pilotInput(f,key,false);
}
function fly(f,destination,rate=1) {
  const start=f.pose.clone();
  setCourse(f,destination);
  assert.ok(f.pose.equals(start));
  f.rate=rate;
  let last=position(f);
  for (let i=0;f.playing && i<60*80;i++) {
    advanceFlight(f,1/60);
    const p=position(f);
    assert.ok(last.distanceTo(p)<1.5*rate,'continuous position through '+f.phase);
    near(f.pose.determinant(),1);
    if (!['Landing','Ascent','Landed','Touchdown'].includes(f.phase)) {
      assert.ok(p.distanceTo(homeCenter)>=homeRadius+clearance-.002,'Home clearance');
      assert.ok(p.distanceTo(moon)>=moonRadius+10-.002,'lunar clearance');
    }
    if (!['Undocking','Docking','Docked · Meridian'].includes(f.phase))
      assert.ok(p.distanceTo(station)>=stationClearance-.002,'station clearance');
    last=p;
  }
  assert.equal(f.playing,false);
  assert.equal(f.route,null);
}

test('integrated departure and braking pulses leave the shuttle coasting at constant velocity',()=>{
  const h=.00001;
  near(transferMotion(0).distance,0);
  near(transferMotion(1).distance,1);
  near(transferMotion(0).speed+transferMotion(1).speed,0);
  for(let i=1;i<200;i++) {
    const t=i/200;
    const before=transferMotion(t-h), next=transferMotion(t+h);
    const now=transferMotion(t);
    near((next.distance-before.distance)/(2*h),now.speed);
    near(now.distance+transferMotion(1-t).distance,1);
    near(now.power,transferMotion(1-t).brake);
    assert.ok(now.power*now.brake===0 && now.speed>0);
    if(now.phase==='Coasting') {
      near(now.power+now.brake,0);
      near(now.speed,transferMotion(.5).speed);
    } else assert.equal(next.speed>before.speed,now.power>0);
  }
});

test('the Earth to station coast crosses lunar distance once and a lunar takeoff reads ascent',()=>{
  for(const start of ['home','land']) {
    const f=createFlight();
    arrive(f,start);
    setCourse(f,'station');
    advanceFlight(f,1/60);
    const label=()=>flightLabel(f,modelRange(f));
    assert.equal(label(),'Ascent');
    let crossings=0, shown=false, coast=0, brake=0;
    for(let i=0;i<2400 && f.playing;i++) {
      advanceFlight(f,1/60);
      const crossing=label()==='Crossing lunar distance';
      if(crossing && !shown) crossings++;
      shown=crossing;
      if(f.phase==='Coasting') {
        assert.ok(f.speed>0 && !f.power && !f.brake);
        if(!coast++) {
          pauseFlight(f);
          assert.match(label(),/^Paused · /);
          resumeFlight(f);
        }
      }
      if(f.brake>0) {
        assert.equal(f.power,0);
        assert.equal(f.phase,'Braking burn');
        brake++;
      }
    }
    if(start==='home') assert.equal(crossings,1);
    assert.ok(!f.playing && coast>200 && brake>30);
    assert.ok(canDock(f));
    assert.equal(f.brake,0);
  }
});

test('vertical escape has no 90 m limit, descent captures Home and preserves roof clearance',()=>{
  const f=createFlight();
  run(f,14,'space');
  assert.equal(f.zone,'space');
  assert.ok(f.altitude>400);
  near(position(f).y,f.altitude);
  run(f,18,'shift');
  assert.equal(f.zone,'home');
  near(f.altitude,clearance);
  near(f.padDistance,0);
});

test('manual climb and thrust reach docking range, navigation changes without changing pose',()=>{
  const f=createFlight();
  run(f,7,'space');
  const pose=f.pose.clone();
  for (const target of ['moon','home','station']) {
    cycleTarget(f);
    assert.equal(f.navigation,target);
    assert.ok(f.pose.equals(pose));
  }
  near(f.targetHeight,dock.y-f.position.y);
  assert.equal(f.navigation,'station');
  assert.ok(Math.abs(station.distanceTo(homeCenter)/moon.distanceTo(homeCenter)-2)<1e-8);
  run(f,11,'w');
  assert.ok(!canDock(f) && f.position.distanceTo(homeCenter)>moon.distanceTo(homeCenter));
  run(f,8,'w');
  assert.ok(canDock(f));
  assert.ok(f.position.distanceTo(station)>=stationClearance-1e-6);
  const z=f.position.z;
  setCourse(f,'dock');
  run(f,1);
  assert.ok(f.position.z>=z);
  pilotInput(f,'w',true);
  assert.equal(f.mode,'transfer');
  run(f,7);
  assert.equal(f.mode,'docked');
  near(position(f).distanceTo(dock),0);
  pilotInput(f,'space',true);
  assert.equal(f.playing,false);
  fly(f,'undock');
  assert.ok(canDock(f));
});

test('pad to berth, Moon, touchdown and Home share one continuous flight at all playback rates',()=>{
  for (const rate of [1,2,4]) {
    const f=createFlight(null,true), start=f.pose.clone();
    fly(f,'station',rate);
    near(position(f).distanceTo(approachPoint),0);
    assert.ok(canDock(f));
    fly(f,'dock',rate);
    assert.equal(f.mode,'docked');
    near(position(f).distanceTo(dock),0);
    fly(f,'moon',rate);
    assert.equal(f.zone,'moon');
    near(position(f).distanceTo(lunarGate),0);
    fly(f,'land',rate);
    near(position(f).distanceTo(landingSite),0);
    near(new Vector3().setFromMatrixColumn(f.pose,1).dot(nearSide),1);
    assert.equal(f.mode,'surface');
    assert.equal(f.gear,1);
    fly(f,'home',rate);
    assert.equal(f.mode,'pad');
    assert.equal(f.cockpit,true);
    f.pose.elements.forEach((value,i)=>near(value,start.elements[i]));
  }
});

test('both observation deck sightlines frame their destination while the shuttle stays parked',()=>{
  const f=createFlight(null,true), camera=new PerspectiveCamera();
  observe(f,'moon');
  assert.ok(!f.observing);
  arrive(f,'dock');
  const base=flightBase(f,new Matrix4());
  const parked=f.pose.clone();
  for (const [target,body] of [['home',homeCenter],['moon',moon]]) {
    observe(f,target);
    for (const aspect of [.48,1,16/9]) {
      flightCamera(f,camera,aspect);
      near(camera.position.distanceTo(deckEye.clone().applyMatrix4(base)),0);
      const screen=body.clone().applyMatrix4(base).project(camera);
      near(screen.x,0);
      assert.ok(Math.abs(screen.y)<.22 && screen.z>0 && screen.z<1);
    }
  }
  observe(f,null);
  assert.ok(!f.observing && f.cockpit && f.pose.equals(parked));
});

test('transfer pause, manual takeover during ascent and onward course from free space',()=>{
  const f=createFlight();
  setCourse(f,'moon');
  run(f,.6);
  takeOver(f);
  assert.equal(f.zone,'home');
  setCourse(f,'moon');
  run(f,8);
  pauseFlight(f);
  const pose=f.pose.clone();
  run(f,2);
  assert.ok(f.pose.equals(pose));
  resumeFlight(f);
  pilotInput(f,'w',true);
  assert.equal(f.mode,'manual');
  assert.ok(f.pose.equals(pose));
  for (let i=0;i<600 && f.zone==='space';i++) advanceFlight(f,1/60);
  assert.equal(f.zone,'moon');
  pilotInput(f,'w',false);
  run(f,4);
  fly(f,'station');
  assert.ok(canDock(f));
});

test('lunar orbit holds altitude to the far side and the landing route clears the Moon',()=>{
  const f=createFlight();
  arrive(f,'moon');
  orbitMoon(f);
  run(f,21);
  near(f.altitude,44);
  assert.ok(position(f).sub(moon).normalize().dot(nearSide)<-.99);
  fly(f,'land');
  assert.equal(f.mode,'surface');
  takeOver(f);
  run(f,4);
  assert.equal(f.playing,false);
  near(f.altitude,10);
  run(f,3,'shift');
  near(f.altitude,10);
  run(f,9,'space');
  assert.equal(f.zone,'space');
  returnToPad(f);
  run(f,40);
  assert.equal(f.phase,'Landed');
});

test('manual flight can intercept the Moon and both cameras ease into the local horizon',()=>{
  for (const cockpit of [false,true]) {
    const f=createFlight(null,cockpit), camera=new PerspectiveCamera();
    run(f,8.35,'space');
    cycleTarget(f);
    assert.equal(f.navigation,'moon');
    assert.ok(f.padBearing>0 && f.targetHeight>0);
    run(f,.36,'d');
    run(f,.7);
    near(f.padBearing,0,.01);
    near(f.targetHeight,0,3);
    pilotInput(f,'w',true);
    flightCamera(f,camera,1.5);
    const previous=camera.quaternion.clone();
    for (let i=0;i<60*10;i++) {
      advanceFlight(f,1/60);
      flightCamera(f,camera,1.5);
      assert.ok(previous.angleTo(camera.quaternion)<.075,'camera turn limited at capture');
      previous.copy(camera.quaternion);
    }
    assert.equal(f.zone,'moon');
    assert.equal(f.mode,'manual');
    assert.ok(!f.level);
    assert.ok(f.altitude>50 && f.altitude<57);
  }
});
