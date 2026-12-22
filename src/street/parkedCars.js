import { road } from './plan.js';

const vehicles = [
  // Centre x/z, paint, hatchback
  [-19.5,11.8,'#b97153',true],
  [34.5,11.8,'#6788a7',false],
  [-6.9,16.17,'#568285',true],
  [9.25,11.78,'#dca748',false],
  [23.3,16.17,'#aa5040',false],
];

const trim = '#202c31', glass = '#38505a', alloy = '#c1c3bb';
const sides = [-1, 1];

export function parkedCars({ box, tube, leaf }) {
  for (const [x,z,paint,hatch] of vehicles) {
    // Local +X points toward the grille. Opposite lanes face opposite ways.
    const dir = z < (road.near + road.far) / 2 ? -1 : 1;
    const edge = dir < 0 ? road.near : road.far;
    for (const side of sides) {
      box(x+side*2.75,-.098,edge-dir*1.33,.07,.012,2.06,'#dbd6bd');
      box(x+side*2.5,-.098,edge-dir*2.32,.5,.012,.07,'#dbd6bd');
    }
    const panel = (u,v,w,l,h,d,c,roll=0) =>
      box(x+dir*u,v,z+w,l,h,d,c,0,0,dir*roll);
    panel(0,.64,0,4.08,.22,1.76,paint);
    panel(0,.348,0,1.91,.39,1.752,paint);
    panel(0,.361,0,3.42,.348,1.36,trim);
    panel(0,.16,0,1.95,.082,1.74,trim);
    panel(1.52,.748,0,1.02,.083,1.67,paint,-.062);
    panel(-1.56,.762,0,.93,.081,1.68,paint,.032);
    for (const d of sides) {
      panel(d*1.85,.363,0,.37,.375,1.724,paint);
      panel(d*2.041,.286,0,.108,.159,1.685,trim);
      panel(d*2.104,.327,0,.022,.108,.435,'#e6e2d3');
    }
    panel(2.045,.557,0,.04,.224,.82,trim);
    panel(2.069,.587,0,.017,.023,.758,alloy);

    // Recess the sloping glass into the body, keeping its upper face flush
    // with the roof and its outer edge level with the window sill.
    const back = hatch ? -1.31 : -.91, top = hatch ? 1.385 : 1.3;
    panel((back+.51)/2, (.74+top)/2, 0, .51-back, top-.74, 1.592, glass);
    panel((back+.51)/2,top+.042,0,.59-back,.09,1.639,paint);
    for (const d of sides) {
      const edge = d > 0 ? .51 : back;
      const run = d > 0 ? .61 : hatch ? .265 : .52;
      const rise = top-.767, length = Math.hypot(run,rise);
      const roll = -d*Math.atan2(rise,run);
      const cx = edge+d*run/2, cy = top-rise/2;
      panel(cx+.22*Math.sin(roll),cy-.22*Math.cos(roll),0,length,.44,1.59,glass,roll);
      for (const side of sides) panel(cx,cy,side*.797,length+.067,.065,.058,paint,roll);
    }

    for (const side of sides) {
      panel(-.22,(top+.736)/2,side*.799,.093,top-.736,.042,trim);
      panel(-.22,.754,side*.815,2.88,.039,.066,trim);
      for (const door of [-.91,-.054]) panel(door,.638,side*.896,.174,.036,.036,alloy);
      panel(.836,.815,side*.874,.094,.055,.192,trim);
      leaf(x+dir*.834,.86,z+side*.954,.114,.07,.133,paint);
      panel(2.045,.615,side*.63,.048,.133,.393,'#d8e2df');
      panel(-2.045,.599,side*.622,.047,.162,.414,'#983432');
      for (const axle of [-1.31,1.31]) {
        // Road surface is 10.5 cm below pavement level.
        const wheel = (offset, radius, depth, color) =>
          tube(x+axle,.225,z+side*offset,radius,depth,color,0,Math.PI/2);
        wheel(.806,.33,.238,'#1c2327');
        wheel(.925,.204,.026,alloy);
        wheel(.94,.126,.015,'#59656a');
        wheel(.949,.064,.014,alloy);
      }
    }
  }
}
