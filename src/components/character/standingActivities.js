import { loftPoint } from '../../config/loft.js';
import { OUTSIDE } from '../../config/outsideCoordinates.js';
import { BACK } from '../../config/footprint.js';

export const STEP_HEIGHT = .42;
export const FEEDING_FORMATION = { field: `(vResidentPosition.y + ${STEP_HEIGHT}) / 2.07` };

export const ACTIVITIES = {
  foosball: {
    label: 'Playing foosball', position: loftPoint('foosball', -.114, .039, -.86), heading: 0,
    camera: loftPoint('foosball', -2.33, 1.64, 1.15), target: loftPoint('foosball', -.03, .89, -.64),
  },
  feeding: {
    label: 'Feeding the fish', position: loftPoint('feeding', .23, STEP_HEIGHT, .475), heading: Math.PI,
    camera: loftPoint('feeding', 3, 1.95, -.03), target: loftPoint('feeding', .13, 1.04, .38),
  },
  sketching: {
    label: 'Sketching at the workbench', position: loftPoint('sketching', -.445, 0, -.132), heading: Math.PI / 2,
    camera: loftPoint('sketching', -.91, 1.75, 2.45), target: loftPoint('sketching', -.45, .94, -.12),
  },
  backyard: {
    pose: 'phone',
    label: 'Checking a phone behind the house', position: [1.05, -.25, BACK - .41], heading: Math.PI - .32,
    camera: [3.27, 1.28, BACK - 3.1], target: [1.05, .64, BACK - .31],
  },
  car: {
    pose: 'phone',
    label: 'Checking a phone beside the car', position: [OUTSIDE.car.position[0] - 1.51, OUTSIDE.car.position[1], 1.91], heading: .68,
    camera: [OUTSIDE.car.position[0] - .97, 1.31, 5.14], target: [OUTSIDE.car.position[0] - 1.23, .59, 1.78],
  },
};
