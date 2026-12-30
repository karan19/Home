// Each island has its own tangent in both projections. Local coordinates
// start at that island's centre, with the jetty facing -Z.
export const island={id:'island',name:'Private island',x:32,z:90,
  berthX:2.8,berthZ:-16,launch:6};
export const houseSite={x:-6.2,z:.8,scale:.8};
export const sandRadius=11, islandRadius=13, stretch=18/sandRadius;
export const beachRim=a=>islandRadius+.35*Math.sin(3*a)+.19*Math.cos(5*a)+.09*Math.sin(11*a);
export const beachSlope=[.35,.28,.18,.07,-.06];
export const onSand=(x,z)=>Math.hypot(x/stretch,z)<=sandRadius-.22;

// Across the polar bay, clear of the beach and the mainland in globe view.
export const launchIsland={id:'launch',name:'Launch Island',x:-108,z:72,
  berthX:2.8,berthZ:-16,launch:6};
export const padSite={x:0,z:0,radius:8,y:.46};
export const launchRadius=11.8, apronRadius=9.8;
export const launchRim=a=>launchRadius+.38*Math.sin(3*a+.1)+.31*Math.cos(5*a)+.16*Math.sin(11*a+1)+.1*Math.cos(19*a);
export const servicePanels=[-2.14,-1.89,.32,1.64];
export function onLaunchLand(x,z) {
  const pier=Math.abs(x)<=1.22 && z>=-17.65 && z<=-9;
  return pier || Math.hypot(x,z)<=launchRim(Math.atan2(x,z));
}
