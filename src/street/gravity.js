// Surface gravity in m/s² from NASA's Moon Fact Sheet. In the jump lab
// both launches start and end on the same level and neglect air drag.
export const lunarGravity=1.62, earthGravity=9.80;
export const takeoffSpeed=2.4;

export function jumpFlight(g) {
  const peakTime=takeoffSpeed/g;
  const duration=2*peakTime;
  const peak=takeoffSpeed*peakTime/2;
  function height(t) {
    if(t<=0 || t>=duration) return 0;
    return (takeoffSpeed-g*t/2)*t;
  }
  return {duration,peakTime,peak,height};
}
export const earthJump=jumpFlight(earthGravity);
export const moonJump=jumpFlight(lunarGravity);
