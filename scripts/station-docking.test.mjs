import assert from 'node:assert/strict';
import test from 'node:test';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { cockpitGeometry } from '../src/street/cockpitGeometry.js';
import { createFlight, pilotEye } from '../src/street/shuttleFlight.js';
import { advanceFlight, pauseFlight, pilotInput, resumeFlight } from '../src/street/pilotFlight.js';
import { arrive, setCourse } from '../src/street/spaceFlight.js';
import { approachPoint, dock, portHeight, station } from '../src/street/spaceMap.js';
import { berthTime, contactTime, ringRate, sockets, syncTime } from '../src/street/stationMotion.js';
import { dockingProbe, probePosition } from '../src/street/spaceplaneGeometry.js';

const tau=2*Math.PI;
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
function approach(angle) {
  const f=createFlight(null,true);
  arrive(f,'station');
  f.portAngle=f.stationAngle=angle;
  return f;
}

test('at all playback rates the ship rolls about its nose and seats on the rotating port',()=>{
  const {probe}=dockingProbe();
  probe.computeBoundingBox();
  const tip=probe.boundingBox.max.z+probePosition(1);
  assert.ok(tip>6 && tip<6.43);
  for (const rate of [1,2,4]) for (const hz of [24,60,120]) for (const angle of [0,.051,1.43,3.12,6.27]) {
    const f=approach(angle);
    setCourse(f,'dock');
    f.rate=rate;
    let previous=f.bank, elapsed=0, locked=0,extended=0;
    while(f.mode==='transfer' && elapsed<9) {
      advanceFlight(f,1/hz);
      elapsed+=rate/hz;
      near(f.lift,0);
      near(f.gear,0);
      assert.ok(Math.abs(f.bank-previous)<rate*1.12/hz,'continuous roll');
      if (elapsed>syncTime && elapsed<contactTime) {
        // Station +Z faces the ship. Its roll has the opposite sign.
        near(Math.cos((f.bank+f.portAngle)*sockets),1);
        if (elapsed>syncTime+rate/hz) near(f.bank-previous,-ringRate*rate/hz);
        locked++;
      }
      if (elapsed>syncTime) {
        const point=new Vector3(0,portHeight,tip).applyMatrix4(f.pose);
        near(point.x,station.x);
        near(point.y,station.y);
        if (elapsed>=contactTime) {
          near(point.z,dock.z+tip);
          near(f.portAngle,-f.bank);
          near(f.probe,1);
        } else assert.ok(point.z<=dock.z+tip);
      }
      if (f.latch>0) near(f.probe,1);
      if (f.bridge>0) {
        near(f.latch,1);
        assert.ok(elapsed>contactTime && Math.abs(f.bank)<.13);
        extended++;
      }
      previous=f.bank;
    }
    assert.ok(locked && extended);
    near(elapsed,berthTime,1.01*rate/hz);
    assert.equal(f.mode,'docked');
    near(f.bridge,1);
    near(f.bank,0);
    near(f.portAngle,0);
    near(f.position.distanceTo(dock),0);
  }
  probe.dispose();
});

test('pause, resume, changes of speed and an idle spacewalk share the station clock',()=>{
  const f=approach(6.12);
  setCourse(f,'dock');
  let elapsed=0;
  for(let i=0;f.mode==='transfer' && i<1000;i++) {
    const dt=i%2 ? .013 : .049;
    f.rate=[1,4,2][i%3];
    elapsed+=dt*f.rate;
    advanceFlight(f,dt);
    if (f.mode==='transfer') near(Math.cos(f.stationAngle-6.12-ringRate*elapsed),1);
    if (elapsed>syncTime && elapsed<contactTime) near(Math.cos((f.portAngle+f.bank)*sockets),1);
    if(i%8===3 && f.mode==='transfer') {
      pauseFlight(f);
      const frozen=()=>[f.bank,f.stationAngle,f.portAngle,f.bridge,f.probe,f.latch,...f.pose.elements];
      const before=frozen();
      pilotInput(f,'w',true);
      advanceFlight(f,.05);
      assert.deepEqual(frozen(),before);
      resumeFlight(f);
    }
  }
  const angle=f.stationAngle,pose=f.pose.clone();
  f.walk={area:'eva'};
  for(let i=0;i<60;i++) advanceFlight(f,1/60);
  near(Math.cos(f.stationAngle-angle-ringRate),1);
  assert.ok(f.pose.equals(pose));
  near(f.portAngle,0);
  near(f.bridge,1);
});

test('a departure clears the gangway and releases the nose before reversing to the approach',()=>{
  const f=createFlight();
  arrive(f,'dock');
  setCourse(f,'undock');
  let previous=f.bridge;
  for(let i=0;i<500 && f.mode==='transfer';i++) {
    advanceFlight(f,1/60);
    assert.ok(f.bridge<=previous);
    if(f.bridge>0) near(f.latch,1);
    if(f.latch>0) near(f.probe,1);
    if(f.probe>0) near(f.position.distanceTo(dock),0);
    assert.equal(f.gear,0);
    previous=f.bridge;
  }
  assert.equal(f.mode,'manual');
  near(f.bridge,0);
  near(f.probe,0);
  near(f.position.distanceTo(approachPoint),0);
});

test('the complete probe stays ahead of the pilot console from stow to hard dock',()=>{
  const {hardware,displays}=cockpitGeometry();
  const {probe}=dockingProbe();
  probe.computeBoundingBox();
  const point=new Vector3(), axis=new Vector3(1,0,0);
  const f=approach(0);
  setCourse(f,'dock');
  for(let tick=0;tick<=Math.ceil(berthTime*30);tick++) {
    const base=probePosition(f.probe)+probe.boundingBox.min.z;
    assert.ok(base<5.50,'actuator separated from the nose');
    for (const geometry of [hardware,displays]) {
      const p=geometry.attributes.position;
      for(let i=0;i<p.count;i++) {
        const z=point.fromBufferAttribute(p,i).applyAxisAngle(axis,f.windowTilt).z+pilotEye[2];
        assert.ok(z<base,'actuator crosses the instrument panel');
      }
    }
    advanceFlight(f,1/30);
  }
  hardware.dispose();
  displays.dispose();
  probe.dispose();
});

test('the pilot can see the coupling axis and top seal throughout a rotating approach',()=>{
  const {hardware,displays}=cockpitGeometry();
  const matte=new MeshBasicMaterial({side:DoubleSide});
  const cabin=[hardware,displays].map(g=>new Mesh(g,matte));
  const ray=new Raycaster(), origin=new Vector3(), axis=new Vector3(1,0,0);
  const eye=new Vector3(...pilotEye);
  const target=new Vector3();
  for(const angle of [0,.33,1.52,3.14,4.8,6.25]) {
    const f=approach(angle);
    setCourse(f,'dock');
    for(let tick=0;tick<=Math.ceil(berthTime*20);tick++) {
      for(const height of [0,.8]) {
        target.set(0,portHeight+height,6.22).add(dock);
        target.applyMatrix4(f.pose.clone().invert()).sub(eye).applyAxisAngle(axis,-f.windowTilt);
        ray.set(origin,target.normalize());
        assert.ok(target.z>0);
        assert.equal(ray.intersectObjects(cabin).length,0);
      }
      advanceFlight(f,1/20);
    }
  }
  hardware.dispose();
  displays.dispose();
  matte.dispose();
});
