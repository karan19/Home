import { pavementY, places, road, routeTo } from './plan.js';

const [[homeX, homeZ], [, sidewalk], [officeX], , [, officeZ]] = routeTo('office');
const receptionX = officeX - 5.41;
const startZ = homeZ - 1.12;
const clamp = t => Math.min(1, Math.max(0, t));
const ease = t => t * t * (3 - 2 * t);
export const blend = (a, b, value) => ease(clamp((value - a) / (b - a)));
const pace = 1.39, indoorPace = .96, ramp = .65, wait = 1.45, departure = .32;

// Arc length drives both the skeleton and the turns. All entrances and
// interaction points are in the same street coordinates, in metres.
function route(destination, station, doorX, offset) {
  const sections = [];
  let x = homeX, z = startZ, yaw = 0, length = 0;
  function append(metres, turn = 0) {
    if (metres < -1e-6) throw new Error('No space for turn on route to ' + destination);
    if (metres < 1e-6) return;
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
  const [,doorZ] = places[destination].door;
  const [stationX,,endZ] = station?.position ?? [receptionX, 0, officeZ + 1.04];
  const endX = stationX + offset;
  const direction = Math.sign(doorX-homeX);
  if (!direction) {
    append(road.near - .48 - z);
  } else {
    append(sidewalk - z - 1.05);
    corner(1.05, direction);
    append(Math.abs(doorX - x) - .87);
    corner(.87, destination === 'cafe' ? direction : -direction);
  }
  const curb = length;
  const threshold = curb + Math.abs(doorZ - z);
  if (destination === 'cafe') {
    // Keep to the aisle between the lounge and the communal table.
    append(z - endZ);
  } else if (destination === 'gym') {
    // Cross the front apron before turning into the gap between benches.
    append(doorZ + .52 - .46 - z);
    corner(.46, 1);
    append(endX - x - .52);
    corner(.52, -1);
    append(endZ - z);
  } else {
    append(officeZ + .06 - z);
    corner(.55, -1);
    if (station) {
      // Go between the server rack and reception wall. Walk around the
      // rolled-back chair and finish facing the workstation, not its back.
      const aisle = doorX - 2.78, radius = (endX - aisle) / 2;
      append(x - aisle - .45);
      corner(.45, 1);
      append(endZ - z - .09 - 2 * radius);
      corner(radius, 1);
      corner(radius, -1);
      append(endZ - z);
    } else {
      // The original reception-only preview.
      append(x - endX - .43);
      corner(.43, 1);
    }
  }
  return { length, curb, threshold, point: d => sections.find(s => d <= s.end).at(d) };
}

// Integral of smoothstep. Use the true distance through accelerations,
// braking at the curb and the final slowdown in front of each prop.
function accelerate(t, speed) {
  if (t >= ramp) return speed * (t - ramp / 2);
  const u = clamp(t / ramp);
  return speed * ramp * u ** 3 * (1 - u / 2);
}

function floorAt(destination, x, z, station) {
  if (destination === 'cafe' && x > officeX - 1) {
    const door = places.cafe.door[1];
    return pavementY + .08 * (1 - blend(door, door + .24, z));
  }
  if (z < homeZ + 1) {
    return pavementY + .055 + .175 * (1 - blend(homeZ + .17, homeZ + .49, z))
      + .12 * (1 - blend(homeZ + .47, homeZ + .82, z));
  }
  if (z < sidewalk) return pavementY + .055 * (1 - blend(7.3, 7.85, z));
  if (z < road.far + .4) return pavementY + .016 * blend(road.near - .4, road.near, z)
    * (1 - blend(road.far, road.far + .4, z));
  if (destination === 'gym') return pavementY + .06 * blend(officeZ - .25, officeZ, z);
  const rug = station ? .038 * blend(25.47, 25.65, z)
    : .024 * blend(receptionX + 1.58, receptionX + 1.26, x);
  return pavementY + .11 * blend(officeZ - .79, officeZ - .39, z) + rug;
}

export function createWalk(destination, station, layout) {
  const authoredX=places[destination].door[0];
  const doorX=layout?.[destination] ?? authoredX;
  const offset=doorX-authoredX;
  const { length, curb, threshold, point } = route(destination, station, doorX, offset);
  const crossing = destination !== 'cafe';
  const stop = departure + curb / pace + ramp;
  const cross = stop + wait;
  const enter = (crossing ? cross + (threshold - curb) / pace : departure + threshold / pace)
    + ramp / 2 + (pace - indoorPace) / (2 * pace);
  const arrival = enter + (length - threshold) / indoorPace + ramp / 2;
  const duration = arrival + (station?.duration ?? .7);

  function progress(t) {
    if (crossing && t < stop - ramp) return accelerate(t - departure, pace);
    if (crossing && t < stop) return curb - accelerate(stop - t, pace);
    if (t < enter - 1) return crossing ? curb + accelerate(t - cross, pace) : accelerate(t - departure, pace);
    if (t < enter) {
      const u = enter - t;
      return threshold - indoorPace * u - (pace - indoorPace) * u ** 3 * (1 - u / 2);
    }
    if (t < arrival - ramp) return threshold + (t - enter) * indoorPace;
    return length - accelerate(arrival - t, indoorPace);
  }

  function sample(seconds) {
    const t = Math.max(0, Math.min(seconds, duration));
    const distance = progress(t);
    const { x, z, heading } = point(distance);
    const speed = (progress(t + .01) - progress(t - .01)) / .02;
    const look = t - stop;
    const check = crossing ? .66 * (blend(-.25, .24, look) - 2 * blend(.32, .99, look) + blend(1.07, 1.63, look)) : 0;
    const ahead = point(Math.min(length, distance + speed * .35));
    const glance = check + .34 * (ahead.heading - heading);
    const activityTime = t >= arrival && station ? Math.min(station.duration, t - arrival) : null;
    const stage = activityTime !== null ? station.stage(activityTime)
      : t >= arrival ? 'At reception'
      : station && t > enter + .7 ? { office:'Finding the desk', cafe:'At the counter', gym:'At the weights' }[destination]
      : t > enter - 1.5 ? 'Entering ' + places[destination].label
      : crossing && t >= cross ? 'Crossing the street'
      : crossing && t >= stop - .2 ? 'Checking the road'
      : Math.abs(x-homeX) < 1 ? 'Leaving home'
      : destination==='office' && Math.abs(x-(layout?.cafe ?? officeX)) < 7 ? 'Walking past Chapter 19'
      : 'Walking to ' + places[destination].label;
    return {
      t, distance, speed, x, z, y:floorAt(destination,x-offset,z,station), heading, glance, stage, activityTime,
      inside: blend(enter, enter + 3, t),
      turn: crossing ? blend(stop - 3.75, cross + 2.5, t) : 0,
      approach: blend(enter - 5, enter + .2, t),
      focus: blend(arrival - 2.65, arrival + .48, t),
    };
  }
  return { sample, duration, arrival, enter, offset };
}

const reception = createWalk('office');
export const commuteDuration = reception.duration;
export const commuteAt = reception.sample;
