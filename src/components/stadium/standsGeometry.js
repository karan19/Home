import { Object3D } from 'three';
import { surfaces } from './standSurfaces.js';

// A closed bowl for pitch-level views. All three decks, the aisles and the
// roof share these section boundaries so the corners meet the straight runs.
function sections() {
  const bays = [];
  function divide(count, point) {
    for (let bay = 0; bay < count; bay++) {
      bays.push((u, radius, y) => point((bay + u) / count, radius, y));
    }
  }
  divide(6, (u, r, y) => [-47-r, y, 28 - 56*u]);
  divide(3, (u, r, y) => [-47-r*Math.cos(u*Math.PI/2), y, -28-r*Math.sin(u*Math.PI/2)]);
  divide(8, (u, r, y) => [-47+94*u, y, -28-r]);
  divide(3, (u, r, y) => [47+r*Math.sin(u*Math.PI/2), y, -28-r*Math.cos(u*Math.PI/2)]);
  divide(6, (u, r, y) => [47+r, y, -28+56*u]);
  divide(3, (u, r, y) => [47+r*Math.cos(u*Math.PI/2), y, 28+r*Math.sin(u*Math.PI/2)]);
  divide(8, (u, r, y) => [47-94*u, y, 28+r]);
  divide(3, (u, r, y) => [-47-r*Math.sin(u*Math.PI/2), y, 28+r*Math.cos(u*Math.PI/2)]);
  return bays;
}

const decks = [
  { radius:13, height:1.15, rows:20, rise:.43, light:1 },
  { radius:24, height:12.7, rows:14, rise:.51, light:.83 },
  { radius:32, height:21.65, rows:21, rise:.56, light:.65 },
];
const rowDepth = .78;
const distance = (a,b) => Math.hypot(a[0]-b[0],a[2]-b[2]);

