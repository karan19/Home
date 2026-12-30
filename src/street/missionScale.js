import { MathUtils, Vector3 } from 'three';
import { homeRadius, moonRadius, homeCenter, moon, station, lunarDistance, lunarDistanceKm, stationRange } from './spaceMap.js';
import { interplanetary, nearSaturn, outerMission, ringAt, ringPlaneKm, saturnRange } from './saturnSystem.js';

// Mean centre-to-centre range from NASA Moon Facts. NIST defines c
// exactly in SI. Meridian is fictional. Its range follows the scene,
// so moving it cannot leave a stale label or signal delay in the map.
export const lightSpeed=299792.458;
export const meridianLD=stationRange/lunarDistance;
export const meridianKm=Math.round(meridianLD*lunarDistanceKm);
export const moonDelay=lunarDistanceKm/lightSpeed;
export const meridianDelay=meridianKm/lightSpeed;

// Keep a one-way signal time separate from the accelerated trip clock.
// Round once before splitting so the display never reads "60 s".
export function signalTime(ld) {
  const seconds=Math.round(ld*moonDelay);
  const h=Math.floor(seconds/3600),m=Math.floor(seconds/60)%60;
  return (h?h+' h ':'')+(h||m?m+' min ':'')+seconds%60+' s';
}

const moonToStation=station.distanceTo(moon)/lunarDistance;
const markers={
  home:[homeCenter,0,1,meridianLD],
  moon:[moon,1,0,moonToStation],
  station:[station,meridianLD,moonToStation,0],
};

export function modelRange(f,target='home') {
  const e=f.frame.elements;
  const distanceTo=p=>Math.hypot(e[12]-p.x,e[13]-p.y,e[14]-p.z);
  const home=distanceTo(homeCenter);
  // A room or landing strip would be subpixel at orbital scale. Contract
  // the three enlarged arrival areas to their markers on the range chart.
  const [center,fromHome,fromMoon,fromPort]=markers[target];
  const lunar=distanceTo(moon), port=distanceTo(station);
  const raw=(center===moon?lunar:center===station?port:home)/lunarDistance;
  if(home<homeRadius+90) return MathUtils.lerp(fromHome,raw,MathUtils.smoothstep(home,homeRadius,homeRadius+90));
  if(lunar<moonRadius+175) return MathUtils.lerp(fromMoon,raw,MathUtils.smoothstep(lunar,moonRadius+50,moonRadius+175));
  if(port<180) return MathUtils.lerp(fromPort,raw,MathUtils.smoothstep(port,78,180));
  return raw;
}

// The docking port, landing site and launch pad have local coordinates.
// Elsewhere use the same centre-based scale as the chart, including the
// oblique route from the Moon to the station.
export function localGuidance(f) {
  if(f.zone!=='space' || f.padDistance<125) return true;
  if(f.navigation==='moon') return f.position.distanceTo(moon)<moonRadius+58;
  if(f.navigation==='home') return f.position.distanceTo(homeCenter)<homeRadius+62;
  return false;
}

export function courseDistance(f) {
  if(f.navigation==='saturn') {
    const km=saturnRange(f);
    return km>1e6?(km/1e6).toFixed(1)+'M km':Math.round(km)+' km';
  }
  if(outerMission(f)) return modelRange(f,f.navigation).toFixed(0)+' LD';
  if(localGuidance(f)) return Math.round(f.padDistance)+' m';
  return modelRange(f,f.navigation).toFixed(2)+' LD';
}

const kilometres=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
export function missionDistance(ld) {
  return kilometres.format(ld*lunarDistanceKm)+' km from Earth';
}

// Outside a local approach there is no useful "height" above the nearer
// of the two bodies. Read the same Earth-centred coordinate as the chart.
export function deepSpace(flight) {
  return flight.zone==='space' && flight.altitude>80;
}

export function nearMoon(flight) {
  return flight.zone==='moon' || (flight.zone==='space' && flight.position.distanceTo(moon)<moonRadius+140);
}

// A distant disc, a telescopic view and a flight to the surface need
// different resolution. Start the terrain on departure for assisted
// trips, or several seconds ahead of a manual approach.
export function lunarTier(flight) {
  const target=flight.route?.destination;
  if (flight.zone==='moon' || target==='moon' || target==='land' ||
    (flight.zone==='space' && flight.position.distanceToSquared(moon)<440**2)) return 2;
  if ((flight.observing || flight.cockpit) && flight.lens<.4 ||
    (flight.walk?.area==='lounge' && flight.walk.zoom>1.7)) return 1;
  return 0;
}

