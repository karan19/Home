import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import sharp from 'sharp';
import { saturnLightFrame } from '../src/street/saturnLight.js';
import { arrive, setCourse, updateSpacePose } from '../src/street/spaceFlight.js';
import { createFlight, flightCamera, flightBase, flightScene, frameRingChart } from '../src/street/shuttleFlight.js';
import { advanceFlight, pauseFlight, pilotInput, resumeFlight, takeOver } from '../src/street/pilotFlight.js';
import { canDock, homeCenter, homeRadius, lunarDistanceKm, moon, moonRadius, station, stationClearance } from '../src/street/spaceMap.js';
import { courseDistance, flightReadout, lightSpeed, modelRange, signalTime } from '../src/street/missionScale.js';
import { atVista, cruiseFraction, departurePoints, earthSaturnKm, equatorKm, poleKm, interplanetary,
  kmPerUnit, limitSaturn, nearSaturn, outerMission, prepareSaturn, ringAt, ringBands,
  ringInnerKm, ringOrbit, ringOuterKm, ringPlaneKm, sampleRingPass, saturnLocal, saturnRadius,
  saturnRange, saturnRotation, shiftedOrigin } from '../src/street/saturnSystem.js';
const date=new Date('2026-12-30T12:00:00Z');
function start(point) {
  const f=createFlight();
  f.epoch=date;
  arrive(f,point);
  return f;
}

const close=(actual,expected,tolerance=1e-6)=>
  assert.ok(Math.abs(actual-expected)<tolerance,actual+' vs '+expected);
const reading=f=>flightReadout(f,'↑',modelRange(f));

function finish(f,check,rate=4) {
  f.rate=rate;
  let steps=0;
  while(f.playing) {
    assert.ok(++steps<5200,'course failed to end');
    const leg=f.route.legs[0];
    advanceFlight(f,1/60);
    check?.(f,leg);
  }
  assert.equal(f.route,null);
  assert.equal(f.paused,false);
  assert.equal(f.rate,1);
}

test('Saturn is optional and its range uses the departure date on the orbital scale',()=>{
  const f=start('station');
  assert.ok(!f.saturn && !nearSaturn(f) && !shiftedOrigin(f));
  close(modelRange(f),2);
  let loads=0;
  f.onSceneChange=()=>loads++;
  const system=prepareSaturn(f);
  assert.equal(system,prepareSaturn(f));
  assert.equal(loads,1);
  close(system.center.distanceTo(homeCenter)*kmPerUnit,system.km);
  close(system.km,1.400919e9,1e4);
  assert.ok(earthSaturnKm(new Date('2026-03-30T00:00:00Z'))-system.km>1e8);
  close(system.km/lightSpeed/60,77.88,.02);
  assert.equal(signalTime(0),'0 s');
  assert.equal(signalTime(2),'3 s');
  assert.equal(signalTime(3599.9*lightSpeed/lunarDistanceKm),'1 h 0 min 0 s');
  assert.equal(signalTime(system.km/lunarDistanceKm),'1 h 17 min 53 s');
  assert.equal(outerMission(f),false);
  assert.ok(canDock(f));
});

test('selecting Saturn from an existing flight changes the props of the memoized waterfront',()=>{
  for(const origin of ['home','dock','land']) {
    const f=start(origin),initial=flightScene(f);
    let mounted;
    f.onSceneChange=()=>{mounted=flightScene(f);};
    setCourse(f,'saturn');
    assert.ok(mounted && mounted.saturn);
    assert.equal(mounted.flight,initial.flight);
    assert.equal(mounted.saturn,f.saturn);
    assert.notEqual(mounted.saturn,initial.saturn);
  }
});

test('the full ring ruler resolves contiguous named bands and gaps at kilometre intervals',()=>{
  assert.equal(ringAt(ringInnerKm-1),undefined);
  assert.equal(ringAt(ringOuterKm),undefined);
  const names=new Set();
  for(let km=ringInnerKm;km<ringOuterKm;km++) names.add(ringAt(km).name);
  assert.deepEqual([...names],['C ring','B ring','Cassini Division','A ring','Encke Gap','Keeler Gap','Roche Division','F ring approach','F ring']);
  for(const band of ringBands) assert.equal(ringAt(band.at),band);
  assert.equal(ringAt(117569).name,'B ring');
  assert.equal(ringAt(117570).name,'Cassini Division');
  assert.equal(ringAt(122050).name,'A ring');
  assert.equal(ringAt(133584).name,'Encke Gap');
  assert.equal(ringAt(136505).name,'Keeler Gap');
  assert.equal(ringAt(139380).name,'F ring approach');
  const c=ringOrbit(83500),outer=ringOrbit(140224);
  assert.ok(c.speed>outer.speed);
  close(c.hours,6.838,.001);
  close(outer.hours,14.880,.001);
  close(c.hours*3600*c.speed,2*Math.PI*83500);
  close(outer.hours/c.hours,Math.pow(140224/83500,1.5));
});

