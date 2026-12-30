import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Mesh, Matrix4, PerspectiveCamera, PointLight, Sprite, Vector3 } from 'three';
import { approachingHome, surfaceVisibility } from '../src/street/earthDetail.js';
import { habitatRadius, ringRate, spinAcceleration, spinStation } from '../src/street/stationMotion.js';
import { earthGravity, lunarGravity } from '../src/street/gravity.js';
import { arrive, setCourse, updateSpacePose } from '../src/street/spaceFlight.js';
import { createFlight, flightCamera, flightBase } from '../src/street/shuttleFlight.js';
import { distanceToHome, homeCenter, homeRadius, lunarDistance, moon, moonRadius, station } from '../src/street/spaceMap.js';
import { apparentRadius, courseDistance, deepSpace, earthRadiusInView, flightReadout, distanceLabel, lightSpeed, magnification, meridianDelay, meridianKm,
  meridianLD, modelRange, moonDelay, pulseStage } from '../src/street/missionScale.js';

import { stepOutside, walkInput, advanceSpaceWalk, faceDestination } from '../src/street/spaceWalk.js';

const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' vs '+expected);

test('the chart and two signal arrivals use the implemented centre-to-centre ranges',()=>{
  close(moon.distanceTo(homeCenter),lunarDistance);
  close(station.distanceTo(homeCenter)/lunarDistance,2);
  close(meridianLD,2);
  assert.equal(meridianKm,768800);
  close(moonDelay*lightSpeed,384400);
  close(meridianDelay,moonDelay*2);
  assert.equal(moonDelay.toFixed(2),'1.28');
  assert.equal(meridianDelay.toFixed(2),'2.56');
  assert.equal(pulseStage(moonDelay-.001),'Signals traveling from Earth');
  assert.equal(pulseStage(moonDelay),'Moon reached · Meridian pending');
  assert.equal(pulseStage(meridianDelay),'Both signals received');
});

test('the spin experiment uses the physical ring and the same clock as a spacecraft docking at normal speed',()=>{
  const flight=createFlight();
  arrive(flight,'station');
  const angle=flight.stationAngle;
  spinStation(flight,1);
  close(flight.stationAngle-angle,ringRate);
  close(2*Math.PI/ringRate,12);
  close(spinAcceleration(0),0);
  close(spinAcceleration(habitatRadius),(2*Math.PI*26/12)**2/26);
  assert.equal(Math.round(100*spinAcceleration(habitatRadius)/earthGravity),73);
  assert.equal(spinAcceleration(5.9).toFixed(2),lunarGravity.toFixed(2));
});

test('the map contracts scenery at each destination while preserving the crossing of lunar distance',()=>{
  const f=createFlight();
  close(modelRange(f),0);
  arrive(f,'land');
  close(modelRange(f),1);
  arrive(f,'dock');
  close(modelRange(f),2);
  const point=new Vector3();
  let previous=0;
  for(let i=0;i<=200;i++) {
    f.frame.setPosition(point.lerpVectors(homeCenter,station,i/200));
    const current=modelRange(f);
    assert.ok(current>=previous-1e-10);
    previous=current;
    if(i===100) {
      close(current,1);
      assert.equal(distanceLabel(current),'Crossing lunar distance');
    }
  }
});

test('a telescope at the station sees proportionate diameters, including true-size mode',()=>{
  for(const scale of [0,.23,.5,.76,1]) {
    const earth=apparentRadius('earth',station.distanceTo(homeCenter),scale);
    const luna=apparentRadius('moon',station.distanceTo(moon),scale);
    close(earth/luna,12756/3474.8);
    close(earth*2*384400/lunarDistance,12756*(magnification*(1-scale)+scale));
    for(const [body,radius] of [['moon',moonRadius],['earth',homeRadius]]) {
      close(apparentRadius(body,radius+75,scale),radius);
      let last=Infinity;
      for(let range=radius; range<1800; range+=1) {
        const angular=apparentRadius(body,range,scale)/range;
        assert.ok(angular>0 && angular<last);
        last=angular;
      }
    }
  }
});

