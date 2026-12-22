import { pavementY, road, routeTo } from './plan.js';

const [[homeX, homeZ], [, sidewalk], [officeX], , [, officeZ]] = routeTo('office');
export const officeFloor = pavementY + .11;
export const officeCenter = [officeX, officeFloor, officeZ + 5.36];
const receptionX = officeX - 5.41;
const startZ = homeZ - 1.12;
const clamp = t => Math.min(1, Math.max(0, t));
const ease = t => t * t * (3 - 2 * t);
export const blend = (a, b, value) => ease(clamp((value - a) / (b - a)));

// Straight walks and circular turns are parametrized in metres. The tangent
// gives the resident's heading, even when scrubbing backwards through a turn.
const sections = [];
let x = homeX, z = startZ, yaw = 0, length = 0;
function append(metres, turn = 0) {
  const start = length, x0 = x, z0 = z, a = yaw;
  const radius = turn ? metres / turn : 0;
  function at(distance) {
    const d = distance - start;
    const heading = a + turn * d / metres;
    return {
      x: x0 + (turn ? radius * (Math.cos(a) - Math.cos(heading)) : d * Math.sin(a)),
      z: z0 + (turn ? radius * (Math.sin(heading) - Math.sin(a)) : d * Math.cos(a)),
      heading,
    };
  }
  length += metres;
  sections.push({ end: length, at });
  ({ x, z, heading: yaw } = at(length));
}
const corner = (radius, sign) => append(Math.PI / 2 * radius, sign * Math.PI / 2);
append(sidewalk - startZ - 1.05);
corner(1.05, 1);
append(officeX - x - .87);
corner(.87, -1);
const curb = length;
const threshold = curb + officeZ - z;
append(officeZ + .06 - z);
// Stay in the aisle between the front wall and the lab bench, then turn
// onto the mat at the actual reception counter in Studio 19.
corner(.55, -1);
append(x - receptionX - .43);
corner(.43, 1);

const pace = 1.39, indoorPace = .96, ramp = .65, wait = 1.45;
const departure = .32;
const stop = departure + curb / pace + ramp;
const cross = stop + wait;
const slow = cross + (threshold - curb - (pace + indoorPace) / 2) / pace + ramp / 2;
const enter = slow + 1;
const arrival = enter + (length - threshold) / indoorPace + ramp / 2;
export const commuteDuration = arrival + .7;

// Integral of smoothstep. The feet advance with the actual distance travelled,
// including acceleration out of the doorway and braking before the crossing.
function accelerate(t, speed) {
  if (t >= ramp) return speed * (t - ramp / 2);
  const u = clamp(t / ramp);
  return speed * ramp * u ** 3 * (1 - u / 2);
}

function progress(t) {
  if (t < stop - ramp) return accelerate(t - departure, pace);
  if (t < stop) return curb - accelerate(stop - t, pace);
  if (t < slow) return curb + accelerate(t - cross, pace);
  if (t < enter) {
    const u = enter - t;
    return threshold - indoorPace * u - (pace - indoorPace) * u ** 3 * (1 - u / 2);
  }
  if (t < arrival - ramp) return threshold + (t - enter) * indoorPace;
  return length - accelerate(arrival - t, indoorPace);
}

function floorAt(x, z) {
  if (z < homeZ + 1) {
    return pavementY + .055 + .175 * (1 - blend(homeZ + .17, homeZ + .49, z))
      + .12 * (1 - blend(homeZ + .47, homeZ + .82, z));
  }
  if (z < sidewalk) return pavementY + .055 * (1 - blend(7.3, 7.85, z));
  if (z < road.far + .4) return pavementY + .016 * blend(road.near - .4, road.near, z)
    * (1 - blend(road.far, road.far + .4, z));
  return pavementY + .11 * blend(officeZ - .79, officeZ - .39, z)
    + .024 * blend(receptionX + 1.58, receptionX + 1.26, x);
}

export function commuteAt(seconds) {
  const t = Math.max(0, Math.min(seconds, commuteDuration));
  const distance = progress(t);
  const { x, z, heading } = sections.find(s => distance <= s.end).at(distance);
  const speed = (progress(t + .01) - progress(t - .01)) / .02;
  const look = t - stop;
  const glance = .66 * (blend(-.25, .24, look) - 2 * blend(.32, .99, look) + blend(1.07, 1.63, look));
  const stage = t >= arrival ? 'At reception' : z > officeZ - 2 ? 'Entering Studio 19'
    : t >= cross ? 'Crossing the street' : t >= stop - .2 ? 'Checking the road'
    : x > 1 ? 'Walking past Chapter 19' : 'Leaving home';
  return {
    t, distance, speed, x, z, y: floorAt(x, z), heading, glance, stage,
    homeDoor: blend(0, .83, t) * (1 - blend(homeZ + .72, homeZ + 1.94, z)),
    officeDoor: blend(officeZ - 2.2, officeZ - .72, z),
    cutaway: blend(enter + .1, enter + 1.42, t),
    inside: blend(enter, enter + 3, t),
    turn: blend(stop - 3.75, cross + 2.5, t),
  };
}
