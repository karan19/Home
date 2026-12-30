import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { Group, LessEqualCompare } from 'three';
import { createFlight } from '../src/street/shuttleFlight.js';
import { arrive, observe, setCourse } from '../src/street/spaceFlight.js';
import { moon } from '../src/street/spaceMap.js';
import { elevationBytes } from '../src/street/lunarGeometry.js';
import { lunarTier } from '../src/street/missionScale.js';
import { streamLunarMaps } from '../src/street/lunarLoading.js';
import { createOrbitalLight } from '../src/street/orbitalLight.js';

test('a direct observatory view has a valid depth sampler before the first exterior shadow pass',()=>{
  const f=createFlight(),solar=createOrbitalLight(),root=new Group();
  arrive(f,'dock');
  f.visibility=1;
  observe(f,'moon',true);
  let target=null,pass;
  const gl={getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},render:()=>{pass=target;}};
  solar.update(gl,root,f);
  const {sunDepth,shadowsActive}=solar.uniforms;
  assert.equal(pass,undefined);
  assert.equal(shadowsActive.value,0);
  assert.equal(sunDepth.value.compareFunction,LessEqualCompare);
  assert.ok(sunDepth.value.isDepthTexture && sunDepth.value.version>0);
  observe(f,null);
  solar.update(gl,root,f);
  assert.equal(shadowsActive.value,1);
  assert.equal(sunDepth.value,pass.depthTexture);
  assert.equal(target,null);
  solar.dispose();
});

test('the Moon streams on a lunar course or a manual approach, with an intermediate level for optical zoom',()=>{
  const f=createFlight();
  assert.equal(lunarTier(f),0);
  arrive(f,'dock');
  observe(f,'moon');
  assert.equal(lunarTier(f),0);
  observe(f,'moon',true);
  assert.equal(lunarTier(f),1);
  observe(f,null);
  assert.equal(lunarTier(f),0);
  arrive(f,'station');
  f.position.copy(moon);
  f.position.x+=450;
  assert.equal(lunarTier(f),0);
  f.position.x-=20;
  assert.equal(lunarTier(f),2);
  arrive(f,'station');
  setCourse(f,'moon');
  assert.equal(lunarTier(f),2);
  arrive(f,'land');
  assert.equal(lunarTier(f),2);
});

function setup(f) {
  const pending=[],state={};
  const uniforms=Object.fromEntries(['surfaceMap','slopes','dustMap','rockMap','mapped','measured','granular']
    .map(k=>[k,{value:null}]));
  const loader={load(path,loaded,progress,failed) {
    const map={path,disposed:0,dispose(){this.disposed++;}};
    pending.push({map,done:()=>loaded(map),failed});
    return map;
  }};
  const stream=streamLunarMaps(f,uniforms,data=>{state.data=data;},()=>{},loader,
    (path,{signal})=>new Promise(resolve=>{
      assert.equal(path,'/surfaces/lola.bin');
      state.signal=signal;
      state.resolve=()=>resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(elevationBytes)});
    }));
  stream.update();
  return {pending,state,stream,uniforms};
}

test('a delayed distant map cannot downgrade the telescope, and the approach only adds ground assets once',async()=>{
  const f=createFlight();
  arrive(f,'dock');
  const {stream,pending,state,uniforms}=setup(f);
  assert.equal(f.lunarExpected,1);
  assert.equal(pending[0].map.path,'/lroc_color_poles_1k.jpg');
  observe(f,'moon',true);
  stream.update();
  assert.equal(f.lunarExpected,3);
  pending[1].done();
  pending[2].done();
  pending[0].done();
  assert.equal(uniforms.surfaceMap.value.path,'/surfaces/lroc.webp');
  assert.equal(uniforms.measured.value,true);
  assert.equal(pending[0].map.disposed,1);
  assert.equal(f.lunarAssets,3);
  observe(f,null);
  stream.update();
  assert.equal(pending.length,3);
  arrive(f,'moon');
  stream.update();
  stream.update();
  assert.equal(f.lunarExpected,6);
  state.resolve();
  pending[3].done();
  pending[4].done();
  await setImmediate();
  assert.equal(f.lunarAssets,f.lunarExpected);
  assert.equal(state.data.byteLength,elevationBytes);
  assert.equal(uniforms.granular.value,true);
  stream.dispose();
  for(const {map} of pending) assert.equal(map.disposed,1);
});

test('a direct Moon visit skips the distant map and late callbacks cannot revive disposed terrain',async()=>{
  const f=createFlight();
  arrive(f,'land');
  const {stream,pending,state,uniforms}=setup(f);
  assert.equal(f.lunarExpected,5);
  assert.equal(pending.length,4);
  pending[0].done();
  pending[1].failed();
  assert.equal(f.lunarAssets,2);
  stream.dispose();
  assert.ok(state.signal.aborted);
  state.resolve();
  pending[2].done();
  pending[3].failed();
  await setImmediate();
  assert.equal(state.data,undefined);
  assert.equal(f.lunarAssets,2);
  assert.equal(uniforms.surfaceMap.value,null);
  assert.equal(uniforms.dustMap.value,null);
});
