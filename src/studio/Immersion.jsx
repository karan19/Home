import React,{useEffect,useMemo,useRef} from 'react';
import {Canvas,useFrame} from '@react-three/fiber';
import {OrbitControls,Stars} from '@react-three/drei';
import {PlaneGeometry} from 'three';

function Terrain(){
  const field=useRef();
  const surface=useMemo(()=>{
    const g=new PlaneGeometry(120,100,144,120);
    g.rotateX(-Math.PI/2);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      const height=(1-Math.exp(-x*x/115))*(5+2*Math.sin(x*.45+z*Math.PI*14/100)+2*Math.cos(z*Math.PI*22/100)+Math.sin(x+z*Math.PI*8/100));
      p.setY(i,height);
    }
    g.computeVertexNormals();
    return g;
  },[]);
  useEffect(()=>()=>surface.dispose(),[surface]);
  useFrame(({clock})=>{field.current.position.z=clock.elapsedTime*2%100});
  return <group ref={field}>
    {[-1,0,1].map(i=><group key={i} position={[0,0,i*100]}>
      <mesh geometry={surface}><meshBasicMaterial color="#121a38"/></mesh>
      <mesh geometry={surface} position-y={.018}><meshBasicMaterial wireframe color="#59ded6"/></mesh>
    </group>)}
  </group>;
}

export default function Immersion({close}){
  const dialog=useRef();
  useEffect(()=>{dialog.current.showModal()},[]);
  return <dialog className="studio-vr" ref={dialog} onCancel={close}>
    <Canvas camera={{position:[0,3,6],fov:70}} dpr={[1,1.5]}>
      <color attach="background" args={['#141127']}/>
      <fog attach="fog" args={['#261837',6,44]}/>
      <Stars radius={80} depth={40} count={2800} factor={4} fade/>
      <mesh position={[0,8,-52]}><sphereGeometry args={[6,64,32]}/><meshBasicMaterial color="#ff8654" fog={false}/></mesh>
      <Terrain/>
      <OrbitControls target={[0,3,0]} enableZoom={false} enablePan={false} maxPolarAngle={1.91}/>
    </Canvas>
    <button autoFocus onClick={close}>Exit VR</button>
  </dialog>;
}
