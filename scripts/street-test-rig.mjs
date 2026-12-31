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

// Use the driveway model's uncompressed twin and the actual baked Carrera.
// The geometry and transmission tests don't need a browser image decoder.
export async function parkedModel(model) {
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
