import test from 'node:test';
import assert from 'node:assert/strict';
import { addresses, nearestAddress } from '../src/street/addresses.js';
import { midZ } from '../src/street/planet.js';
import { places } from '../src/street/plan.js';
import { planting } from '../src/street/planting.js';
import { benches, lamps } from '../src/street/streetFurniture.js';

test('each frontage has a copper landmark and open approaches, including across the lap boundary',()=>{
  const {groups,bushes}=planting(true);
  const leaves=groups.flatMap(group=>group.leaves);
  for (const id of Object.keys(addresses)) {
    const distance=x=>Math.abs(x-nearestAddress(id,x));
    const side=Math.sign(places[id].door[1]-midZ);
    const frontage=leaves.filter(([x,,z])=>distance(x)<15 && Math.sign(z-midZ)===side);
    assert.equal(frontage.filter(item=>item[6].r>2).length,1,id);
    for (const [x,,z] of frontage) {
      const rear=id==='home' ? 24 : 19;
      assert.ok(distance(x)>10 || Math.abs(z-midZ)>rear,id);
    }
    for (const [x,,z] of bushes) {
      if (Math.abs(z-midZ)<10) assert.ok(distance(x)>1.2,id);
    }
  }
});

test('lamps and benches clear all four crossings and both continuous walking lanes',()=>{
  for (const [x,z] of [...lamps,...benches]) {
    for (const id of Object.keys(addresses)) assert.ok(Math.abs(x-nearestAddress(id,x))>2.3,id);
    assert.ok(Math.min(Math.abs(z-9.18),Math.abs(z-18.82))>.61);
  }
});