test('a changed Seattle preview applies only when departing on the next trip',()=>{
  const f=start('dock');
  setCourse(f,'saturn');
  const first=f.saturn;
  f.epoch=new Date('2026-03-30T00:00:00Z');
  finish(f,checkClearance);
  setCourse(f,'rings');
  finish(f,checkClearance);
  assert.equal(f.saturn,first);
  setCourse(f,'station');
  finish(f,checkClearance);
  setCourse(f,'saturn');
  finish(f,checkClearance);
  assert.notEqual(f.saturn,first);
  close(f.saturn.km,earthSaturnKm(f.epoch));
});

test('the VTAD opacity profile matches the dark gaps and the bright B and F targets',async()=>{
  const path='public/surfaces/';
  const globe=await sharp(path+'saturn.webp').metadata();
  assert.deepEqual([globe.width,globe.height],[3072,1536]);
  const {data,info}=await sharp(path+'saturn-rings.png').raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([info.width,info.height,info.channels],[4096,16,4]);
  const opacity=r=>data[4*Math.floor(info.width*(r-74268.318)/66210.446)+3];
  assert.ok(opacity(107000)>240 && opacity(140224)>200);
  assert.ok(opacity(119300)<opacity(129000));
  for(const gap of [133584,136505,137800]) assert.ok(opacity(gap)<10);
});

test('the canopy and spacecraft shadows share Saturn’s coordinates after the origin shift',()=>{
  const f=start('saturn');
  const base=new Matrix4(),toSaturn=new Matrix4();
  const probe=new Vector3(),actual=new Vector3(),expected=new Vector3();
  for(let i=0;i<=50;i++) {
    sampleRingPass(f,i/50);
    updateSpacePose(f);
    flightBase(f,base);
    saturnLightFrame(toSaturn,f.saturn.center,base.clone().invert());
    for(const [x,y,z] of [[0,0,0],[0,2.55,2.1],[-4.6,1.9,-2.8]]) {
      probe.set(x,y,z).applyMatrix4(f.pose);
      actual.copy(probe).applyMatrix4(base).applyMatrix4(toSaturn);
      saturnLocal(probe,f.saturn,expected).divideScalar(saturnRadius);
      close(actual.distanceTo(expected),0,1e-9);
    }
  }
});

test('the interplanetary clock is continuous, reversible and eases in and out',()=>{
  close(cruiseFraction(0),0);
  close(cruiseFraction(.5),.5);
  close(cruiseFraction(1),1);
  assert.ok(cruiseFraction(.0001)<1e-9);
  let last=0;
  for(let i=1;i<=1000;i++) {
    const t=i/1000;
    const progress=cruiseFraction(t);
    assert.ok(progress>last && progress<=1);
    close(progress+cruiseFraction(1-t),1);
    last=progress;
  }
});

function checkClearance(f,leg) {
  const p=new Vector3().setFromMatrixPosition(f.frame);
  assert.ok(f.pose.elements.every(Number.isFinite));
  assert.ok(p.distanceTo(homeCenter)>=homeRadius-1e-7);
  assert.ok(p.distanceTo(moon)>=moonRadius-1e-7);
  if(leg.phase!=='Undocking' && leg.phase!=='Docking') assert.ok(p.distanceTo(station)>=stationClearance-.001);
  if(!nearSaturn(f)) return;
  assert.ok(saturnRange(f)>(saturnRadius+8.99)*kmPerUnit);
  const {radius,height}=ringPlaneKm(f);
  if(radius>=ringInnerKm && radius<=ringOuterKm) assert.ok(height>8.99*kmPerUnit);
}

