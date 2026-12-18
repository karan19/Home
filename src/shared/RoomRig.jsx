import {useRef,useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import {CameraControls} from '@react-three/drei';
import {PMREMGenerator} from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';

export default function RoomRig({current,views}){
  const {size,gl,scene}=useThree();
  const ref=useRef(),started=useRef(false);
  useLayoutEffect(()=>{
    const gen=new PMREMGenerator(gl),room=new RoomEnvironment();
    const env=gen.fromScene(room,.04);
    scene.environment=env.texture;
    scene.environmentIntensity=.43;
    gen.dispose();room.dispose();
    return ()=>{scene.environment=null;env.dispose()};
  },[gl,scene]);
  useLayoutEffect(()=>{
    const [,target,dir,d,width]=views[current.index];
    const k=Math.max(d,width*size.height/size.width)/Math.hypot(...dir);
    ref.current.setLookAt(...target.map((v,i)=>v+dir[i]*k),...target,started.current);
    started.current=true;
  },[size,current,views]);
  return <CameraControls ref={ref} minDistance={.4} maxDistance={85} maxPolarAngle={Math.PI*.492} smoothTime={.36} dollyToCursor/>;
}
