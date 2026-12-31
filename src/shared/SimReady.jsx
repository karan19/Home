import React from 'react';
import FittedModel from '../components/FittedModel';

export const simReadyCredit={
  credit:'NVIDIA SimReady, GLB conversions by CodePawl. Adapted for Street 19.',
  source:'https://huggingface.co/datasets/codepawl/simready-glb',
  license:'https://creativecommons.org/licenses/by/4.0/',
};

// Each local model is centred on its footprint. Share the cached geometry,
// keep per-room dimensions, and retain attribution in scene exports.
export default function SimReady({ id, position, size, yaw = 0 }) {
  return <group name={id} position={position} rotation-y={yaw} userData={simReadyCredit}>
    <FittedModel name={id} modelPath={'/models/simready/'+id+'.glb'} modelSize={size}/>
  </group>;
}
