// node scripts/bake-simready.mjs [source-folder] [optional single id]
// Source revision and full asset names are recorded in the exported catalog.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createGlb } from './simready-glb.mjs';

const input = process.argv[2] ?? 'artifacts/simready/glb';
const output = 'public/models/simready';
const original = 'https://huggingface.co/datasets/nvidia/simready-assets';
const conversion = 'https://huggingface.co/datasets/codepawl/simready-glb';
const revision = 'c8164c030c555b1fac02f4c4eebecb28e028d4d4';
const license = 'https://creativecommons.org/licenses/by/4.0/';
const turn = Math.PI/2;

// Material numbers below refer to the pinned GLBs. The fridge doors are always
// closed, so retain the dispenser and seals but omit internal racks and glass.
const props = {
  hood: ['appliance_extractor_a01','House',{
    budget:3000,yaw:-turn,color:256,maps:128,
    adjust(i,m,pbr) {
      if (i===0) pbr.metallicFactor = .55;
      if (i===2) m.emissiveFactor = [.35,.26,.14];
    },
  }],
  fridge: ['appliance_refrigerator_a01','House', {
    budget:9500, yaw:-turn, normalWeight:.045, color:256, maps:128,
    // The embossed badge alone is ten thousand tiny faces. Keep the chrome drip tray.
    keep:(i,name)=>name.startsWith('door_') ? ![0,16].includes(i) && !(i===2 && name.startsWith('door_01')) :
      name.startsWith('body_') && [4,6,7,8,12,14].includes(i),
    adjust(i,m,pbr) {
      if (i===4 || i===10 || i===18) {
        pbr.metallicFactor = .58;
        pbr.roughnessFactor = .85;
      }
    },
  }],
  toaster: ['appliance_toaster_a01','House',{budget:3100}],
  'coffee-table': ['furniture_table_coffee_low_a01','House',{budget:3600,yaw:turn,maps:128}],
  cooler: ['water_cooler_a01','House, Gym',{
    budget:5800,color:256,maps:128,
    keep:i=>![3,5,11,12,16].includes(i),
    adjust(i,m,pbr) {
      if (i===10) {
        pbr.baseColorFactor = [.035,.26,.55,1];
        pbr.roughnessFactor = .29;
      }
      if (i===15) {
        m.alphaMode = 'BLEND';
        pbr.baseColorFactor = [.75,.81,.88,.32];
      }
    },
  }],
  keyboard: ['computer_keyboard_a01','Office',{budget:7200,yaw:Math.PI,normalWeight:.065,maps:128}],
  mouse: ['computer_mouse_office_b01','Office',{budget:1800,color:128,maps:128}],
  monitor: ['computer_monitor_office_a01','Office',{budget:2700,maps:128}],
  'meeting-chair': ['warehouse_chair_office_amf_black_a01','Office',{budget:3800,yaw:-turn}],
  'desk-chair': ['chair_office_fabric_manager_a01','Office',{budget:6800,maps:128}],
  notebook: ['misc_notebook_a01','Office',{budget:750,color:128,maps:128}],
  // Protect the hard edges around the vents from shading across the doors.
  lockers: ['storage_locker_double_bench_b03','Gym',{budget:14500,targets:[11800,1800,800],maps:128,normalWeight:.17,error:.04}],
  towel: ['consumable_microfiber_towel_folded_large_a01','Gym',{budget:1250,error:.05,color:256}],
  'towel-stack': ['consumable_microfiber_towel_stack_folded_a01','Gym',{budget:6050,error:.05,color:256}],
  thermos: ['dishware_thermos_a01','Gym',{budget:2300,color:128,maps:128,keep:i=>i!==6}],
  // The supplier lays the bayonet bulb on its side, with glass toward +X.
  bulb: ['consumable_lightBulb_p21w_clear_a01','Street, House',{
    // Keep the two bayonet pins and the fine leads supporting the coil.
    roll:turn,budget:3550,targets:[2700,850],error:.009,normalWeight:.015,color:128,maps:64,
    adjust(i,m,pbr) {
      if (i===1) {
        m.alphaMode='BLEND';
        pbr.baseColorFactor=[.84,.94,1,.31];
        pbr.roughnessFactor=.115;
      }
    },
  }],
};

mkdirSync(output,{recursive:true});
const catalogFile = join(output,'catalog.json');
const catalog = process.argv[3] ? JSON.parse(readFileSync(catalogFile)) :
  {original,conversion,revision,license,models:{}};
for (const [id,[asset,rooms,opts]] of Object.entries(props)) {
  if (process.argv[3] && process.argv[3]!==id) continue;
  const glb = createGlb();
  const info = await glb.add(join(input,asset+'.glb'),id,opts);
  const bytes = glb.finish();
  writeFileSync(join(output,id+'.glb'),bytes);
  catalog.models[id] = {asset,rooms:rooms.split(', '),bytes:bytes.length,...info};
  console.log(id,bytes.length,info.triangles,info.draws,info.metres);
}
writeFileSync(catalogFile,JSON.stringify(catalog,null,2)+'\n');
