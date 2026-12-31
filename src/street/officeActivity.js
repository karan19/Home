import {
  CanvasTexture, Euler, Group, MathUtils, Mesh, MeshBasicMaterial,
  PlaneGeometry, Quaternion, SRGBColorSpace, Vector3,
} from 'three';
import { solveLimb } from '../components/character/residentIK.js';
import { officeCenter } from './plan.js';
import { knuckleRoll } from './grip.js';

// Studio 19 is rotated π. Its front engineering workstation is on a 38 mm rug.
const [x, y, z] = [officeCenter[0] - 2.23, officeCenter[1] + .038, officeCenter[2] + .51];
export const station = {
  position: [x, y, z], heading: 0, duration: 12,
  stage: t => t < 1.65 ? 'Taking a seat' : t < 3 ? 'Settling in' : t > 6.4 && t < 7.65 ? 'Reviewing the screen' : 'Typing at the desk',
  view: { angle: 2.31, slope: .68, width: 2.45, height: .84, dz: .34 },
};

const point = (dx, dy, dz) => new Vector3(x + dx, y + dy, z + dz);
const { smoothstep, lerp } = MathUtils;

// Draw onto the right monitor's glass. Sample by character index so seeking
// backwards also undoes keystrokes, without repainting every frame.
function editor(group) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const geometry = new PlaneGeometry(.605, .385);
  const material = new MeshBasicMaterial({ map: texture, toneMapped: false });
  const screen = new Mesh(geometry, material);
  screen.position.copy(point(-.334, 1.092, 1.065));
  screen.rotation.set(.033, Math.PI, 0, 'YXZ');
  group.add(screen);
  const text = '  const next = route[index];\n  return next;';
  let previous = -1;
  function draw(t) {
    const elapsed = Math.max(0, Math.min(t, 6.4) - 3) + Math.max(0, t - 7.65);
    const count = Math.round(text.length * elapsed / 7.75);
    if (count === previous) return;
    previous = count;
    ctx.fillStyle = '#142332';
    ctx.fillRect(0, 0, 768, 480);
    ctx.fillStyle = '#28394a';
    ctx.fillRect(0, 0, 768, 52);
    ctx.font = '22px monospace';
    ctx.fillStyle = '#bcd0de';
    ctx.fillText('  studio   /   street.js', 16, 34);
    const rows = ['// Next stop on the street', 'const route = [', '  "Home", "Café", "Studio 19"', '];', '',
      'function stopAt(index) {', ...text.slice(0, count).split('\n'), '}'];
    rows.forEach((line, i) => {
      ctx.fillStyle = '#678096';
      ctx.fillText(i + 1, 28, 100 + i * 38);
      ctx.fillStyle = i === 0 ? '#86b3a2' : i === 2 ? '#f7bc80' : i === 5 ? '#b8abff' : '#cae6eb';
      ctx.fillText(line, 74, 100 + i * 38);
    });
    ctx.fillStyle = '#78d7bf';
    ctx.fillRect(76 + ctx.measureText(rows.at(-2)).width, 78 + (rows.length - 2) * 38, 3, 27);
    texture.needsUpdate = true;
  }
  return { draw, dispose() { texture.dispose(); material.dispose(); geometry.dispose(); } };
}

function orient(bone, world, weight = 1) {
  const local = bone.parent.getWorldQuaternion(new Quaternion()).invert().multiply(world);
  bone.quaternion.slerp(local, weight);
  bone.updateWorldMatrix(false, true);
}

export function createActivity(scene) {
  const group = new Group();
  group.name = 'Engineering monitor';
  const screen = editor(group);
  const type=createDeskPose(scene);
  let chair, retryAt = 0;
  function pose(t) {
    group.visible = t != null;
    if (t == null) {
      if (chair) chair.position.set(-.45, 0, 1.9);
      return;
    }
    if (!chair?.parent && performance.now() >= retryAt) {
      let root = group;
      while (root.parent) root = root.parent;
      chair = root.getObjectByName('Engineering desk chair');
      retryAt = performance.now() + 250;
    }
    const {pull,seatZ}=chairOffset(t);
    if (chair) chair.position.set(-.45 * (1 - pull), 0, 1.23 - seatZ);
    screen?.draw(t);
    type(t);
  }
  return { group, pose, dispose() { pose(null); screen?.dispose(); } };
}

export function chairOffset(t) {
  const pull=smoothstep(t,.74,1.43);
  return {pull,seatZ:-.67+.29*pull+.315*smoothstep(t,1.65,2.84)};
}

