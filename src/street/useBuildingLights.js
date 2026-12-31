import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { buildingLights } from './buildingLights.js';

// The house, island and harbour can move between the compact planet
// and the long road. Update after their parents, before the light pass.
export function useBuildingLights(id,night,open=false) {
  const root=useRef();
  const data=useMemo(()=>id?{buildingRig:buildingLights(id)}:{},[id]);
  useFrame(()=>{
    if(!data.buildingRig || !root.current) return;
    root.current.updateWorldMatrix(true,false);
    data.buildingRig.update(root.current.matrixWorld,night,open);
  },-.52);
  return [root,data];
}
