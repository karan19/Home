import {
  CylinderGeometry, Group, MathUtils, Mesh,
  MeshStandardMaterial, Quaternion, SphereGeometry, Vector3,
} from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { applyRelaxedArms, captureBonePose, restoreBonePose } from '../components/character/bookReachPose.js';
import { solveLimb } from '../components/character/residentIK.js';
import { cafeCenter } from './plan.js';
import { createGrip, knuckleRoll } from './grip.js';

const [x, floor, z] = cafeCenter;
const counter = floor + 1.0745;
const cupHeight = .08;
const blend = (t, a, b) => MathUtils.smootherstep(t, a, b);
const windowed = (t, a, b, c, d) => blend(t, a, b) - blend(t, c, d);
const green = '#175348', cream = '#fff1d8';

export const station = {
  position: [x + .6, floor, z - .55],
  heading: Math.PI,
  duration: 9,
  stage: t => t < 1.85 ? 'Ordering coffee' : t < 3.55 ? 'Coffee is ready'
    : t < 4.75 ? 'Picking up the coffee' : t < 7.6 ? 'Taking a sip' : 'Thanking the barista',
  view: { angle: -1.05, slope: .68, width: 3.16, height: 1.08, dx: .15, dz: -.8 },
};

function part(parent, geometry, color, y = 0, z = 0) {
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ color, roughness: .72 }));
  mesh.position.set(0, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeCup() {
  const cup = new Group();
  cup.name = 'Chapter 19 takeaway';
  part(cup, new CylinderGeometry(.054, .041, .148, 32), cream, -.006);
  part(cup, new CylinderGeometry(.053, .047, .065, 32), green);
  part(cup, new CylinderGeometry(.059, .06, .009, 32), '#39291f', .07);
  part(cup, new CylinderGeometry(.049, .055, .008, 32), '#593d29', .078);
  const bean = part(cup, new SphereGeometry(.016, 16, 10), '#e6b96f', 0, .051);
  bean.scale.set(.64, 1, .2);
  bean.rotation.z = -.53;
  return cup;
}

// The v4 mesh's undeformed positions are in metres. Interpolate those
// coordinates, then draw the apron per pixel so its edges follow the fabric
// without changing the shirt texture or depending on triangle density.
function apron(shader) {
  shader.vertexShader = 'varying vec3 apronPoint;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\n apronPoint = position;');
  shader.fragmentShader = 'varying vec3 apronPoint;\n' + shader.fragmentShader.replace(
    '#include <color_fragment>', `#include <color_fragment>
    {
      vec3 p = apronPoint;
      float side = abs(p.x);
      float width = mix(.17, .108, smoothstep(1.045, 1.255, p.y));
      float bib = min(min(width - side, min(p.y - .855, 1.295 - p.y)), p.z - .025);
      float belt = min(.023 - abs(p.y - 1.045), .20 - side);
      float strap = .015 - abs(side - (.082 + .028 * smoothstep(1.29, 1.46, p.y)));
      strap = min(strap, min(p.y - 1.04, 1.49 - p.y));
      float cloth = max(max(bib, belt), strap);
      float edge = max(.001, .55 * fwidth(cloth));
      float stud = .006 - length(vec2(side - .082, p.y - 1.277));
      vec2 badge = p.xy - vec2(.0, 1.215);
      badge = mat2(.866, .5, -.5, .866) * badge;
      float bean = min(.024 - length(badge * vec2(1.5, 1.)), abs(badge.x) - .002);
      float gold = smoothstep(-.001, .001, max(bean, stud)) * step(.05, p.z);
      vec3 thread = mix(vec3(.008, .087, .065), vec3(.91, .57, .18), gold);
      diffuseColor.rgb = mix(diffuseColor.rgb, thread, smoothstep(-edge, edge, cloth));
    }`);
}

function makeBarista(body) {
  const model = clone(body);
  model.name = 'Chapter 19 barista';
  model.updateMatrixWorld(true);
  model.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.geometry = mesh.geometry.clone();
    mesh.material = mesh.material.clone();
    mesh.material.roughness = .85;
    mesh.material.onBeforeCompile = apron;
  });
  // The resident rig uses centimetres for bone-local attachments.
  const cap = new Group();
  model.getObjectByName('Head').add(cap);
  cap.scale.setScalar(100);
  cap.position.set(-1.2, 17.5, -1);
  const crown = part(cap, new SphereGeometry(.123, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), green);
  crown.scale.set(1, .83, 1.06);
  part(cap, new CylinderGeometry(.126, .128, .032, 32), green, -.009);
  part(cap, new SphereGeometry(.113, 24, 10), green, -.019, .085).scale.set(1, .055, .88);
  part(cap, new SphereGeometry(.023, 16, 10), cream, .022, .124).scale.z = .3;
  applyRelaxedArms(model, model);
  model.position.set(x + .90, floor, z - 2.16);
  return model;
}

function joints(root) {
  const bone = name => root.getObjectByName(name);
  const arm = side => [bone(side + 'Arm'), bone(side + 'ForeArm'), bone(side + 'Hand')];
  return { waist: bone('Spine02'), head: bone('Head'), left: arm('Left'), right: arm('Right') };
}

