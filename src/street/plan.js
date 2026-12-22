import { OUTSIDE } from '../config/outsideCoordinates.js';
import { FRONT } from '../config/footprint.js';

// All coordinates are in house metres. A raised zebra crossing at either end
// keeps the sidewalk level all the way between each pair of doors.
const { position, size } = OUTSIDE.yard;
export const pavementY = position[1] + size[1] / 2;
const gardenEnd = position[2] + size[2] / 2;
export const road = { left: -11, right: 28, near: gardenEnd + 2.5, far: gardenEnd + 9.5 };
export const crossings = [0, 17];
const [west, east] = crossings;
export const places = {
  home: { label: 'Home', door: [west, FRONT], height: 9.4 },
  cafe: { label: 'Chapter 19', door: [east, 5.8], height: 5.1 },
  gym: { label: 'Gym', door: [west, road.far + 3], height: 5.4 },
  office: { label: 'Studio 19', door: [east, road.far + 3], height: 8.2 },
};

// The commute passes the café, then crosses directly opposite the office.
export function routeTo(id) {
  const near = road.near - 1.35, far = road.far + 1.35;
  const path = [places.home.door, [west, near]];
  if (id === 'home') return [];
  const [x, z] = places[id].door;
  if (x !== west) path.push([x, near]);
  if (z > road.far) path.push([x, far]);
  return [...path, [x, z]];
}

export function routeLength(points) {
  return points.slice(1).reduce((sum, [x, z], i) =>
    sum + Math.hypot(x - points[i][0], z - points[i][1]), 0);
}
