// Starting shirt numbers from FIFA's match 64 report, p.2:
// https://www.fifatrainingcentre.com/media/native/world-cup-2022/report_128083.pdf
// Adapt the fullbacks to the outside of a conventional 1–2–5–3 foosball set.
// X is along the pitch, side is the direction of the handle along Z.
export const rods = [
  { x: -.643, side: 1, numbers: [23] },
  { x: -.456, side: 1, numbers: [19, 13] },
  { x: -.244, side: -1, numbers: [11, 9, 10] },
  { x: -.127, side: 1, numbers: [3, 20, 24, 7, 26] },
  { x:  .132, side: -1, numbers: [5, 8, 7, 14, 22] },
  { x:  .247, side: 1, numbers: [11, 9, 10] },
  { x:  .455, side: -1, numbers: [4, 18] },
  { x:  .643, side: -1, numbers: [1] },
];

export const rodHeight = .99;
export const gripCenter = .655;
export const players = rods.flatMap(({ x, side, numbers }) => {
  const spacing = { 1: 0, 2: .3, 3: .235, 5: .152 }[numbers.length];
  return numbers.map((number, i) => ({
    number, x, z: (i - (numbers.length - 1) / 2) * spacing,
    side, keeper: numbers.length === 1, team: side === 1 ? 'ARG' : 'FRA',
  }));
});
