import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CanvasTexture, MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { depth, lapLength, longitude, midX, midZ, radius, roadFrame } from './planet';
import { pavementY } from './plan';
import { focusHeight, horizon, walkView, walkFrame, leaveSkyView } from './streetScale';
import { skyView } from './seattleSky';
import { spacing } from './addresses';
import { streetLens } from './shopfronts.js';
import { overview, planetLens } from './planetLens';
import { labCamera } from './labCamera.js';
import { waterfrontView } from './waterfrontCamera';
import { bayFloor } from './bay.js';
import { swimView } from './swimming.js';
import { flightCamera, frameRingChart } from './shuttleFlight';
import { distanceToHome } from './spaceMap';
import { earthRadiusInView } from './missionScale.js';
import { nearSaturn, shiftedOrigin } from './saturnSystem.js';
import { houseSite, island, islandRadius, launchIsland, launchRadius, stretch } from './islandLayout';
import { drivingCamera, lookAroundCar, resetCarView } from './drivingCamera.js';
import { resetWalkView } from './spaceWalk';

const {clamp,lerp,smoothstep} = MathUtils;

// One translucent sprite behind the terrain separates the dark trees
// from the night sky. Its radius follows the projected limb during zoom.
function atmosphere() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  const gradient=ctx.createRadialGradient(128,128,0,128,128,128);
  for (const [at,alpha] of [[0,.48],[.69,.48],[.72,.31],[.8,.1],[.92,.014],[1,0]]) {
    gradient.addColorStop(at,'rgba(255,255,255,'+alpha+')');
  }
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,256,256);
  return new CanvasTexture(canvas);
}

