import { previewHour, sunlight } from '../config/sunlight.js';
import { TIME_BASED_CONFIG } from '../config/timeBasedSettings.js';
import { road } from './plan.js';

export const timeOptions = {
  real: 'Real time', '06:00': '6 AM · Newspaper', '06:30': '6:30 AM', '08:00': '8 AM · Mail',
  '08:30': '8:30 AM', '11:00': '11 AM · Paper ends', '11:30': '11:30 AM', '12:00': 'Noon',
  '14:00': '2 PM', '16:00': '4 PM', '17:00': '5 PM · Mail ends', '18:00': '6 PM · Dusk',
  '18:30': '6:30 PM', '20:00': '8 PM · Night', '00:00': 'Midnight',
};

export function initialSettings(params) {
  const time = params.get('time');
  const hour = previewHour(time);
  const clock = hour === null ? '14:00' : time.includes(':') ? time : String(hour).padStart(2, '0') + ':00';
  return {
    clock, showGrid: params.get('debug') === '1', weather: 'clear',
    showRoof: true,
    enabled: true, masterVolume: .7, ambientVolume: .5,
    performanceMode: 'Auto', bloom: false, bloomIntensity: .2, ssao: false, ssaoIntensity: 1.5,
    marker: false, x: 0, y: 1, z: 0,
  };
}

export const markerLimits = { x: [road.left, road.right], y: [-.25, 12], z: [-74, 102] };

// Use the house's solar arc with a longer throw for both sides of the road.
export function streetTime(clock, currentHour) {
  const hour = previewHour(clock) ?? currentHour;
  const { day, twilight, golden, sun, intensity } = sunlight(hour);
  const inWindow = ({startHour, endHour}) => hour >= startHour && hour < endHour;
  return {
    night: !day,
    newspaper: inWindow(TIME_BASED_CONFIG.newspaper),
    mail: inWindow(TIME_BASED_CONFIG.mail),
    position: day ? [8 + sun[0]*48, sun[1]*48, 11 + sun[2]*48] : [-12,34,28],
    sky: day ? (golden > .4 ? '#ffd9ba' : '#fff9ef') : '#b5ccff',
    ambient: .73 + .92*twilight,
    color: day ? (golden > .4 ? '#ffb363' : '#ffe1af') : '#a8c6ff',
    intensity: day ? intensity*1.2 : .64,
  };
}
