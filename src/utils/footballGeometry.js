import * as THREE from 'three';

// Truncating each icosahedron corner produces twelve pentagons and twenty
// hexagons. Keep the panels and stitched edges together in one draw call.
export function footballGeometry(radius, smooth = false) {
  const ico = new THREE.IcosahedronGeometry(1);
  const points = ico.attributes.position;
  const white = new THREE.Color('#fff9e9'), black = new THREE.Color('#171c23');
  const seam = new THREE.Color('#73736d');
  const vertices = [], colors = [], normals = [];
  function triangle(a, b, c, color, split = smooth) {
    if (split) {
      const ab = a.clone().add(b).normalize();
      const bc = b.clone().add(c).normalize();
      const ca = c.clone().add(a).normalize();
      triangle(a, ab, ca, color, false);
      triangle(ab, b, bc, color, false);
      triangle(ca, bc, c, color, false);
      triangle(ab, bc, ca, color, false);
      return;
    }
    for (const point of [a, b, c]) {
      point.toArray(normals, normals.length);
      vertices.push(point.x * radius, point.y * radius, point.z * radius);
      color.toArray(colors, colors.length);
    }
  }
  function panelEdge(center, a, b, color) {
    const u = a.clone().lerp(center, .035).normalize();
    const v = b.clone().lerp(center, .035).normalize();
    triangle(center, u, v, color);
    triangle(u, a, b, seam);
    triangle(u, b, v, seam);
  }
  for (let i = 0; i < points.count; i += 3) {
    const face = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(points, i + j));
    const center = face[0].clone().add(face[1]).add(face[2]).normalize();
    for (let j = 0; j < 3; j++) {
      const a = face[j], b = face[(j + 1) % 3], c = face[(j + 2) % 3];
      const ab = a.clone().lerp(b, 1 / 3).normalize();
      const ac = a.clone().lerp(c, 1 / 3).normalize();
      const ba = b.clone().lerp(a, 1 / 3).normalize();
      panelEdge(a, ab, ac, black);
      panelEdge(center, ac, ab, white);
      panelEdge(center, ab, ba, white);
    }
  }
  ico.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  // Put a panel centre at the bottom so the ball rests exactly on the turf.
  return geometry.rotateZ(Math.atan2(1, (1 + Math.sqrt(5)) / 2));
}
