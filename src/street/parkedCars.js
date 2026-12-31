import { Box3, MeshPhysicalMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { road } from './plan.js';
import { addresses } from './addresses.js';
import { vehicleSizes } from '../config/outsideCoordinates.js';

export const vehicles = [
  // The 675LT's paint atlas is already orange. These tints give copper and red.
  { x:-19.5, z:11.8, model:'mclaren', tint:'#b9d3ff' },
  { x:34.5, z:11.8, model:'carrera', tint:'#6091ba' },
  { x:-6.9, z:16.17, model:'carrera', tint:'#277476' },
  { x:9.25, z:11.78, model:'carrera', tint:'#e5aa44' },
  { x:23.3, z:16.17, model:'mclaren', tint:'#c14bb4' },
];

// Reuse the same five cars, with one bay by every stop and two at home.
const bays=[
  [addresses.home-10.5,11.8],[addresses.gym-9,16.17],[addresses.home+12,16.17],
  [addresses.cafe-9,11.78],[addresses.office-10.5,16.17],
];
export const streetVehicles=vehicles.map((car,i)=>({...car,x:bays[i][0],z:bays[i][1]}));

const direction = z => z < (road.near + road.far) / 2 ? -1 : 1;

export function parkingLines(box,cars=vehicles) {
  for (const {x,z} of cars) {
    const dir = direction(z);
    const edge = dir < 0 ? road.near : road.far;
    for (const side of [-1,1]) {
      box(x+side*2.75,-.098,edge-dir*1.33,.07,.012,2.06,'#dbd6bd');
      box(x+side*2.4675,-.098,edge-dir*2.32,.495,.012,.07,'#dbd6bd');
    }
  }
}

function finish(source, paint) {
  const material = paint ? new MeshPhysicalMaterial({
    name:source.name, map:source.map, metalness:.36, roughness:.25,
    clearcoat:.83, clearcoatRoughness:.12,
  }) : source.clone();
  if (material.transmission > 0) {
    // The window atlas has alpha. Avoid a second render of the whole street.
    material.transmission = 0;
    material.transmissionMap = null;
    material.transparent = true;
    material.depthWrite = false;
    material.roughness = .1;
  }
  if (source.name.endsWith('_wheel')) {
    material.metalness = .53;
    material.roughness = .32;
  }
  return material;
}

// Both cars face +Z. Flatten each model once so its wheels, doors and trim
// take one draw per material across all bays. Leave the driveway cache intact.
export function carBatches(scene, model, cars=vehicles) {
  const spots = cars.filter(car => car.model === model);
  const groups = new Map();
  scene.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(scene,true);
  const center = bounds.getCenter(new Vector3());
  const scale = vehicleSizes[model].length / (bounds.max.z-bounds.min.z);
  scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    const g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    g.translate(-center.x,-bounds.min.y,-center.z);
    // The McLaren's mirrored wheels already have reversed source indices.
    // In model space both sides face outward without another winding flip.
    if (!groups.has(mesh.material)) groups.set(mesh.material,[]);
    groups.get(mesh.material).push({g,name:mesh.parent?.name || mesh.name});
  });
  return Array.from(groups, ([source,pieces]) => {
    const paint = source.name === 'paint' || source.name === 'Vehicle_Exterior_mm_ext';
    const glossy = paint || /window|glass|silver|lights|_wheel|tex_shiny/.test(source.name);
    // Keep the source part boundaries. The occupied car can articulate its
    // doors and wheels without unpacking each of the five parked cars.
    const geometry = pieces.length === 1 ? pieces[0].g : mergeGeometries(pieces.map(p=>p.g));
    const parts=pieces.map(({g,name})=>({name,count:g.index.count}));
    const material = finish(source,paint);
    const items = spots.map(({x,z,tint}) =>
      [x,-.105,z,scale,scale,scale,paint?tint:'#ffffff',direction(z)*Math.PI/2]);
    return {geometry,material,items,glossy,model,scale,parts,paint};
  });
}
