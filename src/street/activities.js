import { Group } from 'three';
import { createWalk } from './commute.js';
import { addresses } from './addresses.js';
import * as cafe from './cafeActivity.js';
import * as gym from './gymActivity.js';
import * as office from './officeActivity.js';

export const activities = {
  cafe: { ...cafe, label:'Order coffee', place:'café' },
  gym: { ...gym, label:'Work out', place:'gym' },
  office: { ...office, label:'Walk to work', place:'office' },
};
function routes(layout) {
  return Object.fromEntries(Object.entries(activities).map(([id, {station}]) =>
    [id, { ...createWalk(id,station,layout), id, view:station.view }]));
}

// Keep the authored station previews independent of the globe's radius.
export const trips = routes();
export const streetTrips = routes(addresses);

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
    align(lots) {
      for (const [id,{group:node}] of Object.entries(all)) {
        node.matrixAutoUpdate=false;
        if (lots) node.matrix.copy(lots[id].matrix);
        else node.matrix.identity();
        node.matrixWorldNeedsUpdate=true;
      }
    },
    pose(id, time) {
      const active = time == null ? null : all[id];
      if (current && active !== current) current.pose(null);
      current = active;
      current?.pose(time);
    },
    dispose() { for (const setup of Object.values(all)) setup.dispose(); },
  };
}
