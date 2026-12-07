import { EXTRA_WIDTH as W, EXTRA_DEPTH as D, OFFICE_EXTENSION } from './footprint.js';

// Default translations relative to the original room. Anchored pieces move
// with the room but aren't offered as freestanding furniture in Arrange.
const anchors = {
  cooking: [0, -D], rightWall: [W, 0], tennis: [W, -.75 * D],
  drawer: [-OFFICE_EXTENSION, -D], clock: [.35 * W, -D],
};

// Adjustment limits in metres from each new origin. Leave space for people,
// the landing, and props that extend beyond the furniture itself.
export const furniture = {
  island:     { floor: 'Ground floor', name: 'Kitchen island', base: [0, -.45 * D], x: [-.5, .6], z: [-.35, .5] },
  station:    { floor: 'Ground floor', name: 'Coffee station', base: [.25 * W, -D], x: [-.2, .55], z: [0, .3] },
  sofa:       { floor: 'Ground floor', name: 'Sofa and TV', base: [.55 * W, 0], x: [-.5, .55], z: [-.5, 0] },
  bookshelf:  { floor: 'Ground floor', name: 'Bookshelf', base: [W, -D], x: [-1, 0], z: [0, .35] },
  desk:       { floor: 'Second floor', name: 'Work desk', base: [-OFFICE_EXTENSION, -.65 * D], x: [-.2, .2], z: [-.1, .55] },
  reading:    { floor: 'Second floor', name: 'Chess and reading chairs', base: [.45 * W, -.25 * D], x: [-.55, .55], z: [-.55, .45] },
  coffee:     { floor: 'Second floor', name: 'Bed and nightstand', base: [W, -D], x: [-.55, .1], z: [0, .6] },
  meditation: { floor: 'Second floor', name: 'Meditation mat', base: [.3 * W, -.65 * D], x: [-.35, .65], z: [-.35, .7] },
  feeding:    { floor: 'Third floor', name: 'Aquarium', x: [-1.2, 1], z: [0, .55] },
  foosball:   { floor: 'Third floor', name: 'Foosball table', x: [-.8, .35], z: [-.55, .5] },
  sketching:  { floor: 'Third floor', name: 'Drawing bench', x: [-.9, .3], z: [-.85, .95] },
  listening:  { floor: 'Third floor', name: 'Record console', x: [-.85, .5], z: [0, .6] },
  telescope:  { floor: 'Third floor', name: 'Telescope', x: [-.15, 1.05], z: [-.35, .15] },
};

export function normalizeLayout(data) {
  const result = {};
  for (const [id, item] of Object.entries(furniture)) {
    const pair = data?.[id];
    if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(Number.isFinite)) continue;
    result[id] = [item.x, item.z].map(([min, max], i) =>
      Math.max(min, Math.min(max, Math.round(pair[i] * 20) / 20)));
  }
  return result;
}

export function placementOffsets(edits) {
  const bases = { ...anchors };
  for (const [id, { base = [0, 0] }] of Object.entries(furniture)) {
    const [dx, dz] = edits[id] ?? [0, 0];
    bases[id] = [base[0] + dx, base[1] + dz];
  }
  return Object.fromEntries(Object.entries(bases).map(([id, [x, z]]) => [id, [x, 0, z]]));
}

export const layoutKey = 'home-layout-v1';
export function loadLayout() {
  try {
    return normalizeLayout(JSON.parse(localStorage.getItem(layoutKey)));
  } catch {
    return {};
  }
}