// The office uses world coordinates. Floating workstations and researchers
// use a local basis so hands, elbows and feet follow the deck's tangent.
export function createDeskPose(scene,frame) {
  const target=frame ? (x,y,z)=>frame.localToWorld(new Vector3(x,y,z)) : point;
  const basis=new Quaternion();
  const up=new Vector3();
  const joint = name => scene.getObjectByName(name);
  const hips = joint('Hips'), spine = joint('Spine02'), chest = joint('Spine01'), head = joint('Head');
  const sides = ['Left', 'Right'].map((side, i) => ({
    sign: i ? -1 : 1,
    arm: ['Arm', 'ForeArm', 'Hand'].map(name => joint(side + name)),
    leg: ['UpLeg', 'Leg', 'Foot'].map(name => joint(side + name)),
  }));
  return function pose(t) {
    if (!(t>0)) return;
    if (frame) frame.getWorldQuaternion(basis);
    up.set(0,1,0).applyQuaternion(basis);
    const sit = smoothstep(t, .25, 1.6);
    const roll = smoothstep(t, 1.65, 2.84);
    const reach = smoothstep(t, 2.1, 3.05);
    const review = smoothstep(t, 6.26, 6.7) - smoothstep(t, 7.36, 7.8);
    // Reach behind for the armrests, then draw the chair under the hips.
    const {seatZ}=chairOffset(t);

    // Preserve the planted ankle orientations while the knees fold forward.
    const feet = sides.map(({ leg: [, , foot] }) => ({
      ankle: foot.getWorldPosition(new Vector3()), rotation: foot.getWorldQuaternion(new Quaternion()),
    }));
    const pelvis = hips.getWorldPosition(new Vector3()).lerp(target(0, .727, -.332 + .315 * roll), sit);
    hips.position.copy(hips.parent.worldToLocal(pelvis));
    const lean = .42 * Math.sin(Math.PI * sit) + .23 * sit - .09 * review + .012 * Math.sin(2.8*t) * sit;
    spine.rotateX(lean * .65);
    chest.rotateX(lean * .35);
    const glance = smoothstep(t, 0, .52) - smoothstep(t, .77, 1.54);
    chest.rotateY(.49 * glance);
    const down = smoothstep(t, 1.85, 2.6) - smoothstep(t, 3.1, 3.7);
    head.rotateX(.17 * sit - lean * .72 + .4 * down + .31 * glance + .018 * Math.sin(t * 3) * sit);
    head.rotateY(.83 * glance - .28 * reach + .52 * review + .04 * Math.sin(t * 2.5) * reach);
    hips.updateWorldMatrix(false, true);

    sides.forEach(({ sign, arm, leg }, i) => {
      const step = smoothstep(t, 1.58 + .34*i, 2.48 + .34*i);
      const { ankle, rotation } = feet[i];
      ankle.add(new Vector3(0,(i ? 0 : .008)*step + .045*Math.sin(step*Math.PI),
        step*(i ? .305 : .388)).applyQuaternion(basis));
      solveLimb(...leg, ankle, target(sign * .19, .49, 1));
      orient(leg[2], rotation);

      // The keyboard is moulded into the workstation at y=.835, z=.485–.712.
      // The v4 rig ends at each wrist. Alternate wrist flexion and extension
      // in short bursts, relaxing both hands during the monitor glance.
      const beat = (1 + Math.sin(t * 16.4 + i * Math.PI + .45 * Math.sin(5*t))) / 2;
      const press = beat ** 2 * (1 - review);
      const wrist = target(sign * .264, .754, seatZ + .06);
      wrist.lerp(target(.06 + sign * .11 + .008 * Math.sin(4*t + i), .8995 - .0025 * i - .007 * press,
        .415 + .022 * Math.cos(t * 4.2 + 2*i) - .025 * review), reach);
      wrist.addScaledVector(up,.12*Math.sin(reach*Math.PI));
      const support = i ? smoothstep(t, .64, 1.38) : smoothstep(t, .025, .77);
      solveLimb(...arm, wrist, target(sign * .4, .58, seatZ - .13), support);
      const palm = new Quaternion().setFromEuler(new Euler(Math.PI / 2 + .13 + .075 * press,
        -sign * .13 * reach, 0, 'YXZ'));
      // V4's knuckles are rolled about 45° relative to the wrist's local
      // X axis. Pronate around local Y to level all four fingers over the keys.
      palm.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI + sign * knuckleRoll));
      orient(arm[2], palm.premultiply(basis), support);
    });
    scene.updateMatrixWorld(true);
  };
}
