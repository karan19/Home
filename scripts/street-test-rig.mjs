import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Node has no browser image decoder. Keep the full skin, geometry and clip.
export function load(id) {
  const glb = readFileSync(new URL('../public/models/lofi-resident-v4/' + id + '.glb', import.meta.url));
  if (id === 'resident') {
    const end = 20 + glb.readUInt32LE(12);
    const doc = JSON.parse(glb.subarray(20, end));
    delete doc.images;
    delete doc.textures;
    delete doc.materials;
    for (const mesh of doc.meshes) for (const p of mesh.primitives) delete p.material;
    glb.fill(32, 20, end);
    glb.write(JSON.stringify(doc), 20);
  }
  return new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), '');
}
