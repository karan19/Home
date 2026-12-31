// The gym mesh is authored from the subfloor. The finished surface is
// flush with the entrance, which is also the walking origin.
export const gymFinish = .03;
export const tracks = [1.78, 3.08, 4.38];
export const belt = { z: -6.48, width: .684, depth: 2.019, top: .242 };
export const mats = [[2.11,'#347675',-.055], [3.53,'#ba6243',.04]];
export const mat = { z: -2.31, width: .81, depth: 2.04, thickness: .04 };
export const platforms = [-4.95, -2.52];
export const platform = { z: -6.77, width: 1.2, depth: 2.32, top: .057 };

export function gymSupport(x,z) {
  if (Math.abs(z-belt.z)<=belt.depth/2 && tracks.some(cx=>Math.abs(x-cx)<=belt.width/2)) return belt.top-gymFinish;
  if (Math.abs(z-mat.z)<=mat.depth/2 && mats.some(([cx])=>Math.abs(x-cx)<=mat.width/2)) return mat.thickness;
  if (Math.abs(z-platform.z)<=platform.depth/2 && platforms.some(cx=>Math.abs(x-cx)<=platform.width/2)) return platform.top-gymFinish;
  return 0;
}
