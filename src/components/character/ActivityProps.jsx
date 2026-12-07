import React, { useEffect, useMemo } from 'react';
import { Color, CylinderGeometry, Float32BufferAttribute, MeshStandardMaterial } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addResidentFormation, residentFormationDepth } from './residentFormation';
import { FEEDING_FORMATION, STEP_HEIGHT } from './standingActivities';

// Bake each small prop in the same coordinate system as the posed body, so its
// surface and shadow dissolve at the same height as the hand holding it.
function makeProp(pose) {
  const parts = [];
  function add(geometry, color, x, y, z) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    const rgb = new Color(color);
    const data = new Float32Array(part.attributes.position.count * 3);
    for (let i = 0; i < data.length; i += 3) rgb.toArray(data, i);
    part.setAttribute('color', new Float32BufferAttribute(data, 3));
    parts.push(part.translate(x, y, z));
  }
  if (pose === 'feeding') {
    // The origin is at the soles. The two treads sit below them and the
    // upright supports finish at the loft floor.
    const plank = (w, h, d, x, y, z, color) => add(
      new RoundedBoxGeometry(w, h, d, 2, .007), color, x, y, z);
    const oak = '#b58251', walnut = '#755034';
    plank(.62, .036, .40, -.02, -.018, -.055, oak);
    plank(.62, .036, .225, -.02, -STEP_HEIGHT / 2 - .018, -.354, oak);
    for (const x of [-.288, .248]) {
      for (const z of [-.21, .1]) {
        plank(.045, STEP_HEIGHT - .036, .045, x, -(STEP_HEIGHT + .036) / 2, z, walnut);
      }
      plank(.045, STEP_HEIGHT / 2 - .036, .045, x, -STEP_HEIGHT * .75 - .018, -.424, walnut);
      plank(.04, .055, .55, x, -STEP_HEIGHT + .078, -.16, walnut);
      plank(.04, .048, .23, x, -STEP_HEIGHT / 2 - .06, -.325, walnut);
    }
    plank(.50, .062, .032, -.02, -.075, -.21, walnut);
    // Tip the open end down over the water, just inside the front glass.
    const tin = (r, h, offset, color) => add(new CylinderGeometry(r, r, h, 24)
      .translate(0, offset, 0).rotateX(2.12), color, -.034, 1.19, .253);
    tin(.041, .115, 0, '#244b51');
    tin(.042, .057, 0, '#f9bb5c');
    tin(.042, .008, .057, '#ebdfc3');
    tin(.036, .002, .061, '#99562f');
  } else if (pose === 'phone') {
    // The screen faces the resident, held landscape between his hands.
    const phone = (w, h, depth, offset, color) => add(
      new RoundedBoxGeometry(w, h, depth, 3, .005).translate(0, 0, offset)
        .rotateX(.65).rotateY(.56), color, .034, 1.185, .146);
    phone(.16, .078, .014, 0, '#162431');
    phone(.15, .069, .002, -.007, '#81aabe');
  } else if (pose === 'sketching') {
    // The graphite tip meets the sketchpad at y=.989.
    const pencil = (r1, r2, height, y, color) => {
      const part = new CylinderGeometry(r1, r2, height, 6).translate(0, y, 0).rotateZ(.44).rotateX(-.28);
      add(part, color, -.021, .989, .303);
    };
    pencil(.002, 0, .005, .0025, '#343537');
    pencil(.006, .002, .013, .0115, '#e1bd8e');
    pencil(.006, .006, .157, .0965, '#df8634');
    pencil(.0065, .0065, .014, .182, '#353c3d');
  }
  return parts.length ? mergeGeometries(parts) : null;
}

export default function ActivityProps({ pose, amount }) {
  const prop = useMemo(() => {
    const geometry = makeProp(pose);
    if (!geometry) return null;
    const formation = pose === 'feeding' ? FEEDING_FORMATION : undefined;
    const material = addResidentFormation(new MeshStandardMaterial({vertexColors: true}), amount, formation);
    return {geometry, material, customDepthMaterial: residentFormationDepth(amount, formation)};
  }, [pose, amount]);
  useEffect(() => () => {
    if (prop) Object.values(prop).forEach(resource => resource.dispose());
  }, [prop]);
  return prop && <mesh {...prop} castShadow dispose={null} />;
}
