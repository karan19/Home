import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Matrix4 } from 'three';

// Run after the lot moves to its current place along the road. Keeping
// the uniform object stable avoids recompiling as the building moves.
export function useRoomFrame() {
  const root=useRef();
  const inverse=useMemo(()=>({value:new Matrix4()}),[]);
  useFrame(()=>{
    root.current.updateWorldMatrix(true,false);
    inverse.value.copy(root.current.matrixWorld).invert();
  },-.6);
  return [root,inverse];
}