test('orbit excludes street geometry only, then returns all original picking and lighting layers',()=>{
  const root=new Group(), ship=new Group(), lamp=new PointLight(), building=new Mesh();
  const sign=new Sprite(), pilot=new Mesh(), picker=new Mesh();
  picker.layers.set(1);
  building.layers.enable(1);
  ship.userData.flightRoot=true;
  ship.add(pilot);
  root.add(building,lamp,picker,ship);
  building.add(sign);
  const control=surfaceVisibility();
  control.mute(root);
  control.mute(root);
  assert.ok(pilot.layers.isEnabled(0) && lamp.layers.isEnabled(0));
  assert.equal(sign.layers.mask,0);
  assert.equal(building.layers.mask,2);
  control.restore();
  control.restore();
  assert.equal(sign.layers.mask,1);
  assert.equal(picker.layers.mask,2);
  assert.equal(building.layers.mask,3);
});

test('the same flight shows orbital range alongside metre-scale approach instructions',()=>{
  const f=createFlight();
  arrive(f,'station');
  assert.ok(deepSpace(f));
  assert.equal(flightReadout(f,'↑',modelRange(f)),'768,800 km from Earth · Dock ↑ 44 m');
  arrive(f,'dock');
  assert.equal(flightReadout(f,'↑',modelRange(f)),'768,800 km from Earth · Berth 19');
  arrive(f,'moon');
  close(modelRange(f),1);
  assert.ok(!deepSpace(f));
  assert.match(flightReadout(f,'↓',modelRange(f)),/^44 m · 0 m\/s · Moon ↓ 44 m$/);
});

test('the cockpit gives true route lengths in LD and reserves metres for local guidance',()=>{
  const f=createFlight();
  for(const [origin,target,expected] of [
    ['home','moon',1],['home','station',2],['land','home',1],['dock','home',2],
    ['land','station',station.distanceTo(moon)/lunarDistance],
    ['dock','moon',station.distanceTo(moon)/lunarDistance],
  ]) {
    arrive(f,origin);
    setCourse(f,target);
    updateSpacePose(f);
    close(modelRange(f,target),expected);
    assert.equal(courseDistance(f),expected.toFixed(2)+' LD');
    assert.doesNotMatch(flightReadout(f,'↑',modelRange(f)),/↑ \d+ m/);
  }
  arrive(f,'station');
  assert.equal(courseDistance(f),'44 m');
  arrive(f,'dock');
  assert.equal(courseDistance(f),'0 m');
  arrive(f,'moon');
  assert.equal(courseDistance(f),'44 m');
});

test('direct links defer the surface assets until a home course, proximity or Earth texture failure',()=>{
  for (const destination of ['station','dock','moon','land']) {
    const f=createFlight();
    arrive(f,destination);
    Object.assign(f,{homeHeight:distanceToHome(f),earthAssets:2,earthAvailable:true});
    assert.equal(approachingHome(f),false);
    assert.ok(approachingHome({...f,homeHeight:461}));
    assert.ok(approachingHome({...f,earthAvailable:false}));
    setCourse(f,'home');
    assert.ok(approachingHome(f));
  }
  assert.ok(approachingHome(null));
});

test('a lunar observer can find Earth above the pad and lose it beyond the horizon',()=>{
  const f=createFlight();
  arrive(f,'land');
  f.homeHeight=distanceToHome(f);
  f.trueScale=true;
  f.referenceScale=1;
  stepOutside(f);
  const w=f.walk;
  const camera=new PerspectiveCamera(60,1,.01,1e5);
  const earth=homeCenter.clone().applyMatrix4(flightBase(f,new Matrix4()));
  function look() {
    const {yaw,pitch,firstPerson}=w;
    faceDestination(f,'home');
    assert.ok(w.firstPerson && w.earthView);
    flightCamera(f,camera,1);
    const direction=earth.clone().sub(camera.position);
    assert.ok(camera.getWorldDirection(new Vector3()).angleTo(direction)<1e-6);
    const angularDiameter=2*Math.asin(earthRadiusInView(f)/direction.length())*180/Math.PI;
    assert.ok(angularDiameter>1.88 && angularDiameter<1.92);
    faceDestination(f,'home');
    assert.deepEqual([w.yaw,w.pitch,w.firstPerson],[yaw,pitch,firstPerson]);
  }
  look();
  faceDestination(f,'home');
  walkInput(f,'w',true);
  assert.ok(!w.earthView && !w.firstPerson);
  for (let i=0;i<25*30;i++) advanceSpaceWalk(f,1/30);
  walkInput(f,'w',false);
  look();
  walkInput(f,'w',true);
  for (let i=0;i<90*30;i++) advanceSpaceWalk(f,1/30);
  walkInput(f,'w',false);
  assert.ok(!w.earthVisible);
  faceDestination(f,'home');
  assert.ok(!w.earthView);
});
