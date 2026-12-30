// One rigid island, shared by both map projections. All sites are in
// metres from the centre of the beach, with the jetty facing -Z.
export const island={id:'island',name:'Private island',x:32,z:90,
  berthX:2.8,berthZ:-16,launch:6};
export const houseSite={x:-6.2,z:.8,scale:.8};
export const padSite={x:8,z:.75,radius:8,y:.46};
export const sandRadius=11, islandRadius=13, stretch=18/sandRadius;
export const onSand=(x,z)=>Math.hypot(x/stretch,z)<=sandRadius-.22;