for(const from of ['home','land','moon','dock','station']) {
  test(from+' to Saturn and back preserves existing routes and clears every body',()=>{
    const f=start(from);
    setCourse(f,'saturn');
    assert.equal(f.route.legs.filter(l=>l.to.cruise).length,1);
    let sampled=false;
    finish(f,(f,leg)=>{
      checkClearance(f,leg);
      if(!interplanetary(f)) return;
      sampled=true;
      assert.ok(outerMission(f));
      assert.match(reading(f),/km from Earth/);
      assert.doesNotMatch(reading(f),/m\/s/);
      assert.equal(f.speed,0);
    });
    assert.ok(sampled && atVista(f) && nearSaturn(f) && shiftedOrigin(f));
    assert.equal(f.mode,'manual');
    close(saturnRange(f),460000);
    close(modelRange(f)*lunarDistanceKm,f.saturn.km-460000);
    assert.equal(reading(f),'460,000 km from Saturn’s center');
    assert.equal(courseDistance(f),'460000 km');
    setCourse(f,from);
    finish(f,checkClearance);
    const expected=start(from);
    assert.equal(f.mode,expected.mode);
    assert.equal(f.zone,expected.zone);
    close(modelRange(f),modelRange(expected));
    assert.ok(!nearSaturn(f) && !outerMission(f) && !shiftedOrigin(f));
    if(from==='station') assert.ok(canDock(f));
  });
}

test('pause freezes the interplanetary leg and steering resumes only after the time-lapse',()=>{
  const f=start('station');
  setCourse(f,'saturn');
  for(let i=0;!interplanetary(f);i++) {assert.ok(i<1000);advanceFlight(f,.05);}
  for(let i=0;i<175;i++) advanceFlight(f,.05);
  const before=f.position.clone(),time=f.route.time;
  pauseFlight(f);
  takeOver(f);
  pilotInput(f,'w',true);
  advanceFlight(f,.06);
  assert.equal(f.mode,'transfer');
  assert.equal(f.paused,true);
  close(f.route.time,time);
  close(before.distanceTo(f.position),0);
  assert.equal(f.keys.size,0);
  resumeFlight(f);
  finish(f,checkClearance,2);
  pilotInput(f,'w',true);
  advanceFlight(f,.08);
  assert.ok(saturnRange(f)<460000);
});

test('the flyby crosses the F and A rings and Cassini Division before stopping above B',()=>{
  const f=start('saturn');
  let lowest=Infinity;
  const seen=new Set();
  setCourse(f,'rings');
  assert.equal(f.route.legs.length,1);
  finish(f,(f,leg)=>{
    checkClearance(f,leg);
    seen.add(f.phase);
    lowest=Math.min(lowest,ringPlaneKm(f).height);
  },1);
  for(const band of ['F ring','A ring','Cassini Division','B ring']) assert.ok(seen.has(band),band);
  assert.ok(lowest>12000 && lowest<12100);
  assert.equal(f.phase,'Saturn · B ring');
  close(ringPlaneKm(f).radius,107000);
  close(ringPlaneKm(f).height,18800);
  assert.equal(reading(f),'18,800 km from ring plane');
  setCourse(f,'saturn');
  assert.ok(!f.route.legs.some(leg=>leg.to.cruise));
  finish(f,checkClearance);
  assert.ok(atVista(f));
});

test('the wide view arc keeps Saturn in sight at every frame and arrives without a camera cut',()=>{
  for(const cockpit of [false,true]) for(const aspect of [.39,.89,16/9]) {
    const f=start('rings'),camera=new PerspectiveCamera(),m=new Matrix4(),p=new Vector3();
    f.cockpit=cockpit;
    flightCamera(f,camera,aspect);
    let distance=saturnRange(f);
    const last=camera.quaternion.clone();
    setCourse(f,'saturn');
    assert.equal(f.route.legs.length,1);
    finish(f,(f,leg)=>{
      checkClearance(f,leg);
      flightCamera(f,camera,aspect);
      const range=saturnRange(f);
      assert.ok(range>=distance-1e-5 && ringPlaneKm(f).height>=18799.99);
      distance=range;
      p.copy(f.saturn.center).applyMatrix4(flightBase(f,m)).project(camera);
      const halfWidth=Math.tan(camera.fov*Math.PI/360)*aspect;
      const limb=Math.asin(poleKm/range)/halfWidth;
      assert.ok(p.z>0 && p.z<1 && Math.abs(p.y)<.5 && Math.abs(p.x)-limb<.55);
      assert.ok(last.angleTo(camera.quaternion)<.005);
      last.copy(camera.quaternion);
    },1);
    assert.ok(atVista(f));
  }
});

