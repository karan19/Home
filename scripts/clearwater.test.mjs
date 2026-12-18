import test from 'node:test';
import assert from 'node:assert/strict';
import {beachSurface,beachStops,deck,pierX,walkZ,shore} from '../src/utils/clearwater.js';
import {strip,cabana,palm} from '../src/components/outside/clearwaterGeometry.js';
test('Clearwater shortcuts and promenade are walkable',()=>{
  for(const p of beachStops)assert.equal(beachSurface(p.x,p.z,p.y),p.y,p.name);
  for(let x=-300;x<480;x+=.25)assert.notEqual(beachSurface(x,walkZ(x)),null,String(x));
});
test('pier connects to land and keeps walkers above water',()=>{
  let y=-.25;
  for(let z=-54;z<=252;z+=.25){
    y=beachSurface(pierX(z),z,y);
    assert.equal(y,deck(z));
  }
  assert.equal(beachSurface(pierX(100)+4,100,deck(100)),null);
  assert.equal(beachSurface(-12,shore(-12)+5),null);
});
test('beach geometry has finite positions',()=>{
  for(const geo of [strip(),cabana('#228899'),palm()]){
    assert.ok(geo.attributes.position.array.every(Number.isFinite));
    geo.dispose();
  }
});

import hotels from '../src/config/clearwaterHotels.json' with {type:'json'};
import {blocks} from '../src/utils/clearwater.js';
test('survey layers connect to mapped hotels and retain distinct tower footprints',()=>{
  assert.equal(Object.keys(hotels).length,8);
  for(const [name,{layers}] of Object.entries(hotels)){
    assert.deepEqual(layers[0].outlines[0],blocks.find(([n])=>n===name)[2]);
    let height=0;
    for(const {base,top,samples,outlines} of layers){
      assert.equal(base,height);
      assert.ok(top>base&&samples>0&&outlines.length>0);
      assert.ok(outlines.every(p=>p.length>=3&&p.flat().every(Number.isFinite)));
      height=top;
    }
  }
  for(const name of ['Hyatt Regency','Wyndham Grand']){
    assert.equal(hotels[name].layers.find(l=>l.top>45).outlines.length,2);
  }
  assert.ok(!hotels['Opal Sol Resort']);
});
