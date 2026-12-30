import React, { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { createBayWater } from './bayWater.js';
import { createSwimWake } from './swimWake.js';
import { createHabitat } from './bayHabitat.js';

// Generate underwater detail only on first contact with water. All
// geometry stays in the same moving tangent as the resident's skeleton.
export default function SwimWater({run,actor,daylight}) {
  const root=useRef(),local=useRef();
  useLayoutEffect(()=>{
    const parent=root.current;
    return ()=>{
      parent.clear();
      local.current?.dispose();
      local.current=null;
    };
  },[]);
  useFrame(({gl,camera})=>{
    const group=root.current;
    const m=run.motion;
    group.visible=!!m?.water;
    if (!group.visible) return;
    if (!local.current) {
      const bay=createBayWater();
      const wake=createSwimWake(bay.shared);
      const habitat=createHabitat(bay);
      group.add(bay.bed,bay.ceiling,wake.rings,wake.drops,habitat.roots,habitat.fish);
      local.current={bay,wake,habitat,dispose(){
        habitat.dispose();
        wake.dispose();
        bay.dispose();
      }};
    }
    group.position.y=-m.water.drop;
    const shifted=local.current.bay.update(run,daylight);
    local.current.habitat.update(run,shifted);
    local.current.wake.update(run,actor.current,group,gl.domElement.height*camera.projectionMatrix.elements[5]*.5);
  },-.35);
  return <group ref={root} name="Swimming cove" visible={false} userData={{skipExport:true}}/>;
}