export function flightLabel(flight,ld) {
  if(outerMission(flight)) return (flight.paused?'Paused · ':'')+flight.phase;
  const crossing=flight.mode==='transfer' && flight.navigation!=='moon' && flight.speed>0 &&
    deepSpace(flight) && !nearMoon(flight) && ld>.965 && ld<1.035;
  const phase=crossing?'Crossing lunar distance':flight.phase==='Coasting'?'Coasting · Engines off':flight.dockingCue??flight.phase;
  return flight.observing?'Meridian · Observatory':(flight.paused?'Paused · ':'')+phase;
}

export function flightReadout(flight,bearing,ld) {
  const {mode,observing,lens,observationTarget,navigation,zone,padDistance,altitude,speed}=flight;
  if(mode==='pad' || mode==='surface') return '';
  if(mode==='docked') {
    if(observing) return lens<.3 ? 'Telescope · '+(observationTarget==='moon'?'Moon':'Earth') : 'Panorama · 360°';
    return missionDistance(meridianLD)+' · Berth 19';
  }
  if(outerMission(flight)) {
    if(interplanetary(flight) || !nearSaturn(flight)) {
      const km=ld*lunarDistanceKm;
      const range=km>=1e9?(km/1e9).toFixed(3)+' billion km':
        km>1e7?(km/1e6).toFixed(1)+' million km':kilometres.format(km)+' km';
      return range+' from Earth';
    }
    const {radius,height}=ringPlaneKm(flight);
    const ring=ringAt(radius);
    if(ring && height<52000) return kilometres.format(height)+' km from ring plane';
    return kilometres.format(saturnRange(flight))+' km from Saturn’s center';
  }
  const far=deepSpace(flight);
  const target=zone==='home'?'Pad':navigation==='station'?'Dock':navigation==='moon'?'Moon':'Home';
  const range=Math.round(padDistance);
  const local=(zone==='space'?'Sim · ':'')+Math.round(altitude)+' m · '+Math.round(speed)+' m/s';
  // Keep immediate docking guidance in metres. Far away the arrow is
  // enough to steer, with precise simulated range on the cockpit display.
  const cue=range>0?' · '+target+' '+bearing+(localGuidance(flight)?' '+range+' m':''):'';
  return (far ? missionDistance(ld) : local)+cue;
}
export function distanceLabel(value) {
  if(value>meridianLD+.03) return 'Beyond Meridian’s distance';
  if(value>1.035) return 'Beyond lunar orbit';
  if(value>.965) return 'Crossing lunar distance';
  return 'Inside lunar orbit';
}
export function pulseStage(seconds) {
  if(seconds>=meridianDelay) return 'Both signals received';
  if(seconds>=moonDelay) return 'Moon reached · Meridian pending';
  return 'Signals traveling from Earth';
}

// Reference equatorial Earth diameter and mean lunar diameter in km.
// The default deep-space view magnifies both equally, preserving their
// relative diameters. Local terrain is full-sized before the landing legs.
export const earthDiameterKm=12756,moonDiameterKm=3474.8;
export const realEarthRadius=lunarDistance*earthDiameterKm/(2*lunarDistanceKm);
export const realMoonRadius=lunarDistance*moonDiameterKm/(2*lunarDistanceKm);
export const magnification=homeRadius/realEarthRadius;
export function apparentRadius(body,distance,scale=0) {
  const moon=body==='moon';
  const local=moon?moonRadius:homeRadius;
  const far=(moon?realMoonRadius:realEarthRadius)*MathUtils.lerp(magnification,1,scale);
  return MathUtils.lerp(local,far,MathUtils.smoothstep(distance,moon?158:242,moon?510:515));
}

// Enlarging the ground for walking puts the observer too close to Earth
// on the near side. Correct Earth's angular diameter from the helmet using
// the same latitude and longitude on a Moon at astronomical scale.
export const helmetHeight=1.68;
export const helmetElevation=w=>helmetHeight+w.height*(w.jump?1:.35);
const eye=new Vector3(), direction=new Vector3();
export function earthRadiusInView(flight) {
  const w=flight.walk;
  const radius=apparentRadius('earth',flight.homeHeight+homeRadius,flight.referenceScale);
  if(w?.area!=='moon') return radius;
  eye.set(0,helmetElevation(w),0).applyMatrix4(w.frame);
  const offset=realMoonRadius+helmetElevation(w)*lunarDistance/(lunarDistanceKm*1000);
  direction.setFromMatrixPosition(w.frame).sub(moon).setLength(offset).add(moon);
  return radius*eye.distanceTo(homeCenter)/direction.distanceTo(homeCenter);
}
