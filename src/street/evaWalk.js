import { airlockX, dock, portHeight, station } from './spaceMap.js';
import { berthAction } from './stationWalk.js';
import { maxEVAReach, moveEVA } from './evaCollision.js';
import { initStationFloat } from './stationFloat.js';

const centre=station.z-dock.z, airlock=9.35;

// The outside uses the same axes and deck plane as the parked shuttle.
// Height is signed. Leave it out of the frame since the rig and camera
// already add it independently, just as they do inside the station.
function update(w) {
  const {x,height,z}=w;
  w.frame.makeTranslation(dock.x+x,dock.y,dock.z+z);
  const forward=airlock-z;
  w.bearing=Math.atan2(airlockX-x,forward);
  w.vertical=.7-height;
  w.range=Math.hypot(x-airlockX,forward,w.vertical);
  w.atLimit=Math.hypot(x,height-portHeight,z-centre)>=maxEVAReach-1e-6;
  w.action=null;
  if (height<0) return;
  if (height<=1.8 && Math.abs(x-airlockX)<1.55 && z>7.6 && z<10.5) w.action='concourse';
  else if (height<.78) w.action=berthAction(x,z);
}

export function initEVA(w,previous,preview) {
  const lifting=previous?.area==='berth';
  if (lifting) {
    const {x,z,yaw,heading,pitch,boom}=previous;
    Object.assign(w,{x,z,yaw,heading,pitch,boom,height:.006});
  } else {
    // The preview frames the wheel from open space. In normal play the
    // airlock opens onto the berth with a clear path past the wingtip.
    const entry=preview ? {x:21,z:-66,height:8,yaw:-.34,pitch:.053} :
      {x:-5.5,z:5.3,height:1.15,yaw:Math.PI,pitch:.17};
    Object.assign(w,entry,{heading:entry.yaw+(preview ? .69 : 0)});
  }
  initStationFloat(w);
  w.float.eva=true;
  // A short push from the boots makes a tap lift off too.
  if (lifting) {
    w.float.vy=2.35;
    w.float.moving=true;
  }
  update(w);
}

export function moveOutside(w,dx,dy,dz) {
  const distance=moveEVA(w,dx,dy,dz);
  update(w);
  // At maximum suit range give up only outward speed. Lateral thrust
  // still carries the astronaut around the station at normal speed.
  if (w.atLimit) {
    const body=w.float, z=w.z-centre, y=w.height-portHeight;
    const outward=Math.max(0,w.x*body.vx+y*body.vy+z*body.vz)/(maxEVAReach**2);
    body.vx-=outward*w.x;
    body.vy-=outward*y;
    body.vz-=outward*z;
  }
  return distance;
}

export function faceAirlock(w) {
  w.yaw=w.bearing;
  w.pitch=Math.atan2(-w.vertical,Math.max(.15,Math.hypot(airlockX-w.x,airlock-w.z)));
  w.zoom=1;
}
