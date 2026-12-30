import { Vector3 } from 'three';
import { airlockX, bridgeBounds, deckEye, deckRotation, dock, portHeight, station } from './spaceMap.js';
import { shipHit, stepsHit } from './stationWalk.js';

export const maxEVAReach=125;
const centre=station.z-dock.z;
const cupola=deckEye.clone().sub(dock);
const deckUp=new Vector3(0,1,0).applyQuaternion(deckRotation);
const tilt=Math.hypot(deckUp.x,deckUp.z);

// Radial and axial limits of the habitat's full revolution. The wheel
// turns even while a jetpack is idle. Protect its swept paths, leaving
// the space in front of and behind the transfer spine open.
function wheel(lo,hi,d,r) {
  if (lo>32.8 || d>7.21+r || d< -6.68-r) return false;
  if (lo<=6.16 && Math.abs(d)<=2.53+r) return true; // bearing
  if (lo<=20.4 && Math.abs(d)<=1.95+r) return true; // spinning pressure tube
  if (hi<19.52) return false;
  if (d<=6.08+r) return true; // crew, landing and engine modules
  return hi>=24.12 && lo<=31.18; // four sets of three main engines
}

// The cupola and pressure sleeve share the same tilted axis.
function lounge(x,mid,z,half,r) {
  x-=cupola.x;
  const y=mid-cupola.y, dz=z-cupola.z;
  const h=deckUp.x*x+deckUp.y*y+deckUp.z*dz;
  const radial=Math.sqrt(Math.max(0,x*x+y*y+dz*dz-h*h));
  const pad=half*deckUp.y+r*tilt;
  const edge=radial-half*tilt-r;
  return (edge<4.9 && h>=-1.91-pad && h<=2.81+pad) ||
    (edge<2.4 && h>=2.53-pad && h<=4.13+pad) ||
    (edge<1.93 && h>=4.02-pad && h<=9.91+pad);
}

// Upright cylinder, in metres relative to the centre of berth 19.
// Negative heights are valid everywhere except within actual solids.
function blocked(x,bottom,top,z,r) {
  const a=Math.abs(x);
  if (z< -5.5-r || z>49+r || a>33+r || bottom>35 || top< -32) return false;
  if (a<7+r && z<14+r) {
    if (shipHit(x,bottom+r,z,r,top-bottom-2*r)) return true;
    if (stepsHit(x,z,r) && top>-.21 && bottom<1.14) return true;
    const {left,right,near,far}=bridgeBounds;
    if (z>=near-r && z<=far+r && x>=left-r && x<=right+r) {
      if (bottom<0 && top>-.68) return true;
      if (top>0 && bottom<.12 && (x<left+.23+r || x>right-.23-r)) return true;
    }
  }
  const mid=(bottom+top)/2, half=(top-bottom)/2;
  if (z>8-r && z<26+r && top> -19 && bottom<2 && lounge(x,mid,z,half,r)) return true;
  // The port points back towards the shuttle. Measure the swept radial
  // interval from its centre, above the transfer bridge's walking plane.
  const d=centre-z;
  const low=bottom-portHeight, high=top-portHeight;
  const lo=Math.hypot(a,Math.max(0,low,-high))-r;
  const hi=Math.hypot(a,Math.max(Math.abs(low),Math.abs(high)))+r;
  if (wheel(lo,hi,d,r)) return true;
  if (d>23.51+r || d< -15.9-r) return false;
  if (d< -12.7-r) return lo<3.2;
  if (d< -10.8-r) return lo<4.21;
  if (d<=14.22+r) return lo<5.94;
  if (d<=18.4+r && Math.abs(x-airlockX)<=2.32+r && top>-.55 && bottom<3.6) return true;
  if (d<=18.8+r && Math.abs(x-3.61)<=1.16+r && high> -2.34 && low<2.34) return true;
  if (d<=16.03+r) return lo<5.53;
  if (d<=17.84+r) return lo<3.9;
  return lo<1.64;
}

export function moveEVA(w,dx,dy,dz) {
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)/.1));
  const free=(x,y,z)=>!blocked(x,y,y+1.82,z,.35);
  let travelled=0;
  for (let i=0;i<n;i++) {
    const {x,height:y,z}=w;
    let u=x+dx/n, v=y+dy/n, q=z+dz/n;
    const distance=Math.hypot(u,v-portHeight,q-centre);
    if (distance>maxEVAReach) {
      const scale=maxEVAReach/distance;
      u*=scale; v=portHeight+(v-portHeight)*scale; q=centre+(q-centre)*scale;
    }
    if (free(u,v,q)) {
      w.x=u; w.height=v; w.z=q;
    } else {
      if (dx && free(u,y,z)) w.x=u;
      if (dy && free(w.x,v,z)) w.height=v;
      else if (y>=0 && v<0 && free(w.x,0,z)) w.height=0;
      if (dz && free(w.x,w.height,q)) w.z=q;
    }
    travelled+=Math.hypot(w.x-x,w.height-y,w.z-z);
  }
  // Shorten the projected reach when the helmet or boots would hit a wall.
  const yaw=w.heading ?? w.yaw ?? 0;
  const ux=Math.sin(yaw)*.17, uz=Math.cos(yaw)*.17;
  let speed=1.85;
  while (speed>0 && (!free(w.x+ux*speed,w.height,w.z+uz*speed) ||
    !free(w.x-ux*speed,w.height,w.z-uz*speed))) speed=Math.max(0,speed-.25);
  w.poseSpeedLimit=speed;
  return travelled;
}

export function evaCameraLimit(w,back,pitch,focusHeight,eyeHeight=focusHeight) {
  const dx=-Math.sin(w.yaw), dz=-Math.cos(w.yaw), dy=Math.tan(pitch);
  const low=Math.min(focusHeight,eyeHeight)-.12, high=Math.max(focusHeight,eyeHeight)+.12;
  const slant=Math.hypot(1,dy);
  const n=Math.max(1,Math.ceil(back*slant/.09));
  for (let i=1;i<=n;i++) {
    const t=back*i/n;
    if (blocked(w.x+dx*t,low+dy*t,high+dy*t,w.z+dz*t,.12)) return Math.max(0,t-.15/slant);
  }
  return back;
}
