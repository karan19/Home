import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Mesh, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { shelves, shelfBooks, volumeAtFace } from '../src/components/ground-floor/living-room/shelfBooks.js';
import { readingNotes } from '../src/components/ground-floor/living-room/readingNotes.js';

test('every spine, including leaning and stacked volumes, picks its own reading note', () => {
  const geometry = shelfBooks();
  const mesh = new Mesh(geometry);
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1));
  const titles = shelves.flatMap(row => row.editions.map(book => book.title));
  assert.deepEqual(Object.keys(readingNotes).sort(), [...titles].sort());
  assert.equal(new Set(Object.values(readingNotes)).size, titles.length);
  assert.deepEqual(geometry.userData.volumes.map(v => v.title), titles);
  const position = geometry.attributes.position;
  for (const volume of geometry.userData.volumes) {
    const { start, end, title } = volume;
    // Aim down the middle of the book from outside the cabinet.
    const center = new Vector3();
    const point = new Vector3();
    for (let i = start; i < end; i++) center.add(point.fromBufferAttribute(position, i));
    center.divideScalar(end - start);
    ray.ray.origin.set(center.x, center.y, .3);
    const [hit] = ray.intersectObject(mesh);
    assert.equal(volumeAtFace(geometry, hit?.faceIndex)?.title, title);
    assert.equal(volumeAtFace(geometry, end / 3 - 1)?.title, title);
    assert.ok(readingNotes[title].length <= 150, title);
  }
  assert.equal(volumeAtFace(geometry, -1), undefined);
  assert.equal(volumeAtFace(geometry, position.count / 3), undefined);
});

test('all 61 books match their texture strips in shelf order', () => {
  const art = readFileSync(new URL('../public/models/bookshelf/spines.svg', import.meta.url), 'utf8');
  const strips = art.split('</defs>')[1].split('<rect width="1280" height="192" fill=').slice(1);
  const editions = shelves.flatMap(row => row.editions);
  assert.deepEqual(shelves.map(row => row.editions.length), [7, 18, 18, 18]);
  assert.equal(new Set(editions.map(book => book.title)).size, 61);
  assert.equal(strips.length, 61);
  for (const [i, { title }] of editions.entries()) {
    const text = strips[i].replace(/<[^>]+>/g, '').replaceAll('&amp;', '&').replace(/\s+/g, ' ').toLowerCase();
    assert.ok(text.includes(title.toLowerCase()), title);
  }
});

test('the cabinet itself has three clear upper bays with solid wood backs', async () => {
  const glb = readFileSync(new URL('../public/models/bookshelf/bookshelf.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '');
  scene.updateMatrixWorld(true);
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1));
  for (const base of [.524, .945, 1.36]) {
    for (let x = -.4; x <= .4; x += .025) {
      for (const height of [.025, .14, .25, .35]) {
        ray.ray.origin.set(x, base + height, .2);
        const [hit] = ray.intersectObject(scene);
        assert.ok(hit && Math.abs(hit.point.z + .119) < .001, `Obstruction at ${x}, ${base + height}`);
      }
    }
  }
});

test('books rest on the wood and fit within the cabinet', () => {
  // Limits measured on the fitted Meshy model, relative to the plinth.
  const bounds = [
    { base: .126, top: .49, right: .42 },
    { base: .524, top: .91, right: .42 },
    { base: .945, top: 1.329, right: .42 },
    { base: 1.36, top: 1.733, right: .42 },
  ];
  for (const [i, row] of shelves.entries()) {
    const books = shelfBooks([row]);
    books.computeBoundingBox();
    const { min, max } = books.boundingBox;
    assert.ok(Math.abs(min.y - bounds[i].base) < .001 && max.y < bounds[i].top);
    assert.ok(min.x > -.42 && max.x < bounds[i].right);
    assert.ok(min.z > -.119 && max.z < .15);
    assert.ok(books.attributes.uv.array.every(v => v >= 0 && v <= 1));
  }
});

test('each front binding samples a separate strip in its shelf’s texture column', () => {
  const { position, normal, uv } = shelfBooks().attributes;
  const strips = new Set();
  for (let i = 0; i < position.count; i += 3) {
    // The printed faces point forward and span the texture. Boards and page
    // blocks sample a single colour at all three vertices of each triangle.
    if (normal.getZ(i) < .99 || normal.getZ(i + 1) < .99 || normal.getZ(i + 2) < .99) continue;
    const us = [uv.getX(i), uv.getX(i + 1), uv.getX(i + 2)];
    if (Math.max(...us) - Math.min(...us) < .15) continue;
    const column = Math.floor(uv.getX(i) * 4);
    assert.equal(column, shelves.findLastIndex(row => position.getY(i) >= row.base - .001));
    strips.add(column + '/' + Math.floor((1 - uv.getY(i)) * 18));
  }
  for (const row of shelves) {
    row.editions.forEach(({ title }, i) => assert.ok(strips.has(row.column + '/' + i), title));
  }
});
