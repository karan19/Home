// Refresh only the marked inventory blocks. The rest is the owner's editable shortlist.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { INTERACTIVE_FEATURES as features } from '../src/config/interactiveFeatures.js';
import { TV_VIDEOS } from '../src/config/tvVideos.js';
import { placementOffsets } from '../src/config/furnitureLayout.js';
import { LIVING_ROOM, ENTERTAINMENT } from '../src/config/groundFloorCoordinates.js';
import { BEDROOM, OFFICE, DECORATIONS, FITNESS, SEATING_AREA } from '../src/config/upperFloorCoordinates.js';
import { HOUSE_PROPS } from '../src/config/houseProps.js';
import { SEATED_VIEWS } from '../src/components/character/seatedPoses.js';
import { OUTSIDE } from '../src/config/outsideCoordinates.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const report = resolve(root, 'HOUSE_AUDIO.md');
const layout = placementOffsets({});
const desk = OFFICE.workDesk;
const { positionX: lx, positionZ: lz } = desk.macbook;
const laptop = [
  desk.position[0] + lx * Math.cos(desk.rotation) + lz * Math.sin(desk.rotation), 0,
  desk.position[2] - lx * Math.sin(desk.rotation) + lz * Math.cos(desk.rotation),
];
const [lampX, lampZ] = OUTSIDE.yard.lamps[0];
// Match the seated figure offset in StairReader.jsx.
const [readerX, , readerZ] = SEATED_VIEWS.reading.position;
const reader = [readerX + .125, 0, readerZ];

