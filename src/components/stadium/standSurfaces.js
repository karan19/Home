import { BufferGeometry, Color, Float32BufferAttribute } from 'three';

// Batch all architectural surfaces with the same finish into a single mesh.
export function surfaces() {
  const vertices = [], colors = [], indices = [], uv = [];
  const tint = new Color();
  function quad(a,b,c,d, color = '#ffffff', top = color) {
    const start = vertices.length / 3;
    vertices.push(...a,...b,...c,...d);
    for (const paint of [color,color,top,top]) {
      tint.set(paint);
      colors.push(tint.r,tint.g,tint.b);
    }
    uv.push(0,0, 1,0, 1,1, 0,1);
    indices.push(start,start+1,start+2, start,start+2,start+3);
  }
  function finish() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    return geometry;
  }
  return {quad, finish};
}
