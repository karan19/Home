import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { players, rods, rodHeight, gripCenter } from '../../config/foosball.js';
import { kit } from './foosballFinish.js';

const ebony = '#20232a', brass = '#e1b471', walnut = '#804832', cream = '#fff9e9';
const pair = [-1, 1];

// Batch by finish and pivot instead of rendering every cuff and bead separately.
function batch() {
  const pieces = [];
  function add(shape, color, x, y, z) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.deleteAttribute('uv');
    const rgb = new Float32Array(g.attributes.position.count * 3);
    const tint = new T.Color(color);
    for (let i = 0; i < rgb.length; i += 3) tint.toArray(rgb, i);
    g.setAttribute('color', new T.BufferAttribute(rgb, 3));
    pieces.push(g.translate(x, y, z));
  }
  return {
    box: (color, x, y, z, w, h, d, radius = 0) => add(radius
      ? new RoundedBoxGeometry(w, h, d, 1, radius)
      : new T.BoxGeometry(w, h, d), color, x, y, z),
    rod: (color, x, y, z, radius, length) =>
      add(new T.CylinderGeometry(radius, radius, length, 16).rotateX(Math.PI / 2), color, x, y, z),
    finish: () => mergeGeometries(pieces),
  };
}

function cabinet(body, metal) {
  body.box('#4d2c22', 0, .897, 0, 1.75, .04, .89, .006);
  for (const sign of pair) {
    body.box(walnut, 0, .982, sign * .42, 1.75, .15, .05, .006);
    body.box('#b4784b', 0, 1.056, sign * .42, 1.74, .006, .045, .002);
    metal.box(brass, 0, 1.059, sign * .41, 1.724, .002, .0025);
    // Leave a recessed mouth for the goal, lined with dark timber.
    for (const end of pair) {
      body.box(walnut, sign * .8075, .982, end * .255, .135, .15, .28, .006);
      body.box('#bf8254', sign * .8075, 1.056, end * .255, .132, .006, .276, .002);
      body.box(cream, sign * .745, .963, end * .115, .013, .092, .012, .002);
      body.box(ebony, sign * .808, 1.073, end * .175, .032, .032, .015, .005);
    }
    body.box('#291d1a', sign * .812, .917, 0, .13, .002, .23);
    body.box('#211916', sign * .861, .963, 0, .028, .093, .232);
    body.box(walnut, sign * .8075, 1.032, 0, .135, .05, .232, .004);
    body.box(cream, sign * .745, 1.006, 0, .013, .012, .24, .002);
    metal.rod(brass, sign * .808, 1.077, 0, .003, .35);
    // Five beads per end, set to the 4–2 shootout.
    const scored = sign < 0 ? 4 : 2;
    for (let i = 0; i < 5; i++) {
      const z = (i < scored ? -.146 : .146 - .032 * 4) + i * .032;
      body.rod(sign < 0 ? '#71c7fa' : '#182e5e', sign * .808, 1.077, z, .018, .026);
      metal.rod(brass, sign * .808, 1.077, z, .0184, .003);
    }
  }
}

// The first grip slides independently of the batched shafts and cabinet.
function replayGrip() {
  const grip = batch();
  grip.rod('#c7d3dc', 0, 0, -.17, .008, .18);
  grip.rod('#edae45', 0, 0, 0, .03, .196);
  for (const sign of pair) {
    grip.rod(ebony, 0, 0, sign * .084, .0306, .013);
    grip.rod('#ffe19b', 0, 0, sign * .094, .031, .008);
    for (let i = 1; i <= 3; i++) grip.rod('#ab6426', 0, 0, sign * i * .019, .0304, .002);
  }
  grip.rod(ebony, 0, 0, .099, .023, .004);
  grip.rod('#76cefb', 0, 0, .102, .015, .003);
  return grip.finish();
}

