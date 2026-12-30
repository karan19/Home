import Placement from '../../Placement';
import React, { useEffect } from 'react';
import { useGLTF, RoundedBox } from '@react-three/drei';
import FittedModel from '../../FittedModel';
import { useInteractiveAudio } from '../../../hooks/useInteractiveAudio';
import { HOUSE_PROPS } from '../../../config/houseProps';

export default function PersonalProps({ dayMode }) {
  const { toggle } = useInteractiveAudio('dumbbells');
  useEffect(() => () => { document.body.style.cursor = 'default'; }, []);
  const { bench, backpack, lamp, throw: blanket, dumbbells } = HOUSE_PROPS;
  return <group name="Personal_Props">
    <group position={bench.position} rotation-y={Math.PI / 2}>
      <FittedModel modelPath={bench.modelPath} modelSize={bench.modelSize} name="Garden_Bench" />
    </group>
    <Placement id="sofa">
      <group position={blanket.position} rotation-y={-.10}>
        <FittedModel modelPath={blanket.modelPath} modelSize={blanket.modelSize} name="Folded_Sofa_Throw" />
      </group>
    </Placement>
    <group position={dumbbells.position} rotation-y={Math.PI / 2}
      onClick={e => { e.stopPropagation(); void toggle(); }}
      onPointerOver={e => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'default'; }}>
      <FittedModel modelPath={dumbbells.modelPath} modelSize={dumbbells.modelSize} name="Dumbbell_Rack" />
    </group>
    <Placement id="desk">
      <group position={backpack.position} rotation-y={.3}>
        <FittedModel modelPath={backpack.modelPath} modelSize={backpack.modelSize} name="Canvas_Backpack" />
      </group>
    </Placement>
    <Placement id="coffee">
      <group position={lamp.position}>
        <FittedModel modelPath={lamp.modelPath} modelSize={lamp.modelSize} name="Bedside_Lamp" />
        {/* Diffuse light through the shade without lighting the stem and base from within. */}
        <group userData={{ skipExport: true }}>
          <mesh position-y={.314} visible={!dayMode}>
            <cylinderGeometry args={[.074, .124, .174, 40, 1, true]} />
            <meshStandardMaterial color="#f3dfc3" emissive="#ffc47c" emissiveIntensity={.83} roughness={1} />
          </mesh>
          <pointLight position={[0, .3, 0]} intensity={dayMode?0:.48} distance={1.75} color="#ffbc76" />
        </group>
        <RoundedBox args={[.4,.035,.4]} radius={.015} position={[0,-.0175,0]} castShadow receiveShadow>
          <meshStandardMaterial color="#ad8b61" roughness={.8} />
        </RoundedBox>
        {[-.15,.15].flatMap(x=>[-.15,.15].map(z=><mesh key={`${x}-${z}`} position={[x,-.29,z]} castShadow>
          <boxGeometry args={[.035,.52,.035]} /><meshStandardMaterial color="#98764f" roughness={.8} />
        </mesh>))}
      </group>
    </Placement>
  </group>;
}
useGLTF.preload(HOUSE_PROPS.bench.modelPath);
useGLTF.preload(HOUSE_PROPS.throw.modelPath);
useGLTF.preload(HOUSE_PROPS.dumbbells.modelPath);
useGLTF.preload(HOUSE_PROPS.backpack.modelPath);
useGLTF.preload(HOUSE_PROPS.lamp.modelPath);