// Orbit about the street's axis, not the global vertical. An orbiting camera
// keeps the house, baked geometry, lights and cached shadows in one frame.
export default function PlanetCamera({ shot, run, follow, controls, perspective, night, light }) {
  const { gl, invalidate, size, get, set } = useThree();
  const halo = useRef();
  const chart = useRef(0);
  const haze = useMemo(atmosphere,[]);
  useEffect(()=>()=>haze.dispose(),[haze]);
  const lens = useMemo(()=>new PerspectiveCamera(55,1,.12,310),[]);
  useLayoutEffect(()=>{
    const {camera,controls:previous}=get();
    set({camera:lens,controls:null});
    invalidate();
    return ()=>{
      // R3F resizes only the current lens. Restore the street after a
      // rotation or resize while we were in orbit.
      if (camera.isOrthographicCamera) {
        const {width,height}=get().size;
        Object.assign(camera,{left:-width/2,right:width/2,top:height/2,bottom:-height/2});
        camera.updateProjectionMatrix();
      }
      set({camera,controls:previous});
    };
  },[get,set,invalidate,lens]);
  const target = useRef({...overview}), current = useRef({...overview});
  const vectors = useMemo(()=>[new Vector3(),new Vector3(),new Vector3(),new Vector3()],[]);
  const tracking = !!run && follow;
  const flight=shot.flight;
  const manual = run?.manual ? run : null;
  const previousRun = useRef(null);
  const motion = useMemo(()=>window.matchMedia('(prefers-reduced-motion: reduce)'),[]);

  useLayoutEffect(()=>{
    const goal=target.current;
    if (previousRun.current && !previousRun.current.manual && !run) current.current.distance+=previousRun.current.distance;
    previousRun.current=run;
    Object.assign(goal,overview);
    if (run) {
      goal.distance=0;
      goal.span=tracking ? 12 : overview.span;
      goal.tilt=tracking ? .8 : overview.tilt;
    }
    // A reset after several spins must take the short way back.
    current.current.distance -= lapLength*Math.round((current.current.distance-goal.distance)/lapLength);
    if (motion.matches || run) Object.assign(current.current,goal);
    invalidate();
  },[shot,run,tracking,invalidate,motion]);

  useLayoutEffect(()=>{
    if (!manual?.skyTarget) return;
    const body=light[manual.skyTarget];
    if (body.altitude<0 || (manual.skyTarget==='polaris' && light.sun.altitude> -6)) leaveSkyView(manual);
    else Object.assign(manual,skyView(body));
    invalidate();
  },[manual,light,invalidate]);

  useEffect(()=>{
    const canvas=gl.domElement, pointers=new Map();
    const goal=target.current;
    const zoom = factor=>{
      if (flight?.walk) {
        const w=flight.walk;
        if (w.firstPerson) w.zoom=clamp((w.zoom ?? 1)/factor,1,w.earthView?12:4);
        else w.boom=clamp(w.boom*factor,1.85,w.area==='eva'?15:w.area==='moon'?11:5.5);
      } else if (flight?.observing || flight?.cockpit) {
        const telescope=flight.lens<.3;
        flight.lens=clamp(flight.lens*factor,flight.observing ? .012 : .54,1.12);
        if(flight.observing && telescope!==(flight.lens<.3)) flight.notify?.();
      } else if (flight) flight.distance=clamp(flight.distance*factor,.59,2.4);
      else if(manual?.lab?.seat) {
        manual.lab.seat.close=factor<1;
      }
      else if(manual?.drive) {
        const d=manual.drive;
        if(d.cockpit) d.zoom=clamp((d.zoom??1)/factor,.89,1.8);
        else d.range=clamp(d.range*factor,4.45,10);
      }
      else if (manual && (manual.eye && !manual.boat.aboard || manual.pitch<=0 && !manual.underwater)) {
        manual.skyZoom=clamp((manual.skyZoom ?? 1)/factor,1,manual.pitch<=0?12:4);
      }
      else if (manual) manual.boom=clamp(manual.boom*factor,.19,manual.z>22 ? 16 : 8);
      else goal.span=clamp(goal.span*factor,6,tracking ? 22 : overview.span*1.4);
      invalidate();
    };
    const wheel=e=>{
      e.preventDefault();
      zoom(Math.exp(clamp(e.deltaY*(e.deltaMode ? .035 : .0018),-.48,.48)));
    };
    const start=e=>{
      if (e.button!==0) return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,e);
    };
    const gap=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    const move=e=>{
      const previous=pointers.get(e.pointerId);
      if(!previous) return;
      pointers.set(e.pointerId,e);
      if(pointers.size===2) {
        const other=[...pointers.values()].find(p=>p!==e);
        zoom(Math.max(1,gap(previous,other))/Math.max(1,gap(e,other)));
      } else if (flight?.walk) {
        const w=flight.walk, scale=w.firstPerson ? w.zoom ?? 1 : 1;
        w.yaw-=(e.clientX-previous.clientX)*.006/scale;
        w.pitch=clamp(w.pitch+(e.clientY-previous.clientY)*.005/scale,w.earthView?-Math.PI/2+.00001:-1.55,w.area==='eva'?1.55:1.32);
        invalidate();
      } else if (flight?.observing) {
        flight.lookYaw+=(e.clientX-previous.clientX)*.005*flight.lens;
        flight.lookPitch=clamp(flight.lookPitch+(e.clientY-previous.clientY)*.004*flight.lens,-.86,.95);
        invalidate();
      } else if (flight?.cockpit) {
        flight.lookYaw=clamp(flight.lookYaw+(e.clientX-previous.clientX)*.0045*flight.lens,-.96,.96);
        flight.lookPitch=clamp(flight.lookPitch+(e.clientY-previous.clientY)*.004*flight.lens,-.42,.42);
        invalidate();
      } else if (flight) {
        flight.az-=(e.clientX-previous.clientX)*.006;
        flight.tilt=clamp(flight.tilt+(e.clientY-previous.clientY)*.005,-.7,.95);
        invalidate();
      } else if(manual?.lab?.seat) {
        return;
      } else if(manual?.drive) {
        lookAroundCar(manual.drive,e.clientX-previous.clientX,e.clientY-previous.clientY);
        invalidate();
      } else if (manual) {
        const scale=manual.skyZoom ?? 1;
        manual.skyTarget=null;
        manual.yaw+=(e.clientX-previous.clientX)*.006/scale;
        manual.pitch=clamp(manual.pitch+(e.clientY-previous.clientY)*.005/scale,-1.55,1.25);
        if (manual.pitch>.05 && !manual.eye) {
          manual.skyZoom=1;
          manual.beforeSky=null;
        }
        invalidate();
      } else {
        const unit=goal.span/Math.min(canvas.clientWidth,canvas.clientHeight);
        if (!tracking) goal.distance-=(e.clientX-previous.clientX)*unit;
        goal.tilt=clamp(goal.tilt+(e.clientY-previous.clientY)*.005,tracking ? .22 : -1.45,1.45);
        invalidate();
      }
    };
    const release=e=>{
      pointers.delete(e.pointerId);
      if(manual?.drive && !pointers.size) {
        manual.drive.dragging=false;
        manual.drive.look=1.05;
        invalidate();
      }
    };
    const listeners={wheel,pointerdown:start,pointermove:move,pointerup:release,pointercancel:release,lostpointercapture:release};
    for(const [name,fn] of Object.entries(listeners)) canvas.addEventListener(name,fn,{passive:false});
    const keyboard=e=>{
      if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey ||
          e.target.closest('button, input, select, textarea, [contenteditable]')) return;
      if (e.key==='+' || e.key==='=') zoom(.8);
      else if(e.key==='-') zoom(1.25);
      else if (!tracking && ['ArrowLeft','ArrowRight'].includes(e.key)) {
        const direction=e.key==='ArrowLeft'?-1:1;
        if (flight?.walk) flight.walk.yaw-=direction*.18;
        else if (flight?.observing) flight.lookYaw+=direction*.18;
        else if (flight?.cockpit) flight.lookYaw=clamp(flight.lookYaw+direction*.18,-.96,.96);
        else if (flight) flight.az+=direction*.18;
        else goal.distance+=direction*goal.span*.08;
        invalidate();
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown',keyboard);
    controls.current={zoom, reset:()=>{
      if (flight?.walk) {
        resetWalkView(flight.walk);
        flight.notify?.();
        invalidate();
      } else if (flight) {
        Object.assign(flight,{az:0,tilt:0,distance:1,lookYaw:0,lookPitch:0,lens:flight.observing?.75:1});
        if(flight.observing) {flight.observationTarget='home';flight.notify?.();}
        invalidate();
      }
      if(manual?.lab?.seat) {
        manual.lab.seat.close=false;
        invalidate();
      } else if(manual?.drive) {
        resetCarView(manual.drive);
        invalidate();
      } else if (manual) {
        const restore=manual.beforeSky;
        leaveSkyView(manual);
        if (!restore) {
          manual.eye=false;
          if (manual.boat.aboard) Object.assign(manual,{yaw:Math.PI/2-manual.boat.heading,boom:8,pitch:.39});
          else if (manual.swim) Object.assign(manual,swimView,{yaw:Math.PI/2-(manual.motion?.heading ?? 0)});
          else Object.assign(manual,walkView);
        }
        invalidate();
      }
    }};
    return ()=>{
      window.removeEventListener('keydown',keyboard);
      controls.current=null;
      for(const [name,fn] of Object.entries(listeners)) canvas.removeEventListener(name,fn);
    };
  },[gl,invalidate,tracking,controls,manual,flight]);

  useFrame(({camera},dt)=>{
    if(camera!==lens) return;
    if (flight) {
      flightCamera(flight,camera,size.width/size.height);
      const show=flight.saturn?.highlight && nearSaturn(flight)?1:0;
      if(chart.current!==show) {
        chart.current=motion.matches?show:MathUtils.damp(chart.current,show,14,Math.min(dt,.05));
        if(Math.abs(chart.current-show)<.001) chart.current=show;
        else invalidate();
      }
      if(chart.current) frameRingChart(camera,size.width,size.height,chart.current,flight.cockpit);
      const height=distanceToHome(flight);
      halo.current.visible=height>14 && !shiftedOrigin(flight);
      if (halo.current.visible) {
        const d=camera.position.distanceTo(halo.current.position);
        const r=earthRadiusInView(flight);
        halo.current.scale.setScalar(2.66*r*d/Math.sqrt(Math.max(1,d*d-r*r)));
        halo.current.material.opacity=.61*smoothstep(height,14,38);
      }
      return;
    }
    camera.near=.12;
    camera.far=310;
    if (manual && manual.motion) {
      // Full fog at 1.25 horizons. Leave a margin for the coastline,
      // and keep the distant sky on the far plane in the sky shaders.
      camera.far=horizon*1.32;
      if(manual.drive && manual.motion.driving) {
        drivingCamera(manual,camera,size.width/size.height,motion.matches);
        halo.current.visible=false;
        return;
      }
      const { motion:m, yaw, boom } = manual;
      const water=m.water;
      const sub=water?.submerged ?? 0;
      const eye=manual.eye && !manual.boat.aboard;
      if (water || eye) camera.near=.048;
      const fov=size.width<size.height ? 70 : 56;
      const waterfront=waterfrontView(manual);
      const pitch=waterfront ? waterfront.pitch : manual.pitch;
      const [up,along,forward,focus]=vectors;
      along.set(Math.cos(m.angle),Math.sin(m.angle),0);
      up.set(-along.y*Math.cos(m.latitude),along.x*Math.cos(m.latitude),Math.sin(m.latitude));
      forward.crossVectors(along,up).multiplyScalar(Math.sin(yaw)).addScaledVector(along,Math.cos(yaw));
      // Pull in over the shoulder when a building is behind the player.
      // Retain the chosen pitch so the crossing stays in sight.
      const reach=waterfront?.back ?? boom*Math.cos(pitch);
      const nearWall=1-smoothstep(reach,.4,1.35);
      // Move the eye to head height before tilting up, so the orbit never
      // swings below the water or pavement, even when aiming at the zenith.
      const overhead=eye ? 1 : (1-smoothstep(pitch,0,.06))*(1-sub);
      let back=reach*(1-overhead);
      const aim=lerp(focusHeight+.46*Math.max(nearWall,overhead),1.56-.32*sub,water?.weight ?? 0);
      if (sub) {
        // Shorten the submerged boom against the sand bank behind the
        // swimmer. Check the entire segment when rounding a headland.
        for (let d=.28;d<=back+.28;d+=.28) {
          const sample=Math.min(back,d);
          const floor=bayFloor(manual.distance-sample*Math.cos(yaw),manual.z-sample*Math.sin(yaw));
          if (floor+.2>water.drop+aim+Math.tan(pitch)*sample) {
            back=Math.max(.05,sample-.28);
            break;
          }
        }
      }
      manual.firstPerson=back<.95;
      focus.set(m.x,m.y,m.z).addScaledVector(up,aim);
      const above=Math.tan(pitch)*back;
      const offset=sub ? lerp(above,Math.min(above,-water.drop-aim-.18),sub) : above;
      camera.position.copy(focus).addScaledVector(forward,-back).addScaledVector(up,offset);
      manual.underwater=!!water && water.drop+aim+offset<-.015;
      if (manual.underwater) camera.far=31;
      // Frame the island from over its pier and settle behind the resident
      // as they reach the shore or turn away from the approach.
      const port=manual.boat.moored;
      const pierSight=water?1-smoothstep(water.transfer ?? 1,0,.85):1;
      const reveal=!eye && (port===island || port===launchIsland) && !manual.boat.aboard && pierSight ?
        pierSight*(1-smoothstep(Math.abs(longitude(manual.distance-port.x+midX)),1.25,3.5))*
        smoothstep(port.z-manual.z,7,16)*smoothstep(Math.sin(yaw),.68,.99)*
        smoothstep(pitch,0,.12)*(1-smoothstep(pitch,.32,.72))*smoothstep(boom,2.65,5.3) : 0;
      if (reveal>0) {
        const widthPerMetre=2*Math.tan(MathUtils.degToRad(fov/2))*size.width/size.height;
        const fullWidth=port===launchIsland ? 2*launchRadius+4 : islandRadius*stretch*2+2;
        const range=Math.max(29,fullWidth/widthPerMetre)+2*(boom-5.3);
        const lookAhead=11*reveal;
        focus.addScaledVector(forward,lookAhead);
        camera.position.addScaledVector(forward,lookAhead+(back-range*Math.cos(pitch+.46))*reveal)
          .addScaledVector(up,(range*Math.sin(pitch+.46)-Math.tan(pitch)*back)*reveal);
      }
      if(port===island && !eye && !manual.boat.aboard && !water) {
        // Raise the view along the front garden path. Release the camera
        // before reaching the veranda or turning to look toward the water.
        const approach=smoothstep(island.z-manual.z,1,4.25)*(1-smoothstep(island.z-manual.z,5.9,7.7))*
          (1-smoothstep(Math.abs(manual.distance-island.x-houseSite.x),.52,2.4))*
          smoothstep(Math.sin(yaw),.73,.99)*smoothstep(pitch,.035,.156)*smoothstep(boom,1.2,4.85);
        focus.addScaledVector(forward,4.8*approach).addScaledVector(up,1.34*approach);
        camera.position.addScaledVector(up,1.18*approach);
      }
      if (overhead) focus.addScaledVector(forward,1).addScaledVector(up,-Math.tan(pitch));
      labCamera(manual,camera,focus,up,along,forward,size.width/size.height);
      camera.up.copy(up);
      camera.lookAt(focus);
      camera.aspect=size.width/size.height;
      const magnification=lerp(1,manual.skyZoom ?? 1,overhead);
      camera.fov=streetLens(manual.storefront,camera.aspect,fov,m.gait)/magnification;
      if (manual.bearing) {
        const az=MathUtils.euclideanModulo(Math.round(yaw*180/Math.PI+90),360);
        const name=manual.skyTarget;
        const label=(name ? name[0].toUpperCase()+name.slice(1)+' · ' : '')+az+'° az · '+Math.round(-pitch*180/Math.PI)+'° alt';
        const text=pitch<=0 && !manual.underwater ? label : '';
        if (manual.bearing.textContent!==text) manual.bearing.textContent=text;
      }
      if (camera.view?.enabled) camera.clearViewOffset();
      else camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      halo.current.visible=false;
      return;
    }
    const goal=target.current, state=current.current;
    const k=motion.matches ? 1 : 1-Math.exp(-9*Math.min(dt,.08));
    for(const field of ['distance','tilt','span']) {
      state[field]=lerp(state[field],goal[field],k);
      if(Math.abs(state[field]-goal[field])>.0001) invalidate();
      else state[field]=goal[field];
    }
    const {tilt,span}=state;
    const x=state.distance+(run?.distance ?? 0);
    const frame=tracking ? walkFrame(x) : roadFrame(x);
    const {nearby,distance,focal}=planetLens(span,perspective);
    const close=run ? 1-smoothstep(span,14,36) : 0;
    // Pass the office and gym looking across the road. Turn the tracking
    // camera between stops, leaving free walk entirely under user control.
    const across=tracking ? 1-smoothstep(Math.abs(longitude(x-2.5*spacing+midX)),.8*spacing,1.2*spacing) : 0;
    const spin=(x-midX)*2*Math.PI/lapLength;
    // Interpolate via the shortest arc, even on the far side of the globe.
    const a=spin+nearby*Math.atan2(Math.sin(-frame.angle-spin),Math.cos(-frame.angle-spin));
    const [up,right,eye,focus]=vectors;
    up.set(Math.sin(a),Math.cos(a),0);
    right.set(up.y,-up.x,0);
    eye.copy(up).multiplyScalar(Math.cos(tilt));
    eye.z=Math.sin(tilt);
    eye.addScaledVector(right,-.38*close).normalize();
    if (across) {
      eye.applyAxisAngle(up,Math.PI*across);
      right.applyAxisAngle(up,Math.PI*across);
    }
    focus.set(lerp(midX,frame.x,nearby),pavementY+lerp(-depth,frame.y,nearby),lerp(midZ,9.18,close)+across*6.3);
    focus.addScaledVector(up,nearby*1.1).addScaledVector(right,.8*close);
    // Screen up is independent of world Y. It remains defined at both poles.
    camera.up.crossVectors(eye,right).normalize();
    const mobile = size.width<=920;
    const gap = run ? 96 : mobile ? 148 : 105;
    const pixels=Math.min(size.width*lerp(.89,.98,nearby),Math.max(size.height*.56,size.height-gap));
    camera.fov=2*Math.atan(size.height*(1+.76*across)/(2*focal*pixels))*180/Math.PI;
    camera.position.copy(focus).addScaledVector(eye,distance);
    camera.lookAt(focus);
    camera.rotateZ(-.265*(1-nearby));
    camera.setViewOffset(size.width,size.height,0,25*(1-nearby),size.width,size.height);
    camera.updateMatrixWorld();
    camera.up.set(0,1,0);

    const hazeAmount=1-smoothstep(nearby,0,.4);
    halo.current.visible=hazeAmount>0;
    if (halo.current.visible) {
      const d=camera.position.distanceTo(halo.current.position);
      halo.current.scale.setScalar(2.8*radius*d/Math.sqrt(d*d-radius*radius));
      halo.current.material.opacity=hazeAmount*(night ? .74 : 1);
    }
  },-.5);
  return <sprite ref={halo} position={[midX,pavementY-depth,midZ]} raycast={()=>null} renderOrder={-1}>
    <spriteMaterial map={haze} color={night ? '#638fe0' : '#90d9fa'}
      depthWrite={false} transparent toneMapped={false}/>
  </sprite>;
}