export function buildStands(random,quarter=false) {
  const shell = surfaces(), fascia = surfaces(), lamps = surfaces();
  const matrices = [], atlas = [], shades = [];
  const fan = new Object3D();
  const bays = sections();
  bays.forEach((point, section) => {
    const curved = [6,17,26,37].some(first=>section>=first && section<first+3);
    const segments = curved ? 6 : 1;
    function face(radius, y, height, bottom, top = bottom, from = 0, to = 1) {
      for (let i = 0; i < segments; i++) {
        const a = from + (to-from)*i/segments, b = a + (to-from)/segments;
        shell.quad(point(a,radius,y),point(b,radius,y),point(b,radius,y+height),point(a,radius,y+height),bottom,top);
      }
    }
    function shelf(r1,y1,r2,y2,inner,outer) {
      for (let i = 0; i < segments; i++) {
        const a = i/segments, b = (i+1)/segments;
        shell.quad(point(a,r1,y1),point(b,r1,y1),point(b,r2,y2),point(a,r2,y2),inner,outer);
      }
    }

    face(13,-.1,1.25,'#121827','#343f52');
    for (const {radius,height,rows,rise,light} of decks) {
      const outer = radius + rows * rowDepth;
      const back = height + rows * rise;
      shelf(radius,height,outer,back,'#2a3243','#111628');
      face(radius-.08,height-.08,.68,'#111c2a','#34445a');
      face(radius-.1,height+.59,.05,'#9fb2c7');

      for (let row = 0; row < rows; row++) {
        const r = radius + rowDepth * row;
        const y = height + rise * row;
        const width = distance(point(0,r,y),point(1,r,y));
        const steps = 1.18/width;
        const passage = section % 2 === 0 && row >= 5 && row <= 9;
        const aisle = passage ? steps*2.2 : steps;
        shell.quad(point(0,r,y+.03),point(aisle,r,y+.03),point(aisle,r+rowDepth,y+rise+.03),
          point(0,r+rowDepth,y+rise+.03),passage ? '#090e1a' : '#495266',passage ? '#0c1221' : '#252d41');
        // Seat count increases as the corners flare out towards the roof.
        const seats = Math.floor((width - 1.18)/.57);
        for (let seat = 0; seat < seats; seat++) {
          const u = steps + ((seat+.5+random()*.13)/seats)*(1-steps);
          if (u < aisle || random() < .025) continue;
          const location = point(u,r+.46+random()*.10,y+.13);
          fan.position.set(...location);
          const next = point(u+.001,r+.46,y);
          const current = point(u,r+.46,y);
          fan.rotation.y = Math.atan2(current[2]-next[2],next[0]-current[0]) + (random()-.5)*.35;
          fan.scale.set(1.25+random()*.36,1.44+random()*.38,1);
          fan.updateMatrix();
          matrices.push(...fan.matrix.elements);
          const home = random() < (section < 13 ? .82 : .22);
          atlas.push(Math.floor(random()*4)+(home ? 0 : 4), Math.floor(random()*8));
          const brightness = (.27 + random()*.65) * light;
          shades.push(brightness*.93,brightness*.97,brightness);
        }
      }
    }
    // The hospitality deck is recessed beneath the cantilevered next tier.
    face(28.6,9.7,2.7,'#0a1021');
    for (let i = 0; i < 10; i++) {
      face(28.4,10.05,1.35,'#162339',random() < .25 ? '#dba669' : '#536981',i/10,(i+.92)/10);
    }
    for (const [radius, base] of [[24,12.7],[32,21.65]]) {
      shelf(radius-1,base-1.37,radius+5,base-1.85,'#20283c','#090d1c');
      face(radius-1,base-1.42,1.45,'#151a31','#3e4a5e');
      shelf(radius-1,base,radius,base,'#65717f','#3d475c');
      const r = radius-1.08;
      fascia.quad(point(0,r,base-1.24),point(1,r,base-1.24),point(1,r,base-.14),point(0,r,base-.14));
      face(radius-1.1,base-1.38,.055,'#d9c799');
    }

    // Draped national colours along the rail behind each goal.
    if (section % 3 !== 1) {
      const home = section < 13;
      const from = .24+random()*.26;
      const span = 3.2/distance(point(0,12.8,0),point(1,12.8,0));
      for (let i = 0; i < 12; i++) {
        const u = from+i*span/12, v = u+span/12;
        const sag = t => .11*Math.sin(t*Math.PI/12);
        for (let band = 0; band < 3; band++) {
          const color = home ? ['#67bde9','#eeeeef','#67bde9'][band] : ['#2046a0','#eeeeef','#de3048'][quarter?band:Math.floor(i/4)];
          const base = .31 + band*.47;
          shell.quad(point(u,12.7,base-sag(i)),point(v,12.7,base-sag(i+1)),
            point(v,12.7,base+.47-sag(i+1)),point(u,12.7,base+.47-sag(i)),color);
        }
      }
    }

    // Layered roof soffit and two suspended rows of high-output match lights.
    face(48.38,33.3,7,'#101427','#27314a');
    shelf(16,33.65,48.5,40,'#424e62','#141a2e');
    face(16,33.65,.65,'#718199','#303b57');
    face(15.94,33.67,.09,'#d2e3eb');
    for (let i = 0; i < 6; i++) {
      const u = i/6;
      shell.quad(point(u,16,33.6),point(u+.01,16,33.6),point(u+.01,48,39.92),point(u,48,39.92),'#788397','#35445a');
    }
    face(16.4,32.47,1.24,'#182136');
    for (let bank = 0; bank < 3; bank++) {
      const mid = (bank+.5)/3;
      for (let row = 0; row < 2; row++) {
        for (let bulb = 0; bulb < 7; bulb++) {
          const u = mid-.115 + bulb*.034;
          face(16.23,32.62+row*.46,.36,'#d9efff','#ffffff',u,u+.03);
        }
      }
      lamps.quad(point(mid-.45,16,29.2),point(mid+.45,16,29.2),
        point(mid+.45,16,36.9),point(mid-.45,16,36.9));
    }
  });
  return {shell:shell.finish(), fascia:fascia.finish(), lamps:lamps.finish(), matrices, atlas, shades};
}
