import { BACK, EAST, EXTRA_DEPTH, EXTRA_WIDTH } from './footprint.js';

// Metres, including mirrors. Both parking sites use the same unscaled GLBs.
export const vehicleSizes = {
  mclaren: { length: 4.54, width: 2.092, height: 1.184 },
  carrera: { length: 4.46, width: 2.012, height: 1.278 },
};
export const lawnY = -.25;
// The SimReady P21W's glass centre sits 35.2 mm above its base pin.
export const lampPost = { foot:.115, bulbY:2.948, glassCenter:.0352, height:3.42, gardenScale:.75 };
export const driveway = { x: 7.28, z: 2.3, width: 3.45, depth: 11.4, rise: .024 };
// Positions are relative to the lawn. Batch the identical pavers in both views.
export const paving = [
  {size:[driveway.width,.04,driveway.depth], color:'#bcb9ac',
    positions:[[driveway.x,driveway.rise-.027,driveway.z]]},
  {size:[driveway.width-.05,.012,.87], color:'#d2cdbc',
    positions:Array.from({length:12},(_,i)=>[driveway.x,driveway.rise-.006,-2.55+i*.89])},
];

/**
 * Outside Coordinates Configuration
 * 
 * All position, rotation, and scale values for outside/exterior components
 * Use named imports to only import what you need:
 * 
 * import { OUTSIDE } from './config/outsideCoordinates';
 */

export const OUTSIDE = {
  // Grow the yard to the east and rear, preserving the garden and front walk.
  yard: {
    position: [EXTRA_WIDTH / 2, lawnY - .05, -EXTRA_DEPTH / 2],
    size: [16 + EXTRA_WIDTH, .1, 16 + EXTRA_DEPTH],
    // Leave the full carriage entrance clear beside the parked car.
    lamps: [[-7, BACK - 3], [EAST + 3, BACK - 3], [-7, 7], [driveway.x-driveway.width/2-.35, 7]],
  },
  mailbox: {
    position: [-1.9, -.25, 7.45],
    height: 1.3, depth: .35,
    slotWidth: .245, slotHeight: .026, slotOffset: .035,
  },
  balcony: { 
    position: [0.9, 3, 4.5],
    materials: {
      floor: { color: "#C19A6B", roughness: 0.4, metalness: 0 },
      glass: { color: "#F0F8FF", transparent: true, opacity: 0.3, roughness: 0.1, metalness: 0.1 },
      metal: { color: "#808080", roughness: 0.3, metalness: 0.7 },
      support: { color: "#808080", roughness: 0.4, metalness: 0.6 }
    },
    floor: { width: 3, height: 0.1, depth: 1.5, positionY: -0.05 },
    glassRailing: {
      front: { width: 3, height: 1, depth: 0.02, positionY: 0.5, positionZ: 0.75 },
      left: { width: 0.02, height: 1, depth: 1.5, positionX: -1.5, positionY: 0.5 },
      right: { width: 0.02, height: 1, depth: 1.5, positionX: 1.5, positionY: 0.5 }
    },
    posts: {
      radius: 0.03, height: 1, segments: 8, positionY: 0.5,
      positions: [
        [-1.5, 0.5, -0.75],
        [1.5, 0.5, -0.75],
        [-1.5, 0.5, 0.75],
        [1.5, 0.5, 0.75]
      ]
    },
    topRail: {
      front: { width: 3, height: 0.05, depth: 0.05, positionY: 1, positionZ: 0.75 },
      left: { width: 0.05, height: 0.05, depth: 1.5, positionX: -1.5, positionY: 1 },
      right: { width: 0.05, height: 0.05, depth: 1.5, positionX: 1.5, positionY: 1 }
    },
    supportBrackets: {
      width: 0.1, height: 0.2, depth: 1.5, positionY: -0.15,
      xPositions: [-1, 0, 1]
    }
  },
  car: {
    position: [driveway.x, lawnY + driveway.rise, 0],
    rotation: 0,
    targetSize: vehicleSizes.mclaren.length,
    footprint: [vehicleSizes.mclaren.width, vehicleSizes.mclaren.length],
    height: vehicleSizes.mclaren.height,
    modelPath: '/Car/scene-draco.glb'
  },
  gym: {
    // FittedModel puts the base at y=0; the lawn surface is y=-0.25.
    // The dips character shares this origin to preserve its grip alignment.
    position: [-6.8, lawnY, 0],
    rotation: Math.PI / 2,
    targetSize: 2.0,
    // Outer feet of the frame after the quarter turn, before body clearance.
    footprint: [.80, 1.07],
    modelPath: '/Gym/scene-draco.glb'
  }
};
