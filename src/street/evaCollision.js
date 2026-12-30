import { Vector3 } from 'three';
import { deckRotation, dock, station } from './spaceMap.js';
import { shipHit } from './stationWalk.js';

export const maxEVAReach=125;
const centre=station.z-dock.z;
const deckUp=new Vector3(0,1,0).applyQuaternion(deckRotation);
const tilt=Math.hypot(deckUp.x,deckUp.z);

// Radial and axial limits of the habitat's full revolution. The wheel
// turns even while a jetpack is idle. Protect its swept paths, leaving
// the space in front of and behind the narrow spokes open.
function wheel(lo,hi,d,r) {
  if (lo>43.8 || Math.abs(d)>8.55+r) return false;
  if (hi>=36.85 && d>=-8.35-r && d<=2+r) return true;
  if (lo<=34.75 && hi>=26.25 && d>=-2.95-r && d<=8.55+r) return true;
  if (lo<=39.6 && hi>=30.8 && d>=-6.1-r && d<=6.1+r) return true;
  if (lo<=8.2 && d>=-4-r && d<=1.85+r) return true;
  return lo<=31.9 && d>=-4.8+.097*Math.max(0,lo-9)-r && d<=.41+.083*hi+r;
}

// Twin rising lift shafts and the bend over the aft rim. The short
// cross-braces connect the two rails on alternating sections.
function lift(x,y,z,r) {
  if (z<31-r || z>42.4+r || y<1-r || y>53.4+r || Math.abs(x)>4+r) return false;
  if (y<45+r && z>=40.38-r) {
    const t=Math.max(0,Math.min(1,(y-2)/43));
    const rail=1.18+1.81*Math.sin(Math.PI*t)**2;
    if (Math.abs(Math.abs(x)-rail)<.7+r) return true;
    if (Math.abs(z-41.4)<.25+r && Math.abs(x)<rail+.3) {
      const section=Math.floor(t*8);
      const fraction=t*8-section;
      if (Math.abs(fraction-.25)<=.25+r/5.375) return true;
    }
  }
  if (y<44-r) return false;
  if (y>=45-r && z>36.5-r && Math.abs(Math.abs(x)-1.18)<.65+r &&
      Math.abs(Math.hypot(y-45,z-36.53)-4.87)<.89+r) return true;
  // The last pair of beams and diagonal braces run to the tilted collar.
  for (let side=-1;side<=1;side+=2) {
    const t=Math.max(0,Math.min(1,(36.53-z)/4.94));
    if (z<37.4+r && Math.abs(x-(side*(1.18-.31*t)+2*t))<1.12+r &&
        Math.abs(y-(49.87+2.43*t))<1+r) return true;
    const u=Math.max(0,Math.min(1,(41.4-z)/9.62));
    if (Math.abs(x-(side*(1.18-.31*u)+2*u))<.37+r &&
        Math.abs(y-(45+6.84*u))<.4+r) return true;
  }
  return false;
}

function lounge(x,mid,z,half,r) {
  const y=mid-56, dz=z-centre;
  const h=deckUp.x*x+deckUp.y*y+deckUp.z*dz;
  const radial=Math.sqrt(Math.max(0,x*x+y*y+dz*dz-h*h));
  const pad=half*deckUp.y+r*tilt;
  const edge=radial-half*tilt-r;
  return (edge<4.89 && h>=-1.69-pad && h<=2.81+pad) ||
    (edge<2.6 && h>=-5.45-pad && h<=-1.66+pad);
}

// Upright cylinder, in metres relative to the centre of berth 19.
// Negative heights are valid everywhere except within actual solids.
function blocked(x,bottom,top,z,r) {
  const a=Math.abs(x);
  if (z< -8.1-r || z>45+r || a>43.8+r || bottom>62 || top< -44) return false;
  if (z<=18.95+r && a<9+r && bottom<5.25 && top> -4.7) {
    if (a<=4.6+r && shipHit(x,bottom+r,z,r,top-bottom-2*r)) return true;
    if (top>0 && bottom<1.26 && ((a<.26+r && Math.abs(z-3.1)<.42+r) ||
        (Math.abs(a-2.12)<.42+r && Math.abs(z+2.23)<.52+r))) return true;
    if (a<8.1+r && z<13+r && z> -8-r) {
      if (bottom<0 && top> -1.8 && a-z<14+r*Math.SQRT2) return true;
      if (a>7.42-r && bottom<.32 && top>-.7 && z<=10.15+r && z> -6.6-r) return true;
      if (a>7.36-r && bottom<1.84 && top>0 &&
          (Math.abs(z+5.64)<.29+r || Math.abs(z-8.8)<.29+r)) return true;
    }
    // Triangular structural rails underneath the platform.
    if (z> -6.95-r && top> -3.03-.089*z && bottom< -1.12 &&
        Math.abs(a-(4.78-.041*z))<.72+r) return true;
    if (top> -1.56 && z>10.46-r && z<14.1+r && a<3.76+r) return true;
    if (top>3.39 && z>10.33-r && z<11.75+r && a<4.16+r) return true;
    // Curved arrival windows and the two terminal wings.
    if (bottom<4.45 && top> -1.43 && a<8.68+r && z>10.89-r &&
        (z>15.15-r || Math.hypot(Math.max(0,a-3.47),z-17.06)<6.17+r)) return true;
  }
  const mid=(bottom+top)/2, half=(top-bottom)/2;
  if (top>49 && lounge(x,mid,z,half,r)) return true;
  if (a<4.1+r && z>30-r && top>1 && bottom<54 &&
      (lift(x,mid,z,r) || lift(x,bottom,z,r) || lift(x,top,z,r))) return true;
  // The model faces the shuttle, so its local +Z points toward the berth.
  const d=centre-z;
  const lo=Math.hypot(a,Math.max(0,bottom,-top))-r;
  const hi=Math.hypot(a,Math.max(Math.abs(bottom),Math.abs(top)))+r;
  if (wheel(lo,hi,d,r)) return true;
  if (d>16+r || d< -16-r) return false;
  if (d< -12.5-r) return lo<Math.max(3.05,4.05+2*(d+r+12.5));
  if (d< -10.45-r) return lo<Math.max(4.08,6.45+2.38*(d+r+10));
  if (d>=8+r) return lo<(d<12.2-r ? 6.1 : 6.65);
  return lo<(d<1.9-r ? 6.7 : 7.4);
}

export function moveEVA(w,dx,dy,dz) {
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)/.1));
  const free=(x,y,z)=>!blocked(x,y,y+1.82,z,.35);
  let travelled=0;
  for (let i=0;i<n;i++) {
    const {x,height:y,z}=w;
    let u=x+dx/n, v=y+dy/n, q=z+dz/n;
    const distance=Math.hypot(u,v,q-centre);
    if (distance>maxEVAReach) {
      const scale=maxEVAReach/distance;
      u*=scale; v*=scale; q=centre+(q-centre)*scale;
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
