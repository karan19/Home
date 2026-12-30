import test from 'node:test';
import assert from 'node:assert/strict';
import { depth, radius } from '../src/street/planet.js';
import { overview, planetLens } from '../src/street/planetLens.js';

test('perspective enlarges the neighborhood while keeping the sphere the same size',()=>{
  let previous = 0;
  for (let value=0; value<=100; value++) {
    const {distance,focal,nearby}=planetLens(overview.span,value);
    assert.equal(nearby,0);
    const limbAngle=Math.asin(radius/distance);
    assert.ok(Math.abs(focal*Math.tan(limbAngle)-radius/overview.span)<1e-10);
    const neighborhood=focal/(distance-depth);
    assert.ok(neighborhood>previous);
    previous=neighborhood;
  }
});

test('zoom stays continuous down to street level and the follow camera is independent of the slider',()=>{
  for (const value of [0,50,85,100]) {
    let previous=0;
    for (let span=overview.span*1.4; span>=6; span-=.25) {
      const {distance,focal,nearby}=planetLens(span,value);
      const scale=focal/(distance-depth*(1-nearby));
      assert.ok(scale>previous && Number.isFinite(scale));
      previous=scale;
    }
    assert.deepEqual(planetLens(12,value),planetLens(12));
  }
});
