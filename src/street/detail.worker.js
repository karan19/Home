import { MeshoptSimplifier } from 'meshoptimizer/meshopt_simplifier.module.js';

// Worker messages contain copies. Only the new index travels back by transfer.
self.onmessage = async ({ data: { indices, positions, stride, offset } }) => {
  await MeshoptSimplifier.ready;
  if (offset) {
    // A position not at the start of its interleaved record needs repacking.
    const xyz = new Float32Array(positions.length / stride * 3);
    for (let i = offset, j = 0; i < positions.length; i += stride) {
      xyz[j++] = positions[i];
      xyz[j++] = positions[i + 1];
      xyz[j++] = positions[i + 2];
    }
    positions = xyz;
    stride = 3;
  }
  const [index] = MeshoptSimplifier.simplify(indices, positions, stride, 3000 * 3, .025);
  self.postMessage(index, [index.buffer]);
};
