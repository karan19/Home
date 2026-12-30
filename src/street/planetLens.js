import { MathUtils } from 'three';
import { depth, radius } from './planet.js';

const { lerp, smoothstep } = MathUtils;
export const defaultPerspective = 85;
export const overview = { distance:6, tilt:.31, span:133 };

// Dolly and change focal length together. From distance d the angle to the
// silhouette is asin(radius/d), so the globe keeps its apparent diameter
// while nearer objects on the street grow with perspective.
export function planetLens(span, perspective = defaultPerspective) {
  const nearby = 1-smoothstep(span,22,overview.span);
  const orbit = 1/lerp(1/220,1/75,perspective/100);
  const distance = lerp(orbit,29,nearby);
  const tangent = Math.sqrt(orbit**2-radius**2);
  // Preserve zoom at the street as the focus moves from center to pavement.
  const focal = (distance-(1-nearby)*depth)*lerp(tangent/(orbit-depth),1,nearby)/span;
  return { nearby, distance, focal };
}
