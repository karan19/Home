import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Matrix4, VSMShadowMap } from 'three';
import { addresses, spacing, wrappedX } from './addresses';
import { streetArc } from './streetScale';
import { roadFrame } from './planet';
import { roomCenter } from './plan.js';
import { island, launchIsland } from './islandLayout.js';
import { labSite } from './piers.js';
import { nearestX } from './waterfront.js';
import { createStreetShadowCache } from './streetShadowCache.js';
import { launchFrame } from './shuttleFlight.js';

const home=roadFrame(0,9.18);

export default function StreetShadows({ street, place, sun, modelRef, ready, light, showRoof, cutaway, offsets, journey, atHome, flight }) {
  const cache = useRef(null);
  const lastRefresh=useRef(-Infinity), inOrbit=useRef(false);
  const lastShipPose=useRef(null);
  const gl = useThree(state => state.gl);
  const invalidate = useThree(state => state.invalidate);
  useLayoutEffect(() => {
    const reset = () => {
      cache.current?.dispose();
      cache.current = null;
    };
    const restore = () => { reset(); invalidate(); };
    gl.domElement.addEventListener('webglcontextrestored', restore);
    invalidate();
    return () => {
      gl.domElement.removeEventListener('webglcontextrestored', restore);
      reset();
    };
  }, [ready, light, showRoof, cutaway, offsets, atHome, street, gl, invalidate]);

  // WalkToWork samples at -1. Read the resulting pose even on a paused
  // seek or final frame. Reuse the same map during camera-only movement.
  useFrame(({clock}) => {
    const shadow = sun.current?.shadow, model = modelRef.current;
    // Keep the original shadow resolution. Move both ends of the light
    // together every quarter block, leaving the cache valid in between.
    if (shadow) {
      const m=journey.current?.motion;
      const x=m?.streetX ?? (m ? wrappedX(m.distance) : addresses[place] ?? 0);
      const step=spacing/4;
      const room=street && !m && Object.hasOwn(addresses,place) ? roomCenter(place) : null;
      const port=street && m?.manual && [island,launchIsland,labSite].find(p=>
        Math.abs(nearestX(p.x,x)-x)<19 && Math.abs(p.z-journey.current.z)<14);
      const z=room ? room[2] : m?.manual ? 11+step*Math.round((m.z-11)/step) : 11;
      const center=port ? streetArc(nearestX(port.x,x),port.z,2) :
        street ? streetArc(Math.round(x/step)*step,z,room?.[1]??0) : flight?launchFrame:{x:8,y:0,z:11};
      const target=sun.current.target;
      // Concentrate the same number of texels on the furniture and stairs.
      const extent=room ? 15 : port || flight ? 19 : 31;
      if(shadow.camera.right!==extent) {
        Object.assign(shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent});
        shadow.camera.updateProjectionMatrix();
        shadow.needsUpdate=true;
      }
      if (target.position.x!==center.x || target.position.y!==center.y || target.position.z!==center.z) {
        target.position.set(center.x,center.y,center.z);
        shadow.needsUpdate=true;
      }
      // Pivot around local east as well as north, including out at sea.
      const {angle,latitude}=street || flight ? center : home;
      const dx=light.position[0]-8, dy=light.position[1], dz=light.position[2]-11;
      const cos=Math.cos(angle), sin=Math.sin(angle);
      const y=dy*Math.cos(latitude)-dz*Math.sin(latitude);
      sun.current.position.set(center.x+cos*dx-sin*y,center.y+sin*dx+cos*y,
        center.z+dy*Math.sin(latitude)+dz*Math.cos(latitude));
    }
    const distant=!!flight?.orbitOnly;
    const enabled = (ready || distant) && shadow && model && gl.shadowMap.type !== VSMShadowMap;
    if (cache.current && (!enabled || cache.current.shadow !== shadow || cache.current.model !== model)) {
      cache.current.dispose();
      cache.current = null;
    }
    if (!enabled) return;
    cache.current ??= createStreetShadowCache(shadow, model);
    if(inOrbit.current!==distant) {
      inOrbit.current=distant;
      shadow.needsUpdate=true;
    }
    if(distant) return;
    // The clock, bag and small props move slowly. The walking character
    // and deliveries still have their own per-frame dirty regions.
    const close=flight && flight.homeHeight<12;
    const shipMoved=close ? !lastShipPose.current?.equals(flight.pose) : !!lastShipPose.current;
    if(close && shipMoved) (lastShipPose.current??=new Matrix4()).copy(flight.pose);
    if(!close) lastShipPose.current=null;
    if((atHome && clock.elapsedTime-lastRefresh.current>=1/12) || shipMoved) {
      lastRefresh.current=clock.elapsedTime;
      shadow.needsUpdate=true;
    }
    cache.current.update(journey.current);
  });
  return null;
}
