import { modelUrl } from '../shared/streetModels.js';
import { lawnY } from './outsideCoordinates.js';
export const HOUSE_PROPS = {
  bench: { modelPath: modelUrl('house-props/garden-bench'), modelSize: [1.4, .85, .60], position: [-3.4, lawnY, 5.8] },
  throw: { modelPath: modelUrl('house-props/folded-throw'), modelSize: [.45, .075, .32], position: [2.10, .520, 1.10] },
  dumbbells: { modelPath: modelUrl('house-props/dumbbell-rack'), modelSize: [.95, .65, .45], position: [-6.8, lawnY, -1.65] },
  stool: { modelPath: modelUrl('house-props/oak-island-stool'), modelSize: [.44, .615, .44] },
  espresso: { modelPath: modelUrl('house-props/espresso-machine'), modelSize: [.36, .36, .34] },
  backpack: { modelPath: modelUrl('house-props/canvas-backpack'), modelSize: [.30, .42, .20], position: [-3.61, 3, -2] },
  lamp: { modelPath: modelUrl('house-props/bedside-lamp'), modelSize: [.24, .40, .24], position: [1.25, 3.55, -3] },
};
