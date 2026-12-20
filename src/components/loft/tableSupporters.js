import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute,
  InstancedMesh, Object3D, ShaderMaterial,
} from 'three';

// Millimetres in the template, metres in the table. Regions are the shirt,
// face, hair, sleeves, hands and scarf. All share one draw per tier.
function spectator() {
  const vertices = [], details = [], indices = [];
  function vertex(x, y, z, region, shade) {
    details.push(region, shade);
    return vertices.push(x, y, z) / 3 - 1;
  }
  function ring(x, y, z, w, d, n, region, shade) {
    const start = vertices.length / 3;
    for (let i = 0; i < n; i++) {
      const angle = 2 * Math.PI * i / n;
      vertex(x + w * Math.sin(angle), y, z + d * Math.cos(angle), region,
        shade * (.85 + .15 * Math.cos(angle - .65)));
    }
    return start;
  }
  function band(a, b, n) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      indices.push(a+i, a+j, b+i, b+i, a+j, b+j);
    }
  }
  const waist = ring(0, .5, 0, 6.5, 5.5, 6, 0, .28);
  const shoulders = ring(0, 18, 1, 8.4, 5.7, 6, 0, .93);
  const collar = ring(0, 22, 1, 3.3, 3.4, 6, 0, 1.13);
  band(waist, shoulders, 6);
  band(shoulders, collar, 6);

  const chin = ring(0, 21, 1.6, 3.2, 3.2, 5, 1, .6);
  const brow = ring(0, 29, 1.7, 5.1, 5, 5, 1, 1.04);
  const hair = ring(0, 29, 1.7, 5.1, 5, 5, 2, .68);
  const crown = ring(0, 32, 1.3, 4.3, 4.2, 5, 2, 1.05);
  const top = vertex(0, 34, 1.3, 2, 1.2);
  band(chin, brow, 5);
  band(hair, crown, 5);
  for (let i = 0; i < 5; i++) indices.push(crown+i, crown+(i+1)%5, top);

  for (const side of [-1, 1]) {
    const arm = ring(side*6.4, 17, 1, 2.6, 2.6, 3, 3, .8);
    const elbow = ring(side*8.7, 26, 2.5, 2, 2, 3, 4, .72);
    const hand = ring(side*9.1, 35, 1.4, 1.5, 1.6, 3, 4, 1);
    band(arm, elbow, 3);
    band(elbow, hand, 3);
    indices.push(hand, hand+1, hand+2);
  }
  const scarf = vertex(-12, 33, 1, 5, .75);
  vertex(12, 33, 1, 5, .75);
  vertex(-12, 37, 1, 5, 1.2);
  vertex(12, 37, 1, 5, 1.2);
  indices.push(scarf, scarf+1, scarf+2, scarf+2, scarf+1, scarf+3);

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('detail', new Float32BufferAttribute(details, 2));
  geometry.setIndex(indices);
  return geometry;
}

const vertexShader = `
  attribute vec2 detail;
  attribute vec3 kit, skin, hair;
  attribute vec4 fan;
  uniform float clock, excitement, side;
  varying vec3 tint;
  void main() {
    float phase = fan.x;
    float team = fan.y;
    float energy = excitement * (team * side < 0.0 ? .13 : 1.0);
    float beat = sin(3.2 * clock + phase);
    float bounce = .5 + .5 * sin(8.0 * clock + phase);
    vec3 p = position;
    float region = detail.x;
    vec3 fabric = kit;
    if (region < .5 && team > 0.0 && fan.z > .36 && abs(p.x) < 2.0) fabric = vec3(.96);
    if (region > .5 && region < 1.5) fabric = skin;
    if (region > 1.5 && region < 2.5) fabric = hair;
    if (region > 2.5) {
      // Rotate each arm about its shoulder. Scarf holders keep both hands
      // overhead while other fans raise one or both as the shot goes in.
      if (region > 4.5) {
        if (fan.w < .5) p = vec3(0.0);
        fabric = team > 0.0 ? vec3(.32, .75, 1.) : vec3(1., .072, .075);
      } else {
        if (region > 3.5) fabric = skin;
        float up = max(fan.w, smoothstep(.72, .96, fan.z + sign(p.x) * .12));
        up = max(up, energy * (.75 + .25 * bounce));
        float angle = (1.0-up) * (2.67 + .15 * beat) + .09 * beat;
        float c = cos(angle), s = sin(angle);
        p.yz = mat2(c,s,-s,c) * (p.yz - vec2(17.,1.)) + vec2(17.,1.);
      }
    }
    float weight = clamp(p.y / 23., 0., 1.);
    p.x += weight * (.6 + energy) * beat;
    p.y += weight * (.55 * beat + energy * (3. + 4. * bounce));
    tint = fabric * detail.y;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.);
  }
`;
const fragmentShader = `
  varying vec3 tint;
  void main() {
    gl_FragColor = vec4(tint, 1.);
    #include <colorspace_fragment>
  }
`;

const albiceleste = ['#6fc4f6', '#94d8ff', '#47b1eb', '#fffdf2', '#edf7ff', '#223550'];
const bleus = ['#2d4dab', '#20367d', '#4165cf', '#f4f6ff', '#df344d', '#172653'];
const complexions = ['#754239', '#ad684b', '#d0916d', '#e5b28a', '#f0c7a3', '#8e593f'];
const hairstyles = ['#3a2521', '#231e1d', '#17161b', '#6a4635', '#997047', '#362621'];

const oranje=['#ff7514','#ff8d24','#e65e08','#f5f4ef','#ff6812','#ff5905'];
export function makeSupporters(seats,quarter=false) {
  const geometry = spectator();
  const uniforms = { clock: {value:0}, excitement: {value:0}, side: {value:0} };
  const material = new ShaderMaterial({ vertexShader, fragmentShader, uniforms, side:DoubleSide, toneMapped:false });
  const object = new InstancedMesh(geometry, material, seats.length);
  object.name = 'Table_Supporters';
  object.raycast = () => {};
  // Stable variation across replays. Animate from the replay clock on the
  // GPU, so pausing freezes every spectator and never rewrites seat data.
  let seed = 2022 + seats.length;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const transform = new Object3D(), paint = new Color();
  const kits = [], skins = [], hair = [], fans = [];
  function pick(palette, out) {
    paint.set(palette[Math.floor(random() * palette.length)])
      .multiplyScalar(.69 + .36 * random()).toArray(out, out.length);
  }
  seats.forEach(({ x, y, z, yaw, home }, i) => {
    const width = .00086 + random() * .00018;
    transform.scale.set(width, .00089 + random() * .00021, width);
    transform.position.set(x, y, z);
    transform.rotation.y = yaw + (random() - .5) * .42;
    transform.updateMatrix();
    object.setMatrixAt(i, transform.matrix);
    pick(home ? albiceleste : quarter?oranje:bleus, kits);
    pick(complexions, skins);
    pick(hairstyles, hair);
    fans.push(random()*Math.PI*2, home ? 1 : -1, random(), random() < .072 ? 1 : 0);
  });
  for (const [name, data, size] of [['kit',kits,3], ['skin',skins,3], ['hair',hair,3], ['fan',fans,4]]) {
    geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(data), size));
  }
  return {
    object,
    update(seconds, cheer, scoringSide = 0) {
      uniforms.clock.value = seconds;
      uniforms.excitement.value = cheer;
      uniforms.side.value = scoringSide;
    },
    dispose() {
      object.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
