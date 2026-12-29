import { Group } from 'three';
import { createWalk } from './commute.js';
import * as cafe from './cafeActivity.js';
import * as gym from './gymActivity.js';
import * as office from './officeActivity.js';

export const activities = {
  cafe: { ...cafe, label:'Order coffee', place:'café' },
  gym: { ...gym, label:'Work out', place:'gym' },
  office: { ...office, label:'Walk to work', place:'office' },
};
export const trips = Object.fromEntries(Object.entries(activities).map(([id, {station}]) =>
  [id, { ...createWalk(id,station), id, view:station.view }]));

// The three stations share one actor. Props stay at their real locations
// even when the camera moves away or playback is scrubbed across an arrival.
export function createStations(scene, body) {
  const group = new Group();
  group.name = 'Street activities';
  const all = Object.fromEntries(Object.entries(activities).map(([id,activity]) => {
    const setup = activity.createActivity(scene,body);
    group.add(setup.group);
    setup.pose(null);
    return [id,setup];
  }));
  let current;
  return {
    group,
    pose(id, time) {
      const active = time == null ? null : all[id];
      if (current && active !== current) current.pose(null);
      current = active;
      current?.pose(time);
    },
    dispose() { for (const setup of Object.values(all)) setup.dispose(); },
  };
}
