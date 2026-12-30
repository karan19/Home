import { previewHour } from '../config/sunlight.js';
import { seattleClock, seattleInstant, seattleSky, skyLight, validDate } from './seattleSky.js';
import { TIME_BASED_CONFIG } from '../config/timeBasedSettings.js';
import { addresses } from './addresses.js';
import { defaultPerspective } from './planetLens.js';

export const timeOptions = {
  real: 'Live Seattle', '06:00': '6 AM · Newspaper', '06:30': '6:30 AM', '08:00': '8 AM · Mail',
  '08:30': '8:30 AM', '11:00': '11 AM · Paper ends', '11:30': '11:30 AM', '12:00': 'Noon',
  '14:00': '2 PM', '16:00': '4 PM', '17:00': '5 PM · Mail ends', '18:00': '6 PM',
  '18:30': '6:30 PM', '20:00': '8 PM', '22:00':'10 PM', '00:00': 'Midnight',
};

export function initialSettings(params) {
  const time = params.get('time');
  const hour = previewHour(time);
  const clock = hour === null ? 'real' : time.includes(':') ? time : String(hour).padStart(2, '0') + ':00';
  const date = params.get('date');
  return {
    clock, date:clock!=='real' && validDate(date) ? date : null,
    showStats:params.has('stats'), showGrid: params.get('debug') === '1', weather: 'clear',
    showRoof: true, showFronts: true, planetPerspective: defaultPerspective,
    enabled: true, masterVolume: .7, ambientVolume: .5,
    performanceMode: 'Auto', bloom: false, bloomIntensity: .2, ssao: false, ssaoIntensity: 1.5,
    marker: false, x: 0, y: 1, z: 0,
  };
}

export const markerLimits = { x: [Math.floor(addresses.gym)-20, Math.ceil(addresses.office)+20], y: [-10, 12], z: [-74, 102] };

export function streetTime(clock, now=new Date(), date=null) {
  const instant=clock==='real' ? now : seattleInstant(date ?? seattleClock(now).date,clock);
  const local=seattleClock(instant);
  const hour=previewHour(local.time);
  const bodies=seattleSky(instant);
  const inWindow = ({startHour, endHour}) => hour >= startHour && hour < endHour;
  return {
    hour, instant, local, ...bodies, ...skyLight(bodies),
    newspaper: inWindow(TIME_BASED_CONFIG.newspaper),
    mail: inWindow(TIME_BASED_CONFIG.mail),
  };
}