test('the pilot can take over a pullback and resume the trip from the actual position',()=>{
  const f=start('rings');
  setCourse(f,'station');
  for(let i=0;i<160;i++) advanceFlight(f,1/60);
  const q=f.attitude.clone(),p=f.position.clone();
  pilotInput(f,'d',true);
  assert.equal(f.mode,'manual');
  assert.ok(f.speed>=-16.65 && f.speed<0);
  advanceFlight(f,1/60);
  assert.ok(f.position.distanceTo(p)<.31 && f.attitude.angleTo(q)<.005);
  pilotInput(f,'d',false);
  setCourse(f,'station');
  finish(f,checkClearance);
  assert.ok(canDock(f));
});

test('local handover stays smooth, bounded and steerable anywhere above the rings',()=>{
  for(const elapsed of [2,7,10,13,16,18]) {
    const f=start('saturn');
    setCourse(f,'rings');
    for(let i=0;i<elapsed*60;i++) advanceFlight(f,1/60);
    const p=f.position.clone();
    pilotInput(f,'a',true);
    assert.equal(f.mode,'manual');
    assert.ok(f.speed<=37);
    close(f.position.distanceTo(p),0);
    advanceFlight(f,1/60);
    assert.ok(f.turn>0);
    assert.ok(f.position.distanceTo(p)<.65);
    pilotInput(f,'a',false);
    setCourse(f,'station');
    finish(f,checkClearance);
    assert.ok(canDock(f));
  }
});

test('pilots can cross inside or beyond the rings, with clearance around ice and atmosphere',()=>{
  const f=start('saturn'),s=f.saturn;
  const outer=ringOuterKm/kmPerUnit,inner=ringInnerKm/kmPerUnit;
  const point=(x,y,z)=>new Vector3(x,y,z).applyQuaternion(saturnRotation).add(s.center);
  for(const sign of [-1,1]) {
    const p=point(180,sign,0);
    assert.ok(limitSaturn(p,s));
    close(saturnLocal(p,s).y,9*sign);
    assert.equal(limitSaturn(point(outer+12,sign,0),s),false);
    assert.equal(limitSaturn(point((inner+saturnRadius)/2,sign,0),s),false);
    const under=point(0,sign,0);
    assert.ok(limitSaturn(under,s));
    close(under.distanceTo(s.center)*kmPerUnit,equatorKm+9*kmPerUnit);
  }
  for(const xyz of [[-170,-10,-40],[190,9,0],[0,0,-305],[0,-126,0],[20,6,-3500],
    [0,130,0],[6,saturnRadius+9,4],[-121,0,0]]) {
    f.position.copy(point(...xyz));
    updateSpacePose(f);
    checkClearance(f,{phase:'Free flight'});
    assert.ok(departurePoints(f.position,s).at(-1).equals(s.vista));
    setCourse(f,'saturn');
    finish(f,checkClearance);
    assert.ok(atVista(f));
  }
});

test('camera rebasing retains a centred unobstructed panorama and stable local detail',()=>{
  for(const cockpit of [false,true]) {
    const f=start('saturn');
    f.cockpit=cockpit;
    const base=flightBase(f,new Matrix4()),c=new PerspectiveCamera(),p=new Vector3();
    const point=i=>p.set(Math.sin(i),0,Math.cos(i)).multiplyScalar(ringOuterKm/kmPerUnit)
      .applyQuaternion(saturnRotation).add(f.saturn.center).applyMatrix4(base).project(c);
    for(const [width,height] of [[320,890],[375,734],[768,1024],[870,985],[1280,720],[1920,820]]) {
      flightCamera(f,c,width/height);
      assert.ok(!c.view?.enabled && c.position.length()<200);
      assert.ok(Math.abs(p.copy(f.saturn.center).applyMatrix4(base).project(c).x)<.13);
      for(let i=0;i<360;i++) {
        point(i*Math.PI/180);
        assert.ok(Math.abs(p.x)<.9 && Math.abs(p.y)<.6 && p.z>-1 && p.z<1);
      }
      frameRingChart(c,width,height,1,cockpit);
      assert.ok(c.projectionMatrix.elements.every(Number.isFinite));
    }
    for(let i=0;i<=200;i++) {
      sampleRingPass(f,i/200);
      updateSpacePose(f);
      flightCamera(f,c,16/9);
      assert.ok(c.matrixWorld.elements.every(Number.isFinite));
      const pos=f.position.clone().applyMatrix4(flightBase(f,base));
      assert.ok(c.position.distanceTo(pos)<50);
    }
  }
});
