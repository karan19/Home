// Run with the uncompressed PFF FC World Cup 2022 match 10517.jsonl.
// Write simplified movement curves for both the wooden table and the stadium.
// Source and format: https://www.blog.fc.pff.com/blog/enhanced-2022-world-cup-dataset
import { createReadStream, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Vector3 } from 'three';
import { players } from '../src/config/foosball.js';
import { shirtAt } from '../src/components/loft/foosballFinish.js';
import { stadiumBallAt } from '../src/components/stadium/stadiumBall.js';
import { goals, ballAt } from '../src/components/loft/finalEvents.js';

// Sync by actual touches in PFF's video clock, since the providers' match
// clocks drift. Each pair is [seconds into replay, video seconds].
const sync = {
  23: [[3.15, 1497.064]],
  36: [[0, 2265.799], [1.467, 2267.334], [2.454, 2268.202], [2.921, 2269.036],
    [4.421, 2270.337], [8.073, 2273.841], [9.757, 2275.609]],
  80: [[2.42, 5408.942]],
  81: [[.863, 5497.631], [2.14, 5498.999], [3.904, 5500.634], [5.039, 5501.835], [6.427, 5503.237]],
  108: [[0, 7867.668], [.908, 7868.468], [1.812, 7869.403], [2.998, 7870.604],
    [3.994, 7871.605], [4.270, 7871.872], [5.055, 7872.606]],
  118: [[2.84, 8419.786]],
};

function videoTime(minute, t) {
  const anchors = sync[minute];
  for (let i = 0; i < anchors.length; i++) {
    const [a, b] = anchors[i];
    if (i === 0 && t < a || i === anchors.length - 1) return b + t - a;
    const [c, d] = anchors[i + 1];
    if (t <= c) return b + (t - a) * (d - b) / (c - a);
  }
}

// In period 4 the labelled home keeper follows France's goal and vice versa.
// Match tracks to the two shot freeze-frames, touches and keeper positions.
// Off-camera identities are approximate. Keys are the shirts on the field,
// values are the other side's tracking IDs for those runs.
const extraTime = {
  ARG: {23:1, 19:18, 13:5, 3:26, 20:20, 24:13, 5:25, 4:4, 8:8, 22:12, 10:10},
  FRA: {1:23, 4:4, 18:24, 5:5, 8:8, 20:20, 13:13, 25:22, 12:19, 26:3, 10:10},
};

// At 118′ there are two more substitutes and no named outfield freeze-frame.
const lastPenalty = {
  ARG: { ...extraTime.ARG, 6:20, 4:24 },
  FRA: { ...extraTime.FRA, 24:4, 20:6 },
};

function tracksFor(goal) {
  const mapping = goal.minute === 118 ? lastPenalty : goal.minute === 108 ? extraTime : null;
  return players.map(p => {
    const shirt = shirtAt(p, goal.minute);
    const id = mapping ? mapping[p.team][shirt] : shirt;
    const home = mapping ? p.team === 'FRA' : p.team === 'ARG';
    return (home ? 'home' : 'away') + id;
  });
}

// Raw tracks here contain camera-cut jumps exceeding 12 m/s over half a
// second. Crossfade to the provider's smoothed trajectory through those gaps.
const cuts = {
  36: {home11:[3.65,7.8], home20:[5,5.6], home13:[3.5,4.3], home3:[2,2.8]},
  81: {away4:[2.4,3.3]},
  108: {away13:[5.65,6.8]},
};

