import {clearwater,beachStops,beachSurface} from './clearwater.js';
import {aspen,aspenSurface,aspenStops} from './aspen.js';
import { BACK, EAST, FRONT, WEST } from '../config/footprint.js';
import { STAIRCASE as stairs } from '../config/staircase.js';
import { streetSurface } from './streetWalk.js';
import { LOFT } from '../config/loft.js';

// Eye direction is measured around Y from -Z. Each stop is in an open aisle.
export const stops = [
  { name: 'Living room', x: -.55, y: stairs.ground, z: 3.18, yaw: -1.06 },
  { name: 'Kitchen', x: .48, y: stairs.ground, z: -.33, yaw: .78 },
  { name: 'Study', x: -.9, y: stairs.upper, z: .65, yaw: .78 },
  { name: 'Bedroom', x: .75, y: stairs.upper, z: -1.28, yaw: -.94 },
  { name: 'Front door', x: 0, y: stairs.ground, z: 3.14, yaw: Math.PI },
  ...(clearwater ? beachStops : aspen ? aspenStops : [
  { name: 'Neighborhood', x: 0, y: streetSurface(0,10.2), z: 10.2, pitch: -.06, yaw: 1.48 },
  { name: 'Chai corner', x: -16, y: streetSurface(-16,18.65), z: 18.65, yaw: .29, pitch: .06 },
  ]),
  { name: 'Balcony', x: .83, y: stairs.upper, z: 3.14, yaw: Math.PI },
  { name: 'Loft', x: 1.6, y: LOFT.floor, z: 1.24, yaw: .87 },
];

// Test both stacked surfaces under a flight, following only the connected one.
// Sloped paths through the tread centres keep the camera steady on the stairs.
export function surface(x, z, y) {
  const outside=x<WEST+.24 || x>EAST-.46 || z<BACK+.46 || z>FRONT-.21;
  if(outside){
    // The front door is the only connection between the garden and indoors.
    if(Math.abs(x)<10 && Math.abs(z)<11 && y>stairs.ground+.14) return null;
    if(z>FRONT-.21 && z<FRONT+.32 && Math.abs(x)<.24){
      const t=Math.max(0,z-FRONT)/.32;
      return stairs.ground-.35*t;
    }
    if(x>WEST-.24 && x<EAST+.24 && z>BACK-.24 && z<FRONT+.24) return null;
    // Leave space for the outward swinging door on its hinge side.
    if(x>.24 && x<.69 && z>=FRONT && z<FRONT+1.09) return null;
    return clearwater ? beachSurface(x,z,y) : aspen ? aspenSurface(x,z) : streetSurface(x,z);
  }
  const near = h => Math.abs(h - y) < .14;
  const lower = Math.abs(x - stairs.x);
  const upper = Math.abs(x - LOFT.stairX);
  if (lower < stairs.width / 2 - .16 && z >= .2 && z <= stairs.startZ) {
    const h = stairs.ground + (stairs.upper - stairs.ground) * (stairs.startZ - z) / (stairs.startZ - .2);
    if (near(h)) return h;
  }
  const end = LOFT.steps.length * LOFT.treadDepth;
  if (upper < LOFT.stairWidth / 2 - .16 && z >= 0 && z <= end) {
    const h = stairs.upper + z / end * (LOFT.floor - stairs.upper);
    if (near(h)) return h;
  }
  if (near(stairs.ground)) {
    if (lower < stairs.width / 2 + .16 && z > -.04 && z < stairs.startZ) return null;
    return stairs.ground;
  }
  if (near(stairs.upper)) {
    if (z > 3.55 || (x < -2.01 && z > 0 && !(lower < .44 && z <= .2))) return null;
    if (x > -4.3 && x < -3.15 && z > -.66) return null;
    return stairs.upper;
  }
  if (near(LOFT.floor)) {
    if (x < -3.77 && z > -.24 && z < end + .19 && !(upper < .44 && z >= end)) return null;
    return LOFT.floor;
  }
  return null;
}

export function moveWalker(p, dx, dz, obstacles, cars=[]) {
  // Slide along a blocked edge, with small steps even on slower devices.
  const count = Math.ceil(Math.hypot(dx, dz) / .05);
  for (let i = 0; i < count; i++) {
    for (const axis of ['x', 'z']) {
      const x = p.x + (axis === 'x' ? dx / count : 0);
      const z = p.z + (axis === 'z' ? dz / count : 0);
      const y = surface(x, z, p.y);
      if (y === null || cars.some(({position:c})=>Math.abs(c.x-x)<2.5 && Math.abs(c.z-z)<1.22) || obstacles.some(({min,max}) =>
        min.y < y + 1.75 && max.y > y + .14 && x > min.x && x < max.x && z > min.z && z < max.z)) continue;
      Object.assign(p, { x, y, z });
    }
  }
}

export function advanceWalker(p,dt,obstacles,cars) {
  const held=code=>Number(p.keys.has(code));
  const step=Math.min(dt,.08);
  p.yaw+=(held('ArrowLeft')-held('ArrowRight'))*step*1.85;
  p.pitch=Math.max(-1.38,Math.min(1.38,p.pitch+(held('ArrowUp')-held('ArrowDown'))*step*1.35));
  const forward=held('KeyW')-held('KeyS')-p.stickY;
  const side=held('KeyD')-held('KeyA')+p.stickX;
  const speed=p.y<0 || Math.abs(p.x)>10 ? 3.15 : 1.85;
  const stride=step*speed/Math.max(1,Math.hypot(side,forward));
  const c=Math.cos(p.yaw), s=Math.sin(p.yaw);
  moveWalker(p,(side*c-forward*s)*stride,(-forward*c-side*s)*stride,obstacles,cars);
}
