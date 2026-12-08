// The spot is shared, but the approach, placement, pace and save attempt
// differ. The target across the goal is scaled to the wider toy goal mouth.
const penalties = {
  23:  { run: 3.15, flight: .626, target: 41.8, height: .006, dive: -1 },
  80:  { run: 2.42, flight: .361, target: 37.3, height: .008, dive: -1 },
  118: { run: 2.84, flight: .406, target: 36.7, height: .036, dive:  1 },
};

export function penalty(minute) {
  const { run, flight, target, height, dive } = penalties[minute];
  return {
    diveStart: run - (minute === 23 ? .12 : .035),
    diveDirection: dive,
    runUp: run,
    touches: [[0, 0, 108, 40, 0], [run, 10, 108, 40, .006],
      [run + flight, 0, 120, 40 + (target - 40) * 2.35, 0, height]],
  };
}
