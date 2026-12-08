import { BoxGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Each shelf has a column in spines.svg. Dimensions are metres from the fitted
// cabinet base, before the floor offset. The bottom pair lie flat, titles facing out.
const bottom = [
  { title: 'Atomic Habits', width: .051, height: .273, depth: .176, front: .128 },
  { title: 'The Unusual Billionaires', width: .058, height: .285, depth: .184, front: .123 },
  { title: '1984', width: .044, height: .252, depth: .158, front: .134 },
  { title: 'Becoming Supernatural', width: .055, height: .281, depth: .185, front: .129 },
  { title: 'Hustle & Float', width: .046, height: .262, depth: .169, front: .128, tilt: .17 },
  { title: 'The Changing World Order', width: .065, height: .314, depth: .204, front: .134, stackX: .198 },
  { title: 'The Minimalist Entrepreneur', width: .043, height: .266, depth: .172, front: .12, stackX: .185, jacket: true },
];

const second = [
  { title: 'The Checklist Manifesto', width: .036, height: .255, depth: .168, front: .108 },
  { title: 'Outliers', width: .041, height: .271, depth: .176, front: .103 },
  { title: 'Careless People', width: .048, height: .286, depth: .186, front: .112 },
  { title: 'The Startup of You', width: .038, height: .261, depth: .172, front: .106 },
  { title: 'The Personal MBA', width: .055, height: .287, depth: .192, front: .114 },
  { title: 'The Midnight Library', width: .043, height: .249, depth: .166, front: .108 },
  { title: 'Fooled by Randomness', width: .041, height: .265, depth: .175, front: .105 },
  { title: 'So Good They Can’t Ignore You', width: .035, height: .258, depth: .173, front: .111 },
  { title: 'Algorithms to Live By', width: .046, height: .273, depth: .178, front: .106 },
  { title: 'The Psychology of Money', width: .039, height: .254, depth: .167, front: .113 },
  { title: 'Thinking in Bets', width: .039, height: .264, depth: .173, front: .109 },
  { title: 'The Scout Mindset', width: .037, height: .262, depth: .172, front: .116 },
  { title: 'Poor Charlie’s Almanack', width: .058, height: .302, depth: .202, front: .121 },
  { title: 'A Man for All Markets', width: .050, height: .279, depth: .184, front: .118 },
  { title: 'The Most Important Thing', width: .042, height: .258, depth: .17, front: .107 },
  { title: 'The Outsiders', width: .044, height: .272, depth: .181, front: .109 },
  { title: 'The Dhandho Investor', width: .036, height: .265, depth: .174, front: .113 },
  { title: 'The Halo Effect', width: .041, height: .259, depth: .17, front: .115, tilt: .12 },
];

const third = [
  { title: 'The Art of Doing Science and Engineering', width: .049, height: .294, depth: .194, front: .117 },
  { title: 'Thinking in Systems', width: .039, height: .263, depth: .171, front: .113 },
  { title: 'The Design of Everyday Things', width: .046, height: .276, depth: .181, front: .119 },
  { title: 'The Goal', width: .046, height: .269, depth: .178, front: .11 },
  { title: 'How Big Things Get Done', width: .044, height: .282, depth: .185, front: .114 },
  { title: 'To Engineer Is Human', width: .036, height: .251, depth: .164, front: .104 },
  { title: 'The Soul of a New Machine', width: .041, height: .263, depth: .172, front: .108 },
  { title: 'The Dream Machine', width: .058, height: .3, depth: .201, front: .122 },
  { title: 'Working in Public', width: .036, height: .274, depth: .178, front: .11 },
  { title: 'Build', width: .045, height: .277, depth: .184, front: .108 },
  { title: 'Creative Selection', width: .037, height: .258, depth: .168, front: .112 },
  { title: 'Creativity, Inc.', width: .047, height: .28, depth: .185, front: .116 },
  { title: 'Shoe Dog', width: .049, height: .284, depth: .187, front: .121 },
  { title: 'The Hard Thing About Hard Things', width: .039, height: .272, depth: .175, front: .113 },
  { title: 'Zero to One', width: .036, height: .257, depth: .164, front: .109 },
  { title: 'The Mom Test', width: .029, height: .243, depth: .159, front: .114 },
  { title: 'The Making of Prince of Persia', width: .048, height: .296, depth: .204, front: .124 },
  { title: 'The Everything Store', width: .051, height: .277, depth: .18, front: .117, tilt: .08 },
];

const top = [
  { title: 'Four Thousand Weeks', width: .040, height: .266, depth: .175, front: .112 },
  { title: 'Man’s Search for Meaning', width: .032, height: .237, depth: .157, front: .107 },
  { title: 'When Breath Becomes Air', width: .037, height: .261, depth: .173, front: .115 },
  { title: 'The Creative Act', width: .052, height: .284, depth: .186, front: .121 },
  { title: 'Flow', width: .043, height: .271, depth: .18, front: .117 },
  { title: 'The Inner Game of Tennis', width: .036, height: .244, depth: .161, front: .106 },
  { title: 'Open', width: .051, height: .286, depth: .194, front: .115 },
  { title: 'What I Talk About When I Talk About Running', width: .034, height: .25, depth: .162, front: .11 },
  { title: 'The Last Lecture', width: .035, height: .24, depth: .16, front: .113 },
  { title: 'Surely You’re Joking, Mr. Feynman!', width: .047, height: .27, depth: .179, front: .118 },
  { title: 'The Anthropocene Reviewed', width: .042, height: .278, depth: .181, front: .11 },
  { title: 'Why Fish Don’t Exist', width: .036, height: .266, depth: .17, front: .113 },
  { title: 'Exhalation', width: .044, height: .274, depth: .178, front: .121 },
  { title: 'Flowers for Algernon', width: .043, height: .249, depth: .169, front: .107 },
  { title: 'Brave New World', width: .036, height: .252, depth: .168, front: .104 },
  { title: 'Project Hail Mary', width: .052, height: .288, depth: .19, front: .119 },
  { title: 'The Three-Body Problem', width: .050, height: .281, depth: .183, front: .116 },
  { title: 'The Remains of the Day', width: .037, height: .255, depth: .166, front: .109, tilt: .17 },
];

export const shelves = [
  { editions: bottom, base: .126, column: 0 },
  { editions: second, base: .524, column: 1 },
  { editions: third, base: .945, column: 2 },
  { editions: top, base: 1.36, column: 3 },
];

const atlasWidth = 4 * 1280;
const atlasHeight = 18 * 192;

export function shelfBooks(rows = shelves) {
  const parts = rows.flatMap(rowParts);
  const geometry = mergeGeometries(parts);
  // Retain one draw call. The spine, cover boards and pages of each volume
  // occupy a contiguous run of vertices, including on the two flat books.
  const volumes = [];
  let end = 0;
  for (const part of parts) {
    if (volumes.at(-1)?.title !== part.name) volumes.push({ title: part.name, start: end });
    end += part.attributes.position.count;
    volumes.at(-1).end = end;
  }
  geometry.userData.volumes = volumes;
  return geometry;
}

export function volumeAtFace(geometry, faceIndex) {
  const vertex = faceIndex * 3;
  return geometry.userData.volumes.find(({ start, end }) => vertex >= start && vertex < end);
}

function rowParts({ editions, base, column }) {
  const parts = [];
  let left = -.409, stackBase = base;
  for (const [i, book] of editions.entries()) {
    const { width, height, depth, front, tilt = 0, stackX, jacket } = book;
    const flat = stackX !== undefined;
    const angle = flat ? Math.PI / 2 : tilt;
    // Pivot the leaning book on its bottom left corner so its head rests on its neighbour.
    const x = flat ? stackX : left + (width * Math.cos(angle) + height * Math.sin(angle)) / 2;
    const y = flat ? stackBase + width / 2 : base + (height * Math.cos(angle) + width * Math.sin(angle)) / 2;
    if (flat) stackBase += width;
    else left += width * Math.cos(angle) + height * Math.sin(angle) + .001;

    function piece(geometry, dx, dz, surface) {
      geometry.name = book.title;
      const { position, uv, normal } = geometry.attributes;
      for (let j = 0; j < position.count; j++) {
        // Sample a blank patch of the matching jacket on the unprinted sides.
        let u = column * 1280 + 18, v = i * 192 + 96;
        if (surface === 'pages') {
          u = 1015; v = 1655;
        } else if (surface === 'spine' && normal.getZ(j) > 0) {
          u = column * 1280 + 640 - position.getY(j) / height * 1272;
          v -= position.getX(j) / width * 184;
        } else if (surface === 'jacket' && normal.getX(j) > 0) {
          u = 350 - position.getY(j) / height * 692;
          v = 1696 + position.getZ(j) / (depth - .009) * 684;
        }
        uv.setXY(j, u / atlasWidth, 1 - v / atlasHeight);
      }
      parts.push(geometry.translate(dx, 0, dz).rotateZ(angle).translate(x, y, front));
    }

    const board = .0025, binding = .009, radius = .003;
    const spine = new RoundedBoxGeometry(width, height, binding, 1, radius);
    // Square the hidden rear corners so the rounded binding meets both boards
    // without a sliver of bright paper showing through at oblique angles.
    const positions = spine.attributes.position;
    for (let j = 0; j < positions.count; j++) {
      if (positions.getZ(j) < 0) positions.setZ(j, -binding / 2);
    }
    piece(spine, 0, -binding / 2, 'spine');
    for (const side of [-1, 1]) {
      piece(new BoxGeometry(board, height, depth - binding).toNonIndexed(),
        side * (width - board) / 2, -(depth + binding) / 2, jacket && side === 1 ? 'jacket' : 'board');
    }
    piece(new BoxGeometry(width - 2 * board, height - .006, depth - binding - .004).toNonIndexed(),
      0, -(depth + binding - .004) / 2, 'pages');
  }
  return parts;
}
