// Run from the repository root with the originals listed in public/models/simready/credits.txt.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createGlb } from './simready-glb.mjs';

const input = process.argv[2] ?? 'artifacts/simready/glb';
const glb = createGlb();
for (const [name,budget] of Object.entries({
  cake_h01:1900, cake_e01:2300, cake_g01:2100,
  croissant_b01:1950, donut_a01:2500, bagel_e01:1250,
})) {
  const result = await glb.add(join(input,'food_prepared_'+name+'.glb'),name,{
    budget, adjust:(_id,_m,pbr)=>{ pbr.metallicFactor = 0; },
  });
  console.log(name,result.triangles);
}
mkdirSync('public/models/simready',{recursive:true});
writeFileSync('public/models/simready/bakery.glb',glb.finish());