const clips = goals.map(goal => ({
  goal, ids: tracksFor(goal), frames: [],
  start: videoTime(goal.minute, 0) - .25,
  end: videoTime(goal.minute, goal.goalTime + 1.2) + .25,
}));
if (!process.argv[2]) throw Error('Usage: node scripts/fit-foosball-tracking.mjs path/to/10517.jsonl');
for await (const line of createInterface({input: createReadStream(process.argv[2])})) {
  const match = /"gameRefId":\s*(\d+)/.exec(line.slice(0, 160));
  if (match && Number(match[1]) !== 10517) throw Error('Expected the 2022 final, PFF match 10517');
  const time = Number(/"videoTimeMs":\s*([\d.]+)/.exec(line.slice(0, 280))?.[1]) / 1000;
  const clip = clips.find(c => time >= c.start && time <= c.end);
  if (!clip) continue;
  const frame = JSON.parse(line);
  const positions = {};
  // Normalize the attack towards positive x. Pitch dimensions are 105 x 68 m.
  const direction = clip.goal.minute === 108 ? -1 : 1;
  for (const team of ['home','away']) {
    for (const p of frame[team + 'Players']) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      const id = team + p.jerseyNum;
      const gap = cuts[clip.goal.minute]?.[id];
      let { x, y } = p;
      if (gap) {
        const elapsed = time - videoTime(clip.goal.minute, 0);
        const distance = Math.max(0, gap[0]-elapsed, elapsed-gap[1]);
        const weight = Math.max(0, 1-distance/1.45);
        const smooth = frame[team+'PlayersSmoothed'].find(q => q.jerseyNum === p.jerseyNum);
        x += (smooth.x-x)*weight;
        y += (smooth.y-y)*weight;
      }
      positions[id] = [direction * x * 1408 / 105, -direction * y * 720 / 68];
    }
  }
  clip.frames.push({time, positions});
}

// Millimetres on the table. Filter the raw coordinates locally so the feed's
// longer smoothing window cannot pull a player away from a one-touch pass.
function sample(frames, id, time) {
  let x = 0, z = 0, total = 0;
  for (const frame of frames) {
    const dt = (frame.time - time) / .22;
    if (Math.abs(dt) >= 1) continue;
    const point = frame.positions[id];
    if (!point) continue;
    const weight = (1 - dt * dt) ** 2;
    x += point[0] * weight;
    z += point[1] * weight;
    total += weight;
  }
  if (!total) throw Error('Missing tracking for ' + id + ' at ' + time);
  return [x / total, z / total];
}

// Offsets from the ball at each touch. Leave space for the oversized boots.
// Match order follows the non-zero touch entries in the corresponding play.
const boots = {
  36: [[-32,20], [-37,-9], [-24,30], [-30,24], [-33,19], [-27,28], [-29,-25]],
  81: [[36,7], [-37,6], [-35,-13], [-31,21], [-30,-21]],
  108: [[24,29], [-34,19], [-16,-34], [-19,31], [-35,-11]],
};
function penaltyLimit(z, elapsed) {
  const edge = 480;
  const arc = 563 - Math.sqrt(Math.max(0, 122**2 - (z*1.27)**2));
  return Math.min(edge, arc) + Math.max(0,elapsed)*100;
}

// In the stadium a boot can reach about 55 cm. Orient the planted foot
// behind the outgoing pass, with a small lateral offset from the ball.
function contact(goal, t) {
  const b = stadiumBallAt(goal,t,new Vector3());
  const dir = stadiumBallAt(goal,t+.075,new Vector3()).sub(b);
  dir.y = 0;
  if (dir.lengthSq() < .01 || (goal.minute === 36 && t === 2.454)) dir.set(goal.side,0,0);
  dir.normalize().multiplyScalar(goal.side);
  const reach = b.y > 1.5 ? .16 : b.y > .6 ? .65 : .55;
  return [(-reach*dir.x + .1*dir.z)*1408/105, (-reach*dir.z - .1*dir.x)*720/68];
}