// Curated click locations. Anchors come from the rendered components rather
// than legacy poster coordinates. The upstairs reader is a second Bezos target.
const rows = [
  ['Ground', 'Wooden bookshelf frame', 'Back-right corner, against the rear wall', 'bezos', 'Jeff Bezos', 'bookshelf', LIVING_ROOM.bookshelf.position],
  ['Ground', 'Cricket bat and ball', 'Right wall, between the shelf and crest', 'sachin', 'Sachin Tendulkar', 'rightWall'],
  ['Ground', 'Barça crest', 'Right wall beside the sofa', 'barca', 'FC Barcelona anthem', 'rightWall', LIVING_ROOM.barcelonaCrest.position],
  ['Ground', 'TV screen and frame', 'Front-right, facing the sofa', 'messi', 'Lionel Messi', 'sofa', ENTERTAINMENT.tv.position],
  ['Second', 'Vitamin bottle', 'Back-left drawer unit, beside the speaker', 'huberman', 'Andrew Huberman', 'drawer'],
  ['Second', 'MacBook', 'Left-side work desk, next to the monitor', 'musk', 'Elon Musk', 'desk', laptop],
  ['Second', 'Digital wall clock', 'Back wall above the meditation area', 'einstein', 'Albert Einstein', 'clock', DECORATIONS.wallClock.position],
  ['Second', 'Pillows', 'Head of the bed in the back-right corner', 'jobs', 'Steve Jobs', 'coffee', BEDROOM.pillow.position],
  ['Second', 'Tennis racquet and ball', 'Right wall by the foot of the bed', 'federer', 'Roger Federer', 'tennis'],
  ['Second', 'Basketball on plinth', 'Right wall between the racquet and bag', 'jordan', 'Michael Jordan', 'rightWall'],
  ['Second', 'Punching bag', 'Front-right corner beside the balcony', 'ali', 'Muhammad Ali', 'rightWall', FITNESS.punchingBag.position],
  ['Second', 'Chess set', 'Small table between the two armchairs', 'carlsen', 'Magnus Carlsen', 'reading', SEATING_AREA.smallTable.position],
  ['Second', 'Seated reader', 'Left armchair, only during the reading pose', 'bezos', 'Jeff Bezos', 'reading', reader],
  ['Yard', 'Pull-up bar and dips station', 'Left lawn, in front of the dumbbell rack', 'pullup', 'Erling Haaland', null, OUTSIDE.gym.position],
  ['Yard', 'Dumbbell rack', 'Left lawn, just behind the dips station', 'dumbbells', 'Henry Poston', null, HOUSE_PROPS.dumbbells.position],
  ['Yard', 'Corner lamp post', 'Back-left boundary, behind the kitchen', 'dwight', 'Dwight Schrute', null, [lampX, 0, lampZ]],
];
const keys = [...new Set(rows.map(row => row[3]))];
assert.deepEqual(keys.slice().sort(), Object.keys(features).sort(), 'Review the trigger map for added or removed features.');
const clips = new Set(keys.flatMap(key => features[key].audio.files));
const videos = TV_VIDEOS.map(video => video.src);
const visuals = keys.map(key => features[key].poster?.image).filter(Boolean);
for (const url of [...clips, ...videos, ...visuals]) {
  const file = resolve(root, 'public', url.split('?')[0].replace(/^\//, ''));
  assert.ok(statSync(file).size > 0, 'Empty asset ' + url);
}
const inventory = [
  '**' + clips.size + ' assigned audio files · ' + keys.length + ' collections · ' + rows.length + ' click locations · ' + videos.length + ' separate TV videos**',
  '',
  '| Floor | Click this | Where to look | X, Z (m) | Association | Clips | Visual |',
  '|---|---|---|---:|---|---:|---|',
];
const seen = new Set();
const areas = new Map(['Ground', 'Second', 'Third', 'Yard'].map(area => [area, new Set()]));
for (const [floor, item, area, key, name, group, anchor] of rows) {
  const { trigger, audio, poster } = features[key];
  const position = anchor ?? trigger.position;
  const offset = group ? layout[group] : [0, 0, 0];
  const xz = [0, 2].map(i => (position[i] + offset[i]).toFixed(2)).join(', ');
  const count = audio.files.length + (seen.has(key) ? ' shared' : '');
  const visual = poster?.wall ? poster.wall + ' wall + roof' : poster?.image ? 'roof' : 'none';
  inventory.push('| ' + [floor, item, area, xz, name, count, visual].join(' | ') + ' |');
  if (!seen.has(key)) areas.get(floor).add(key);
  seen.add(key);
}
inventory.push('', '| Area | Existing collections | Distinct files assigned here |', '|---|---:|---:|');
for (const [area, ids] of areas) {
  const paths = new Set([...ids].flatMap(key => features[key].audio.files));
  const label = area === 'Yard' ? area : area + ' floor';
  inventory.push(`| ${label} | ${ids.size} | ${paths.size} |`);
}
const files = ['| Association | Feature key | Assigned files under `public/` |', '|---|---|---|'];
for (const key of keys) {
  const name = rows.find(row => row[3] === key)[4];
  const paths = features[key].audio.files.map(url => '`' + url.slice(1) + '`');
  files.push('| ' + name + ' | `' + key + '` | ' + paths.join('<br>') + ' |');
}
const unused = readdirSync(resolve(root, 'public'), { recursive: true })
  .filter(path => /\.(mp3|ogg|wav|m4a|aac|flac|opus|oga)$/i.test(path) && !clips.has('/' + path))
  .sort();
files.push('', '**Audio files outside the click collections**', '',
  ...(unused.length ? unused.map(path => '- `' + path + '`') : ['None.']));
const previous = readFileSync(report, 'utf8');
let updated = previous;
for (const [id, lines] of [['locations', inventory], ['files', files]]) {
  const start = '<!-- ' + id + ':start -->', end = '<!-- ' + id + ':end -->';
  const a = updated.indexOf(start), b = updated.indexOf(end);
  assert.ok(a >= 0 && b > a, 'Missing block ' + id);
  updated = updated.slice(0, a + start.length) + '\n' + lines.join('\n') + '\n' + updated.slice(b);
}
if (process.argv.includes('--check')) {
  assert.ok(previous === updated, 'Run node scripts/house-audio-report.mjs to refresh HOUSE_AUDIO.md');
} else if (previous !== updated) {
  writeFileSync(report, updated);
}
console.log(inventory[0]);
