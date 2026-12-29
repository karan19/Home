import { MathUtils, Vector3 } from 'three';
import { createHandMorph } from '../components/character/residentFists.js';

// The model's spread knuckles run diagonally across the wrist frame.
// Work in the plane of the palm and preserve the skin around the wrist.
export const knuckleRoll = .746;
const along = new Vector3(0,1,0);

export function createGrip(scene, cup = false) {
  const point = new Vector3();
  return createHandMorph(scene, cup ? 'SleeveGrip' : 'DumbbellGrip', (local, hand) => {
    if (local.y < 3 || (cup && hand !== 'RightHand')) return false;
    const roll = hand === 'RightHand' ? -knuckleRoll : knuckleRoll;
    point.copy(local).applyAxisAngle(along,roll);
    const curl = MathUtils.smoothstep(point.y, 3, 8.8);
    // The handle passes through the middle of the grip. A larger arc
    // brings the fingertips around the outside of the takeaway cup.
    const angle = cup ? (point.y - 10) / 6.6 : Math.min(3.8, (point.y - 8.8) / 2.97);
    const radius = (cup ? 6.45 : 3.05) + MathUtils.clamp(point.z * .65,-1.36,1.36);
    point.x *= cup ? .85 : .71;
    point.y = (cup ? 11.5 : 10) + Math.sin(angle) * radius;
    point.z = (cup ? -7.4 : 0) + Math.cos(angle) * radius;
    local.lerp(point.applyAxisAngle(along,-roll),curl);
    return true;
  });
}
