import { ROOF } from '../config/loft.js';
import { OUTSIDE } from '../config/outsideCoordinates.js';
import { pavementY, places, road, roomCenter } from './plan.js';

const sky = 15;
const { position: [bx, by, bz], floor } = OUTSIDE.balcony;
// Keep the interiors sheltered even when the roof is hidden for inspection.
const covers = Object.entries(places).map(([id, place]) => {
  const [x,,z] = roomCenter(id);
  const [width,,depth] = id === 'home' ? ROOF.size : place.size;
  return { x, z, width, depth, top: place.size[1] };
});
covers.push({ x: bx, z: bz, width: floor.width, depth: floor.depth,
  top: by + floor.positionY + floor.height / 2 });

function surface(x, z) {
  for (const cover of covers) {
    if (Math.abs(x - cover.x) < cover.width / 2 + .085 &&
        Math.abs(z - cover.z) < cover.depth / 2 + .085) return cover.top + .05;
  }
  return pavementY;
}

export function streetPrecipitation(weather, random = Math.random) {
  if (weather !== 'rain' && weather !== 'snow') return null;
  const snow = weather === 'snow';
  const speed = new Float32Array(snow ? 4600 : 8400);
  const positions = new Float32Array(speed.length * (snow ? 3 : 6));
  const spawnX = () => road.left + random() * (road.right - road.left);
  const spawnZ = () => road.near - 36 + random() * (road.far - road.near + 72);

  function advance(time, delta, initial = false) {
    const dt = Math.min(delta, .08);
    for (let i = 0, k = 0; i < speed.length; i++, k += snow ? 3 : 6) {
      const fall = speed[i] * dt;
      let x = positions[k] + (snow ? .39 * Math.sin(time + i) * dt : fall * .14);
      let y = positions[k + 1] - fall;
      let z = positions[k + 2];
      if (initial || y <= surface(x,z)) {
        x = spawnX();
        z = spawnZ();
        y = initial ? sky - random() * (sky - surface(x,z)) : sky;
        speed[i] = snow ? .73 + random() * .98 : 7 + random() * 4;
      }
      positions[k] = x;
      positions[k + 1] = y;
      positions[k + 2] = z;
      if (!snow) {
        const streak = speed[i] * .021;
        positions[k + 3] = x - streak * .14;
        positions[k + 4] = y + streak;
        positions[k + 5] = z;
      }
    }
  }
  advance(0, 0, true);
  return { positions, advance };
}

// Two stereo loops, generated locally once when sound is switched on.
// A low rumble swells gently from side to side. Short damped transients
// over a brighter wash give the rain a patter distinct from the street.
export function streetSound(context) {
  const rate = 24000;
  const air = context.createBuffer(2, 9 * rate, rate);
  const rain = context.createBuffer(2, 7 * rate, rate);
  for (let channel = 0; channel < 2; channel++) {
    const wind = air.getChannelData(channel), drops = rain.getChannelData(channel);
    let low = 0, rumble = 0, patter = 0;
    for (let i = 0; i < wind.length; i++) {
      const noise = Math.random() * 2 - 1;
      low += .11 * (noise - low);
      rumble += .024 * (low - rumble);
      const breeze = .78 + .2 * Math.sin(i * Math.PI * 2 / wind.length + channel);
      wind[i] = (rumble + .16 * low) * breeze;
      if (i < drops.length) {
        patter = Math.random() < .0018 ? .09 + Math.random() * .26 : patter * .993;
        drops[i] = (.28 + patter) * low + (.054 + patter) * noise;
      }
    }
    // Bring both ends to zero over 5 ms to avoid a click at the loop seam.
    for (const track of [wind, drops]) {
      for (let i = 0; i < 120; i++) {
        track[i] *= i / 120;
        track[track.length - 1 - i] *= i / 120;
      }
    }
  }

  function layer(buffer) {
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = 0;
    source.connect(gain).connect(context.destination);
    source.start();
    return gain.gain;
  }
  const street = layer(air), shower = layer(rain);
  return (weather, night, master, ambient, walking = false) => {
    const volume = master * ambient;
    const airLevel = (night ? .56 : .82) * (weather === 'snow' ? .52 : 1);
    // About +3 dB while exploring, +6 dB while travelling. Leave the rain
    // and the interactive media mix alone and ease off once he settles in.
    street.setTargetAtTime(volume * airLevel * (walking ? 2 : 1.41), context.currentTime, .12);
    shower.setTargetAtTime(weather === 'rain' ? volume : 0, context.currentTime, .06);
  };
}

// A short heel impact followed by a softer sole contact. Reuse two buffers
// with slightly different pitches so alternate steps aren't identical.
export function createFootsteps(context) {
  const output = context.createGain();
  output.gain.value = 0;
  output.connect(context.destination);
  const rate = 24000;
  const shoes = [96, 104].map(pitch => {
    const buffer = context.createBuffer(1, rate * .19, rate);
    const data = buffer.getChannelData(0);
    let filtered = 0;
    for (let i = 0; i < data.length; ++i) {
      const t = i / rate;
      const heel = Math.min(1, t * 450) * Math.exp(-47 * t);
      const toe = Math.exp(-(((t - .073) / .029) ** 2));
      const noise = Math.random() * 2 - 1;
      filtered += .21 * (noise - filtered);
      const thud = Math.sin(2 * Math.PI * (pitch - 170 * t) * t);
      data[i] = heel * (.49 * thud + .58 * filtered) + toe * (.21 * filtered + .029 * noise);
    }
    return buffer;
  });
  return {
    volume(value) { output.gain.setTargetAtTime(value, context.currentTime, .018); },
    play(step, indoors) {
      const source = context.createBufferSource();
      source.buffer = shoes[step % 2];
      source.playbackRate.value = indoors ? .87 : 1;
      source.connect(output);
      source.start();
    },
  };
}
