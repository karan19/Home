import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { streetTrips, activities } from '../src/street/activities.js';
import { addresses, streetOffset } from '../src/street/addresses.js';
import { buildingLots, tripMatrix } from '../src/street/buildingLots.js';
import { pavementY, places, road } from '../src/street/plan.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
const world=(m,street)=>new Vector3(m.x,m.y,m.z).applyMatrix4(tripMatrix(m.x,m.z,street));

for (const [id,trip] of Object.entries(streetTrips)) {
  test(`${id} trip follows the spaced sidewalk and crosses only at its own address`,()=>{
    const start=trip.sample(0);
    near(start.x,addresses.home);
    const door=trip.sample(trip.enter);
    near(door.x,addresses[id]);
    near(door.z,places[id].door[1]);
    let crossed=false, stopped=false, cafe=false;
    let previous=world(start,true);
    for(let i=1;i<=Math.ceil(trip.arrival*30);i++) {
      const m=trip.sample(i/30);
      const position=world(m,true);
      assert.ok(previous.distanceTo(position)<.06,'no jump at the curb or doorway');
      previous=position;
      if (m.z>=road.near && m.z<=road.far) {
        crossed=true;
        near(m.x,addresses[id]);
        near(m.heading,0);
        near(m.y,pavementY+.016);
      }
      if (m.stage==='Checking the road' && m.speed===0) stopped=true;
      if (m.stage==='Walking past Chapter 19') {
        cafe=true;
        assert.ok(Math.abs(m.x-addresses.cafe)<7);
      }
    }
    assert.equal(crossed,id!=='cafe');
    assert.equal(stopped,crossed);
    assert.equal(cafe,id==='office');
  });

  test(`${id} arrival coincides with the furnished station in both globe and street views`,()=>{
    const {station}=activities[id];
    const arrival=trip.sample(trip.arrival);
    near(trip.offset,streetOffset(id));
    near(arrival.x-trip.offset,station.position[0]);
    near(arrival.heading,station.heading);
    for(const street of [false,true]) {
      const matrix=buildingLots(street)[id].matrix;
      const target=new Vector3(...station.position).applyMatrix4(matrix);
      near(world(arrival,street).distanceTo(target),0);
      near(world(trip.sample(trip.duration),street).distanceTo(target),0);
    }
  });
}