function fit({goal, frames, ids}, stadium) {
  if (new Set(ids).size !== 22) throw Error('Duplicate shirt in ' + goal.minute);
  const { minute, goalTime, side } = goal;
  const contacts = goal.touches.filter(t => t[1]);
  const times = new Set(contacts.map(t => t[0]));
  for (let i = 0; i <= Math.floor((goalTime + 1.2) * 30); i++) {
    const t = i / 30;
    if (!contacts.some(([s]) => Math.abs(t - s) < .016)) times.add(t);
  }
  const path = [...times].sort((a,b) => a-b).map(t => {
    const b = stadium ? stadiumBallAt(goal,t,new Vector3()).multiply(new Vector3(1408/105, 1, 720/68)).multiplyScalar(side)
      : ballAt(goal, t, new Vector3()).multiplyScalar(side * 1000);
    const ball = [b.x, b.z];
    const touch = contacts.findIndex(([s]) => t === s);
    const points = ids.map((id,i) => {
      const target = sample(frames, id, videoTime(minute, t));
      const player = players[i];
      const fixed = touch >= 0 && player.side === side && player.number === contacts[touch][1];
      const offset = stadium && fixed ? contact(goal,t) : boots[minute]?.[touch] ?? [-38,0];
      const xy = fixed ? [ball[0]+offset[0],ball[1]+offset[1]] : target.slice();
      return {target, xy, fixed};
    });
    return {t, ball, points};
  });

  // The ball is almost as wide as a player. Carry the contact offset into
  // the approach and follow-through so a runner can't flip sides at a touch.
  for (const [i,player] of players.entries()) {
    const pins = path.filter(frame => frame.points[i].fixed);
    for (const {t,points} of path) {
      const {xy, target, fixed} = points[i];
      if (fixed) continue;
      for (const pin of pins) {
        const kick = pin.points[i];
        const width = contacts.length === 1 && t < pin.t ? 10 : .54;
        const weight = Math.exp(-(((t-pin.t)/width)**2));
        for (let d = 0; d < 2; d++) {
          target[d] += (kick.xy[d] - kick.target[d])*weight;
        }
      }
      // At the double touch, the same boot stays on the same side of the ball.
      if (minute === 36 && pins.length === 2 && t > pins[0].t && t < pins[1].t) {
        const f = (t-pins[0].t)/(pins[1].t-pins[0].t);
        for (let d = 0; d < 2; d++) target[d] = pins[0].points[i].xy[d]*(1-f) + pins[1].points[i].xy[d]*f;
      }
      // Broadcaster estimates put some waiting runners inside the penalty
      // area. Respect the edge of the box and arc until the ball is struck.
      if (contacts.length === 1 && !player.keeper && !pins.length) {
        if (!stadium) target[1] *= 1.32;
        target[0] = Math.min(target[0],penaltyLimit(target[1],t-contacts[0][0]));
      }
      // The goal-line defender stays on the opposite side of the keeper
      // during the rebound. Both tracks drift beyond the back of the net.
      if (minute === 108 && player.team === 'FRA') {
        if (player.number === 5) target[1] = Math.min(target[1], stadium ? 3 : -36);
        if (player.keeper && t > 4.25) target[1] = Math.max(target[1], Math.min(stadium ? 35 : 70,(t-4.25)*95+22));
      }
      xy[0] = target[0]; xy[1] = target[1];
    }
  }

  // Relax the whole trajectory together. Spread the minimum adjustments needed
  // for ball/figure clearance over adjacent frames instead of snapping per frame.
  for (let step = 0; step < 460; step++) {
    for (let k = 0; k < path.length; k++) {
      const j = step % 2 ? path.length - 1 - k : k;
      const {points,ball,t} = path[j];
      const prev = path[j-1], next = path[j+1];
      const f = prev && next ? (t-prev.t) / (next.t-prev.t) : 0;
      for (const [i,p] of points.entries()) {
        if (p.fixed || step >= 450) continue;
        for (let d = 0; d < 2; d++) {
          const a = (prev ?? next).points[i].xy[d], b = (next ?? prev).points[i].xy[d];
          p.xy[d] = .009*p.target[d] + .991*(a + (b-a)*f);
        }
      }
      // Limit implausible jumps in low-confidence tracks when the camera cuts.
      if (step < 450 && prev) {
        const limit = 163 * (t - prev.t);
        points.forEach((p,i) => {
          const other = prev.points[i];
          const distance = Math.hypot(p.xy[0]-other.xy[0], p.xy[1]-other.xy[1]);
          if (distance <= limit) return;
          const f = (1 - limit/distance) / (p.fixed || other.fixed ? 1 : 2);
          for (let d = 0; d < 2; d++) {
            const shift = (p.xy[d] - other.xy[d])*f;
            if (!p.fixed) p.xy[d] -= shift;
            if (!other.fixed) other.xy[d] += shift;
          }
        });
      }
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        for (let n = 0; n < i; n++) separate(p, points[n], stadium ? 11 : 48);
        if (p.fixed) continue;
        const keeper = players[i].keeper && players[i].side !== side;
        const save = keeper && (minute === 80 || minute === 108) && t >= goal.diveStart;
        separate(p, {xy:ball, fixed:true}, stadium ? (save ? 3 : 5) : (save ? 29 : 37));
        if (contacts.length === 1 && !players[i].keeper) {
          const kicker = players[i].side === side && players[i].number === 10;
          if (kicker && t < contacts[0][0]) p.xy[0] = p.target[0];
          if (!kicker) p.xy[0] = Math.min(p.xy[0],penaltyLimit(p.xy[1],t-contacts[0][0]));
        }
        p.xy[0] = Math.max(-701,Math.min(701,p.xy[0]));
        p.xy[1] = Math.max(-348,Math.min(348,p.xy[1]));
      }
    }
  }
  return ids.map((id,i) => simplify(path.map(({t,points}) => [t,...points[i].xy])));
}

