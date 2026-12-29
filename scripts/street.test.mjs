import test from 'node:test';
import assert from 'node:assert/strict';
import { FRONT } from '../src/config/footprint.js';
import { OUTSIDE } from '../src/config/outsideCoordinates.js';
import { sceneFor, scenes } from '../src/shared/scenes.js';
import { cafeCenter, crossings, gymEntrance, officeCenter, pavementY, places, road, roomCenter, routeLength, routeTo } from '../src/street/plan.js';
import { carBatches, vehicles } from '../src/street/parkedCars.js';
import { crossingHeight } from '../src/street/roadGeometry.js';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { Matrix4, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

test('Places links open the corresponding scene and preserve existing shortcuts', () => {
  assert.equal(scenes.street.href, '/');
  assert.equal(scenes.home.href, '/?home');
  for (const [id, { href }] of Object.entries(scenes)) {
    const url = new URL(href, 'http://localhost:3000/?street');
    assert.equal(sceneFor(url.searchParams), id);
  }
  assert.equal(sceneFor(new URLSearchParams('?time=evening')), 'home');
  assert.equal(sceneFor(new URLSearchParams('?coffee')), 'cafe');
  assert.equal(sceneFor(new URLSearchParams('?studio')), 'office');
});

test('the initial loading screen and React agree on the homepage and bookmarked scenes', () => {
  const html = readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const bootstrap = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const links = {
    street: ['', '?utm_source=share', '?street', '?street&time=evening', '?street&debug=1',
      '?street&loading-preview', '?walk=office&time=evening'],
    home: ['?home', '?home&time=evening', '?time=morning', '?view=books&row=all',
      '?pov=final', '?debug=1', '?loading-preview'],
    cafe: ['?coffee', '?street&coffee'],
    office: ['?studio', '?studio&street&coffee'],
  };
  for (const [scene,queries] of Object.entries(links)) for (const search of queries) {
    const elements = { root:{inert:false}, 'street-opening':{hidden:true} };
    const document = { getElementById: id => elements[id] };
    runInNewContext(bootstrap,{document,location:{search},URLSearchParams});
    assert.equal(sceneFor(new URLSearchParams(search)),scene,search);
    assert.equal(elements.root.inert,scene==='street',search);
    assert.equal(elements['street-opening'].hidden,scene!=='street',search);
  }
});

test('the sidewalk meets the front lawn at the level of the garden path', () => {
  const { position, size } = OUTSIDE.yard;
  assert.equal(pavementY, position[1] + size[1] / 2);
  assert.equal(road.near - 2.5, position[2] + size[2] / 2);
  assert.deepEqual(places.home.door, [0, FRONT]);
  assert.deepEqual(routeTo('home'), []);
});

for (const id of ['cafe', 'gym', 'office']) {
  test(`the route to ${id} uses the garden path, sidewalks and marked crossings`, () => {
    const points = routeTo(id);
    assert.deepEqual(points[0], places.home.door);
    assert.equal(points[1][0], places.home.door[0]);
    assert.deepEqual(points.at(-1), places[id].door);
    let crossed = 0;
    for (let i = 1; i < points.length; i++) {
      const [x0, z0] = points[i - 1], [x1, z1] = points[i];
      if (x0 !== x1) {
        assert.equal(z0, z1);
        assert.ok(z0 > road.near - 2.5 && z0 < road.near);
      } else if (Math.max(z0, z1) > road.near && Math.min(z0, z1) < road.far) {
        assert.ok(crossings.includes(x0));
        assert.ok(z0 < road.near && z1 > road.far);
        crossed++;
      }
    }
    assert.equal(crossed, id === 'cafe' ? 0 : 1);
    assert.equal(routeLength(points), { cafe: 25.5, gym: 16.5, office: 33.5 }[id]);
  });
}


test('the four open rooms sit in separate lots with each front edge on its route', () => {
  const lots = [];
  for (const [id, {door, size:[w,,d]}] of Object.entries(places)) {
    const [x,,z] = roomCenter(id);
    assert.ok(Math.abs(door[0] - x) < w/2);
    const front = z < road.near ? z + d/2 : z - d/2;
    assert.ok(Math.abs(front - door[1]) < 1e-6);
    assert.ok(z + d/2 <= road.near - 2.5 || z - d/2 >= road.far + 2.5);
    for (const other of lots) {
      assert.ok(Math.abs(x-other.x) > (w+other.w)/2 || Math.abs(z-other.z) > (d+other.d)/2);
    }
    lots.push({x,z,w,d});
  }
  // The café's authored centre is offset from its model origin.
  const [x,,z] = roomCenter('cafe');
  assert.ok(Math.hypot(cafeCenter[0]+.6-x, cafeCenter[2]+.85-z) < 1e-6);
  assert.deepEqual(gymEntrance.filter((_,i)=>i!==1), places.gym.door);
  assert.deepEqual(officeCenter.filter((_,i)=>i!==1), roomCenter('office').filter((_,i)=>i!==1));
});

// Use the driveway model's uncompressed twin and the actual baked Carrera.
// The geometry and transmission tests don't need a browser image decoder.
async function parkedModel(model) {
  const read = file => readFileSync(new URL('../public/Car/'+file,import.meta.url));
  const glb = model==='carrera' && read('carrera/scene.glb');
  const end = glb && 20+glb.readUInt32LE(12);
  const data = JSON.parse(glb ? glb.subarray(20,end) : read('scene.gltf'));
  const binary = glb ? glb.subarray(end+8) : read('scene.bin');
  data.buffers[0].uri = 'data:application/octet-stream;base64,'+binary.toString('base64');
  data.materials = data.materials.map(({name}) => name.endsWith('_windows')
    ? {name, extensions:{KHR_materials_transmission:{transmissionFactor:1}}} : {name});
  delete data.images;
  delete data.textures;
  if (glb) delete data.extensionsRequired;
  globalThis.ProgressEvent ??= class {};
  const {scene} = await new GLTFLoader().parseAsync(JSON.stringify(data),'');
  return scene;
}

test('parked models sit on the asphalt and clear both sidewalks and raised crossings', async () => {
  const parked = new Set();
  let triangles = 0, draws = 0;
  for (const model of ['carrera','mclaren']) {
    const source = await parkedModel(model);
    const batches = carBatches(source,model);
    const paint = batches.find(({material})=>material.clearcoat>0);
    assert.equal(new Set(paint.items.map(item=>item[6])).size,paint.items.length);
    for (const {geometry,material,items} of batches) {
      draws++;
      triangles += geometry.index.count/3*items.length;
      assert.ok(!material.transmission);
      geometry.computeBoundingBox();
      for (const [x,y,z,w,h,d,,ry] of items) {
        parked.add(x);
        const pose = new Matrix4().makeRotationY(ry).scale(new Vector3(w,h,d)).setPosition(x,y,z);
        const {min,max} = geometry.boundingBox.clone().applyMatrix4(pose);
        assert.ok(min.z>road.near && max.z<road.far);
        assert.ok(min.x>x-2.75 && max.x<x+2.75);
        assert.ok(crossings.every(at=>min.x>at+2.21 || max.x<at-2.21));
        if (/tyre|rubber/.test(material.name)) assert.ok(Math.abs(min.y-crossingHeight(x))<.002);
      }
    }
    if (model==='mclaren') {
      const glass = source.getObjectsByProperty('isMesh',true)
        .find(mesh=>mesh.material.name.endsWith('_windows'));
      const parkedGlass = batches.find(({material})=>material.name===glass.material.name);
      assert.equal(glass.material.transmission,1);
      assert.notEqual(parkedGlass.geometry,glass.geometry);
      assert.equal(parkedGlass.material.depthWrite,false);
    }
  }
  assert.deepEqual(parked,new Set(vehicles.map(({x})=>x)));
  assert.equal(parked.size,5);
  assert.ok(triangles<200000 && draws<=24);
});

test('the McLaren wheels on both sides face outward after batching',async()=>{
  const batches = carBatches(await parkedModel('mclaren'),'mclaren');
  const {geometry} = batches.find(({material})=>material.name.endsWith('_wheel'));
  const {position,normal} = geometry.attributes;
  const indices = geometry.index.array;
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3();
  for (let i=0; i<indices.length; i+=3) {
    a.fromBufferAttribute(position,indices[i]);
    b.fromBufferAttribute(position,indices[i+1]).sub(a);
    c.fromBufferAttribute(position,indices[i+2]).sub(a);
    n.fromBufferAttribute(normal,indices[i]);
    assert.ok(b.cross(c).dot(n)>=-1e-7);
  }
});
