import { Body, Equator, Horizon, Illumination, KM_PER_AU, Observer, Rotation_EQJ_HOR, RotationAxis } from 'astronomy-engine';
import { Color, MathUtils, Matrix3, Vector3 } from 'three';

const rad=Math.PI/180;
const observer=new Observer(47.6062,-122.3321,0);
const pacific=new Intl.DateTimeFormat('en-US',{
  timeZone:'America/Los_Angeles', timeZoneName:'short', hourCycle:'h23',
  year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',
});

export function seattleClock(instant) {
  const fields={};
  for (const {type,value} of pacific.formatToParts(instant)) fields[type]=value;
  const {year,month,day,hour,minute,timeZoneName}=fields;
  return {date:year+'-'+month+'-'+day,time:hour+':'+minute,zone:timeZoneName};
}

export function validDate(date) {
  return /^\d{4}-\d\d-\d\d$/.test(date) && date>='1900-01-01' && date<='2100-12-31' &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date);
}

// Convert a chosen wall time with Seattle's rules even on a machine abroad.
// Use the earlier instant in the repeated fall hour. A missing spring hour
// rolls forward by the size of the gap, like a native local Date.
export function seattleInstant(date,time) {
  const wall=Date.parse(date+'T'+time+':00Z');
  function offset(at) {
    const p=seattleClock(at);
    return Date.parse(p.date+'T'+p.time+':00Z')-at;
  }
  const before=offset(wall-86400000), after=offset(wall+86400000);
  if (before===after || offset(wall-before)===before) return new Date(wall-before);
  if (offset(wall-after)===after) return new Date(wall-after);
  return new Date(wall-before);
}

// At Home the street runs east (+X) and the marina is south (+Z).
// Azimuth is clockwise from north. Elevation is above the local horizon.
export function skyDirection(azimuth,altitude) {
  const az=azimuth*rad, alt=altitude*rad;
  return new Vector3(Math.cos(alt)*Math.sin(az),Math.sin(alt),-Math.cos(alt)*Math.cos(az));
}

function apparent(body,date,radiusKm) {
  const eq=Equator(body,date,observer,true,true);
  const {azimuth,altitude}=Horizon(date,observer,eq.ra,eq.dec,'normal');
  return {azimuth,altitude, direction:skyDirection(azimuth,altitude),
    radius:Math.asin(radiusKm/(eq.dist*KM_PER_AU))};
}

export function equatorialDirection(ra,dec) {
  const r=Math.cos(rad*dec);
  return new Vector3(r*Math.cos(rad*ra),r*Math.sin(rad*ra),Math.sin(rad*dec));
}

// Rotate a ray on the apparent lunar disk into body-fixed coordinates.
// At zero spin the prime meridian points along the ascending node of
// the Moon's equator on the J2000 equator.
function lunarFrame(instant,stars) {
  const {north,spin}=RotationAxis(Body.Moon,instant);
  const pole=new Vector3(north.x,north.y,north.z);
  const prime=new Vector3(0,0,1).cross(pole).normalize().applyAxisAngle(pole,spin*rad);
  const east=new Vector3().crossVectors(pole,prime);
  const axes=new Matrix3().fromArray([...prime,...east,...pole]);
  return axes.premultiply(stars).transpose();
}

export function seattleSky(instant) {
  const sun=apparent(Body.Sun,instant,695700);
  const moon=apparent(Body.Moon,instant,1737.4);
  moon.fraction=Illumination(Body.Moon,instant).phase_fraction;
  // One rotation for the entire J2000 catalog, including precession and
  // nutation. Astronomy Engine's horizontal basis is north, west, zenith.
  const [a,b,c]=Rotation_EQJ_HOR(instant,observer).rot;
  const stars=new Matrix3().set(-a[1],-b[1],-c[1],a[2],b[2],c[2],-a[0],-b[0],-c[0]);
  moon.frame=lunarFrame(instant,stars);
  const pole=equatorialDirection(37.9462,89.2641).applyMatrix3(stars);
  const polaris={direction:pole,altitude:Math.asin(pole.y)/rad,azimuth:(Math.atan2(pole.x,-pole.z)/rad+360)%360};
  return {sun,moon,stars,polaris};
}

export function skyView(body) {
  return {yaw:body.azimuth*rad-Math.PI/2,pitch:-body.altitude*rad};
}

export function skyLight({sun,moon}) {
  const {smoothstep,lerp}=MathUtils;
  const altitude=sun.altitude;
  const day=smoothstep(altitude,-8,8);
  const gold=smoothstep(altitude,-7,0)*(1-smoothstep(altitude,0,16));
  const blueHour=smoothstep(altitude,-14,-4)*(1-smoothstep(altitude,-4,3));
  const moonlight=moon.fraction**2*smoothstep(moon.altitude,0,16);
  const night=altitude<0;
  const direction=night ? moon.direction : sun.direction;
  const solar=smoothstep(altitude,0,9)*(2.75+.48*gold);
  const lunar=.64*moonlight*smoothstep(-altitude,0,7);
  return {
    night, day, gold, blueHour, moonlight,
    sky:new Color('#b5ccff').lerp(new Color('#fff9ef'),day).lerp(new Color('#ffdfbf'),gold*.84),
    ambient:lerp(.86,1.65,day)+.07*moonlight*(1-day),
    color:night ? '#a8c6ff' : new Color('#ffe1af').lerp(new Color('#ff9742'),gold),
    intensity:night ? lunar : solar,
    position:direction.clone().multiplyScalar(48).add(new Vector3(8,0,11)).toArray(),
  };
}