// On this skeleton +Y runs from the wrist to the fingertips. Match the cup
// tilt and turn the two palms toward the opposite sides of the same sleeve.
const grip = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)
  .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2 - knuckleRoll));
const reverse = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI);
function reach(rig, cup, serving, weight) {
  if (weight <= 0) return;
  const sign = serving ? 1 : -1;
  // Raise the hand clear of the near edge before extending across the bar.
  const lift = blend(weight, 0, .6), extend = blend(weight, .53, 1);
  const handle = new Vector3(-sign * .074, -.004, -sign * .115)
    .applyQuaternion(cup.quaternion).add(cup.position);
  const target = new Vector3(x + (serving ? .64 : .86), floor + 1.28, z - (serving ? 2.18 : .59))
    .lerp(handle, extend);
  target.y += .055 * Math.sin(Math.PI * extend);
  const hand = rig.right[2];
  const rotation = hand.getWorldQuaternion(new Quaternion());
  target.lerp(hand.getWorldPosition(new Vector3()), 1 - lift);
  const pole = new Vector3(target.x - sign * .29, floor + 1.09, target.z - sign * .38);
  solveLimb(...rig.right, target, pole, blend(lift, 0, .26));
  const turn = cup.quaternion.clone();
  if (!serving) turn.multiply(reverse);
  hand.quaternion.copy(hand.parent.getWorldQuaternion(new Quaternion()).invert())
    .multiply(rotation.slerp(turn.multiply(grip), lift));
}

// Reach already eases each phase separately. Feed it a linear clock so
// raising and extending the arm each get half of the travel time.
const reachTime = (t, start, grab, release, end) =>
  MathUtils.clamp(Math.min((t - start) / (grab - start), (end - t) / (end - release)), 0, 1);

export function createActivity(scene, body) {
  const group = new Group(), barista = makeBarista(body), cup = makeCup();
  group.add(barista, cup);
  const rest = captureBonePose(barista);
  const staff = joints(barista), guest = joints(scene);
  const guestGrip = createGrip(scene,true), staffGrip = createGrip(barista,true);
  function pose(time) {
    const t = time ?? 0;
    restoreBonePose(rest);
    const serve = windowed(t, 1.35, 2.28, 3.68, 4.52);
    const take = windowed(t, 2.52, 3.48, 7.32, 8.16);
    staffGrip(windowed(t,2.13,2.3,3.68,3.85));
    guestGrip(windowed(t,3.32,3.55,7.32,7.49));
    const offer = windowed(t, 2.24, 3.4, 3.68, 4.36);
    const lean = windowed(t, 2.7, 3.46, 3.71, 4.65);
    const drink = windowed(t, 4.41, 5.51, 6.35, 7.27);
    const tilt = windowed(t, 5.48, 5.92, 6.02, 6.36);
    staff.waist.rotateX(.08 + .35 * offer);
    staff.waist.rotateY(.12 + .65 * offer);
    staff.head.rotateY(-.65 * offer);
    staff.head.rotateX(.18 * serve + .2 * windowed(t, .8, 1.1, 1.16, 1.5) - .22 * offer);
    barista.updateMatrixWorld(true);

    // The drink travels along the countertop until both hands meet, then
    // moves to the customer's side and lifts to the mouth around the rim.
    const slide = blend(t, 2.24, 3.4), pull = blend(t, 3.68, 4.53);
    cup.position.set(x + .75, counter + cupHeight, z - 1.72 + .365 * slide + .315 * pull);
    cup.rotation.x = .59 * tilt;
    if (time !== null) {
      const order = windowed(t, .1, .62, 1.1, 1.74);
      guest.waist.rotateX(.43 * lean + .08 * drink);
      guest.waist.rotateY(.77 * lean);
      guest.head.rotateY(-.77 * lean - .12 * order);
      guest.head.rotateX(.16 * order + .16 * take - .22 * lean - .19 * tilt +
        .18 * windowed(t, 7.78, 8.14, 8.23, 8.7));
      scene.updateMatrixWorld(true);
      solveLimb(...guest.left, new Vector3(x + .37, floor + 1.17, z - .63),
        new Vector3(x + .22, floor + .91, z - .28), order);
      const mouth = guest.head.localToWorld(new Vector3(-.4, 4.3, 9.65));
      const rim = new Vector3(0, .082, .044).applyQuaternion(cup.quaternion);
      cup.position.lerp(mouth.sub(rim), drink);
      reach(guest, cup, false, reachTime(t, 2.52, 3.48, 7.32, 8.16));
      scene.updateMatrixWorld(true);
    }
    reach(staff, cup, true, reachTime(t, 1.35, 2.28, 3.68, 4.52));
    group.updateMatrixWorld(true);
  }
  pose(null);
  return { group, pose, dispose() {
    group.traverse(object => {
      if (!object.isMesh) return;
      object.skeleton?.dispose();
      object.geometry.dispose();
      object.material.dispose();
    });
  } };
}
