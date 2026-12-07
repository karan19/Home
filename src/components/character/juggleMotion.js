import { Euler, Quaternion, QuaternionKeyframeTrack } from 'three';
import { JUGGLE_CONTACTS, JUGGLE_SECONDS } from '../../config/soccerJuggle.js';

const intervals = JUGGLE_CONTACTS.length - 1;
const beat = JUGGLE_SECONDS / intervals;
// The portfolio markers use toe bones. Set the sphere on the actual boot
// surface and bring it forward so it clears the rising knee between touches.
const contacts = JUGGLE_CONTACTS.map(([x, y, z], i) =>
  [x, y + (i % 2 === 0 ? .002 : .01), z + .14]);

// Animation and ball must use exactly the same phase, even on dropped frames.
// Sample in the player's local space so both can turn or move as a unit.
export function sampleJuggle(seconds, position) {
  const time = seconds % JUGGLE_SECONDS;
  const i = Math.min(intervals - 1, Math.floor(time / beat));
  const u = (time - i * beat) / beat;
  const [x, y, z] = contacts[i];
  const [nextX, nextY, nextZ] = contacts[i + 1];
  position.set(
    x + (nextX - x) * u,
    y + (nextY - y) * u + 4.905 * beat * beat * u * (1 - u),
    z + (nextZ - z) * u,
  );
  return time;
}

// The field clip holds a fixed gaze for a distant camera. In close-up, let
// the upper spine, neck and head follow the arc without altering the leg rig.
export function prepareJuggleClip(source) {
  const clip = source.clone();
  const weights = { 'Spine02.quaternion': .15, 'neck.quaternion': .32, 'Head.quaternion': .53 };
  clip.tracks = clip.tracks.map(track => {
    const weight = weights[track.name];
    if (!weight) return track;
    const hold = new Quaternion().fromArray(track.values);
    const times = [], values = [];
    for (let frame = 0; frame <= 100; frame++) {
      const t = frame / 100;
      const phase = t * intervals * Math.PI;
      const pitch = .37 + .058 * Math.cos(phase * 2);
      const yaw = -.15 * Math.cos(phase);
      const delta = new Quaternion().setFromEuler(new Euler(pitch * weight, yaw * weight, 0, 'YXZ'));
      delta.multiply(hold).normalize().toArray(values, values.length);
      times.push(t * source.duration);
    }
    return new QuaternionKeyframeTrack(track.name, times, values);
  });
  return clip;
}
