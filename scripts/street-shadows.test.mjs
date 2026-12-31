import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Camera, DirectionalLight, Mesh, Scene, Vector3 } from 'three';
import { WebGLShadowMap } from 'three/src/renderers/webgl/WebGLShadowMap.js';
import { createStreetShadowCache, shadowTile } from '../src/street/streetShadowCache.js';

// Exercise the installed Three caster traversal and render-target ordering.
// Only the GPU commands are replaced by a recorder.
function fixture(t) {
  const model = new Scene(), camera = new Camera(), sun = new DirectionalLight();
  const { shadow } = sun;
  sun.position.set(-12, 34, 28);
  sun.target.position.set(8, 0, 11);
  Object.assign(shadow.camera, { left:-31, right:31, top:31, bottom:-31, far:95 });
  model.add(sun, sun.target);
  function caster(name, x, z) {
    const mesh = new Mesh(new BoxGeometry(.3, .5, .3));
    mesh.name = name;
    mesh.castShadow = true;
    mesh.position.set(x, 1, z);
    model.add(mesh);
    return mesh;
  }
  const actor = caster('Resident', 0, 10);
  const letter = caster('Flying_Letter', 0, 4);
  letter.visible = false;
  caster('Sidewalk', 0, 10);
  caster('Office', 17, 24);
  const cache = createStreetShadowCache(shadow, model);
  t.after(() => { cache.dispose(); shadow.dispose(); });
  let calls, tile;
  const renderer = {
    state: {
      setBlending() {}, setScissorTest() {}, viewport() {},
      buffers: { depth: { getReversed: () => false, setTest() {} }, color: { setClear() {} } },
    },
    getRenderTarget: () => null, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0,
    setRenderTarget(target) { if (target) tile = target.scissorTest ? target.scissor.clone() : null; },
    clear() {},
    renderBufferDirect(camera, scene, geometry, material, mesh) { calls.push(mesh.name); },
  };
  const pass = new WebGLShadowMap(renderer, { update: mesh => mesh.geometry }, { maxTextureSize:4096 });
  pass.enabled = true;
  function draw(run) {
    calls = [];
    tile = undefined;
    model.updateMatrixWorld();
    cache.update(run);
    pass.render([sun], model, camera);
    assert.equal(shadow.map.scissorTest, false);
    return { calls, tile };
  }
  return { actor, letter, draw, cache, shadow, caster };
}

test('walking updates the real shadow locally, restores old casters on seek and leaves other passes alone', t => {
  const { actor, draw, cache, shadow } = fixture(t);
  const run = { motion: { t:0, x:0, y:0, z:10, activityTime:null } };
  assert.deepEqual(draw(run), { calls:['Resident', 'Sidewalk', 'Office'], tile:null });
  const matrix = shadow.matrix.clone();
  actor.position.z += .03;
  run.motion = { ...run.motion, t:.02, z:10.03 };
  const walk = draw(run);
  assert.deepEqual(walk.calls, ['Resident', 'Sidewalk']);
  assert.ok(shadowTile(shadow.camera).containsPoint(actor.position));
  assert.ok(!shadowTile(shadow.camera).containsPoint(new Vector3(17,1,24)));
  assert.ok(walk.tile.z * walk.tile.w < shadow.map.width * shadow.map.height * .01);
  assert.deepEqual(shadow.matrix, matrix);
  actor.position.set(17, 1, 24);
  run.motion = { t:42, x:17, y:0, z:24, activityTime:6 };
  assert.deepEqual(draw(run).calls, ['Resident', 'Sidewalk', 'Office']);
  run.motion = { ...run.motion, t:48, activityTime:12 };
  assert.deepEqual(draw(run).calls, ['Resident', 'Office']);
  assert.equal(shadow.getFrustum().containsPoint(new Vector3(0, 1, 10)), true);
  assert.deepEqual(draw(run).calls, []);
  assert.equal(shadowTile(shadow.camera),undefined);
  assert.equal(draw(null).tile, null);
  assert.equal(actor.castShadow && actor.visible, true);
  cache.dispose();
  assert.equal(shadow.autoUpdate, true);
});

test('first person clears the old silhouette once and restores it when the camera backs out', t => {
  const {actor,draw}=fixture(t);
  const run={motion:{manual:true,t:0,x:0,y:0,z:10,angle:0}};
  assert.ok(draw(run).calls.includes('Resident'));
  actor.visible=false;
  run.firstPerson=true;
  const entering=draw(run);
  assert.ok(entering.tile && entering.calls.includes('Sidewalk'));
  run.motion={...run.motion,t:2};
  assert.deepEqual(draw(run).calls,[]);
  run.firstPerson=false;
  actor.visible=true;
  assert.ok(draw(run).calls.includes('Resident'));
  run.firstPerson=true;
  run.motion={...run.motion,pilot:true,t:3};
  assert.ok(draw(run).tile);
});

test('mail delivery and interrupted updates restore the cleared region on a static street', t => {
  const { draw, letter, cache, shadow } = fixture(t);
  draw(null);
  assert.deepEqual(draw(null).calls, []);
  letter.visible = true;
  assert.ok(draw(null).calls.includes('Flying_Letter'));
  letter.visible = false;
  assert.ok(draw(null).tile);
  letter.visible = true;
  cache.update(null);
  assert.equal(shadow.map.scissorTest, true);
  cache.dispose();
  assert.equal(shadow.map.scissorTest, false);
  assert.equal(shadow.autoUpdate && shadow.needsUpdate, true);
});

test('the sorting bench and drone refresh their old and new shadows without a visible walker', t => {
  const { caster, draw, shadow } = fixture(t);
  const cell = caster('Optical sorting cell', 8, 11);
  const drone = caster('Survey aircraft', 4, 8);
  const job = { phase:'label', examples:[{}, {}], labels:[] };
  const run = { firstPerson:true, motion:{ manual:true }, lab:{ job } };
  draw(run);
  assert.deepEqual(draw(run).calls, []);
  job.labels.push(0);
  assert.deepEqual(draw(run).calls, [cell.name]);
  job.phase='test';
  job.progress=0;
  assert.ok(draw(run).calls.includes(cell.name));
  job.progress=.64;
  assert.ok(draw(run).calls.includes(cell.name));
  assert.deepEqual(draw(run).calls, []);
  run.lab.flight=0;
  assert.deepEqual(draw(run).calls,[drone.name]);
  const old=drone.position.clone();
  drone.position.x+=3.1;
  drone.position.y+=2.2;
  run.lab.flight=2;
  assert.ok(draw(run).calls.includes(drone.name));
  assert.ok(shadowTile(shadow.camera).containsPoint(old));
  assert.ok(shadowTile(shadow.camera).containsPoint(drone.position));
  drone.position.copy(old);
  run.lab.flight=null;
  assert.ok(draw(run).calls.includes(drone.name));
  assert.deepEqual(draw(run).calls,[]);
});
