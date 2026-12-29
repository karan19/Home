import { BufferGeometry, Color, Group, Mesh } from 'three';
import { exportObjectAsGlb, shouldSkipExport } from '../utils/exportGlb.js';

// GLTFExporter ignores drawRange. Clip material groups explicitly, including
// the office printer's partially built model and any invisible helper faces.
function visibleGroups({ geometry, material }) {
  geometry = geometry.fullDetail ?? geometry;
  const limit = geometry.index?.count ?? geometry.attributes.position?.count ?? 0;
  const { start, count } = geometry.drawRange;
  const groups = Array.isArray(material) ? geometry.groups : [{ start: 0, count: limit, materialIndex: 0 }];
  const result = [];
  for (const group of groups) {
    const surface = Array.isArray(material) ? material[group.materialIndex] : material;
    if (!surface?.visible || surface.isShaderMaterial || surface.isTroikaTextMaterial || !surface.color) continue;
    if (!surface.colorWrite || (surface.transparent && surface.opacity === 0)) continue;
    const from = Math.max(start, group.start);
    const to = Math.min(limit, start + count, group.start + group.count);
    if (to - from >= 3) result.push({ start: from, count: to - from, materialIndex: group.materialIndex });
  }
  return result;
}

function visit(node, action, parent) {
  if (!node || shouldSkipExport(node)
    || node.isLight || node.isCamera || node.isLine || node.isPoints || node.isSprite) return;
  // The roof toggle hides the slab and its edge lights only for viewing.
  if (!node.visible && node.name !== 'Roof' && !node.userData.exportAlways) return;
  const groups = node.isMesh ? visibleGroups(node) : null;
  if (groups && (!groups.length || node.count === 0)) return;
  const result = action(node, groups, parent);
  for (const child of node.children) visit(child, action, result);
  return result;
}

export function countStreetTriangles(root) {
  let triangles = 0;
  visit(root, (node, groups) => {
    if (!groups) return;
    const instances = node.isInstancedMesh ? node.count : 1;
    for (const group of groups) triangles += Math.floor(group.count / 3) * instances;
  });
  return triangles;
}

// Standard glTF nodes preserve per-instance colour even in readers that
// ignore the custom _COLOR_0 attribute of EXT_mesh_gpu_instancing.
function expandInstances(source, geometry, material) {
  const group = new Group().copy(source, false);
  const shades = new Map(), tint = new Color();
  function tinted(surface) {
    const copy = surface.clone();
    copy.color?.multiply(tint);
    return copy;
  }
  for (let i = 0; i < source.count; i++) {
    let surface = material;
    if (source.instanceColor) {
      source.getColorAt(i, tint);
      const key = tint.toArray().join();
      if (!shades.has(key)) shades.set(key, Array.isArray(material) ? material.map(tinted) : tinted(material));
      surface = shades.get(key);
    }
    const instance = new Mesh(geometry, surface);
    instance.matrixAutoUpdate = false;
    source.getMatrixAt(i, instance.matrix);
    group.add(instance);
  }
  return group;
}

function snapshot(root) {
  const copies = new Map(), geometries = new Map();
  const result = visit(root, (source, groups, parent) => {
    let copy;
    if (source.isMesh) {
      const original = source.geometry.fullDetail ?? source.geometry;
      const partial = Array.isArray(source.material) || groups[0].start !== 0 ||
        groups[0].count !== (original.index?.count ?? original.attributes.position.count);
      // The exporter temporarily replaces indices and normals. Give it a private
      // attribute table, sharing the large read-only vertex buffers across props.
      let geometry = geometries.get(original);
      if (!geometry || partial) {
        geometry = new BufferGeometry();
        geometry.attributes = { ...original.attributes };
        geometry.index = original.index;
        geometry.morphAttributes = original.morphAttributes;
        geometry.morphTargetsRelative = original.morphTargetsRelative;
        if (partial) geometry.groups = groups;
        else geometries.set(original, geometry);
      }
      const surface = source.material.fullDetail ?? source.material;
      const material = partial && !Array.isArray(surface) ? [surface] : surface;
      if (source.isInstancedMesh) copy = expandInstances(source, geometry, material);
      else {
        copy = source.clone(false);
        copy.geometry = geometry;
        copy.material = material;
      }
    } else copy = source.clone(false);
    copy.visible = true;
    copy.name ||= '';
    copies.set(source, copy);
    parent?.add(copy);
    return copy;
  });

  // SkinnedMesh.clone() still points to live bones. Resolve them after all
  // siblings have been copied so both the resident and the table retain a pose.
  for (const [source, copy] of copies) {
    if (!source.isSkinnedMesh) continue;
    copy.skeleton = source.skeleton.clone();
    copy.skeleton.bones = source.skeleton.bones.map(bone => copies.get(bone));
  }
  return result;
}

export function exportStreetGlb(root) {
  return exportObjectAsGlb(root, 'street-19.glb', snapshot);
}
