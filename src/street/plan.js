import { OUTSIDE } from '../config/outsideCoordinates.js';
import { FRONT, CENTER_X, CENTER_Z, WIDTH, DEPTH } from '../config/footprint.js';

// All coordinates are in house metres. A raised zebra crossing at either end
// keeps the sidewalk level all the way between each pair of doors.
const { position, size } = OUTSIDE.yard;
export const pavementY = position[1] + size[1] / 2;
const gardenEnd = position[2] + size[2] / 2;
export const road = { left: -52, right: 69, near: gardenEnd + 2.5, far: gardenEnd + 9.5 };
export const crossings = [0, 17];
const [west, east] = crossings;
export const places = {
  home: { label: 'Home', door: [west, FRONT], size: [WIDTH, 9.4, DEPTH] },
  cafe: { label: 'Chapter 19', door: [east, 5.8], size: [11.5, 3.7, 9.2] },
  gym: { label: 'Gym', door: [west, road.far + 3], size: [12.8, 3.1, 9.06] },
  office: { label: 'Studio 19', door: [east, road.far + 3], size: [16.36, 3.5, 10.72] },
};

// Match each room's authored origin to its sidewalk entrance. The office
// and gym face back across the road and are rotated by half a turn.
export const cafePots=[[-5.962,1.036],[5.962,1.036]];
export const officeFloor = pavementY + .11;
export const officeCenter = [east, officeFloor, places.office.door[1] + places.office.size[2] / 2];
export const gymEntrance = [west, pavementY + .06, places.gym.door[1]];
export const cafeCenter = [east - .6, pavementY + .08, places.cafe.door[1] - places.cafe.size[2] / 2 - .85];

// Centre x, finished height, centre z, width and depth in room coordinates.
// Use the same rug footprints for the shoes and the contact shadows.
export const shopRugs = {
  cafe: [[-2.02,.009,2.59,3.61,2.95]],
  office: [
    [-5.45,.03,-2.79,4.88,4.66],[.37,.038,-1.74,5.78,4.1],
    [5.65,.02,-1.51,3.19,2.26],[-3.64,.036,3.06,4.58,3.57],
    [5.41,.024,4.45,2.88,.93],
  ],
};

export function roomCenter(id) {
  const { door: [x,z], size: [,h,d] } = places[id];
  if (id === 'home') return [CENTER_X, h/2, CENTER_Z];
  return [x, pavementY + h/2, z + (z > road.far ? d/2 : -d/2)];
}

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