function hardware(body, metal, shafts) {
  for (const { x, side } of rods) {
    // Only the section over the pitch retracts during a replay. Leave both
    // exterior sections connecting the grips and end stops to the bearings.
    shafts.rod('#c7d3dc', x, rodHeight, 0, .008, .79);
    if (x !== rods[0].x) metal.rod('#c7d3dc', x, rodHeight, side * .49, .008, .19);
    metal.rod('#c7d3dc', x, rodHeight, -side * .455, .008, .12);
    for (const sign of pair) {
      metal.rod(brass, x, rodHeight, sign * .446, .023, .008);
      body.rod(ebony, x, rodHeight, sign * .45, .015, .012);
      body.rod(ebony, x, rodHeight, sign * .385, .015, .019);
    }
    body.rod(ebony, x, rodHeight, -side * .52, .012, .022);
    if (x === rods[0].x) continue;
    body.rod(ebony, x, rodHeight, side * gripCenter, .025, .196);
    for (const z of [.566, .741]) metal.rod(brass, x, rodHeight, side * z, .0254, .006);
    body.rod(side === 1 ? '#76cefb' : '#2f5798', x, rodHeight, side * .753, .019, .004);
  }
}

function uniform(body, player, index) {
  const { x, z, side, keeper } = player;
  const color = kit(player);
  const shorts = keeper ? color : side === 1 ? cream : '#122340';
  const trim = side === 1 ? '#182536' : '#f2c675';
  body.box(shorts, x, .966, z, .033, .017, .048, .004);
  body.box(keeper ? color : side === 1 ? cream : '#253967', x, .947, z, .023, .03, .033, .004);
  body.box(color, x, .952, z, .024, .004, .034);
  body.box(ebony, x + side * .003, .929, z, .035, .015, .04, .003);
  body.box('#d59765', x, 1.019, z, .024, .014, .024, .004);
  for (const sign of pair) {
    body.box(color, x, .999, z + sign * .03, .032, .028, .017, .006);
    body.box(trim, x, .987, z + sign * .031, .032, .004, .016, .001);
    body.box('#dc9e6a', x, .978, z + sign * .031, .023, .015, .013, .004);
  }
  const shirt = new RoundedBoxGeometry(.038, .045, .051, 1, .006);
  const { position, uv } = shirt.attributes;
  // Project the two oppositely facing sides separately to keep both numbers upright.
  for (let i = 0; i < position.count; i++) {
    const u = .5 - Math.sign(position.getX(i)) * position.getZ(i) / .054;
    const v = .5 + position.getY(i) / .048;
    uv.setXY(i, (index % 8 + u) / 8, (3 - Math.floor(index / 8) + v) / 4);
  }
  return shirt.translate(x, .994, z);
}

// The rigid wooden figure and its atlas-mapped shirt share one player bone.
function bindPlayer(geometry, index) {
  const count = geometry.attributes.position.count;
  const indices = new Uint16Array(count * 4);
  const weights = new Float32Array(count * 4);
  for (let i = 0; i < count * 4; i += 4) {
    indices[i] = index;
    weights[i] = 1;
  }
  geometry.setAttribute('skinIndex', new T.BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new T.BufferAttribute(weights, 4));
  return geometry;
}

export function tableParts() {
  const body = batch(), metal = batch(), shafts = batch();
  cabinet(body, metal);
  hardware(body, metal, shafts);
  const figures = [], shirts = [];
  players.forEach((player, i) => {
    const figure = batch();
    shirts.push(bindPlayer(uniform(figure, player, i), i));
    figures.push(bindPlayer(figure.finish(), i));
  });
  return {
    body: body.finish(), metal: metal.finish(), shafts: shafts.finish(), handle: replayGrip(),
    figures: mergeGeometries(figures), shirts: mergeGeometries(shirts),
  };
}

// The source toy faces +Z. Paint the relief once in model space and instance
// the same carving on both teams, rotating opposing rows toward each other.
export function paintedHead(source) {
  const geometry = source.clone();
  const p = geometry.attributes.position;
  const rgb = new Float32Array(p.count * 3);
  const maple = new T.Color('#edae79'), hair = new T.Color('#493027'), ink = new T.Color('#25191a');
  const tint = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const line = .34 + x * .16 - .8 * Math.max(0, .5 - z);
    const eyes = z > .48 && Math.hypot(Math.abs(x) - .31, y + .052) < .09;
    const smile = z > .46 && Math.abs(x) < .21 && Math.abs(y + .54 - 1.3 * x * x) < .026;
    tint.copy(maple).lerp(hair, T.MathUtils.smoothstep(y, line - .035, line + .035));
    if (eyes || smile) tint.copy(ink);
    tint.toArray(rgb, i * 3);
  }
  geometry.setAttribute('color', new T.BufferAttribute(rgb, 3));
  geometry.computeVertexNormals();
  return geometry.scale(.027, .027, .027);
}