function separate(a, b, min) {
  let x = b.xy[0]-a.xy[0], z = b.xy[1]-a.xy[1];
  if (!x && !z) x = .001; // Coincident estimates at broadcast cuts.
  const d2 = x*x+z*z;
  if (d2 >= min*min) return;
  const s = (min / Math.sqrt(d2) - 1) / (a.fixed || b.fixed ? 1 : 2);
  if (!a.fixed) { a.xy[0] -= x*s; a.xy[1] -= z*s; }
  if (!b.fixed) { b.xy[0] += x*s; b.xy[1] += z*s; }
}

// Keep a key only when linear playback would deviate by over 0.8 mm.
function simplify(points) {
  const keys = [];
  function visit(a,b) {
    const [t,x,z] = points[a], [end,u,v] = points[b];
    let split = -1, error = .8;
    for (let i = a+1; i < b; i++) {
      const [s,h,k] = points[i], f = (s-t)/(end-t);
      const e = Math.hypot(x+(u-x)*f-h, z+(v-z)*f-k);
      if (e > error) { split = i; error = e; }
    }
    if (split === -1) keys.push(points[a]);
    else { visit(a,split); visit(split,b); }
  }
  visit(0,points.length-1);
  keys.push(points.at(-1));
  return keys.map(([t,x,z]) => [+t.toFixed(3), +(60+x*60/704).toFixed(2), +(40+z/9).toFixed(2)]);
}

for (const stadium of [false,true]) {
  const result = {};
  for (const clip of clips) {
    const runs = fit(clip, stadium);
    result[clip.goal.minute] = Object.fromEntries(players.map((p,i)=>[p.team+p.number,runs[i]]));
    console.log(clip.goal.minute, clip.frames.length, 'frames', runs.flat().length, 'keys');
  }
  const json = JSON.stringify(result,null,2).replace(/\[\s+([\d.]+),\s+([\d.]+),\s+([\d.]+)\s+\]/g,'[$1,$2,$3]');
  const folder = stadium ? 'stadium' : 'loft';
  writeFileSync(new URL(`../src/components/${folder}/finalRuns.json`,import.meta.url),json+'\n');
}
