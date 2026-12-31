// paper-orchard / scene.js: 종이 과수원 (The Bramble Orchard), a pop-up papercraft wandering RPG.
// The world, its pieces, the hero and the game. harness.js (the papercraft skill's fixed harness) does the renderer,
// paper, light, lens, the rise on hinges, walking on the arrow keys and the following camera.
//
// ---- PAPER SPEC ------------------------------------------------------------------------------------------------------
// BRIEF    wander a valley with the arrow keys, pick fruit, beat wild beasts: an RPG played by hand. Late summer, a clear
//          morning. Must: direct control, fruit to pick, beasts to defeat. Must not: sky, HUD bars, glow, gore.
// SUBJECT  an overgrown wild orchard where thorn-backed boars and grey wolves raid the trees; a young forager in a teal
//          hood with a hazel staff. Twist: fruit are real little cards on the crowns that pluck off and fly to her, and
//          a beaten beast folds flat on its hinge. The eye goes to the hero on the dirt track by her hut first.
// STOCK    smooth cardstock everywhere (fibre 0.6-1), kraft backs, the ledger on a pale cream sheet.
// PALETTE  ground #d6d0a2 straw meadow / #c4c391 sage wash / #dccf9e warm wash; track #ecdcb4; lead family orchard
//          greens #7e9a4e (light #aab966, deep #58743a); accents plum #7a3a6c, apricot #e3883a, pear #cdbb45,
//          berry #b02f3c; madder tunic #bf5236 + teal hood #2f6272 (the hero); wood #6b4329; stone #a9a293;
//          ink #3b2717; shadow tint #8f6a30 (olive amber on a yellow-green meadow); haze #cfc49a.
// LIGHT    day: warm key #ffdcb2 from the upper left (~55 deg off the view, ~47 up), frontal fill ~0.27, leak #8f6a30.
// LENS     fov 26, pitch 34, dist 40 (a low chase view, asked for by the player; drag 24-44); sharp band ~0.3 + ramp (template), blur to 18 px; big blurred crowns and bushes
//          along the bottom edge of the overview.
// FORMAT   an interactive 16:9 browser window; review stills 1600x900.
// GROUND   a meadow sheet: sage and straw washes, clover patches torn from greener paper, dry grass ticks and chamomile
//          in drifts, a worn dirt track (the leading line) from the hut, bending through the groves to the north-west.
// LAYOUT   the hut and its yard lower right (the start); a plum grove west, an apricot grove north, a pear grove
//          north-west; beast dens in clearings off the track; groups of 4-6 different pieces between; clearings.
// MOTION   the world rises on hinges (template springs); beasts are flat cards that flip to face the way they go, hop and
//          rock; a beaten beast folds flat; fruit hop, fly to the hero and shrink away; the staff swings on the shoulder.
// LIFE     butterflies at the wildflowers, bees at the skeps, a flock crossing, a few yellowing leaves, cloud shadows.
// TYPES    trees: full crosses (stamped prints); bushes: two stacked cards; rocks: half crosses; hut: box fold; fence,
//          crates, skeps, signs, tufts, flowers, mushrooms, stumps: facing cards; hillocks: stacks of sails; beasts:
//          flipping cards on hinges; the hero: a 3D paper doll of T-cards; fruit: small cards on the crown plane.
// SOUND    harness paper flaps + steps; one flap per hit, pluck or fall.
// BANNED   look.md section 12; HUD bars and floating numbers (the ledger is a torn sheet with cut-paper icons).
// QA       ?test card; overview; a walk frame mid-orchard; a fight frame; the key-only shadow frame.
// -----------------------------------------------------------------------------------------------------------------------
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, boxFold, crossCard } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { createHarness, MOODS } from './harness.js';
import { createAudio } from './audio.js';
import { sagaPieces, PAPER_COL } from './saga-pieces.js';
import { createFeel } from './feel.js';
import { bookPage } from './book.js';
import { createSaga, printWhite, inWhiteBox, SAGA_BEASTS, SAGA_VOICE } from './saga.js';

const { shade, mix, rgba } = P2;
const D = P2.draw2;
// smooth cut shapes: a closed curve through its points ([x, y, 1] is a sharp corner), legs with a joint and a paw, tufts
const curve = (g, pts) => {
  const n = pts.length, at = (i) => pts[(i + n) % n]; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const a = at(i - 1), p = at(i), q = at(i + 1), b = at(i + 2);
    g.bezierCurveTo(p[2] ? p[0] : p[0] + (q[0] - a[0]) / 6, p[2] ? p[1] : p[1] + (q[1] - a[1]) / 6, q[2] ? q[0] : q[0] - (b[0] - p[0]) / 6, q[2] ? q[1] : q[1] - (b[1] - p[1]) / 6, q[0], q[1]);
  }
  g.closePath(); g.fill();
};
const legAt = (g, x, h, w, pts) => curve(g, pts.map(([a, b, c]) => [x + a * w, b * h, c]));
const hindLeg = (g, x, h, w = 1) => legAt(g, x, h, w, [[-0.34, 1], [0.36, 1.02], [0.32, 0.7], [0.1, 0.46], [0.0, 0.3], [0.06, 0.13], [0.26, 0.09], [0.28, 0, 1], [-0.16, 0, 1], [-0.2, 0.3], [-0.16, 0.46], [-0.36, 0.72]]);
const foreLeg = (g, x, h, w = 1) => legAt(g, x, h, w, [[-0.22, 1], [0.24, 1], [0.16, 0.5], [0.11, 0.15], [0.28, 0.09], [0.3, 0, 1], [-0.1, 0, 1], [-0.12, 0.5]]);
const toes = (g, x, w = 1) => { for (const k of [0.04, 0.15]) D.rect(g, x + k * w, 0, 0.025, 0.09, 0.01); };   // the clefts of a paw
const furMarks = (g, pts, L = 0.2, a = 3.6, wf = 0.16) => { for (const [x, y, da = 0] of pts) P2.fillLeaf(g, x, y, L, a + da, wf); };
const beastEye = (g, ink, x, y, r, iris = null) => {
  if (iris) { g.fillStyle = ink(iris, 'print'); D.ell(g, x, y, r * 1.35, r * 1.2); }
  g.fillStyle = ink('#1c120a', 'print'); D.ell(g, x + (iris ? r * 0.2 : 0), y, r * (iris ? 0.72 : 1), r * (iris ? 0.9 : 1.08));
  g.fillStyle = ink('#fff8e6', 'print'); D.ell(g, x + r * 0.32, y + r * 0.4, r * 0.32, r * 0.32);
};

// ---- 1. palette: this world's only -----------------------------------------------------------------------------------
const C = {
  ground: '#d6d0a2', wash: '#c4c391', washWarm: '#dccf9e', clover: '#a9b57a', track: '#ecdcb4', trackDark: '#cdb48a',
  leaf: '#7e9a4e', leafLight: '#aab966', leafDeep: '#58743a', leafGold: '#cdb35a', poplar: '#6d8a5a',
  plum: '#7a3a6c', apricot: '#e3883a', pear: '#cdbb45', berry: '#b02f3c', poppy: '#c8432f', cornflower: '#5b78b0', cream: '#f3e7cb',
  trunk: '#6b4329', wood: '#a8774a', woodLight: '#c49a66', straw: '#d3ad5c', stone: '#a9a293', moss: '#8a9a52',
  ink: '#3b2717', leak: '#8f6a30', haze: '#cfc49a',
  boar: '#6a4635', boarDark: '#4a2e22', wolf: '#7d8593', wolfDark: '#565d6c',
  fox: '#c8682e', foxDark: '#8a3f1e', badger: '#8f897c', badgerDark: '#34302c', bear: '#6e4a30', bearDark: '#46301f',
  apple: '#c23b2e', pine: '#4f6e4a', pineDeep: '#364f3a', needle: '#b49a6a', water: '#93aeb0', waterDeep: '#6a8c95', reed: '#a7a85e',
};

// ---- 2. the world's frame: the hero starts by her hut on the track, lower right ------------------------------------
// Three regions: the orchard round the hut (the start), the reed brook to the west across a plank bridge (the fisher's
// place, foxes), the pine ridge to the north up the old track (the stone apples, badgers, the bear's cave).
// The far country (the second book): east of the hut the carrot farm and north of it the mirror lake; past the ridge the
// mushroom wood; west of the brook the misty marsh and north of that the snow plateau.
const TRACK = P2.pathLine([[20, 22], [13, 8], [9, 1], [3, -5], [-5, -7], [-11, -13], [-9, -21], [-16, -28], [-14, -38], [-9, -47], [-6, -56], [-9, -64], [-12, -78], [-8, -92], [-14, -106], [-10, -120], [-16, -136], [-20, -162]]);
const WEST_TRACK = P2.pathLine([[-11, -13], [-19, -11], [-27, -8], [-33, -6.2], [-37.6, -5.8], [-42, -5.6], [-48, -7], [-54, -12], [-58, -20], [-63, -28], [-72, -32], [-86, -28], [-100, -22], [-114, -20], [-128, -26], [-142, -34], [-160, -36]]);
const EAST_TRACK = P2.pathLine([[13, 8], [22, 6], [32, 1], [44, -3], [56, -6], [66, -10], [78, -12], [92, -10], [104, -6], [124, -2]]);
const LAKE_TRACK = P2.pathLine([[66, -10], [70, -24], [66, -40], [57, -54], [51, -70], [48, -88], [45, -104], [33, -116], [17, -119], [3, -114], [-12, -110]]);
const GIANT_TRACK = P2.pathLine([[45, -104], [49, -114], [56, -122], [64, -128], [72, -132]]);
const SNOW_TRACK = P2.pathLine([[-100, -22], [-104, -40], [-100, -58], [-106, -76], [-116, -92], [-112, -110], [-121, -128], [-132, -162]]);
const STREAM = P2.pathLine([[-56, -170], [-48, -140], [-40, -122], [-32, -104], [-30, -84], [-33, -64], [-38, -50], [-36, -36], [-39, -21], [-37.6, -5.8], [-40, 8], [-44, 26]]);
const TRACKS = [TRACK, WEST_TRACK, EAST_TRACK, LAKE_TRACK, SNOW_TRACK, GIANT_TRACK];
const BRIDGE = { x: -37.6, z: -5.8, half: 3.6 };   // the plank bridge: the one dry way across the brook
const HERO_AT = [10.4, 1.2];
const HUT = { x: 18.5, z: -3.5, yaw: -0.32 };
const MILL = { x: -54.5, z: -0.5, yaw: 0.28 };      // the fisher's hut on the far bank
const WALK = { x0: -150, x1: 110, z0: -150, z1: 9 };
const REGION = (x, z) => {
  if (x > 150) return z > -52 ? 'white' : 'mine';
  if (x > 30) return z < -119 ? 'giant' : z < -48 ? 'lake' : 'farm';
  if (z < -70) return x < -64 ? 'snow' : 'wood';
  if (x < -66) return z < -62 ? 'snow' : 'marsh';
  return x < -38.5 + (z > -6 ? -1.5 : 0) ? 'brook' : z < -38 ? 'ridge' : 'orchard';
};
const REGION_NAME = { orchard: '할머니의 과수원', brook: '서쪽 갈대 개울', ridge: '북쪽 솔바람 능선', farm: '동쪽 햇살 당근밭', lake: '거울 호수', wood: '버섯 숲', snow: '눈꽃 고원', marsh: '안개 늪', giant: '거인의 골짜기', mine: '바우의 수정 광산', white: '빈 페이지' };
// the far country's places
const FARM = { x: 76, z: -1.5, yaw: -0.12 }, FARMER_AT = [70.5, 3], HENYARD = { x: 55, z: 1.5, w: 11, d: 7 }, HENHOUSE = { x: 55, z: -3.4, yaw: 0.05 };
const CARROTS = { x0: 83, x1: 101, z0: -27, z1: -15 }, WHEAT = { x0: 38, x1: 58, z0: -38, z1: -24 };
const LAKE = { x: 84, z: -98, rx: 23, rz: 16 }, DOCK = { x0: 59.5, x1: 70, z: -96, half: 1.3 };
const lakeOutline = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * 6.283; const w = 1 + 0.09 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5 + 2); return [LAKE.x + Math.cos(a) * LAKE.rx * w, LAKE.z + Math.sin(a) * LAKE.rz * w]; });
const PONDS = [[-90, -8, 7, 5], [-122, -45, 8, 5], [-137, -6, 6, 4], [-80, -49, 5, 3.6], [-116, 2, 4.5, 3]];
const ICE = { x: -100, z: -120, rx: 10, rz: 6.5 };
const HOLLOW = { x: 74, z: -138, rx: 25, rz: 13 }, GIANT_HOME = [74, -146.6], RANGER_AT = [53.8, -113.4];   // the giant's hollow, his stand, the ranger
// the legends' places: Bau's crystal mine (a maze of 7 x 10 cells of 8 units, off the page's east edge, reached only
// through his cave), the marsh witch's clearing at the west track's end, the ice spirit by the frozen pond
const MINE = { x0: 170, z0: -150, cs: 8, cols: 7, rows: 10 }; MINE.x1 = MINE.x0 + MINE.cols * MINE.cs; MINE.z1 = MINE.z0 + MINE.rows * MINE.cs;
const MINE_HALL = { i0: 2, i1: 4, j0: 0, j1: 1 };                     // the deep hall where the spider chief keeps his hoard
const MINE_ANTE = { x0: 186, x1: 210, z0: MINE.z1, z1: MINE.z1 + 12 };  // the entrance chamber below the maze, the rope ladder up
const MINE_DOOR = [198, -63.4], MINE_LADDER = [190.6, -60.8], MINE_HALL_AT = [198, -142], MINE_HOARD = [198, -147.2];
const inMineBox = (x, z) => x > MINE.x0 - 2 && x < MINE.x1 + 2 && z > MINE.z0 - 2 && z < MINE_ANTE.z1 + 2;
const mineCell = (i, j) => [MINE.x0 + (i + 0.5) * MINE.cs, MINE.z0 + (j + 0.5) * MINE.cs];
const MAZE = (() => {
  const { cols: W, rows: R, cs } = MINE, r = P2.rng(9091), open = new Set();
  const inHall = (i, j) => i >= MINE_HALL.i0 && i <= MINE_HALL.i1 && j >= MINE_HALL.j0 && j <= MINE_HALL.j1;
  for (let i = MINE_HALL.i0; i <= MINE_HALL.i1; i++) for (let j = MINE_HALL.j0; j <= MINE_HALL.j1; j++) { if (i < MINE_HALL.i1) open.add(`v,${i},${j}`); if (j < MINE_HALL.j1) open.add(`h,${i},${j}`); }
  // a recursive backtracker from the door; the hall stays out of it and gets one door of its own
  const seen = new Set([`3,${R - 1}`]), stack = [[3, R - 1]];
  while (stack.length) {
    const [i, j] = stack[stack.length - 1];
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([di, dj]) => [i + di, j + dj]).filter(([a, b]) => a >= 0 && b >= 0 && a < W && b < R && !inHall(a, b) && !seen.has(`${a},${b}`));
    if (!nb.length) { stack.pop(); continue; }
    const [a, b] = nb[Math.floor(r() * nb.length)];
    open.add(a !== i ? `v,${Math.min(a, i)},${j}` : `h,${i},${Math.min(b, j)}`);
    seen.add(`${a},${b}`); stack.push([a, b]);
  }
  open.add(`h,3,${MINE_HALL.j1}`);
  // a few loops, so it is a maze to wander and not one long thread
  for (let k = 0, guard = 0; k < 6 && guard < 200; guard++) {
    const i = Math.floor(r() * W), j = Math.floor(r() * R), h = r() < 0.5, key = h ? `h,${i},${j}` : `v,${i},${j}`;
    const a = [i, j], b = h ? [i, j + 1] : [i + 1, j];
    if (b[0] >= W || b[1] >= R || inHall(...a) || inHall(...b) || open.has(key)) continue;
    open.add(key); k++;
  }
  const isOpen = (i, j, di, dj) => { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= R) return i === 3 && j === R - 1 && dj === 1; return open.has(di ? `v,${Math.min(a, i)},${j}` : `h,${i},${Math.min(b, j)}`); };
  // walls: [x0, z0, x1, z1, dir]: 'h' runs across the page (a rock ledge facing her), 'v' runs into it (a file of pillars)
  const walls = [];
  for (let j = 0; j <= R; j++) for (let i = 0; i < W; i++) {
    const closed = j === 0 || (j === R ? i !== 3 : !open.has(`h,${i},${j - 1}`));
    if (closed) walls.push([MINE.x0 + i * cs, MINE.z0 + j * cs, MINE.x0 + (i + 1) * cs, MINE.z0 + j * cs, 'h']);
  }
  for (let i = 0; i <= W; i++) for (let j = 0; j < R; j++) {
    const closed = i === 0 || i === W || !open.has(`v,${i - 1},${j}`);
    if (closed) walls.push([MINE.x0 + i * cs, MINE.z0 + j * cs, MINE.x0 + i * cs, MINE.z0 + (j + 1) * cs, 'v']);
  }
  // the entrance chamber: a wall down each side and across its foot (the maze's own south wall is its head)
  walls.push([MINE_ANTE.x0, MINE_ANTE.z0, MINE_ANTE.x0, MINE_ANTE.z1, 'v'], [MINE_ANTE.x1, MINE_ANTE.z0, MINE_ANTE.x1, MINE_ANTE.z1, 'v']);
  for (let x = MINE_ANTE.x0; x < MINE_ANTE.x1; x += cs) walls.push([x, MINE_ANTE.z1, x + cs, MINE_ANTE.z1, 'h']);
  // how far each cell lies from the door; the dead ends far from it keep the chests
  const dist = new Map([[`3,${R - 1}`, 0]]), q = [[3, R - 1]];
  while (q.length) { const [i, j] = q.shift(); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= R || dist.has(`${a},${b}`) || !isOpen(i, j, di, dj)) continue; dist.set(`${a},${b}`, dist.get(`${i},${j}`) + 1); q.push([a, b]); } }
  const ends = [];
  for (let i = 0; i < W; i++) for (let j = 0; j < R; j++) {
    if (inHall(i, j)) continue;
    const exits = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([di, dj]) => isOpen(i, j, di, dj));
    if (exits.length === 1 && !(i === 3 && j === R - 1)) ends.push({ i, j, d: dist.get(`${i},${j}`) || 0, exit: exits[0] });
  }
  ends.sort((a, b) => b.d - a.d);
  const chests = [];
  for (const e of ends) { if (chests.length < 3 && chests.every((c) => Math.abs(c.i - e.i) + Math.abs(c.j - e.j) > 3)) chests.push(e); }
  const cells = []; for (let i = 0; i < W; i++) for (let j = 0; j < R; j++) cells.push({ i, j, hall: inHall(i, j), d: dist.get(`${i},${j}`) || 0, open: [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([di, dj]) => isOpen(i, j, di, dj)) });
  return { open, walls, chests, cells, dist, inHall, isOpen };
})();
const WITCH = { x: -136.5, z: -31.5 }, WITCH_HUT = [-144.6, -41.8], WITCH_POT = [-140.6, -37.2];
const WITCH_SPOTS = [[-136.5, -31.5], [-129.6, -27.4], [-143.6, -27.8], [-131.2, -36.4], [-142.6, -33.8], [-136.2, -24.6]];
const SPIRIT = { x: -100, z: -108 };
// the wood's legend: the goblins' camp of hollow stumps, the bushes they lie in, the eagle's crag and the clearing below it
const GOB_CAMP = { x: 20, z: -104 }, GOB_HUT = [20, -110.8];
const GOB_STUMPS = [[14.4, -102.6], [25.8, -102.2], [16.2, -107.4], [24, -107.8], [20, -99.4]];
const GOB_BUSHES = [[-4, -91], [-22, -100], [8, -112], [-6, -127], [-22, -138], [10, -88]], GOB_CREW = [[12.6, -106.6], [27.4, -106.2], [20, -96.2]];
const EYRIE = { x: 26, z: -145.4 }, EAGLE_AT = { x: 19, z: -133 }, EAGLE_LAND = [21.6, -139.6];
// the snow plateau's bird tale: the crane's reed nest, where her four chicks hide (by the snowman, behind two heaps of
// rocks, in a drift), the owl's dead pine on the plateau's west edge, her three perches (its top limb, two snowy rocks)
const CRANE_AT = [-124, -82], CRANE_NEST = [-124.6, -84.6], OWL_NEST = [-119.6, -84.6];
const CHICK_SPOTS = [[-85.6, -115.0], [-91.2, -94.0], [-109.4, -134.0], [-141.2, -88.4]], CHICK_HEAP = [-141.6, -90.0];
const OWL_TREE = [-133, -131.8], OWL_AT = { x: -130, z: -124 }, OWL_SIT = 1.3;
const OWL_PERCHES = [[-131.6, 7.2, -131.55], [-140.5, 2.4, -122.4], [-120.5, 2.4, -121.6]];
// the marsh's firefly tale: the old toad on the south bank of the deep pool (the marsh's biggest pond), three stone
// lanterns round it, the three swarms' haunts by the other ponds (the west pond, the little south pond, the north-west
// pond), the choir's lily pads, the catfish's size
const POOL = { x: PONDS[0][0], z: PONDS[0][1], rx: PONDS[0][2], rz: PONDS[0][3] };
const poolAt = (a, k) => [POOL.x + Math.cos(a) * POOL.rx * k, POOL.z + Math.sin(a) * POOL.rz * k];
const TOAD_A = 1.15, LANTERN_A = [-2.0, 0.15, 2.55], TOAD_AT = poolAt(TOAD_A, 1.42), LANTERNS = LANTERN_A.map((a) => poolAt(a, 1.4));
const SWARM_SPOTS = [[-129.5, -1.5], [-110.5, 6.2], [-111.5, -49.5]], FROG_PADS = [0.5, 1.9, 3.4, 4.7].map((a, i) => poolAt(a, 0.42 + (i % 2) * 0.08)), FISH_S = 1.0;
// the hollow's stone tale: the ring of five singing stones on the hollow's west lawn (low notes to the west), the old
// goat by its south-east edge, the pangolin's scree den in its north-west corner, the ring's lawn where he rolls
const RING = { x: 40.5, z: -136, rx: 11, rz: 9.5 };
const STONE_A = [-2.9, -2.25, -1.57, -0.89, -0.24], STONES = STONE_A.map((a) => [RING.x + Math.cos(a) * 6.6, RING.z + Math.sin(a) * 4.3]);
const STONE_S = [1.3, 1.18, 1.08, 0.98, 0.9], STONE_RATE = [0.75, 0.84, 0.94, 1.12, 1.25], STONE_GLOW = ['#ffb24a', '#ff8a7a', '#9adf6a', '#7ac8ff', '#c89aff'];
const GOAT_AT = [48.8, -126.8], PANGO_DEN = [33.4, -146.2], PANGO_REST = [40.5, -136.4];
// the plateau's snowman tale: the snow-hare child's yard on the plateau's east side (her snow house, the patch where
// the snowman goes, the snowballs' starting spots), the mammoth's ice field to the north, the spot he settles in once calm
const YARD = { x: -77, z: -104, r: 12 }, SITE = [-75.5, -103], HARE_AT = [-71.6, -101.4], HARE_HOUSE = [-69.8, -108.6];
const BALL_HOMES = [[-83, -98.5], [-83.5, -110], [-88, -104]], MAM_DEN = [-75, -134], MAM_REST = [-77, -113.5];
// the forest's acorn glade on the brook's west bank: the glade, the great hollow oak at its back, Tori's spot, the four
// young oaks to shake, the four springy toadstools, the beetle's place by the sap, and the dead tree he fells for a bridge
const OAK = { x: -49, z: -104, r: 12 }, OAK_TREE = [-52, -114.5], TORI_AT = [-55.4, -110.4], BEETLE_REST = [-45.2, -112];
const OAK_SPOTS = [[-60.6, -104], [-39.6, -106.4], [-58, -95.4], [-41, -96.2]], SPRING_SPOTS = [[-54.4, -103.2], [-44.6, -104], [-49.4, -98.4], [-49.2, -108.2]];
const LOGB = { x: -36.8, x1: -27.2, z: -101, dz: -99.8, half: 1.25, on: false, fall: 0 };
const OAKS = [], SPRINGS = [];
let toriH = null, toriNpc = null, beetleRig = null, beetleNpc = null, jayRig = null, logTree = null, logDeck = null;
const inPoly = (poly, x, z) => P2.polyInside(poly)(x, z);
const inEll = (x, z, cx, cz, rx, rz, m = 0) => ((x - cx) / (rx + m)) ** 2 + ((z - cz) / (rz + m)) ** 2 < 1;
const onDock = (x, z) => x > DOCK.x0 - 3 && x < DOCK.x1 && Math.abs(z - DOCK.z) < DOCK.half;
const inLake = (x, z, m = 0) => !onDock(x, z) && (m ? inEll(x, z, LAKE.x, LAKE.z, LAKE.rx * 1.12, LAKE.rz * 1.12, m) : inPoly(lakeOutline, x, z));
const inPond = (x, z, m = 0) => PONDS.some(([cx, cz, rx, rz]) => inEll(x, z, cx, cz, rx, rz, m)) || inEll(x, z, ICE.x, ICE.z, ICE.rx, ICE.rz, m);
// the mine's light: a faint violet key, deep haze; only the lamps (her lantern, the shaft, the hall) light it properly
const CAVE_MOOD = { key: '#9a90c8', ki: 0.32, fill: '#4a4470', fi: 0.3, sky: '#2a2440', skyG: '#100c16', si: 0.22, leak: '#1a1428', wrap: 0.4, glow: 1.6, lamp: 1,
  post: { exposure: 1.0, tint: [0.98, 0.97, 1.03], saturation: 1.05, haze: '#0c0a12', hazeStart: 16, hazeEnd: 46, hazeAmount: 0.9, vignette: 0.42, vignetteColor: '#05040a', shadowTint: '#120e20' } };
// the long story's lights: the page as its colour drains, the blank page itself, an old photograph, the winter feast
const SAGA_MOODS = {
  pale: { key: '#f4f0ea', ki: 2.7, fill: '#d8dce2', fi: 1.0, sky: '#eef0f2', skyG: '#a8a6a2', si: 0.75, leak: '#b8b0a4', post: { exposure: 0.98, tint: [1, 1, 1.01], saturation: 0.3, haze: '#e6e3da', hazeAmount: 0.5 } },
  white: { key: '#fffaf0', ki: 2.5, fill: '#e2e8f0', fi: 1.0, sky: '#f6f7f8', skyG: '#d8d4ca', si: 0.8, leak: '#d8d0c0', post: { exposure: 0.94, tint: [1, 1, 1.01], saturation: 1.0, haze: '#f3efe4', hazeStart: 26, hazeEnd: 62, hazeAmount: 0.95, vignette: 0.04, vignetteColor: '#c8c0b0', shadowTint: '#6a7080' } },
  sepia: { key: '#ffd8a0', ki: 2.9, fill: '#d8b888', fi: 0.9, sky: '#ffe2b4', skyG: '#8a6a48', si: 0.6, leak: '#a8703a', post: { exposure: 0.92, tint: [1.1, 0.99, 0.82], saturation: 0.22, haze: '#e8c898', hazeStart: 18, hazeEnd: 60, hazeAmount: 0.7, vignette: 0.4, vignetteColor: '#3a2412' } },
  winter: { key: '#fff2e0', ki: 2.8, fill: '#bcd0ec', fi: 1.0, sky: '#dfeaf8', skyG: '#9aa6b8', si: 0.7, leak: '#7a90b8', post: { exposure: 0.98, tint: [0.98, 1, 1.05], saturation: 1.02, haze: '#dce6f0', hazeAmount: 0.5 } },
};
const H = createHarness({
  ground: C.ground, stock: '#f7f1e0', play: true, autoOpen: false,
  bounds: { x0: -198, x1: 240, z0: -188, z1: 32 }, moods: { ...MOODS, cave: CAVE_MOOD, ...SAGA_MOODS },
  view: { pitch: 34, dist: 40, target: [9.6, 1.5, -3.4], follow: [-1, -7], pitchMin: 24, pitchMax: 44 },
  walkArea: { ...WALK, x1: MINE.x1 + 2 }, subject: HERO_AT,
  light: { leak: C.leak }, lens: { haze: C.haze },
});
const { walk, flags } = H;
walk.block((x, z) => x > WALK.x1 + 0.5 && !inMineBox(x, z) && !inWhiteBox(x, z));   // the mine is reached only down Bau's shaft, the blank page only through the hole in the book
const Q = new URLSearchParams(location.search);
// ---- storage: one viewer's save slot, settings and look (localStorage may be missing or refuse: the game runs without)
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* no storage */ } },
};
const SAVE_KEY = 'paper-orchard/save/v1', SET_KEY = 'paper-orchard/settings/v1', LOOK_KEY = 'paper-orchard/look/v1';
const SAVED_LOOK = () => ({ ...LOOK0, ...(store.get(LOOK_KEY, {})?.look || {}) });

// ---- 3. the printed ground ---------------------------------------------------------------------------------------------
const PLUM_GROVE = [-15, -9], APRICOT_GROVE = [5, -21], PEAR_GROVE = [-24, -25], APPLE_GROVE = [8, -50];
const BROOK_BOX = STREAM.pts.reduce((b, [x, z]) => [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], z), Math.max(b[3], z)], [Infinity, -Infinity, Infinity, -Infinity]);
const inBrook = (x, z, m = 0) => x > BROOK_BOX[0] - 3 - m && x < BROOK_BOX[1] + 3 + m && z > BROOK_BOX[2] - 3 - m && z < BROOK_BOX[3] + 3 + m   // far from it: no need to measure
  && STREAM.dist(x, z) < 2.1 + m && !(Math.abs(x - BRIDGE.x) < BRIDGE.half && Math.abs(z - BRIDGE.z) < 1.25) && !(LOGB.on && x > LOGB.x && x < LOGB.x1 && Math.abs(z - LOGB.dz) < LOGB.half);
H.printGround(({ g, ppu, X, Z, rnd, washes, torn, bandOf, line, drifts, water, vis }) => {
  washes([C.ground, C.wash, C.ground, C.washWarm, C.wash]);
  // clover patches: torn greener paper, and under each grove a darker, trodden ochre earth
  const blob = (cx, cz, rx, rz, n = 22) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, w = 1 + 0.18 * Math.sin(a * 3 + cx) + 0.1 * Math.sin(a * 5 + cz); return [cx + Math.cos(a) * rx * w, cz + Math.sin(a) * rz * w]; });
  for (let k = 0; k < 170; k++) {
    const cx = -190 + rnd() * 330, cz = -180 + rnd() * 204, rx = 4 + rnd() * 6, rz = 3 + rnd() * 4;
    if (REGION(cx, cz) !== 'snow') torn(blob(cx, cz, rx, rz), rgba(C.clover, 0.55));
  }
  // the pine ridge: a needle-strewn russet floor under the pines; the brook meadow: a wetter green, reed-tinted
  torn(blob(-6, -58, 30, 16, 40), rgba(C.needle, 0.42), 'rgba(250,242,222,0.4)');
  torn(blob(-12, -50, 18, 8, 30), rgba(shade(C.needle, -0.08), 0.3), 'rgba(250,242,222,0.3)');
  torn(blob(-52, -10, 13, 22, 36), rgba('#9fb27a', 0.45), 'rgba(250,242,222,0.4)');
  for (const [cx, cz] of [PLUM_GROVE, APRICOT_GROVE, PEAR_GROVE, APPLE_GROVE]) torn(blob(cx, cz, 9, 6.5, 28), rgba('#c9b27a', 0.5), 'rgba(250,242,222,0.55)');
  // the far country's floors: the farm's sunny meadow, the wood's moss and leaf litter, the marsh's dull sedge, the snow
  torn(blob(72, -18, 46, 30, 48), rgba('#c8c57e', 0.4), 'rgba(250,242,222,0.35)');
  torn(blob(76, -96, 42, 34, 48), rgba('#a7b682', 0.42), 'rgba(250,242,222,0.35)');
  for (const [cx, cz, rx, rz, col, a] of [[-16, -112, 50, 40, '#6f8250', 0.5], [-30, -100, 26, 18, '#5f7044', 0.4], [10, -128, 24, 16, '#7a6a4a', 0.35], [-6, -86, 30, 12, '#8a8a5a', 0.3]]) torn(blob(cx, cz, rx, rz, 44), rgba(col, a), 'rgba(250,242,222,0.3)');
  for (let k = 0; k < 26; k++) {                                 // fairy rings: pale dots in a circle on the wood's floor
    const cx = -60 + rnd() * 88, cz = -150 + rnd() * 76, r = (1.2 + rnd() * 1.4);
    if (REGION(cx, cz) !== 'wood' || !vis(cx, cz, r + 1)) continue;
    g.fillStyle = rgba('#e9dfc0', 0.55); for (let q = 0; q < 12; q++) { const a = q / 12 * 6.283; g.beginPath(); g.arc(X(cx + Math.cos(a) * r), Z(cz + Math.sin(a) * r * 0.8), 0.14 * ppu, 0, 7); g.fill(); }
  }
  torn(blob(-108, -24, 46, 40, 48), rgba('#8f9a62', 0.5), 'rgba(250,242,222,0.3)');
  torn(blob(-118, -30, 26, 20, 36), rgba('#7d8656', 0.35), 'rgba(250,242,222,0.25)');
  { const sn = [[-108, -110, 50, 46], [-140, -84, 22, 20], [-82, -100, 22, 34], [-120, -146, 40, 22], [-76, -140, 18, 16], [-130, -70, 18, 10]];
    for (const [cx, cz, rx, rz] of sn) torn(blob(cx, cz, rx, rz, 52), rgba('#eef0ee', 0.92), 'rgba(255,255,255,0.9)');
    for (const [cx, cz, rx, rz] of sn) torn(blob(cx + 3, cz + 2, rx * 0.7, rz * 0.6, 40), rgba('#dfe6ea', 0.6), 'rgba(255,255,255,0.7)'); }
  // the farm: a carrot field of ridged brown furrows, a wheat field, the beaten yards
  torn(blob((CARROTS.x0 + CARROTS.x1) / 2, (CARROTS.z0 + CARROTS.z1) / 2, (CARROTS.x1 - CARROTS.x0) / 2 + 3, (CARROTS.z1 - CARROTS.z0) / 2 + 2.6, 30), rgba('#9a6e48', 0.9), 'rgba(250,236,210,0.6)');
  for (let z = CARROTS.z0; z <= CARROTS.z1; z += 3) { g.fillStyle = rgba('#7a5232', 0.85); g.fillRect(X(CARROTS.x0 - 1), Z(z - 0.55), (CARROTS.x1 - CARROTS.x0 + 2) * ppu, 1.1 * ppu); g.fillStyle = rgba('#b88a5e', 0.6); g.fillRect(X(CARROTS.x0 - 1), Z(z - 0.6), (CARROTS.x1 - CARROTS.x0 + 2) * ppu, 0.18 * ppu); }
  torn(blob((WHEAT.x0 + WHEAT.x1) / 2, (WHEAT.z0 + WHEAT.z1) / 2, (WHEAT.x1 - WHEAT.x0) / 2 + 2, (WHEAT.z1 - WHEAT.z0) / 2 + 2, 30), rgba('#e0c06a', 0.85), 'rgba(250,242,222,0.6)');
  if (vis((WHEAT.x0 + WHEAT.x1) / 2, (WHEAT.z0 + WHEAT.z1) / 2, 16)) for (let k = 0; k < 900; k++) { const x = WHEAT.x0 + rnd() * (WHEAT.x1 - WHEAT.x0), z = WHEAT.z0 + rnd() * (WHEAT.z1 - WHEAT.z0); g.strokeStyle = rgba(rnd() < 0.5 ? '#b8923e' : '#f0d88a', 0.8); g.lineWidth = 0.08 * ppu; g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x + (rnd() - 0.5) * 0.3), Z(z - 0.6)); g.stroke(); }
  torn(blob(HENYARD.x, HENYARD.z, HENYARD.w / 2 + 0.8, HENYARD.d / 2 + 0.8, 26), rgba('#d6bf8a', 0.9));
  torn(blob(FARM.x - 1, FARM.z + 4, 7, 3.6), rgba(C.track, 0.85));
  // the tracks: a darker worn fringe, the pale trodden strip, a worn centre, grit and pebbles
  for (const T of TRACKS) {
    line(T.pts, 3.5, rgba(shade(C.clover, -0.2), 0.22));
    torn(bandOf(T.pts, T === TRACK ? 1.4 : 1.15), C.track);
    line(T.pts, 0.9, rgba('#f7ecd2', 0.5));
    let len = 0; for (let i = 1; i < T.pts.length; i++) len += Math.hypot(T.pts[i][0] - T.pts[i - 1][0], T.pts[i][1] - T.pts[i - 1][1]);
    for (let k = 0, n = Math.round(len * 26); k < n; k++) {
      const p = T.pts[Math.floor(rnd() * T.pts.length)], x = p[0] + (rnd() - 0.5) * 2.5, z = p[1] + (rnd() - 0.5) * 2.5, r = (0.05 + rnd() * 0.07) * ppu;
      if (inBrook(x, z, 0.6)) continue;
      g.fillStyle = rnd() < 0.6 ? rgba(C.trackDark, 0.6) : rgba('#fbf3df', 0.7);
      g.beginPath(); g.ellipse(X(x), Z(z), r * 1.3, r, rnd() * 3, 0, 7); g.fill();
    }
  }
  // the brook: a pale torn bank, the water, a deeper middle, ripples along the flow, lily pads on the slow bends
  const bank = bandOf(STREAM.pts, 2.9), wet = bandOf(STREAM.pts, 2.1), deep = bandOf(STREAM.pts, 0.9);
  torn(bandOf(STREAM.pts, 4.2), rgba('#8fa66a', 0.35), 'rgba(250,242,222,0.3)');
  water(wet, { colors: [C.water, C.waterDeep], rim: '#e6dfc8', rimPts: bank, deepPts: deep, flow: Math.PI / 2, density: 1.4 });
  for (let k = 0; k < 40; k++) {
    const p = STREAM.pts[Math.floor(rnd() * STREAM.pts.length)], x = p[0] + (rnd() - 0.5) * 2.6, z = p[1] + (rnd() - 0.5) * 2.6;
    if (STREAM.dist(x, z) > 1.7 || Math.hypot(x - BRIDGE.x, z - BRIDGE.z) < 5) continue;
    const r = (0.32 + rnd() * 0.22) * ppu, a = rnd() * 6;
    g.fillStyle = rgba('#6f8f4a', 0.9); g.beginPath(); g.moveTo(X(x), Z(z)); g.arc(X(x), Z(z), r, a, a + 5.6); g.closePath(); g.fill();
    g.strokeStyle = rgba('#e9efd8', 0.6); g.lineWidth = 0.05 * ppu; g.stroke();
    if (rnd() < 0.3) { g.fillStyle = '#f3e7cb'; g.beginPath(); g.arc(X(x) + r * 0.2, Z(z) - r * 0.1, r * 0.32, 0, 7); g.fill(); }
  }
  // the bridge's deck printed across the water: planks with dark gaps (the railings stand up as cards)
  for (let i = 0; i < 15; i++) {
    const x = BRIDGE.x - BRIDGE.half + 0.25 + i * (BRIDGE.half * 2 - 0.5) / 14;
    g.fillStyle = i % 2 ? '#b88d5c' : '#a67c4c'; g.fillRect(X(x - 0.22), Z(BRIDGE.z - 1.35), 0.44 * ppu, 2.7 * ppu);
    g.fillStyle = rgba('#3b2717', 0.4); g.fillRect(X(x + 0.2), Z(BRIDGE.z - 1.35), 0.05 * ppu, 2.7 * ppu);
  }
  // the mirror lake: a pale torn shore, the water, a darker middle, a foam line in the wind; the jetty's planks
  torn(blob(LAKE.x, LAKE.z, LAKE.rx * 1.25, LAKE.rz * 1.3, 40), rgba('#8fa66a', 0.35), 'rgba(250,242,222,0.3)');
  water(lakeOutline, { colors: ['#8fb0b8', '#5f8794'], rim: '#e6dfc8', flow: 0.3, foam: 'rgba(250,246,232,0.7)', density: 0.6 });
  for (let i = 0; i < 18; i++) {
    const x = DOCK.x0 + 0.3 + i * (DOCK.x1 - DOCK.x0 - 0.6) / 17;
    g.fillStyle = i % 2 ? '#b88d5c' : '#a67c4c'; g.fillRect(X(x - 0.28), Z(DOCK.z - DOCK.half - 0.1), 0.56 * ppu, (DOCK.half * 2 + 0.2) * ppu);
    g.fillStyle = rgba('#3b2717', 0.4); g.fillRect(X(x + 0.26), Z(DOCK.z - DOCK.half - 0.1), 0.05 * ppu, (DOCK.half * 2 + 0.2) * ppu);
  }
  // the marsh's ponds, with lily pads; the snow's frozen pond, with cracks
  for (const [cx, cz, rx, rz] of PONDS) {
    const pts = blob(cx, cz, rx, rz, 26);
    torn(blob(cx, cz, rx + 2.2, rz + 1.8, 26), rgba('#6f7a48', 0.35), 'rgba(250,242,222,0.25)');
    water(pts, { colors: ['#8a9e94', '#5d7470'], rim: '#d9d6bc', density: 1 });
    for (let k = 0; k < 10; k++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 0.75, x = cx + Math.cos(a) * rx * d, z = cz + Math.sin(a) * rz * d, r = (0.3 + rnd() * 0.25) * ppu, s0 = rnd() * 6;
      if (!vis(x, z, 1)) continue;
      g.fillStyle = rgba('#6f8f4a', 0.9); g.beginPath(); g.moveTo(X(x), Z(z)); g.arc(X(x), Z(z), r, s0, s0 + 5.6); g.closePath(); g.fill(); }
  }
  water(blob(ICE.x, ICE.z, ICE.rx, ICE.rz, 30), { colors: ['#c9dde4', '#a9c6d2'], rim: '#ffffff', marks: 'cracks', markColor: 'rgba(255,255,255,0.85)', density: 0.8 });
  // the giant's hollow: a grey stone floor before the cave, darker under the cliff, his great footprints
  torn(blob(HOLLOW.x, HOLLOW.z, HOLLOW.rx, HOLLOW.rz, 44), rgba('#a39a88', 0.82), 'rgba(250,242,222,0.4)');
  torn(blob(HOLLOW.x, -148.6, 15, 4.6, 30), rgba('#7a7064', 0.7));
  torn(blob(HOLLOW.x, -150.6, 7.4, 2.0, 24), rgba('#3a2f28', 0.8));
  for (let k = 0; k < 420; k++) {
    const a = rnd() * 6.283, d = Math.sqrt(rnd()), x = HOLLOW.x + Math.cos(a) * HOLLOW.rx * d, z = HOLLOW.z + Math.sin(a) * HOLLOW.rz * d, r = (0.08 + rnd() * 0.16) * ppu, c = rnd();
    if (!vis(x, z, 1)) continue;
    g.fillStyle = c < 0.5 ? rgba('#6c6256', 0.55) : rgba('#e4ddcc', 0.6); g.beginPath(); g.ellipse(X(x), Z(z), r * 1.3, r, a, 0, 7); g.fill();
  }
  for (let k = 0; k < 14; k++) {
    const x0 = HOLLOW.x + (rnd() - 0.5) * 40, z0 = HOLLOW.z + (rnd() - 0.5) * 20, a = rnd() * 6.283, n = 3 + Math.floor(rnd() * 3), pts = [[x0, z0]];
    for (let i = 0; i < n; i++) { const [px, pz] = pts[pts.length - 1]; pts.push([px + Math.cos(a + (rnd() - 0.5)) * 1.2, pz + Math.sin(a + (rnd() - 0.5)) * 1.2]); }
    line(pts, 0.07, rgba('#4a4038', 0.5));
  }
  for (const [x, z, a] of [[79.5, -142.5, 0.2], [76.6, -138.2, -0.1], [81.2, -133.6, 0.25], [77.8, -129.2, 0]]) {
    g.fillStyle = rgba('#6c6256', 0.55); g.beginPath(); g.ellipse(X(x), Z(z), 1.0 * ppu, 1.7 * ppu, a, 0, 7); g.fill();
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(X(x + (i - 2) * 0.42 + Math.sin(a) * 1.9), Z(z - 2.05 + Math.abs(i - 2) * 0.16), (0.3 - Math.abs(i - 2) * 0.04) * ppu, 0, 7); g.fill(); }
  }
  // Bau's crystal mine, off the page's east edge: dark rock paper torn along its west edge, the maze's floor a little
  // paler, darker bands under its walls, pebbles, cracks, specks of crystal; the cart rails from the ladder's chamber
  { const B = H.bounds, edge = []; for (let z = B.z1 + 4; z >= B.z0 - 4; z -= 3) edge.push([152 + Math.sin(z * 0.37) * 1.6 + (rnd() - 0.5) * 1.4, z]);
    torn([...edge, [B.x1 + 6, B.z0 - 4], [B.x1 + 6, B.z1 + 4]], '#26212c', 'rgba(120,110,140,0.5)');
    torn([[MINE.x0 - 1.5, MINE.z0 - 1.5], [MINE.x1 + 1.5, MINE.z0 - 1.5], [MINE.x1 + 1.5, MINE.z1 + 1.5], [MINE_ANTE.x1 + 1.5, MINE.z1 + 1.5], [MINE_ANTE.x1 + 1.5, MINE_ANTE.z1 + 1.5], [MINE_ANTE.x0 - 1.5, MINE_ANTE.z1 + 1.5], [MINE_ANTE.x0 - 1.5, MINE.z1 + 1.5], [MINE.x0 - 1.5, MINE.z1 + 1.5]], '#4a4250', 'rgba(150,140,170,0.35)');
    for (const c of MAZE.cells) { const [cx, cz] = mineCell(c.i, c.j); if (!vis(cx, cz, 6)) continue; g.fillStyle = rgba(c.hall ? '#5a5068' : rnd() < 0.5 ? '#524a5a' : '#463e4e', 0.6); g.fillRect(X(cx - MINE.cs / 2 + 0.6), Z(cz - MINE.cs / 2 + 0.6), (MINE.cs - 1.2) * ppu, (MINE.cs - 1.2) * ppu); }
    for (const [x0, z0, x1, z1] of MAZE.walls) line([[x0, z0], [x1, z1]], 1.7, rgba('#1c1820', 0.75));
    for (let k = 0; k < 1400; k++) {
      const x = MINE.x0 + rnd() * (MINE.x1 - MINE.x0), z = MINE.z0 + rnd() * (MINE_ANTE.z1 - MINE.z0), r = (0.05 + rnd() * 0.12) * ppu, c = rnd();
      if (!vis(x, z, 1) || (z > MINE.z1 && (x < MINE_ANTE.x0 || x > MINE_ANTE.x1))) continue;
      g.fillStyle = c < 0.55 ? rgba('#2a2430', 0.7) : c < 0.93 ? rgba('#7a7088', 0.55) : rgba(c < 0.97 ? '#b9a6d6' : '#8fd0e0', 0.9);
      g.beginPath(); g.ellipse(X(x), Z(z), r * 1.3, r, rnd() * 3, 0, 7); g.fill();
    }
    for (let k = 0; k < 40; k++) {
      const x0 = MINE.x0 + rnd() * (MINE.x1 - MINE.x0), z0 = MINE.z0 + rnd() * (MINE.z1 - MINE.z0), a = rnd() * 6.283, pts = [[x0, z0]];
      for (let i = 0; i < 3; i++) { const [px, pz] = pts[pts.length - 1]; pts.push([px + Math.cos(a + (rnd() - 0.5)) * 0.9, pz + Math.sin(a + (rnd() - 0.5)) * 0.9]); }
      line(pts, 0.06, rgba('#1c1820', 0.7));
    }
    // the rails: from the chamber's foot up through the maze's door
    for (let z = MINE_ANTE.z1 - 1; z > MINE.z1 - 7; z -= 0.8) { g.fillStyle = rgba('#5a3c24', 0.9); g.fillRect(X(196.4), Z(z - 0.16), 3.2 * ppu, 0.32 * ppu); }
    for (const x of [196.9, 199.1]) line([[x, MINE_ANTE.z1 - 1], [x, MINE.z1 - 7]], 0.12, rgba('#8a8296', 0.95)); }
  // the blank page, south of the mine: white torn paper with a pencil grid and a child's doodles
  printWhite({ torn, line, X, Z, g, ppu, rnd: P2.rng(5151), vis, rgba });
  // a beaten earth yard before the hut, another before the fisher's
  torn(blob(HUT.x - 4, HUT.z + 3.5, 5.5, 3.2), rgba(C.track, 0.85));
  torn(blob(MILL.x + 3.5, MILL.z + 3.2, 4.8, 3), rgba(C.track, 0.8));
  // meadow marks gathered in drifts: dry grass ticks, clover trefoils, chamomile
  drifts((x, y, r) => {
    const wx = x / ppu + H.bounds.x0, wz = y / ppu + H.bounds.z0;
    if (wx > 150 || REGION(wx, wz) === 'snow' || inLake(wx, wz) || inPond(wx, wz, 0.5)) return;
    const k = r();
    if (k < 0.62) { g.strokeStyle = rgba(r() < 0.5 ? '#8a9258' : '#a59a5a', 0.7); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 5 - r() * 5); g.stroke(); }
    else if (k < 0.85) { g.fillStyle = rgba('#7f9454', 0.7); for (let q = 0; q < 3; q++) { const t = q / 3 * 6.283; g.beginPath(); g.arc(x + Math.cos(t) * 2, y + Math.sin(t) * 2, 1.9, 0, 7); g.fill(); } }
    else { g.fillStyle = '#f4ead2'; for (let q = 0; q < 5; q++) { const t = q / 5 * 6.283; g.beginPath(); g.arc(x + Math.cos(t) * 2.2, y + Math.sin(t) * 2.2, 1.5, 0, 7); g.fill(); } g.fillStyle = '#d9a83a'; g.beginPath(); g.arc(x, y, 1.3, 0, 7); g.fill(); }
  });
});

// ---- 4. the pieces: outlines + layered prints designed for this orchard ---------------------------------------------
let rnd = P2.rng(101);
const between = (a, b) => a + rnd() * (b - a);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

// a broadleaf orchard crown on a short trunk (radial crown + stalk), flat foot on the fold
const crownTree = (r, { w, h, lobes = 8, depth = 0.11, trunk = 0.13 }) => {
  const ry = h * 0.36, rx = w / 2;
  return P2.roughen(P2.shape.radial(r, { cx: 0, cy: h - ry, rx, ry, lobes, depth, stalk: { w: w * trunk, base: 0 } }), r);
};
// the crown print: one felt sheet, the branch tree as one cut layer, fat leaves in tens, an optional pale blossom
// scatter, a soft shade on the side away from the key
const paintCrown = ({ leaf, tones, trunk = C.trunk, leaves = 22, flowers = 0 }) => (P) => {
  const { box, r, pts } = P;
  const ry = box.h * 0.36, cy = box.y1 - ry, cy0 = cy - ry, cx = (box.x0 + box.x1) / 2, rx = box.w / 2;
  const st = P2.spanAt(pts, box.y0 + box.h * 0.04), T = Math.min(st ? (st[1] - st[0]) * 1.05 : box.w * 0.14, box.w * 0.15);
  P.gradient(shade(leaf, 0.12), shade(leaf, -0.12), 0.6);
  P.felt(0.9);
  const tips = [], sx = cx + (r() - 0.5) * T * 0.3, sy = cy0 + ry * 0.4;
  P.layer((g) => {
    P2.fillLimb(g, cx, box.y0 - box.h * 0.03, cx, (box.y0 + sy) / 2, sx, sy, T, T * 0.55);
    for (let i = 0; i < 5; i++) {
      const a = (i / 4 - 0.5) * 2.3 + (r() - 0.5) * 0.25, len = 0.7 + r() * 0.14;
      const ex = sx + Math.sin(a) * rx * len, ey = sy + Math.cos(a) * (cy + ry * 0.62 - sy) * len, mx = sx + (ex - sx) * 0.3, my = sy + (ey - sy) * 0.7;
      P2.fillLimb(g, sx, sy, mx, my, ex, ey, T * 0.36, T * 0.1);
      tips.push([ex, ey, Math.atan2(ey - my, ex - mx)]);
      const [bx, by] = P2.limbPoint(sx, sy, mx, my, ex, ey, 0.55), ta = Math.atan2(ey - my, ex - mx) + (a >= 0 ? -1 : 1) * 0.8, tl = Math.min(rx, ry) * 0.3;
      P2.fillLimb(g, bx, by, (bx + bx + Math.cos(ta) * tl) / 2, (by + by + Math.sin(ta) * tl) / 2, bx + Math.cos(ta) * tl, by + Math.sin(ta) * tl, T * 0.15, T * 0.06);
      tips.push([bx + Math.cos(ta) * tl, by + Math.sin(ta) * tl, ta]);
    }
  }, trunk, { lip: 0.8 });
  const Lb = box.w * 0.15, placed = [];
  for (const [x, y, a] of tips) placed.push({ x, y, a: a + (r() - 0.5) * 0.4, L: Lb * (0.9 + r() * 0.25) });
  for (let guard = 0; placed.length < leaves && guard < 900; guard++) {
    const ang = r() * Math.PI * 2, rr = Math.sqrt(r()) * 0.86, x = cx + Math.cos(ang) * rx * rr, y = cy + Math.sin(ang) * ry * rr;
    if (Math.abs(x - cx) < T * 0.7 && y < sy + ry * 0.15) continue;
    if (placed.some((q) => Math.hypot(q.x + Math.cos(q.a) * q.L * 0.5 - x, q.y + Math.sin(q.a) * q.L * 0.5 - y) < Lb * 0.9)) continue;
    const a = Math.atan2(y - sy, x - sx) + (r() - 0.5) * 1.3;
    placed.push({ x: x - Math.cos(a) * Lb * 0.5, y: y - Math.sin(a) * Lb * 0.5, a, L: Lb * (0.85 + r() * 0.3) });
  }
  const toneOf = (i) => tones[i % 10 < 6 ? 0 : i % 10 < 9 ? 1 : 2];
  P.layer((g) => { placed.forEach((q, i) => { g.fillStyle = toneOf(i); P2.fillLeaf(g, q.x, q.y, q.L, q.a); }); }, tones[0], { lip: 0.7, depth: 0.83 });
  P.draw((g) => {
    g.lineWidth = Lb * 0.035; g.lineCap = 'round';
    placed.forEach((q, i) => { const c = Math.cos(q.a), s = Math.sin(q.a); g.strokeStyle = rgba(shade(toneOf(i), -0.35), 0.5); g.beginPath(); g.moveTo(q.x + c * q.L * 0.15, q.y + s * q.L * 0.15); g.lineTo(q.x + c * q.L * 0.78, q.y + s * q.L * 0.78); g.stroke(); });
  });
  if (flowers) P.layer((g) => {
    for (let i = 0; i < flowers; i++) {
      const q = placed[Math.floor(r() * placed.length)], fx = q.x + Math.cos(q.a) * q.L, fy = q.y + Math.sin(q.a) * q.L, rad = box.w * 0.022;
      g.fillStyle = C.cream; for (let k = 0; k < 5; k++) { const t = k / 5 * 6.283; g.beginPath(); g.arc(fx + Math.cos(t) * rad, fy + Math.sin(t) * rad, rad * 0.85, 0, 7); g.fill(); }
    }
  }, C.cream, { lip: 0.6, depth: 0.6 });
  P.innerShade(shade(leaf, -0.55), { alpha: 0.3, blurPx: 10 });
};
// a tall poplar: a narrow flame crown of upright leaves in two greens and late-summer gold
const poplarTree = (r, { w, h }) => P2.roughen(P2.shape.radial(r, { cx: 0, cy: h * 0.56, rx: w / 2, ry: h * 0.44, lobes: 9, depth: 0.09, stalk: { w: w * 0.16, base: 0 } }), r);
const paintPoplar = (P) => {
  const { box, r } = P, cx = (box.x0 + box.x1) / 2;
  P.gradient(shade(C.poplar, 0.1), shade(C.poplar, -0.14), 0.7); P.felt(0.9);
  P.layer((g) => { P2.fillLimb(g, cx, box.y0, cx, box.y0 + box.h * 0.4, cx + 0.05, box.y0 + box.h * 0.82, box.w * 0.15, box.w * 0.05); }, C.trunk, { lip: 0.8 });
  const L = box.w * 0.2, tones = [C.leafLight, shade(C.poplar, -0.25), C.leafGold];
  P.layer((g) => {
    let i = 0;
    for (let y = box.y0 + box.h * 0.2; y < box.y1 - L * 0.6; y += L * 0.52) {
      const sp = P2.spanAt(P.pts, y); if (!sp) continue;
      for (let x = sp[0] + L * 0.35; x < sp[1] - L * 0.25; x += L * 0.62) {
        g.fillStyle = tones[(i++ * 7) % 10 < 6 ? 0 : (i * 3) % 10 < 7 ? 1 : 2];
        P2.fillLeaf(g, x + (r() - 0.5) * L * 0.25, y, L * (0.85 + r() * 0.3), Math.PI / 2 + (x - cx) / box.w * 1.1 + (r() - 0.5) * 0.3);
      }
    }
  }, C.leafLight, { lip: 0.7, depth: 0.83 });
  P.innerShade(shade(C.poplar, -0.55), { alpha: 0.32, blurPx: 10 });
};
// a bush: a darker lobed body card and a lighter inner card with its motifs, two cards stacked on one hinge
const mound = (w, h, lobes, depth) => P2.roughen(P2.shape.mound(rnd, { w, h, lobes, depth }), rnd);
const paintBushBody = (col) => (P) => {
  const { box, r } = P;
  P.gradient(shade(col, 0.08), shade(col, -0.14), 0.6); P.felt(0.9);
  P.layer((g) => { for (let i = 0; i < 16; i++) { g.fillStyle = r() < 0.6 ? shade(col, 0.16) : shade(col, -0.22); P2.fillLeaf(g, box.x0 + r() * box.w, box.y0 + box.h * (0.25 + r() * 0.6), box.w * 0.13, Math.PI / 2 + (r() - 0.5) * 2.2); } }, shade(col, 0.16), { lip: 0.6, depth: 0.7 });
  P.innerShade(shade(col, -0.6), { alpha: 0.35, blurPx: 8 });
};
const paintBushInner = (col, { dots = null, dot = 0, flowers = 0 } = {}) => (P) => {
  const { box, r } = P;
  P.gradient(shade(col, 0.1), shade(col, -0.1), 0.6); P.felt(0.8);
  P.layer((g) => {                                       // sprigs fanned from the foot
    for (let i = 0; i < 7; i++) { const a = Math.PI / 2 + (i / 6 - 0.5) * 2.0, x0 = (box.x0 + box.x1) / 2 + (r() - 0.5) * box.w * 0.2; g.fillStyle = shade(col, -0.3); P2.fillLimb(g, x0, box.y0, x0 + Math.cos(a) * box.h * 0.4, box.y0 + Math.sin(a) * box.h * 0.4, x0 + Math.cos(a) * box.h * 0.85, box.y0 + Math.sin(a) * box.h * 0.8, box.w * 0.03, box.w * 0.012); g.fillStyle = shade(col, 0.2); P2.fillLeaf(g, x0 + Math.cos(a) * box.h * 0.85, box.y0 + Math.sin(a) * box.h * 0.8, box.w * 0.12, a + (r() - 0.5) * 0.6); }
  }, shade(col, -0.3), { lip: 0.6 });
  if (dots) P.layer((g) => { g.fillStyle = dots; for (let i = 0; i < dot; i++) { const x = box.x0 + box.w * (0.15 + r() * 0.7), y = box.y0 + box.h * (0.35 + r() * 0.5); for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + (r() - 0.5) * box.w * 0.06, y + (r() - 0.5) * box.w * 0.06, box.w * 0.026, 0, 7); g.fill(); } } }, dots, { lip: 0.7 });
  if (flowers) P.layer((g) => { for (let i = 0; i < flowers; i++) { const x = box.x0 + box.w * (0.12 + r() * 0.76), y = box.y0 + box.h * (0.3 + r() * 0.55), rad = box.w * 0.03; g.fillStyle = C.cream; for (let k = 0; k < 5; k++) { const t = k / 5 * 6.283; g.beginPath(); g.arc(x + Math.cos(t) * rad, y + Math.sin(t) * rad, rad * 0.8, 0, 7); g.fill(); } g.fillStyle = '#d9a83a'; g.beginPath(); g.arc(x, y, rad * 0.55, 0, 7); g.fill(); } }, C.cream, { lip: 0.6 });
  P.layer((g) => { g.fillStyle = shade(C.clover, -0.15); for (let i = 0; i < 6; i++) P2.fillLeaf(g, box.x0 + box.w * (0.1 + i * 0.16), box.y0, box.h * 0.3, Math.PI / 2 + (i - 2.5) * 0.25, 0.22); }, C.clover, { lip: 0.5 });
  P.innerShade(shade(col, -0.6), { alpha: 0.3, blurPx: 7 });
};
// a boulder: a lit face, a darker facet turned from the key, speckle, a moss cap
const paintRock = (P) => {
  const { box, r } = P;
  P.gradient(shade(C.stone, 0.12), shade(C.stone, -0.12), 0.5); P.felt(0.6);
  P.layer((g) => { g.beginPath(); g.moveTo(box.x0 + box.w * 0.55, box.y1 + 0.2); g.lineTo(box.x1 + 0.2, box.y1 + 0.2); g.lineTo(box.x1 + 0.2, box.y0 - 0.1); g.lineTo(box.x0 + box.w * 0.45, box.y0 - 0.1); g.closePath(); g.fill(); }, shade(C.stone, -0.22), { lip: 0.7 });
  P.layer((g) => { g.beginPath(); g.ellipse(box.x0 + box.w * 0.32, box.y0 + box.h * 0.55, box.w * 0.16, box.h * 0.2, 0.3, 0, 7); g.fill(); }, shade(C.stone, 0.2), { lip: 0.7 });
  P.marks('dot', { color: shade(C.stone, -0.45), alpha: 0.45, size: 0.035, density: 0.5 });
  P.layer((g) => { for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(box.x0 + box.w * (0.15 + i * 0.11), box.y1 - box.h * (0.05 + r() * 0.08), box.w * 0.09, box.h * 0.1, 0, 0, 7); g.fill(); } }, C.moss, { lip: 0.7 });
  P.innerShade(shade(C.stone, -0.6), { alpha: 0.35, blurPx: 8 });
};
const paintWood = (wood, { planks = 3, vertical = false } = {}) => (P) => {
  const { box, r, g } = P;
  P.gradient(shade(wood, 0.1), shade(wood, -0.12), 0.5); P.felt(0.6);
  P.draw(() => {
    g.strokeStyle = rgba(shade(wood, -0.45), 0.7); g.lineWidth = Math.max(P.px * 2, Math.min(box.w, box.h) * 0.025);
    for (let k = 1; k < planks; k++) { g.beginPath(); if (vertical) { const x = box.x0 + box.w * k / planks; g.moveTo(x, box.y0); g.lineTo(x, box.y1); } else { const y = box.y0 + box.h * k / planks; g.moveTo(box.x0, y); g.lineTo(box.x1, y); } g.stroke(); }
    g.strokeStyle = rgba(shade(wood, 0.3), 0.55); g.lineWidth = P.px * 1.5;
    for (let k = 0; k < planks * 2; k++) { g.beginPath(); if (vertical) { const x = box.x0 + box.w * (k + 0.5) / (planks * 2); g.moveTo(x, box.y0 + box.h * r() * 0.3); g.lineTo(x + (r() - 0.5) * 0.05, box.y0 + box.h * (0.5 + r() * 0.4)); } else { const y = box.y0 + box.h * (k + 0.5) / (planks * 2); g.moveTo(box.x0 + box.w * r() * 0.3, y); g.lineTo(box.x0 + box.w * (0.5 + r() * 0.4), y + (r() - 0.5) * 0.05); } g.stroke(); }
  });
  P.innerShade(shade(wood, -0.6), { alpha: 0.3, blurPx: 6 });
};

// facing cards for the dressing, each kind its own drawing
const K = {
  tuft: () => [mound(between(2.6, 3.4), between(1.8, 2.4), 7, 0.42), (P) => {
    const { box, r } = P; P.gradient(shade('#93a35e', 0.08), shade('#93a35e', -0.14), 0.6); P.felt(0.7);
    P.layer((g) => { for (let i = 0; i < 9; i++) { g.fillStyle = r() < 0.5 ? '#b2b86e' : '#748547'; P2.fillLeaf(g, box.x0 + box.w * (0.1 + i * 0.1), box.y0, box.h * (0.6 + r() * 0.35), Math.PI / 2 + (i - 4) * 0.13 + (r() - 0.5) * 0.15, 0.2); } }, '#b2b86e', { lip: 0.6 });
    P.innerShade('#3e4a22', { alpha: 0.28, blurPx: 6 }); }],
  flowers: () => [mound(between(4.6, 5.6), 2.0, 11, 0.28), (P) => {
    const { box, r } = P; P.gradient('#8aa05a', '#6d8546', 0.6); P.felt(0.7);
    P.layer((g) => { g.fillStyle = '#5f773c'; for (let i = 0; i < 14; i++) P2.fillLeaf(g, box.x0 + r() * box.w, box.y0, box.h * (0.5 + r() * 0.4), Math.PI / 2 + (r() - 0.5) * 0.8, 0.2); }, '#5f773c', { lip: 0.5 });
    P.layer((g) => { for (let i = 0; i < 11; i++) { const x = box.x0 + box.w * (0.08 + r() * 0.84), y = box.y0 + box.h * (0.45 + r() * 0.45), rad = box.h * 0.085, c = [C.poppy, C.cream, C.cornflower, C.poppy, C.cream][i % 5]; g.fillStyle = c; for (let k = 0; k < 5; k++) { const t = k / 5 * 6.283 + r(); g.beginPath(); g.arc(x + Math.cos(t) * rad, y + Math.sin(t) * rad, rad * 0.85, 0, 7); g.fill(); } } }, C.poppy, { lip: 0.7 });
    P.layer((g) => { g.fillStyle = '#3b2717'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(box.x0 + box.w * (0.08 + r() * 0.84), box.y0 + box.h * (0.5 + r() * 0.4), box.h * 0.035, 0, 7); g.fill(); } }, '#3b2717', { lip: 0, shadow: 0.4 });
    P.innerShade('#34401c', { alpha: 0.25, blurPx: 6 }); }],
  mushrooms: () => [P2.fromDrawing((g) => { D.rect(g, -0.55, 0, 0.26, 0.6, 0.08); D.ell(g, -0.44, 0.62, 0.38, 0.26); D.rect(g, 0.22, 0, 0.22, 0.42, 0.07); D.ell(g, 0.34, 0.44, 0.28, 0.2); D.rect(g, -0.9, 0, 1.6, 0.12, 0.05); }, { w: 2.0, h: 1.0, name: 'mushrooms' }).map(([x, y]) => [x * 2, y * 2]), (P) => {
    const { box } = P; P.fill('#d8c6a0'); P.felt(0.5);   // a warm stem, never near-white: bare cream blows out under the key
    P.layer((g) => { g.beginPath(); g.ellipse(-0.88, 1.24, 0.8, 0.5, 0, Math.PI * 0.02, Math.PI * 0.98); g.fill(); g.beginPath(); g.ellipse(0.68, 0.88, 0.6, 0.4, 0, Math.PI * 0.02, Math.PI * 0.98); g.fill(); }, '#a8542e', { lip: 0.8 });
    P.layer((g) => { g.fillStyle = '#e6d4ae'; for (const [x, y] of [[-1.1, 1.45], [-0.62, 1.55], [-0.88, 1.3], [0.55, 1.05], [0.88, 1.0]]) { g.beginPath(); g.arc(x, y, 0.08, 0, 7); g.fill(); } }, '#e6d4ae', { lip: 0.4 });
    P.layer((g) => { g.fillStyle = '#7f9454'; g.fillRect(box.x0, box.y0, box.w, 0.2); }, '#7f9454', { lip: 0.5 });
    P.innerShade('#4a2a14', { alpha: 0.3, blurPx: 5 }); }],
  stump: () => [P2.fromDrawing((g) => { D.rect(g, -0.5, 0, 1.0, 0.95, 0.06); D.ell(g, 0, 0.95, 0.5, 0.16); D.poly(g, [[-0.5, 0], [-0.75, 0], [-0.5, 0.3]]); D.poly(g, [[0.5, 0], [0.8, 0], [0.5, 0.35]]); }, { w: 1.7, h: 1.2, name: 'stump' }).map(([x, y]) => [x * 1.8, y * 1.8]), (P) => {
    const { box } = P; paintWood('#7a4f30', { planks: 1, vertical: true })(P);
    P.layer((g) => { g.beginPath(); g.ellipse(0, 1.71, 0.82, 0.24, 0, 0, 7); g.fill(); }, '#d8b886', { lip: 0.6 });
    P.draw((g) => { g.strokeStyle = rgba('#8a5f36', 0.7); g.lineWidth = P.px * 2; for (const k of [0.6, 0.35]) { g.beginPath(); g.ellipse(0, 1.71, 0.82 * k, 0.24 * k, 0, 0, 7); g.stroke(); } });
    P.layer((g) => { g.fillRect(box.x0, box.y0, box.w * 0.4, 0.3); }, C.moss, { lip: 0.5 }); }],
  logs: () => [P2.fromDrawing((g) => { D.rect(g, -1.4, 0, 2.8, 0.55, 0.25); D.rect(g, -1.2, 0.45, 2.4, 0.55, 0.25); D.rect(g, -0.7, 0.9, 1.6, 0.5, 0.22); }, { w: 3.0, h: 1.5, name: 'logs' }).map(([x, y]) => [x * 1.2, y * 1.2]), (P) => {
    paintWood('#8a5a34', { planks: 3 })(P);
    P.layer((g) => { for (const [x, y, r] of [[1.42, 0.32, 0.3], [1.22, 0.86, 0.3], [0.86, 1.4, 0.28]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }, '#dcbc8a', { lip: 0.6 });
    P.draw((g) => { g.strokeStyle = rgba('#8a5f36', 0.6); g.lineWidth = P.px * 1.6; for (const [x, y, r] of [[1.42, 0.32, 0.15], [1.22, 0.86, 0.15], [0.86, 1.4, 0.14]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); } }); }],
  crate: () => [P2.fromDrawing((g) => { D.rect(g, -0.9, 0, 1.8, 1.0, 0.05); for (let i = 0; i < 5; i++) D.ell(g, -0.62 + i * 0.31, 1.05, 0.2, 0.19); }, { w: 2.0, h: 1.4, name: 'crate' }).map(([x, y]) => [x * 1.4, y * 1.4]), (P) => {
    const { box } = P; P.fill('#c9a06a'); P.felt(0.5);
    P.layer((g) => { for (let i = 0; i < 5; i++) { g.fillStyle = [C.apricot, C.pear, C.plum, C.apricot, C.berry][i]; g.beginPath(); g.ellipse((-0.62 + i * 0.31) * 1.4, 1.47, 0.28, 0.27, 0, 0, 7); g.fill(); } }, C.apricot, { lip: 0.8 });
    P.layer((g) => { for (const y of [0.1, 0.55, 1.0]) g.fillRect(box.x0, y, box.w, 0.34); }, '#b58a56', { lip: 0.7 });
    P.layer((g) => { g.fillRect(box.x0, 0.05, 0.24, 1.35); g.fillRect(box.x1 - 0.24, 0.05, 0.24, 1.35); }, '#8f6a40', { lip: 0.6 });
    P.innerShade('#4a2e14', { alpha: 0.3, blurPx: 6 }); }],
  skep: () => [P2.fromDrawing((g) => { D.ell(g, 0, 0.5, 0.75, 0.85); D.rect(g, -0.85, 0, 1.7, 0.5, 0.08); D.ell(g, 0, 1.38, 0.12, 0.1); }, { w: 1.9, h: 1.6, name: 'skep' }).map(([x, y]) => [x * 1.4, y * 1.4]), (P) => {
    const { box } = P; P.gradient(shade(C.straw, 0.12), shade(C.straw, -0.12), 0.5); P.felt(0.6);
    for (let k = 0; k < 5; k++) P.layer((g) => { const y = box.y0 + 0.66 + k * 0.3; const sp = P2.spanAt(P.pts, y + 0.16) || [box.x0, box.x1]; g.beginPath(); g.roundRect(sp[0] - 0.02, y, sp[1] - sp[0] + 0.04, 0.3, 0.15); g.fill(); }, shade(C.straw, k % 2 ? 0.08 : -0.06), { lip: 0.6, shade: 0.4 });
    P.layer((g) => { g.beginPath(); g.ellipse(0, 0.9, 0.24, 0.17, 0, 0, 7); g.fill(); }, '#3b2717', { lip: 0 });
    P.layer((g) => { g.fillRect(box.x0, box.y0, box.w, 0.62); }, '#8f6a40', { lip: 0.6 });
    P.innerShade('#5a3a14', { alpha: 0.3, blurPx: 6 }); }],
  fence: () => [P2.fromDrawing((g) => { for (let i = 0; i < 4; i++) D.rect(g, -2.4 + i * 1.5, 0, 0.3, 1.9, 0.08); D.rect(g, -2.5, 1.2, 5.0, 0.28, 0.06); D.rect(g, -2.5, 0.55, 5.0, 0.28, 0.06); }, { w: 5.4, h: 2.1, name: 'fence' }), paintWood('#a8774a', { planks: 1, vertical: true })],
  sign: () => [P2.fromDrawing((g) => { D.rect(g, -0.13, 0, 0.26, 2.7, 0.06); D.poly(g, [[-1.0, 1.9], [0.9, 1.9], [1.3, 2.18], [0.9, 2.46], [-1.0, 2.46]]); D.poly(g, [[1.0, 1.15], [-0.9, 1.15], [-1.3, 1.43], [-0.9, 1.71], [1.0, 1.71]]); }, { w: 2.8, h: 2.8, name: 'sign' }), (P) => {
    paintWood('#b98a56', { planks: 1 })(P);
    P.draw((g) => { g.strokeStyle = rgba('#3b2717', 0.65); g.lineWidth = P.px * 3; g.lineCap = 'round'; for (const [y, d] of [[2.18, 1], [1.43, -1]]) for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-0.5 * d + k * 0.32 * d - 0.1, y); g.lineTo(-0.5 * d + k * 0.32 * d + 0.1, y); g.stroke(); } }); }],
  basket: () => [P2.fromDrawing((g) => { D.rect(g, -0.7, 0, 1.4, 0.75, 0.2); D.ell(g, -0.3, 0.8, 0.26, 0.22); D.ell(g, 0.25, 0.82, 0.28, 0.24); D.rect(g, -0.75, 0.6, 1.5, 0.18, 0.08); }, { w: 1.7, h: 1.2, name: 'basket' }).map(([x, y]) => [x * 1.4, y * 1.4]), (P) => {
    const { box } = P; P.fill('#b58a4a'); P.felt(0.5);
    P.layer((g) => { g.fillStyle = C.plum; g.beginPath(); g.ellipse(-0.42, 1.12, 0.36, 0.31, 0, 0, 7); g.fill(); g.fillStyle = C.pear; g.beginPath(); g.ellipse(0.35, 1.15, 0.38, 0.33, 0, 0, 7); g.fill(); }, C.plum, { lip: 0.8 });
    P.layer((g) => { for (let k = 0; k < 4; k++) g.fillRect(box.x0, 0.12 + k * 0.24, box.w, 0.11); }, '#94693a', { lip: 0.5 });
    P.layer((g) => { g.fillRect(box.x0, 0.85, box.w, 0.24); }, '#c99c5a', { lip: 0.7 });
    P.innerShade('#4a2e14', { alpha: 0.3, blurPx: 5 }); }],
};
const ROCK = () => { const w = between(3.2, 4.6); return [P2.roughen(P2.shape.mound(rnd, { w, h: w * 0.6, lobes: 4, depth: 0.1 }), rnd), paintRock]; };
// the new regions' pieces: reeds by the brook, the bridge's railing, a punt, a fish rack, the bear's cave
Object.assign(K, {
  reeds: () => {
    const blades = Array.from({ length: 9 }, (_, i) => ({ x: -1.3 + i * 0.325 + (rnd() - 0.5) * 0.08, h: 1.4 + rnd() * 1.5, lean: (rnd() - 0.5) * 0.6, cat: i % 3 === 1 }));
    const pts = P2.fromDrawing((g) => { D.rect(g, -1.6, 0, 3.2, 0.36, 0.12); for (const b of blades) D.poly(g, [[b.x - 0.24, 0], [b.x + 0.24, 0], [b.x + b.lean * 0.5 + 0.17, b.h * 0.55], [b.x + b.lean + 0.05, b.h], [b.x + b.lean - 0.05, b.h], [b.x + b.lean * 0.5 - 0.17, b.h * 0.55]]); }, { w: 3.8, h: 3.3, name: 'reeds' });
    return [pts, (P) => {
      const { box } = P; P.gradient('#9cab62', '#5f7a3e', 0.55); P.felt(0.7);
      P.layer((g) => { blades.forEach((b, i) => { if (i % 2) return; g.beginPath(); g.moveTo(b.x - 0.1, box.y0); g.lineTo(b.x + 0.1, box.y0); g.lineTo(b.x + b.lean * 0.7, b.h * 0.7); g.closePath(); g.fill(); }); }, '#b3b874', { lip: 0.4 });
      P.layer((g) => { blades.forEach((b) => { if (b.cat) { g.beginPath(); g.roundRect(b.x + b.lean * 0.8 - 0.1, b.h * 0.68, 0.2, b.h * 0.22, 0.1); g.fill(); } }); }, '#7a4a2a', { lip: 0.6 });
      P.innerShade('#34401c', { alpha: 0.25, blurPx: 6 });
    }];
  },
  railing: () => P2.drawnPiece((g, ink) => {
    // posts, a top rail, short balusters hung from it: the gaps stay open below (no closed hole for the cut to fill)
    const L = BRIDGE.half + 0.3, arch = (x) => 0.35 * (1 - (x / L) ** 2), posts = [-L + 0.2, -L / 3, L / 3, L - 0.2];
    g.fillStyle = ink('#8a5f36'); for (const x of posts) D.rect(g, x - 0.13, 0, 0.26, 1.35 + arch(x), 0.05);
    g.fillStyle = ink('#a67c4c'); for (let i = 0; i < 3; i++) for (const k of [0.33, 0.66]) { const x = posts[i] + (posts[i + 1] - posts[i]) * k; D.rect(g, x - 0.06, 0.55 + arch(x), 0.12, 0.7, 0.03); }
    g.fillStyle = ink('#b98a56'); D.poly(g, [...Array.from({ length: 13 }, (_, i) => { const x = -L + i * L / 6; return [x, 1.12 + arch(x)]; }), ...Array.from({ length: 13 }, (_, i) => { const x = L - i * L / 6; return [x, 1.36 + arch(x)]; })]);
    g.fillStyle = ink('#3b2717', 'print'); for (const x of posts) D.ell(g, x, 1.24 + arch(x), 0.04, 0.04);
  }, { w: BRIDGE.half * 2 + 1, h: 1.9, name: 'railing' }),
  punt: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#7a4f30'); D.poly(g, [[-1.9, 0.62], [-1.5, 0.05], [1.5, 0.05], [2.05, 0.66], [1.8, 0.7], [-1.7, 0.7]]);
    g.fillStyle = ink('#a8774a'); D.poly(g, [[-1.7, 0.55], [-1.42, 0.2], [1.45, 0.2], [1.85, 0.57]]);
    g.fillStyle = ink('#c49a66'); D.rect(g, -0.25, 0.6, 0.12, 1.7, 0.04); D.poly(g, [[-0.15, 2.2], [0.9, 1.55], [-0.15, 1.2]]);
    g.fillStyle = ink('#3b2717', 'print'); for (let i = 0; i < 5; i++) D.rect(g, -1.2 + i * 0.6, 0.24, 0.03, 0.3, 0.01);
  }, { w: 4.4, h: 2.4, name: 'punt' }),
  rack: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#8a5f36'); D.poly(g, [[-1.5, 0], [-1.25, 0], [-0.9, 2.0], [-1.1, 2.1]]); D.poly(g, [[1.5, 0], [1.25, 0], [0.9, 2.0], [1.1, 2.1]]); D.rect(g, -1.3, 1.85, 2.6, 0.16, 0.05);
    for (let i = 0; i < 5; i++) { const x = -0.88 + i * 0.44; g.fillStyle = ink(i % 2 ? '#9fb0b0' : '#b9c2b8'); D.poly(g, [[x - 0.03, 1.86], [x + 0.03, 1.86], [x + 0.16, 1.35], [x, 0.95], [x - 0.16, 1.35]]); g.fillStyle = ink('#6f8890'); D.poly(g, [[x - 0.14, 0.86], [x + 0.14, 0.86], [x, 1.02]]); }
    g.fillStyle = ink('#2a1608', 'print'); for (let i = 0; i < 5; i++) D.ell(g, -0.88 + i * 0.44, 1.62, 0.025, 0.025);
  }, { w: 3.3, h: 2.3, name: 'rack' }),
  cave: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(shade(C.stone, -0.12)); D.poly(g, [[-3.6, 0], [-3.4, 1.6], [-2.5, 3.0], [-1.0, 3.7], [0.6, 3.8], [2.2, 3.2], [3.3, 2.0], [3.7, 0]]);
    g.fillStyle = ink(shade(C.stone, 0.06)); D.poly(g, [[-3.3, 0], [-3.1, 1.3], [-2.2, 2.5], [-0.8, 3.1], [0.2, 3.0], [-0.6, 1.6], [-1.6, 0]]);
    g.fillStyle = ink('#2a1d14'); D.poly(g, [[-1.5, 0], [-1.3, 1.2], [-0.6, 1.9], [0.4, 2.0], [1.2, 1.4], [1.6, 0]]);
    g.fillStyle = ink(C.moss); for (let i = 0; i < 6; i++) D.ell(g, -2.6 + i * 1.0, 3.1 + Math.sin(i * 1.7) * 0.4 - Math.abs(i - 2.5) * 0.2, 0.5, 0.22);
    g.fillStyle = ink('#e9dfc8', 'print'); D.ell(g, 0.9, 0.18, 0.22, 0.07); D.rect(g, 0.6, 0.12, 0.5, 0.06, 0.03);
    g.fillStyle = ink(shade(C.stone, -0.35), 'print'); for (let i = 0; i < 5; i++) D.rect(g, 1.9 + i * 0.25, 0.4 + i * 0.35, 0.3, 0.04, 0.02);
  }, { w: 7.6, h: 4.0, name: 'cave' }),
});
// a dark pine in three tiers of needled boughs: the ridge's own tree
const pineTree = (r, { w, h }) => P2.fromDrawing((g) => {
  D.rect(g, -w * 0.06, 0, w * 0.12, h * 0.3, 0.05);
  for (let k = 0; k < 4; k++) { const y0 = h * (0.16 + k * 0.2), tw = w * (1 - k * 0.2) / 2, ty = h * (0.42 + k * 0.17); D.poly(g, [[-tw, y0], [tw, y0], [w * 0.05 * (r() - 0.5), Math.min(h * 0.99, ty)]]); }
}, { w: w + 0.2, h, name: 'pine' });
const paintPine = (P) => {
  const { box, r } = P, cx = (box.x0 + box.x1) / 2;
  P.gradient(shade(C.pine, 0.08), shade(C.pineDeep, -0.08), 0.6); P.felt(0.9);
  P.layer((g) => { g.fillRect(cx - box.w * 0.06, box.y0, box.w * 0.12, box.h * 0.22); }, C.trunk, { lip: 0.7 });
  for (let k = 0; k < 4; k++) P.layer((g) => {
    const y0 = box.y0 + box.h * (0.17 + k * 0.2), tw = box.w * (0.94 - k * 0.2) / 2;
    g.beginPath(); g.moveTo(cx - tw, y0); for (let i = 1; i < 8; i++) g.lineTo(cx - tw + i * tw / 4, y0 + (i % 2 ? box.h * 0.035 : 0)); g.lineTo(cx, y0 + box.h * 0.2); g.closePath(); g.fill();
  }, shade(C.pine, 0.1 + k * 0.03), { lip: 0.6, depth: 0.8 });
  P.draw((g) => { g.strokeStyle = rgba('#26382a', 0.5); g.lineWidth = box.w * 0.012; for (let i = 0; i < 40; i++) { const x = box.x0 + box.w * (0.2 + r() * 0.6), y = box.y0 + box.h * (0.2 + r() * 0.7); const sp = P2.spanAt(P.pts, y); if (!sp || x < sp[0] + 0.2 || x > sp[1] - 0.2) continue; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x < cx ? -1 : 1) * box.w * 0.05, y - box.h * 0.02); g.stroke(); } });
  P.innerShade(shade(C.pineDeep, -0.5), { alpha: 0.32, blurPx: 10 });
};

// ---- the far country's pieces: the farm, the lake, the mushroom wood, the snow plateau, the marsh -----------------
// a print in another palette: the same paint with some of this world's colours swapped while it prints
const swapC = (map, fn) => { const save = {}; for (const k in map) { save[k] = C[k]; C[k] = map[k]; } try { return fn(); } finally { Object.assign(C, save); } };
const swapPaint = (map, paint) => (P) => swapC(map, () => paint(P));
const SNOW = '#f4f1ea', SNOW_SHADE = '#cfd6dc';
// snow on the shoulders of a pine: a white cap on every tier's top edge
const paintSnowPine = (P) => {
  swapPaint({ pine: '#5d7468', pineDeep: '#3c4f4a' }, paintPine)(P);
  const { box, r } = P;
  P.layer((g) => {
    for (let k = 0; k < 4; k++) {
      const y0 = box.y0 + box.h * (0.17 + k * 0.2), tw = box.w * (0.94 - k * 0.2) / 2, ty = box.y0 + box.h * Math.min(0.99, 0.42 + k * 0.17), cx = (box.x0 + box.x1) / 2;
      g.beginPath(); g.moveTo(cx, ty + 0.05);
      g.lineTo(cx + tw * 0.62, ty - (ty - y0) * 0.6); g.lineTo(cx + tw * 0.5, ty - (ty - y0) * 0.52); g.lineTo(cx + tw * 0.2, ty - (ty - y0) * 0.36 - r() * 0.1);
      g.lineTo(cx - tw * 0.15, ty - (ty - y0) * 0.4); g.lineTo(cx - tw * 0.5, ty - (ty - y0) * 0.55); g.lineTo(cx - tw * 0.62, ty - (ty - y0) * 0.6); g.closePath(); g.fill();
    }
  }, SNOW, { lip: 0.6 });
  P.innerShade('#4a5866', { alpha: 0.18, blurPx: 8 });
};
const paintSnowRock = (P) => {
  swapPaint({ stone: '#9ea3a6', moss: SNOW }, paintRock)(P);
  const { box } = P;
  P.layer((g) => { g.beginPath(); g.moveTo(box.x0, box.y1 - box.h * 0.2); for (let i = 0; i <= 8; i++) g.lineTo(box.x0 + box.w * i / 8, box.y1 - box.h * (0.12 + 0.1 * Math.sin(i * 1.9))); g.lineTo(box.x1, box.y1 + 1); g.lineTo(box.x0, box.y1 + 1); g.closePath(); g.fill(); }, SNOW, { lip: 0.7 });
};
// a giant toadstool of the mushroom wood: a thick pale stem, a domed cap with spots and gills under the rim
const shroomPiece = (cap, spots, w, h) => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#efe6d0'); D.poly(g, [[-w * 0.12, 0], [w * 0.12, 0], [w * 0.09, h * 0.62], [-w * 0.09, h * 0.62]]); D.ell(g, 0, h * 0.06, w * 0.17, h * 0.06);
  g.fillStyle = ink('#d8c9a6'); D.ell(g, 0, h * 0.6, w * 0.42, h * 0.07);
  g.fillStyle = ink(cap); D.poly(g, [...Array.from({ length: 17 }, (_, i) => { const a = Math.PI * i / 16; return [-Math.cos(a) * w * 0.5, h * 0.6 + Math.sin(a) * h * 0.4]; })]);
  g.fillStyle = ink(shade(cap, -0.2), 'print'); D.rect(g, -w * 0.47, h * 0.6, w * 0.94, h * 0.04, h * 0.02);
  if (spots) { g.fillStyle = ink(spots, 'print'); for (const [sx, sy, sr] of [[-0.26, 0.78, 0.07], [0.05, 0.9, 0.09], [0.28, 0.74, 0.06], [-0.08, 0.7, 0.05], [0.18, 0.88, 0.04], [-0.32, 0.66, 0.04]]) D.ell(g, sx * w, sy * h, sr * w, sr * w * 0.8); }
  g.fillStyle = ink('#c9b48a', 'print'); for (let i = 0; i < 9; i++) D.rect(g, -w * 0.36 + i * w * 0.09, h * 0.565, w * 0.012, h * 0.05, 0.01);
}, { w: w + 0.3, h: h + 0.2, name: 'shroom' });
// a dead marsh tree: a grey trunk and bare forks
const snagPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#7d7468'); D.poly(g, [[-0.5, 0], [0.5, 0], [0.24, 2.6], [0.62, 4.2], [0.5, 4.3], [0.12, 3.2], [-0.05, 5.4], [-0.2, 5.4], [-0.16, 3.4], [-0.8, 4.6], [-0.92, 4.5], [-0.3, 2.8], [-0.26, 1.2], [-0.9, 2.4], [-1.0, 2.3], [-0.34, 0.9]]);
  g.fillStyle = ink('#9a9184', 'print'); for (let i = 0; i < 5; i++) D.rect(g, -0.12 + (i % 2) * 0.1, 0.3 + i * 0.5, 0.04, 0.4, 0.02);
  g.fillStyle = ink('#7f8f4a'); D.ell(g, -0.1, 0.25, 0.7, 0.22);
}, { w: 2.4, h: 5.8, name: 'snag' });
Object.assign(K, {
  // the farm: haystacks, a scarecrow, sheaves of wheat, sacks
  haystack: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#c99a46'); D.poly(g, [[-1.7, 0], [1.7, 0], [1.5, 1.2], [0.9, 2.1], [0, 2.45], [-0.9, 2.1], [-1.5, 1.2]]);
    g.fillStyle = ink('#e0b65c'); D.poly(g, [[-1.3, 0.3], [1.2, 0.3], [1.1, 1.2], [0.6, 1.9], [-0.3, 2.1], [-1.0, 1.7], [-1.25, 1.0]]);
    g.fillStyle = ink('#a8742e', 'print'); for (let i = 0; i < 18; i++) { const x = -1.3 + (i % 9) * 0.32, y = 0.3 + Math.floor(i / 9) * 0.8; D.rect(g, x, y, 0.03, 0.5, 0.01); }
    g.fillStyle = ink('#8a5a2a'); D.rect(g, -1.6, 0.7, 3.2, 0.1, 0.04);
  }, { w: 3.8, h: 2.7, name: 'haystack' }),
  scarecrow: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#8a5f36'); D.rect(g, -0.08, 0, 0.16, 3.0, 0.04); D.rect(g, -1.3, 2.1, 2.6, 0.14, 0.05);
    g.fillStyle = ink('#5a7a9a'); D.poly(g, [[-0.6, 1.2], [0.6, 1.2], [0.75, 2.3], [-0.75, 2.3]]); D.poly(g, [[-1.25, 2.0], [-0.5, 2.0], [-0.5, 2.35], [-1.25, 2.3]]); D.poly(g, [[1.25, 2.0], [0.5, 2.0], [0.5, 2.35], [1.25, 2.3]]);
    g.fillStyle = ink('#e0b65c'); for (const x of [-1.2, 1.2]) D.poly(g, [[x, 2.0], [x + Math.sign(x) * 0.36, 1.8], [x + Math.sign(x) * 0.36, 2.45]]); D.poly(g, [[-0.4, 1.2], [0.4, 1.2], [0, 0.9]]);
    g.fillStyle = ink('#efe1b8'); D.ell(g, 0, 2.65, 0.34, 0.34);
    g.fillStyle = ink('#c9962a'); D.ell(g, 0, 2.92, 0.7, 0.12); D.ell(g, 0, 3.08, 0.36, 0.2);
    g.fillStyle = ink('#bf5236', 'print'); D.rect(g, -0.36, 2.9, 0.72, 0.06, 0.02); D.rect(g, -0.3, 1.6, 0.25, 0.25, 0.03);
    g.fillStyle = ink('#2a1608', 'print'); D.ell(g, -0.12, 2.7, 0.04, 0.04); D.ell(g, 0.12, 2.7, 0.04, 0.04); D.rect(g, -0.12, 2.52, 0.24, 0.03, 0.01);
  }, { w: 3.6, h: 3.5, name: 'scarecrow' }),
  wheat: () => { const st = Array.from({ length: 9 }, (_, i) => [-1.2 + i * 0.3 + (rnd() - 0.5) * 0.08, 1.5 + rnd() * 0.5, (rnd() - 0.5) * 0.3]); return P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#b89a48'); D.rect(g, -1.3, 0, 2.6, 0.25, 0.1);
    for (let i = 0; i < st.length; i++) { const [x, h, l] = st[i]; g.fillStyle = ink('#c8a650'); D.poly(g, [[x - 0.05, 0], [x + 0.05, 0], [x + l + 0.03, h], [x + l - 0.03, h]]); g.fillStyle = ink(i % 3 ? '#e3c068' : '#d4ad52'); D.ell(g, x + l, h + 0.25, 0.1, 0.3); }
  }, { w: 3.2, h: 2.9, name: 'wheat' }); },
  sacks: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#c9b48a'); D.rect(g, -1.1, 0, 1.1, 1.3, 0.35); g.fillStyle = ink('#bba57a'); D.rect(g, 0.0, 0, 1.0, 1.1, 0.32);
    g.fillStyle = ink('#8a6a3a'); D.rect(g, -0.75, 1.2, 0.4, 0.14, 0.06); D.rect(g, 0.3, 1.0, 0.4, 0.14, 0.06);
    g.fillStyle = ink('#e3c068', 'print'); D.ell(g, -0.55, 1.36, 0.16, 0.06);
  }, { w: 2.4, h: 1.6, name: 'sacks' }),
  // the lake: a jetty's posts and a moored boat are printed / cards; ducks float
  willowLake: () => [crownTree(rnd, { w: between(6.4, 7.2), h: between(7.2, 8), lobes: 9, depth: 0.16 }), paintCrown({ leaf: '#7f9a5e', tones: ['#a9bb72', '#5c7444', '#cfc47a'], leaves: 30 })],
  // the marsh: cattails in water, a lily, a hummock
  hummock: () => [mound(between(3, 4), between(1.2, 1.6), 6, 0.3), (P) => { const { box, r } = P; P.gradient('#8a9a5a', '#5e6e3a', 0.6); P.felt(0.8); P.layer((g) => { for (let i = 0; i < 12; i++) P2.fillLeaf(g, box.x0 + box.w * (0.1 + r() * 0.8), box.y0 + box.h * (0.3 + r() * 0.5), box.h * 0.5, Math.PI / 2 + (r() - 0.5) * 1.2, 0.25); }, '#a9b06a', { lip: 0.5 }); P.innerShade('#2e3818', { alpha: 0.3, blurPx: 6 }); }],
  // the snow: a drift, an icicled rock comes from paintSnowRock
  drift: () => [mound(between(3.6, 5), between(1.2, 1.8), 4, 0.15), (P) => { const { box } = P; P.gradient('#ffffff', SNOW_SHADE, 0.5); P.felt(0.5); P.layer((g) => { g.beginPath(); g.ellipse(box.x0 + box.w * 0.6, box.y0 + box.h * 0.5, box.w * 0.25, box.h * 0.2, 0, 0, 7); g.fill(); }, '#e2e8ec', { lip: 0.5 }); P.innerShade('#8a98a8', { alpha: 0.25, blurPx: 8 }); }],
});
const SHROOMS = [['#c0392b', '#f6efe0'], ['#b8864a', '#efe0bc'], ['#8e5a8e', '#f0e2f0'], ['#d07a2e', null]];

// ---- the farm's folk: a farmer, rabbits, hens, eggs, a carrot ---------------------------------------------------------
// the carrot farmer: a round fellow in blue dungarees, a straw hat, a carrot in hand, facing right
const farmerPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#3a2a1a'); for (const x of [-0.3, 0.34]) curve(g, [[x - 0.2, 0, 1], [x - 0.2, 0.2], [x + 0.06, 0.24], [x + 0.26, 0.12], [x + 0.28, 0, 1]]);
  g.fillStyle = ink('#3e5f8a'); for (const x of [-0.29, 0.3]) curve(g, [[x - 0.24, 0.16, 1], [x + 0.2, 0.16, 1], [x + 0.23, 0.7], [x + 0.24, 1.3], [x - 0.26, 1.3], [x - 0.25, 0.7]]);
  g.fillStyle = ink('#c85a3a'); curve(g, [[-0.6, 1.2], [-0.76, 1.72], [-0.6, 2.2], [-0.2, 2.44], [0.32, 2.42], [0.62, 2.14], [0.7, 1.7], [0.58, 1.2]]);
  g.fillStyle = ink('#3e5f8a'); curve(g, [[-0.6, 1.0, 1], [0.62, 1.0, 1], [0.6, 1.5], [0.46, 1.98, 1], [-0.42, 1.98, 1], [-0.56, 1.5]]); D.poly(g, [[-0.42, 1.9], [-0.28, 1.9], [-0.2, 2.42], [-0.32, 2.4]]); D.poly(g, [[0.3, 1.9], [0.44, 1.9], [0.38, 2.4], [0.26, 2.42]]);
  g.fillStyle = ink('#e9c39b'); D.rect(g, -0.06, 2.3, 0.28, 0.24, 0.06); curve(g, [[-0.24, 2.7], [-0.16, 2.98], [0.4, 2.98], [0.44, 2.76], [0.56, 2.66], [0.46, 2.58], [0.36, 2.38], [0.08, 2.32], [-0.16, 2.44]]); D.ell(g, -0.14, 2.68, 0.09, 0.11);
  g.fillStyle = ink('#8a5a3a'); curve(g, [[-0.3, 2.94], [-0.12, 2.94], [-0.18, 2.78], [-0.26, 2.7], [-0.32, 2.78]]); curve(g, [[0.16, 2.54, 1], [0.32, 2.62], [0.5, 2.58], [0.56, 2.46, 1], [0.38, 2.5], [0.26, 2.46]]);
  g.fillStyle = ink('#e0b65c'); curve(g, [[-0.86, 2.94, 1], [-0.4, 3.08], [0.5, 3.08], [1.0, 2.96, 1], [0.5, 2.86], [-0.4, 2.86]]); curve(g, [[-0.36, 3.0, 1], [-0.3, 3.34], [-0.1, 3.44], [0.06, 3.36], [0.24, 3.44], [0.42, 3.32], [0.46, 3.0, 1]]);
  g.fillStyle = ink('#c85a3a'); P2.fillLimb(g, 0.52, 2.06, 0.9, 1.8, 0.86, 1.34, 0.32, 0.22);
  g.fillStyle = ink('#e3762a'); curve(g, [[0.8, 1.22], [1.0, 1.24], [1.14, 0.9], [1.24, 0.54, 1], [0.94, 0.86]]);
  g.fillStyle = ink('#6a9a3e'); for (const [a, L] of [[2.05, 0.42], [1.65, 0.46], [1.25, 0.36]]) P2.fillLeaf(g, 0.9, 1.28, L, a, 0.26);
  g.fillStyle = ink('#e9c39b'); D.ell(g, 0.89, 1.26, 0.14, 0.12);
  g.fillStyle = ink('#f3e7cb', 'print'); D.ell(g, -0.33, 1.9, 0.055, 0.055); D.ell(g, 0.36, 1.9, 0.055, 0.055);
  g.fillStyle = ink('#34527a', 'print'); D.rect(g, -0.24, 1.42, 0.54, 0.36, 0.05); g.fillStyle = ink('#e0c89a', 'print'); D.rect(g, -0.2, 1.72, 0.46, 0.025, 0.01);
  beastEye(g, ink, 0.3, 2.76, 0.042); g.fillStyle = ink('#6e4630', 'print'); P2.fillLimb(g, 0.2, 2.85, 0.3, 2.9, 0.4, 2.85, 0.03, 0.02);
  g.fillStyle = ink('#d98a78', 'print'); D.ell(g, 0.2, 2.64, 0.08, 0.055);
  g.fillStyle = ink('#bf5236', 'print'); D.poly(g, [[-0.35, 3.04], [0.46, 3.04], [0.45, 3.13], [-0.34, 3.13]]);
}, { w: 2.8, h: 3.6, name: 'farmer' });
// a brown hare-ish rabbit sitting up, facing right: long ears, a cotton tail
const rabbitPiece = (fur = '#a07a56', dark = '#6e4e34') => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#f3ece0'); D.ell(g, -0.72, 0.5, 0.18, 0.17);
  g.fillStyle = ink(dark); curve(g, [[0.36, 1.2], [0.42, 1.68], [0.56, 1.96], [0.66, 1.64], [0.6, 1.18]]); curve(g, [[0.2, 0.5], [0.44, 0.5], [0.46, 0.14], [0.6, 0.08], [0.58, 0, 1], [0.24, 0, 1]]);
  g.fillStyle = ink(fur); curve(g, [[-0.7, 0.4], [-0.56, 0.84], [-0.14, 1.06], [0.24, 1.08], [0.44, 0.86], [0.36, 0.42], [0.1, 0.16], [-0.44, 0.1]]);
  g.fillStyle = ink('#f3ece0'); curve(g, [[0.2, 0.86], [0.46, 0.78], [0.44, 0.44], [0.24, 0.22], [0.08, 0.42], [0.1, 0.68]]);
  g.fillStyle = ink(shade(fur, -0.06)); curve(g, [[-0.62, 0.3], [-0.46, 0.66], [-0.1, 0.62], [0.06, 0.28], [0.24, 0.12], [0.22, 0, 1], [-0.44, 0, 1]]);
  g.fillStyle = ink(fur); curve(g, [[0.22, 0.66], [0.4, 0.66], [0.38, 0.2], [0.5, 0.1], [0.48, 0.02, 1], [0.2, 0.02, 1], [0.22, 0.3]]);
  g.fillStyle = ink(fur); curve(g, [[0.1, 1.0], [0.18, 1.24], [0.44, 1.32], [0.68, 1.18], [0.78, 0.98], [0.64, 0.8], [0.36, 0.74], [0.16, 0.82]]);
  g.fillStyle = ink(fur); curve(g, [[0.16, 1.16], [0.0, 1.62], [0.06, 2.02], [0.28, 1.78], [0.38, 1.24]]);
  g.fillStyle = ink('#e8b4a8', 'print'); curve(g, [[0.2, 1.28], [0.08, 1.62], [0.1, 1.88], [0.22, 1.7], [0.29, 1.3]]);
  g.fillStyle = ink('#f3ece0', 'print'); D.ell(g, 0.64, 0.92, 0.12, 0.09); beastEye(g, ink, 0.5, 1.08, 0.055);
  g.fillStyle = ink('#c2706a', 'print'); D.ell(g, 0.76, 1.0, 0.035, 0.028); g.fillStyle = ink(dark, 'print'); furMarks(g, [[-0.36, 0.86], [-0.1, 0.92], [-0.42, 0.42], [-0.2, 0.44]], 0.14);
}, { w: 1.8, h: 2.2, name: 'rabbit' });
// a hen facing right: a plump white body, a red comb and wattle, a fan of tail feathers, yellow legs
const henPiece = (body = '#f4efe4', wing = '#ddd2bd') => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#d9a032'); for (const x of [-0.2, 0.2]) { D.rect(g, x, 0, 0.09, 0.45, 0.03); D.poly(g, [[x - 0.05, 0], [x + 0.21, 0], [x + 0.09, 0.09], [x, 0.09]]); }
  g.fillStyle = ink('#c8362a'); D.ell(g, 0.36, 1.42, 0.08, 0.09); D.ell(g, 0.48, 1.46, 0.08, 0.1); D.ell(g, 0.59, 1.39, 0.07, 0.08);
  g.fillStyle = ink(shade(wing, -0.1)); for (const [a, L] of [[2.75, 0.62], [2.45, 0.7], [2.15, 0.62]]) P2.fillLeaf(g, -0.46, 0.92, L, a, 0.26);
  g.fillStyle = ink(body); curve(g, [[-0.72, 1.06], [-0.4, 1.02], [0.0, 0.98], [0.24, 1.16], [0.32, 1.4], [0.54, 1.42], [0.68, 1.2], [0.62, 0.92], [0.5, 0.6], [0.16, 0.38], [-0.24, 0.38], [-0.58, 0.62]]);
  g.fillStyle = ink(wing); curve(g, [[0.2, 0.86], [-0.1, 0.96], [-0.44, 0.86], [-0.66, 0.68, 1], [-0.4, 0.62], [-0.3, 0.52, 1], [0.0, 0.54], [0.2, 0.66]]);
  g.fillStyle = ink('#c8362a'); D.ell(g, 0.62, 0.98, 0.07, 0.1);
  g.fillStyle = ink('#e3a32e'); curve(g, [[0.6, 1.24], [0.74, 1.2], [0.88, 1.1, 1], [0.72, 1.08], [0.6, 1.08]]);
  beastEye(g, ink, 0.52, 1.24, 0.045); g.fillStyle = ink('#e8a8a0', 'print'); D.ell(g, 0.5, 1.12, 0.06, 0.035);
  g.fillStyle = ink(shade(wing, -0.18), 'print'); furMarks(g, [[0.04, 0.82], [-0.16, 0.86], [-0.06, 0.68], [-0.28, 0.72]], 0.17); g.fillStyle = ink(shade(body, -0.12), 'print'); furMarks(g, [[0.34, 0.86], [0.46, 0.76], [0.36, 0.62]], 0.12, 4.4);
}, { w: 2.0, h: 1.7, name: 'hen' });
const eggPiece = () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#f6ead2'); D.ell(g, 0, 0.3, 0.22, 0.3); g.fillStyle = ink('#fffaf0', 'print'); D.ell(g, -0.07, 0.4, 0.05, 0.08); g.fillStyle = ink('#d9c29a', 'print'); D.ell(g, 0.06, 0.18, 0.03, 0.03); }, { w: 0.6, h: 0.7, name: 'egg' });
// a carrot still in the ground: feathery tops and an orange shoulder; and the pulled carrot that flies to her bag
const sproutPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#e3762a'); D.ell(g, 0, 0.16, 0.24, 0.14);
  g.fillStyle = ink('#5e8a3a'); for (const [a, l] of [[-0.5, 0.9], [-0.2, 1.1], [0.15, 1.05], [0.45, 0.85]]) D.poly(g, [[-0.04, 0.1], [0.04, 0.1], [Math.sin(a) * l + 0.04, Math.cos(a) * l], [Math.sin(a) * l - 0.04, Math.cos(a) * l]]);
  g.fillStyle = ink('#7aa64a'); for (const [a, l] of [[-0.5, 0.9], [-0.2, 1.1], [0.15, 1.05], [0.45, 0.85]]) { const x = Math.sin(a) * l, y = Math.cos(a) * l; D.ell(g, x, y - 0.1, 0.16, 0.13); D.ell(g, x * 0.7, y * 0.7 - 0.05, 0.13, 0.1); }
}, { w: 1.5, h: 1.45, name: 'sprout' });
const carrotPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#6a9a3e'); D.poly(g, [[-0.08, 0.95], [0.08, 0.95], [0.26, 1.35], [0.02, 1.08], [-0.24, 1.32]]);
  g.fillStyle = ink('#e3762a'); D.poly(g, [[-0.2, 1.0], [0.2, 1.0], [0.04, 0.0], [-0.02, 0.0]]); D.ell(g, 0, 0.98, 0.2, 0.08);
  g.fillStyle = ink('#b9531a', 'print'); for (let i = 0; i < 4; i++) D.rect(g, -0.1 + (i % 2) * 0.06, 0.25 + i * 0.18, 0.1, 0.025, 0.01);
}, { w: 0.7, h: 1.45, name: 'carrot' });
const grainPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#c9b48a'); D.rect(g, -0.4, 0, 0.8, 0.8, 0.22); g.fillStyle = ink('#8a6a3a'); D.rect(g, -0.22, 0.72, 0.44, 0.12, 0.05);
  g.fillStyle = ink('#e3c068', 'print'); D.ell(g, 0, 0.86, 0.18, 0.06);
}, { w: 1.0, h: 1.0, name: 'grain' });

// ---- the giant's hollow: the cave cliff and its crags, crystals, a stone spire, the giant's pot; the ranger's camp ----
// Every drawing is fixed: what varies (slabs, moss, roots) is drawn from a seeded list made before the drawing.
const GC = { skin: '#d1a17c', skinDark: '#a8785a', hair: '#5a3a28', beard: '#9a7f66', beardLight: '#bba387', tunic: '#7d7a48', tunicDark: '#5d5a34',
  trousers: '#6a5040', rope: '#c9a65e', patchA: '#a8603a', patchB: '#5b78b0', cap: '#b8503a' };
const cliffBits = (() => {
  const r = P2.rng(4417), slabs = [], moss = [], roots = [], cracks = [];
  for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) {
    const x = -17 + i * 4 + (row % 2) * 2 + (r() - 0.5) * 1.2, y = 0.6 + row * 2.6 + (r() - 0.5) * 0.6, w = 2.6 + r() * 1.6, h = 1.6 + r() * 0.9;
    if (Math.abs(x) < 7.4 && y < 9.6) continue;                         // not over the mouth
    slabs.push([x, y, w, h, r() < 0.5 ? 0.06 : -0.04, (r() - 0.5) * 0.3]);
  }
  for (let i = 0; i < 26; i++) moss.push([-16.4 + i * 1.31 + (r() - 0.5) * 0.6, r() * 0.5, 0.7 + r() * 0.6, 0.28 + r() * 0.2]);
  for (let i = 0; i < 7; i++) roots.push([-4.2 + i * 1.35 + (r() - 0.5) * 0.4, 1.2 + r() * 1.6, (r() - 0.5) * 0.5]);
  for (let i = 0; i < 9; i++) cracks.push([(r() < 0.5 ? -1 : 1) * (8 + r() * 9), 1 + r() * 8, 1.2 + r() * 1.6, (r() - 0.5) * 1.2]);
  return { slabs, moss, roots, cracks };
})();
const CLIFF_TOP = [[-18, 0], [-18, 6.5], [-16.5, 8.2], [-14.6, 8.0], [-13, 10.2], [-10.8, 10.6], [-9.2, 12.2], [-6.8, 12.6], [-4.5, 11.9], [-2.2, 12.9], [0.6, 12.7], [2.8, 12.0], [5.0, 12.8], [7.6, 12.4], [9.4, 11.2], [11.6, 11.6], [13.4, 9.6], [15.4, 9.3], [16.8, 7.4], [18, 6.2], [18, 0]];
const MOUTH = [[-6.4, 0], [-6.2, 3.5], [-5.3, 6.4], [-3.6, 8.4], [-1.4, 9.4], [1.2, 9.4], [3.4, 8.5], [5.1, 6.6], [6.1, 3.8], [6.4, 0]];
const scalePts = (pts, k, dy = 0) => pts.map(([x, y]) => [x * k, y * k + dy]);
const topAt = (x) => { for (let i = 1; i < CLIFF_TOP.length; i++) { const [x0, y0] = CLIFF_TOP[i - 1], [x1, y1] = CLIFF_TOP[i]; if (x >= Math.min(x0, x1) && x <= Math.max(x0, x1) && x1 !== x0) return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return 8; };
Object.assign(K, {
  cliff: () => P2.drawnPiece((g, ink) => {
    const { slabs, moss, roots, cracks } = cliffBits;
    g.fillStyle = ink(shade(C.stone, -0.2)); D.poly(g, CLIFF_TOP);
    for (const [x, y, w, h, t, sk] of slabs) { if (Math.abs(x) + w / 2 > 17.4 || y + h > Math.min(topAt(x - w / 2), topAt(x + w / 2)) - 0.4) continue; g.fillStyle = ink(shade(C.stone, t)); D.poly(g, [[x - w / 2, y], [x + w / 2, y + sk], [x + w / 2 - 0.3, y + h], [x - w / 2 + 0.2, y + h + sk]]); }
    g.fillStyle = ink(C.moss); for (const [x, dy, rx, ry] of moss) D.ell(g, x, topAt(x) - 0.35 - dy, rx, ry);
    g.fillStyle = ink(shade(C.stone, 0.1)); for (let i = 0; i <= 12; i++) { const [x, y] = MOUTH[Math.min(MOUTH.length - 1, Math.round(i / 12 * (MOUTH.length - 1)))]; D.ell(g, x * 1.08, Math.max(0.7, y * 1.05 + 0.15), 0.9, 0.62); }
    g.fillStyle = ink('#3a2c22'); D.poly(g, MOUTH);
    g.fillStyle = ink('#1f1610'); D.poly(g, scalePts(MOUTH, 0.84));
    g.fillStyle = ink(shade(C.stone, -0.06)); for (let i = 0; i < 6; i++) { const x = -3.2 + i * 1.3; D.poly(g, [[x - 0.32, 9.2 - Math.abs(x) * 0.3], [x + 0.32, 9.2 - Math.abs(x) * 0.3], [x, 8.0 - Math.abs(x) * 0.3 - (i % 2) * 0.5]]); }
    g.fillStyle = ink('#b9a6d6'); D.poly(g, [[-7.9, 0], [-7.4, 1.6], [-7.0, 0]]); D.poly(g, [[-7.1, 0], [-6.7, 2.2], [-6.4, 0]]); D.poly(g, [[6.6, 0], [7.0, 1.9], [7.4, 0]]);
    g.fillStyle = ink('#d9e4ea', 'print'); D.poly(g, [[-6.9, 0.2], [-6.7, 1.9], [-6.6, 0.2]]); D.poly(g, [[6.9, 0.2], [7.0, 1.6], [7.1, 0.2]]);
    g.fillStyle = ink('#5a4632', 'print'); for (const [x, len, bend] of roots) D.poly(g, [[x - 0.05, 9.4 - Math.abs(x) * 0.3], [x + 0.05, 9.4 - Math.abs(x) * 0.3], [x + bend + 0.03, 9.4 - Math.abs(x) * 0.3 - len], [x + bend - 0.03, 9.4 - Math.abs(x) * 0.3 - len]]);
    g.fillStyle = ink(shade(C.stone, -0.42), 'print'); for (const [x, y, len, a] of cracks) D.poly(g, [[x, y], [x + Math.cos(a) * len * 0.5 + 0.06, y + Math.sin(a) * len * 0.5 - 0.3], [x + Math.cos(a) * len + 0.04, y + Math.sin(a) * len], [x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.5 - 0.24]]);
  }, { w: 37, h: 13.6, name: 'cliff' }),
  // a crag: the hollow's side walls are stepped crags facing the page, darker as they go back
  crag: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(shade(C.stone, -0.14)); D.poly(g, [[-5, 0], [-4.9, 3.8], [-4.0, 5.6], [-2.6, 6.2], [-1.4, 7.6], [0.4, 7.4], [1.6, 6.2], [3.0, 6.0], [4.1, 4.4], [4.9, 2.4], [5, 0]]);
    g.fillStyle = ink(shade(C.stone, 0.04)); D.poly(g, [[-4.6, 0.2], [-4.4, 3.4], [-3.4, 4.9], [-1.9, 5.1], [-0.6, 3.6], [-0.9, 0.2]]); D.poly(g, [[0.4, 0.2], [0.6, 3.6], [1.9, 4.9], [3.6, 4.0], [4.4, 2.2], [4.5, 0.2]]);
    g.fillStyle = ink(shade(C.stone, 0.12)); D.poly(g, [[-2.8, 4.9], [-1.5, 6.6], [0.2, 6.6], [0.7, 5.5], [-0.8, 4.2]]);
    g.fillStyle = ink(C.moss); for (const [x, y, rx] of [[-3.8, 5.5, 0.8], [-2.1, 6.2, 0.7], [-0.6, 7.3, 0.9], [1.2, 6.4, 0.6], [2.8, 6.0, 0.7], [4.2, 4.5, 0.5]]) D.ell(g, x, y, rx, 0.32);
    g.fillStyle = ink(shade(C.stone, -0.4), 'print'); D.rect(g, -2.6, 1.2, 1.6, 0.06, 0.02); D.rect(g, 1.4, 2.6, 1.9, 0.06, 0.02); D.rect(g, -0.4, 4.4, 0.06, 1.3, 0.02); D.rect(g, 2.6, 0.8, 0.06, 1.0, 0.02);
  }, { w: 10.2, h: 7.9, name: 'crag' }),
  crystal: () => P2.drawnPiece((g, ink) => {
    for (const [x, h, w, lean, col] of [[-0.7, 1.4, 0.5, -0.3, '#a995c9'], [0.6, 1.6, 0.5, 0.35, '#8fb8c0'], [0, 2.3, 0.62, 0.05, '#b9a6d6'], [-0.25, 1.0, 0.42, -0.5, '#c9d8e2'], [0.35, 1.1, 0.4, 0.5, '#b9a6d6']]) {
      g.fillStyle = ink(col); D.poly(g, [[x - w / 2, 0], [x + w / 2, 0], [x + w / 2 + lean * 0.6, h * 0.8], [x + lean, h], [x - w / 2 + lean * 0.6, h * 0.8]]);
      g.fillStyle = ink(shade(col, -0.18), 'print'); D.poly(g, [[x, 0], [x + w / 2, 0], [x + w / 2 + lean * 0.6, h * 0.8], [x + lean, h]]);
      g.fillStyle = ink('#f4f0fa', 'print'); D.poly(g, [[x - w * 0.3, 0.2], [x - w * 0.18, 0.2], [x - w * 0.12 + lean * 0.5, h * 0.7], [x - w * 0.24 + lean * 0.5, h * 0.66]]);
    }
    g.fillStyle = ink(shade(C.stone, -0.1)); D.ell(g, 0, 0.22, 1.1, 0.2);
  }, { w: 3.0, h: 2.8, name: 'crystal' }),
  spire: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(shade(C.stone, -0.08)); D.poly(g, [[-0.8, 0], [-0.6, 1.4], [-0.4, 2.6], [-0.12, 3.9], [0.1, 4.0], [0.36, 2.8], [0.6, 1.5], [0.8, 0]]);
    g.fillStyle = ink(shade(C.stone, 0.1)); D.poly(g, [[-0.62, 0.1], [-0.45, 1.4], [-0.25, 2.6], [-0.05, 3.7], [-0.05, 0.1]]);
    g.fillStyle = ink(shade(C.stone, -0.35), 'print'); for (let i = 0; i < 5; i++) D.rect(g, -0.5 + i * 0.06, 0.5 + i * 0.7, 0.5 - i * 0.07, 0.05, 0.02);
  }, { w: 1.8, h: 4.2, name: 'spire' }),
  // the giant's soup pot on its hearth stones, a wooden spoon as long as she is tall
  pot: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(C.stone); for (const x of [-1.7, -0.6, 0.6, 1.7]) D.ell(g, x, 0.38, 0.6, 0.34);
    g.fillStyle = ink('#c49a66'); D.poly(g, [[0.9, 2.2], [1.1, 2.2], [2.1, 4.1], [1.86, 4.2]]); D.ell(g, 2.1, 4.2, 0.3, 0.2, 0.5);
    g.fillStyle = ink('#3e3a38'); D.ell(g, 0, 1.55, 2.1, 1.25); D.rect(g, -2.0, 1.5, 4.0, 0.9, 0.1);
    g.fillStyle = ink('#55504c'); D.ell(g, 0, 2.42, 2.2, 0.3);
    g.fillStyle = ink('#8a7a4a'); D.ell(g, 0, 2.42, 1.85, 0.18);
    g.fillStyle = ink('#6f6964', 'print'); D.ell(g, -1.1, 1.5, 0.4, 0.7); for (const x of [-2.2, 2.2]) D.ell(g, x, 2.0, 0.18, 0.28);
  }, { w: 5.6, h: 4.9, name: 'pot' }),
  tent: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#8a5f36'); D.rect(g, -0.06, 0, 0.12, 3.0, 0.03);
    g.fillStyle = ink('#d8c49a'); D.poly(g, [[-2.1, 0], [0, 2.85], [2.1, 0]]);
    g.fillStyle = ink('#b89a68'); D.poly(g, [[-2.1, 0], [-1.4, 0.95], [1.4, 0.95], [2.1, 0]]);
    g.fillStyle = ink('#4a3a2a'); D.poly(g, [[-0.62, 0], [0, 1.9], [0.62, 0]]);
    g.fillStyle = ink('#c9b080'); D.poly(g, [[0, 1.9], [0.62, 0], [0.98, 0], [0.12, 1.92]]);
    g.fillStyle = ink('#a8603a', 'print'); for (const x of [-1.4, 1.2]) D.rect(g, x, 0.4, 0.3, 0.06, 0.02);
    g.fillStyle = ink('#c9a65e', 'print'); D.poly(g, [[-0.02, 2.8], [0.04, 2.8], [-2.0, 0.04], [-2.08, 0.04]]);
  }, { w: 4.4, h: 3.1, name: 'tent' }),
  campfire: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(C.stone); for (const x of [-0.7, -0.25, 0.25, 0.7]) D.ell(g, x, 0.14, 0.24, 0.15);
    g.fillStyle = ink('#6b4329'); D.poly(g, [[-0.8, 0.1], [-0.65, 0.0], [0.7, 0.5], [0.6, 0.62]]); D.poly(g, [[0.8, 0.1], [0.65, 0.0], [-0.7, 0.5], [-0.6, 0.62]]);
    g.fillStyle = ink('#e3883a'); D.poly(g, [[-0.45, 0.35], [-0.3, 0.9], [-0.1, 0.7], [0.0, 1.3], [0.15, 0.75], [0.32, 1.0], [0.45, 0.35]]);
    g.fillStyle = ink('#e9c34a'); D.poly(g, [[-0.22, 0.38], [-0.08, 0.8], [0.04, 0.62], [0.14, 0.92], [0.24, 0.38]]);
  }, { w: 2.0, h: 1.6, name: 'campfire' }),
  zee: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#f3e7cb'); D.poly(g, [[-0.4, 1], [0.4, 1], [0.4, 0.82], [-0.12, 0.18], [0.4, 0.18], [0.4, 0], [-0.4, 0], [-0.4, 0.18], [0.12, 0.82], [-0.4, 0.82]]);
  }, { w: 0.95, h: 1.05, name: 'zee' }),
  star: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#e9c34a'); D.poly(g, Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.17 : 0.42; return [Math.cos(a) * r, 0.42 + Math.sin(a) * r]; }));
  }, { w: 0.9, h: 0.9, name: 'star' }),
});
// the cave bat: a soot-violet bat facing right, wings spread, round ears, yellow eyes
const batPiece = () => P2.drawnPiece((g, ink) => {
  const wing = (s) => [[0, 0.72], [s * 0.1, 1.1], [s * 0.42, 1.34], [s * 0.78, 1.6, 1], [s * 1.2, 1.5], [s * 1.54, 1.08, 1], [s * 1.28, 1.08], [s * 1.12, 0.78, 1], [s * 0.88, 0.92], [s * 0.68, 0.62, 1], [s * 0.42, 0.78]];
  g.fillStyle = ink('#6a5670'); curve(g, wing(-1)); curve(g, wing(1));
  g.fillStyle = ink('#3a2c3e', 'print'); for (const s of [-1, 1]) for (const [x, y] of [[1.5, 1.1], [1.12, 0.8], [0.68, 0.66]]) P2.fillLimb(g, s * 0.78, 1.55, s * (0.78 + x) / 2, (1.62 + y) / 2, s * x, y, 0.045, 0.02);
  g.fillStyle = ink('#3e2f42'); D.rect(g, -0.14, 0.26, 0.07, 0.24, 0.03); D.rect(g, 0.08, 0.26, 0.07, 0.24, 0.03);
  g.fillStyle = ink('#4a3a4e'); curve(g, [[-0.36, 0.84], [-0.2, 1.14], [0.2, 1.14], [0.36, 0.84], [0.22, 0.48], [0, 0.38], [-0.22, 0.48]]);
  g.fillStyle = ink('#4a3a4e'); curve(g, [[-0.26, 1.2], [-0.34, 1.48], [-0.28, 1.68, 1], [-0.1, 1.5], [-0.02, 1.34]]); curve(g, [[0.38, 1.2], [0.46, 1.48], [0.4, 1.68, 1], [0.22, 1.5], [0.14, 1.34]]);
  g.fillStyle = ink('#57455c'); curve(g, [[-0.32, 1.14], [-0.2, 1.38], [0.06, 1.44], [0.32, 1.38], [0.44, 1.14], [0.3, 0.92], [0.06, 0.86], [-0.18, 0.92]]);
  g.fillStyle = ink('#b88a9a', 'print'); D.ell(g, -0.24, 1.48, 0.04, 0.1, 0.3); D.ell(g, 0.36, 1.48, 0.04, 0.1, -0.3); D.ell(g, 0.08, 1.1, 0.07, 0.045);
  g.fillStyle = ink('#8a7690', 'print'); D.ell(g, 0, 0.68, 0.18, 0.2);
  g.fillStyle = ink('#e9c34a', 'print'); D.ell(g, -0.1, 1.2, 0.085, 0.09); D.ell(g, 0.24, 1.2, 0.085, 0.09);
  g.fillStyle = ink('#1a1008', 'print'); D.ell(g, -0.08, 1.2, 0.04, 0.055); D.ell(g, 0.26, 1.2, 0.04, 0.055); D.rect(g, -0.04, 0.98, 0.24, 0.03, 0.015);
  g.fillStyle = ink('#fff8e6', 'print'); D.poly(g, [[-0.02, 0.99], [0.05, 0.99], [0.015, 0.89]]); D.poly(g, [[0.11, 0.99], [0.18, 0.99], [0.145, 0.89]]);
}, { w: 3.2, h: 1.75, name: 'bat' });
// the valley's ranger: a tall woman in a green cloak and a felt hat with a red feather, a horn on her hip, facing right
const rangerPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#3a2a1a'); for (const x of [-0.28, 0.28]) curve(g, [[x - 0.17, 0, 1], [x - 0.17, 0.62], [x + 0.17, 0.62], [x + 0.14, 0.24], [x + 0.28, 0.1], [x + 0.28, 0, 1]]);
  g.fillStyle = ink('#5a4a32'); for (const x of [-0.27, 0.27]) curve(g, [[x - 0.15, 0.56, 1], [x + 0.15, 0.56, 1], [x + 0.19, 1.24], [x - 0.19, 1.24]]);
  g.fillStyle = ink('#3f5a3c'); curve(g, [[-0.34, 2.56], [-0.66, 1.8], [-0.92, 0.6, 1], [-0.68, 0.5], [-0.5, 0.42, 1], [-0.3, 0.5], [-0.12, 0.42, 1], [0.04, 1.6], [0.2, 2.6]]);
  g.fillStyle = ink('#b88a5a'); curve(g, [[-0.5, 1.02, 1], [0.0, 0.96], [0.56, 1.02, 1], [0.44, 1.5], [0.5, 2.1], [0.4, 2.48], [0, 2.58], [-0.38, 2.46], [-0.46, 2.0], [-0.4, 1.5]]);
  g.fillStyle = ink('#6b4329'); curve(g, [[-0.44, 1.36], [0.02, 1.32], [0.49, 1.36], [0.47, 1.52], [0.02, 1.48], [-0.42, 1.52]]);
  g.fillStyle = ink('#e9c39b'); D.rect(g, -0.04, 2.44, 0.24, 0.2, 0.05); curve(g, [[-0.2, 2.86], [-0.12, 3.1], [0.34, 3.1], [0.37, 2.92], [0.47, 2.84], [0.38, 2.76], [0.3, 2.6], [0.08, 2.54], [-0.12, 2.64]]);
  g.fillStyle = ink('#a8542f'); curve(g, [[-0.34, 3.08], [0.08, 3.1], [0.02, 2.9], [-0.06, 2.72], [-0.12, 2.5], [-0.3, 2.56], [-0.38, 2.8]]); curve(g, [[-0.34, 2.64], [-0.12, 2.6], [-0.1, 2.36], [-0.16, 2.1], [-0.3, 1.8, 1], [-0.36, 2.1], [-0.38, 2.4]]);
  g.fillStyle = ink('#4f6e4a'); curve(g, [[-0.78, 3.12, 1], [-0.3, 3.2], [0.4, 3.2], [0.94, 3.02, 1], [0.4, 3.0], [-0.3, 2.98]]); curve(g, [[-0.36, 3.1, 1], [-0.3, 3.4], [-0.1, 3.54], [0.16, 3.46], [0.4, 3.3], [0.44, 3.1, 1]]);
  g.fillStyle = ink('#c8432f'); curve(g, [[-0.16, 3.26], [-0.4, 3.44], [-0.62, 3.84, 1], [-0.3, 3.66], [-0.06, 3.38]]);
  g.fillStyle = ink('#3f5a3c'); P2.fillLimb(g, 0.36, 2.3, 0.76, 2.0, 0.72, 1.6, 0.3, 0.2);
  g.fillStyle = ink('#f3e7cb'); D.poly(g, [[0.5, 1.2], [0.86, 1.08], [1.0, 1.44], [0.64, 1.56]]);
  g.fillStyle = ink('#e9c39b'); D.ell(g, 0.72, 1.48, 0.12, 0.11);
  beastEye(g, ink, 0.24, 2.92, 0.04); g.fillStyle = ink('#7a3a20', 'print'); P2.fillLimb(g, 0.16, 3.0, 0.24, 3.04, 0.33, 3.0, 0.025, 0.02); P2.fillLimb(g, 0.2, 2.68, 0.27, 2.65, 0.34, 2.7, 0.022, 0.02);
  g.fillStyle = ink('#d98a78', 'print'); D.ell(g, 0.15, 2.78, 0.06, 0.045);
  g.fillStyle = ink('#e8c860', 'print'); D.rect(g, -0.02, 1.35, 0.13, 0.13, 0.03); g.fillStyle = ink('#2f4a30', 'print'); D.poly(g, [[-0.35, 3.13], [0.43, 3.13], [0.42, 3.2], [-0.34, 3.2]]);
  g.fillStyle = ink('#8a6240', 'print'); P2.fillLimb(g, -0.3, 2.4, 0.1, 2.0, 0.42, 1.56, 0.07, 0.07); g.fillStyle = ink('#b05a40', 'print'); P2.fillLimb(g, 0.62, 1.26, 0.74, 1.3, 0.84, 1.2, 0.025, 0.025);
}, { w: 2.1, h: 3.9, name: 'ranger' });
// ---- the giant: a papertoy of six cards on joints (legs, body, arms, head) so he can stomp, throw, sit and nod.
// Drawn facing the page; his right foot carries the thorn that started it all.
const giantHead = (mood) => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(GC.hair); D.ell(g, 0, 2.3, 1.95, 1.55); for (const [x, y, a] of [[-1.5, 3.3, 0.5], [-0.6, 3.75, 0.1], [0.5, 3.75, -0.1], [1.4, 3.35, -0.5]]) D.ell(g, x, y, 0.5, 0.3, a);
  g.fillStyle = ink(GC.skin); D.ell(g, -1.42, 1.95, 0.32, 0.45); D.ell(g, 1.42, 1.95, 0.32, 0.45); D.ell(g, 0, 2.0, 1.32, 1.45);
  g.fillStyle = ink(GC.hair); D.poly(g, [[-1.3, 2.9], [-0.9, 3.35], [-0.3, 3.1], [0.2, 3.38], [0.75, 3.05], [1.3, 3.0], [1.1, 3.5], [0, 3.62], [-1.1, 3.5]]);
  g.fillStyle = ink(GC.beard); D.poly(g, [[-1.42, 1.75], [-1.3, 0.9], [-0.8, 0.35], [0, 0.05], [0.8, 0.35], [1.3, 0.9], [1.42, 1.75], [0.9, 1.35], [0, 1.22], [-0.9, 1.35]]);
  g.fillStyle = ink(GC.beardLight); D.ell(g, -0.44, 1.42, 0.52, 0.2, 0.22); D.ell(g, 0.44, 1.42, 0.52, 0.2, -0.22);
  g.fillStyle = ink(GC.skinDark); D.ell(g, 0, 1.75, 0.34, 0.3);
  g.fillStyle = ink('#d98a78', 'print'); D.ell(g, -0.78, 1.72, 0.24, 0.14); D.ell(g, 0.78, 1.72, 0.24, 0.14);
  g.fillStyle = ink('#2a1608', 'print');
  if (mood === 'angry') {
    D.ell(g, -0.52, 2.2, 0.11, 0.12); D.ell(g, 0.52, 2.2, 0.11, 0.12);
    g.fillStyle = ink(GC.hair); D.poly(g, [[-1.05, 2.62], [-0.18, 2.34], [-0.16, 2.48], [-1.0, 2.8]]); D.poly(g, [[1.05, 2.62], [0.18, 2.34], [0.16, 2.48], [1.0, 2.8]]);
    g.fillStyle = ink('#3a1a10', 'print'); D.ell(g, 0, 1.08, 0.36, 0.15);
    g.fillStyle = ink('#f3e7cb', 'print'); D.rect(g, -0.24, 1.1, 0.48, 0.07, 0.02);
  } else {
    D.rect(g, -0.68, 2.2, 0.32, 0.07, 0.03); D.rect(g, 0.36, 2.2, 0.32, 0.07, 0.03);
    g.fillStyle = ink(GC.hair); D.poly(g, [[-1.0, 2.5], [-0.62, 2.68], [-0.2, 2.56], [-0.2, 2.66], [-0.62, 2.8], [-1.0, 2.62]]); D.poly(g, [[1.0, 2.5], [0.62, 2.68], [0.2, 2.56], [0.2, 2.66], [0.62, 2.8], [1.0, 2.62]]);
    g.fillStyle = ink('#3a1a10', 'print'); D.poly(g, [[-0.34, 1.16], [0.34, 1.16], [0.2, 0.98], [0, 0.94], [-0.2, 0.98]]);
  }
}, { w: 4.6, h: 4.3, name: 'giant-head-' + mood });
const giantTorso = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(GC.tunic); D.ell(g, 0, 2.75, 2.65, 2.1); D.rect(g, -2.45, 0.35, 4.9, 2.6, 0.5);
  g.fillStyle = ink(GC.tunicDark); D.poly(g, [[-2.45, 0.6], [-2.45, 0.1], [-1.9, 0.38], [-1.3, 0.05], [-0.65, 0.38], [0, 0.02], [0.65, 0.38], [1.3, 0.05], [1.9, 0.38], [2.45, 0.1], [2.45, 0.6]]);
  g.fillStyle = ink(GC.skin); D.poly(g, [[-0.6, 4.8], [0.6, 4.8], [0, 3.9]]);
  g.fillStyle = ink(GC.patchA); D.rect(g, -1.7, 2.6, 0.85, 0.75, 0.06);
  g.fillStyle = ink(GC.patchB); D.rect(g, 1.0, 0.75, 0.75, 0.62, 0.06);
  g.fillStyle = ink(GC.rope); D.rect(g, -2.5, 1.38, 5.0, 0.36, 0.12); D.ell(g, 0.6, 1.55, 0.26, 0.22); D.poly(g, [[0.55, 1.4], [0.68, 1.4], [0.5, 0.8], [0.4, 0.84]]); D.poly(g, [[0.7, 1.4], [0.82, 1.38], [0.92, 0.86], [0.8, 0.84]]);
  g.fillStyle = ink('#8a5a34'); D.ell(g, -1.3, 1.0, 0.46, 0.5);
  g.fillStyle = ink('#f3e7cb', 'print'); for (const [x, y, w] of [[-1.7, 2.64, 0.85], [-1.7, 3.28, 0.85], [1.0, 0.78, 0.75], [1.0, 1.3, 0.75]]) for (let i = 0; i < 5; i++) D.rect(g, x + 0.06 + i * w / 5, y, w / 10, 0.04, 0.01);
  g.fillStyle = ink(shade(GC.tunic, -0.25), 'print'); for (let i = 0; i < 6; i++) D.rect(g, -2.0 + i * 0.8, 2.0 + (i % 2) * 0.4, 0.05, 0.5, 0.02);
}, { w: 5.6, h: 4.9, name: 'giant-torso' });
const giantArm = (s) => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(GC.tunic); D.poly(g, [[-0.82, 4.9], [0.82, 4.9], [0.76, 3.5], [-0.76, 3.5]]);
  g.fillStyle = ink(GC.tunicDark); D.rect(g, -0.8, 3.3, 1.6, 0.36, 0.1);
  g.fillStyle = ink(GC.skin); D.rect(g, -0.5, 1.2, 1.0, 2.3, 0.4); D.ell(g, 0, 0.82, 0.82, 0.78);
  g.fillStyle = ink(GC.skinDark); D.ell(g, -s * 0.55, 1.08, 0.3, 0.36);
  g.fillStyle = ink(shade(GC.skin, -0.3), 'print'); for (let i = 0; i < 3; i++) D.rect(g, -0.42 + i * 0.3, 0.3, 0.04, 0.32, 0.02);
}, { w: 2.0, h: 5.0, name: 'giant-arm' });
const giantLeg = (s) => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(GC.trousers); D.rect(g, -0.66, 2.0, 1.32, 2.9, 0.2);
  g.fillStyle = ink(shade(GC.trousers, 0.14)); D.rect(g, -0.74, 1.9, 1.48, 0.36, 0.1);
  g.fillStyle = ink(GC.skin); D.rect(g, -0.45, 0.5, 0.9, 1.6, 0.3); D.ell(g, s * 0.22, 0.38, 1.02, 0.4);
  g.fillStyle = ink(GC.skinDark); for (let i = 0; i < 4; i++) D.ell(g, s * (0.55 + i * 0.2) - s * 0.1, 0.12, 0.13, 0.11);
  g.fillStyle = ink(shade(GC.trousers, -0.3), 'print'); D.rect(g, -0.3, 3.0, 0.5, 0.05, 0.02); D.rect(g, -0.3, 3.4, 0.05, 0.4, 0.02);
}, { w: 2.6, h: 4.9, name: 'giant-leg' });
const giantThorn = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#5a3a22'); D.poly(g, [[-0.2, 0], [0.2, 0], [0.12, 1.2], [0.06, 1.95], [-0.04, 2.0], [-0.08, 1.2]]);
  g.fillStyle = ink('#8a6a44', 'print'); D.poly(g, [[0.0, 0.1], [0.08, 0.1], [0.04, 1.6], [0.0, 1.6]]);
  g.fillStyle = ink('#3a2414', 'print'); D.rect(g, -0.16, 0.6, 0.1, 0.05, 0.02); D.rect(g, 0.06, 1.0, 0.1, 0.05, 0.02);
}, { w: 0.6, h: 2.1, name: 'thorn' });
// the giant asleep in his cave mouth: his head on his crossed arms, a long striped nightcap, a beard over his sleeves
const giantSleep = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(GC.tunic); D.ell(g, -2.0, 0.9, 2.3, 0.85); D.ell(g, 2.0, 0.9, 2.3, 0.85);
  g.fillStyle = ink(GC.skin); D.ell(g, -3.7, 0.95, 0.75, 0.7); D.ell(g, 3.7, 0.95, 0.75, 0.7);
  g.fillStyle = ink(GC.hair); D.ell(g, 0.1, 2.5, 1.9, 1.4);
  g.fillStyle = ink(GC.skin); D.ell(g, 0, 2.3, 1.3, 1.25);
  g.fillStyle = ink(GC.beard); D.poly(g, [[-1.4, 2.1], [-1.2, 1.1], [-0.4, 0.4], [0.2, 0.15], [0.9, 0.5], [1.4, 1.3], [1.45, 2.1], [0.6, 1.8], [-0.6, 1.8]]);
  g.fillStyle = ink(GC.beardLight); D.ell(g, -0.42, 1.85, 0.5, 0.18, 0.25); D.ell(g, 0.46, 1.85, 0.5, 0.18, -0.25);
  g.fillStyle = ink(GC.skinDark); D.ell(g, 0, 2.15, 0.34, 0.28);
  g.fillStyle = ink(GC.cap); D.poly(g, [[-1.55, 2.9], [1.5, 3.0], [1.1, 3.8], [2.6, 4.0], [3.3, 3.2], [3.6, 3.5], [3.0, 4.4], [0.6, 4.4], [-1.2, 3.8]]);
  g.fillStyle = ink(C.cream); D.rect(g, -1.6, 2.82, 3.15, 0.32, 0.12); D.ell(g, 3.45, 3.25, 0.32, 0.3); D.poly(g, [[0.2, 4.3], [0.6, 3.4], [0.9, 3.4], [0.55, 4.35]]); D.poly(g, [[1.6, 4.2], [1.8, 3.6], [2.1, 3.7], [1.95, 4.2]]);
  g.fillStyle = ink('#2a1608', 'print'); D.poly(g, [[-0.75, 2.5], [-0.3, 2.5], [-0.36, 2.42], [-0.69, 2.42]]); D.poly(g, [[0.3, 2.5], [0.75, 2.5], [0.69, 2.42], [0.36, 2.42]]);
  g.fillStyle = ink('#d98a78', 'print'); D.ell(g, -0.8, 2.1, 0.24, 0.14); D.ell(g, 0.8, 2.1, 0.24, 0.14);
}, { w: 9.2, h: 4.6, name: 'giant-sleep' });

// ---- the legends' pieces: Bau's crystal mine (rock ledges and pillars, glowing crystals, timber posts, a cart, the rope
// ladder in its shaft of daylight, chests), its stone spiders; the marsh witch, her stilt hut and cauldron, her bottles;
// the ice spirit, its frost shards and icicles; the lantern on her belt. A lit part (P.glow) shines in its own colour.
const MC = { rock: '#544c5e', rockLight: '#6b6377', rockDark: '#3a3342', crystal: '#b9a6d6', crystalB: '#8fd0e0', timber: '#7a5634', timberDark: '#56391f' };
const glowy = ([pts, paint], fn) => [pts, (P) => { paint(P); P.glow((g) => fn(g)); }];
const shardPoly = (x, h, w, lean) => [[x - w / 2, 0], [x + w / 2, 0], [x + w / 2 + lean * 0.6, h * 0.8], [x + lean, h], [x - w / 2 + lean * 0.6, h * 0.8]];
Object.assign(K, {
  // a rock ledge facing the page: the maze's walls that run across it (low, so she stays in view behind them)
  mineWall: (i) => {
    const r = P2.rng(700 + i), W = 8.6, n = 12, top = Array.from({ length: n + 1 }, (_, k) => [-W / 2 + k * W / n, 1.35 + r() * 0.7]);
    top[0][1] = 1.05; top[n][1] = 1.1;
    const slabs = Array.from({ length: 8 }, (_, k) => [-3.7 + k * 1.05 + (r() - 0.5) * 0.3, 0.18 + r() * 0.5, 0.8 + r() * 0.5, 0.42 + r() * 0.3, (r() - 0.5) * 0.12]);
    const cracks = Array.from({ length: 5 }, () => [-3.6 + r() * 7.2, 0.3 + r() * 0.8, 0.5 + r() * 0.6, (r() - 0.5) * 1.4]);
    const gem = i % 2 === 0 ? -2.6 + r() * 5.2 : null, gemTop = gem == null ? 0 : top[Math.round((gem + W / 2) / W * n)][1];
    const shards = gem == null ? [] : [[gem - 0.32, 0.75, 0.3, -0.25], [gem + 0.05, 1.05, 0.38, 0.04], [gem + 0.36, 0.7, 0.28, 0.3]];
    const ht = (x) => { const k = Math.max(0, Math.min(n - 1, Math.floor((x + W / 2) / W * n))); return Math.min(top[k][1], top[k + 1][1]); };
    return glowy(P2.drawnPiece((g, ink) => {
      g.fillStyle = ink(MC.rockDark); D.poly(g, [[-W / 2, 0], ...top, [W / 2, 0]]);
      for (const [x, y, w, h, t] of slabs) { const hh = Math.min(h, ht(x) - y - 0.16); if (hh < 0.15) continue; g.fillStyle = ink(shade(MC.rock, t)); D.poly(g, [[x - w / 2, y], [x + w / 2, y + 0.04], [x + w / 2 - 0.12, y + hh], [x - w / 2 + 0.1, y + hh - 0.03]]); }
      g.fillStyle = ink(MC.rockLight); for (let k = 0; k < n; k++) { const [x0, y0] = top[k], [x1, y1] = top[k + 1]; D.poly(g, [[x0, y0 - 0.02], [x1, y1 - 0.02], [x1, y1 - 0.2], [x0, y0 - 0.2]]); }
      for (const [x, h, w, lean] of shards) { g.fillStyle = ink(MC.crystal); D.poly(g, shardPoly(x, h, w, lean).map(([px, py]) => [px, py + gemTop - 0.25])); }
      g.fillStyle = ink('#2a2430', 'print'); for (const [x, y, len, a] of cracks) D.poly(g, [[x, y], [x + Math.cos(a) * len * 0.5 + 0.04, y + Math.sin(a) * len * 0.5 - 0.2], [x + Math.cos(a) * len, y + Math.sin(a) * len * 0.5], [x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.5 - 0.16]]);
      g.fillStyle = ink('#8a8296', 'print'); for (let k = 0; k < 9; k++) D.ell(g, -3.9 + k * 0.95, 0.1 + (k % 3) * 0.08, 0.12, 0.05);
    }, { w: W + 0.2, h: 2.4 + (gem == null ? 0 : 0.6), name: 'mineWall' }), (g) => { for (const [x, h, w, lean] of shards) D.poly(g, shardPoly(x, h * 0.92, w * 0.7, lean).map(([px, py]) => [px, py + gemTop - 0.2])); });
  },
  // a rock pillar: the walls that run into the page are files of these
  minePillar: (i) => {
    const r = P2.rng(740 + i), h = 1.9 + r() * 0.6, lean = (r() - 0.5) * 0.3, bands = Array.from({ length: 3 }, () => [0.25 + r() * (h - 0.6), 0.5 + r() * 0.5]);
    return P2.drawnPiece((g, ink) => {
      g.fillStyle = ink(MC.rockDark); D.poly(g, [[-0.95, 0], [-0.82, h * 0.5], [-0.5 + lean, h * 0.88], [0.04 + lean, h], [0.5 + lean, h * 0.8], [0.84, h * 0.42], [0.95, 0]]);
      g.fillStyle = ink(MC.rock); D.poly(g, [[-0.76, 0.08], [-0.62, h * 0.48], [-0.34 + lean, h * 0.8], [0.02 + lean, h * 0.86], [-0.06, 0.08]]);
      g.fillStyle = ink(MC.rockLight); D.poly(g, [[-0.44 + lean, h * 0.84], [0.04 + lean, h * 0.97], [0.3 + lean, h * 0.82], [0.0 + lean, h * 0.76]]);
      g.fillStyle = ink('#2a2430', 'print'); for (const [y, w] of bands) D.rect(g, -w * 0.8, y, w * 1.4, 0.05, 0.02);
      g.fillStyle = ink('#8a8296', 'print'); D.ell(g, 0.4, 0.12, 0.14, 0.05); D.ell(g, -0.5, 0.1, 0.1, 0.04);
    }, { w: 2.1, h: h + 0.2, name: 'minePillar' });
  },
  // a cluster of glowing crystals (violet and ice-blue) on a rock foot
  gcrystal: (i) => {
    const r = P2.rng(760 + i), list = Array.from({ length: 5 }, (_, k) => [(k - 2) * 0.42 + (r() - 0.5) * 0.2, 0.9 + r() * 1.3 * (k === 2 ? 1.3 : 1), 0.36 + r() * 0.22, (k - 2) * 0.22 + (r() - 0.5) * 0.2, r() < 0.4 ? MC.crystalB : MC.crystal]);
    list.sort((a, b) => b[1] - a[1]);
    return glowy(P2.drawnPiece((g, ink) => {
      for (const [x, h, w, lean, col] of list) {
        g.fillStyle = ink(col); D.poly(g, shardPoly(x, h, w, lean));
        g.fillStyle = ink(shade(col, -0.2), 'print'); D.poly(g, [[x, 0], [x + w / 2, 0], [x + w / 2 + lean * 0.6, h * 0.8], [x + lean, h]]);
        g.fillStyle = ink('#f6f2ff', 'print'); D.poly(g, [[x - w * 0.3, 0.2], [x - w * 0.16, 0.2], [x - w * 0.1 + lean * 0.5, h * 0.7], [x - w * 0.24 + lean * 0.5, h * 0.66]]);
      }
      g.fillStyle = ink(MC.rockDark); D.ell(g, 0, 0.22, 1.25, 0.2);
    }, { w: 3.9, h: 3.2, name: 'gcrystal' }), (g) => { for (const [x, h, w, lean] of list) D.poly(g, shardPoly(x, h * 0.95, w * 0.8, lean)); });
  },
  // a timber post of the old workings; one in two carries a little oil lamp on a hook
  minePost: (i) => {
    const lit = i % 2 === 1;
    return glowy(P2.drawnPiece((g, ink) => {
      g.fillStyle = ink(MC.timberDark); D.rect(g, -0.2, 0, 0.4, 3.0, 0.04);
      g.fillStyle = ink(MC.timber); D.rect(g, -0.14, 0.06, 0.14, 2.86, 0.03);
      g.fillStyle = ink(MC.timberDark); D.poly(g, [[0.15, 2.45], [0.62, 2.95], [0.62, 3.08], [0.15, 2.72]]);
      if (lit) { g.fillStyle = ink('#3a2a1e'); D.rect(g, 0.52, 2.28, 0.06, 0.7, 0.02); D.rect(g, 0.36, 1.86, 0.38, 0.12, 0.03); D.poly(g, [[0.38, 2.28], [0.72, 2.28], [0.55, 2.46]]); g.fillStyle = ink('#ffcf72'); D.rect(g, 0.4, 1.96, 0.3, 0.34, 0.06); }
      g.fillStyle = ink('#2a1608', 'print'); for (const y of [0.6, 1.5, 2.4]) D.ell(g, 0, y, 0.04, 0.04);
    }, { w: 1.5, h: 3.2, name: 'minePost' }), (g) => { if (lit) D.rect(g, 0.42, 1.98, 0.26, 0.3, 0.05); });
  },
  // an ore cart heaped with crystals, on its wheels
  cart: () => glowy(P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(MC.crystal); D.poly(g, [[-1.0, 1.4], [-0.7, 2.1], [-0.4, 1.7], [-0.1, 2.4], [0.25, 1.8], [0.55, 2.2], [0.95, 1.4]]);
    g.fillStyle = ink('#5a4a3e'); D.poly(g, [[-1.35, 0.5], [1.35, 0.5], [1.5, 1.55], [-1.5, 1.55]]);
    g.fillStyle = ink('#7a6250', 'print'); for (const x of [-0.8, 0, 0.8]) D.rect(g, x - 0.04, 0.58, 0.08, 0.9, 0.02); D.rect(g, -1.4, 1.38, 2.8, 0.08, 0.02);
    g.fillStyle = ink('#2e2a2c'); for (const x of [-0.85, 0.85]) D.ell(g, x, 0.38, 0.38, 0.38);
    g.fillStyle = ink('#8a8296', 'print'); for (const x of [-0.85, 0.85]) D.ell(g, x, 0.38, 0.12, 0.12);
  }, { w: 3.2, h: 2.6, name: 'cart' }), (g) => D.poly(g, [[-0.9, 1.5], [-0.7, 2.0], [-0.4, 1.65], [-0.1, 2.3], [0.25, 1.75], [0.55, 2.1], [0.85, 1.5]])),
  // the rope ladder down from Bau's cave, in its shaft of daylight
  ladder: () => glowy(P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#efe2b4'); D.poly(g, [[-1.7, 0], [1.7, 0], [0.75, 6.4], [-0.55, 6.4]]);
    g.fillStyle = ink('#c9a65e'); D.rect(g, -0.52, 0.1, 0.08, 6.3, 0.03); D.rect(g, 0.44, 0.1, 0.08, 6.3, 0.03);
    g.fillStyle = ink('#8a6440'); for (let k = 0; k < 11; k++) D.rect(g, -0.55, 0.45 + k * 0.55, 1.1, 0.12, 0.04);
    g.fillStyle = ink('#f8f0d0', 'print'); for (let k = 0; k < 9; k++) D.ell(g, -1.2 + k * 0.3, 0.5 + (k * 37 % 50) / 10, 0.05, 0.05);
  }, { w: 3.6, h: 6.5, name: 'ladder' }), (g) => { D.poly(g, [[-1.7, 0], [1.7, 0], [0.75, 6.4], [-0.55, 6.4]]); g.fillStyle = '#000'; D.rect(g, -0.55, 0.1, 0.13, 6.3, 0.03); D.rect(g, 0.42, 0.1, 0.13, 6.3, 0.03); for (let k = 0; k < 11; k++) D.rect(g, -0.55, 0.45 + k * 0.55, 1.1, 0.12, 0.04); }),
  chestShut: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#6e4326'); D.rect(g, -0.9, 0, 1.8, 0.95, 0.06);
    g.fillStyle = ink('#84542f'); D.poly(g, [[-0.9, 0.9], [0.9, 0.9], [0.86, 1.2], [0.6, 1.42], [0, 1.52], [-0.6, 1.42], [-0.86, 1.2]]);
    g.fillStyle = ink('#c9a14a'); for (const x of [-0.62, 0.5]) D.rect(g, x, 0, 0.14, 1.46, 0.03); D.rect(g, -0.9, 0.86, 1.8, 0.1, 0.03);
    g.fillStyle = ink('#e0c060'); D.rect(g, -0.15, 0.58, 0.3, 0.36, 0.05);
    g.fillStyle = ink('#2a1608', 'print'); D.ell(g, 0, 0.72, 0.05, 0.07); for (const x of [-0.75, -0.3, 0.3, 0.75]) D.ell(g, x, 0.4, 0.03, 0.03);
  }, { w: 1.9, h: 1.6, name: 'chestShut' }),
  chestOpen: () => glowy(P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#84542f'); D.poly(g, [[-0.9, 0.9], [0.9, 0.9], [0.84, 1.75], [0.6, 2.0], [-0.6, 2.0], [-0.84, 1.75]]);
    g.fillStyle = ink('#5a3a22', 'print'); D.poly(g, [[-0.78, 0.98], [0.78, 0.98], [0.72, 1.7], [-0.72, 1.7]]);
    g.fillStyle = ink('#ffe08a'); D.ell(g, 0, 1.0, 0.8, 0.24);
    g.fillStyle = ink('#6e4326'); D.rect(g, -0.9, 0, 1.8, 0.95, 0.06);
    g.fillStyle = ink('#c9a14a'); for (const x of [-0.62, 0.5]) D.rect(g, x, 0, 0.14, 0.95, 0.03); D.rect(g, -0.9, 0.86, 1.8, 0.1, 0.03);
    g.fillStyle = ink('#2a1608', 'print'); for (const x of [-0.75, -0.3, 0.3, 0.75]) D.ell(g, x, 0.4, 0.03, 0.03);
  }, { w: 1.9, h: 2.1, name: 'chestOpen' }), (g) => D.ell(g, 0, 1.02, 0.78, 0.22)),
});
// a stone spider facing right: a round grey abdomen, a small head with four red eyes, eight jointed legs; the chief is
// twice the size and carries violet crystals on its back
const SPIDER_COAT = { body: '#6d6775', dark: '#3f3a48', light: '#8a8494', eye: '#e0442a', name: 'spider' };
const spiderPiece = (k = SPIDER_COAT) => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(shade(k.dark, -0.12)); for (const [hx, cx, fx] of [[0.2, -1.1, -1.5], [0.3, -0.3, -0.72], [0.5, 1.05, 0.98], [0.6, 1.5, 1.44]]) P2.fillLimb(g, hx, 0.8, cx, 2.2, fx, 0, 0.17, 0.07);
  g.fillStyle = ink(k.body); curve(g, [[-1.4, 0.9], [-1.24, 1.42], [-0.7, 1.68], [-0.14, 1.48], [0.1, 1.0], [-0.16, 0.56], [-0.7, 0.36], [-1.22, 0.5]]);
  g.fillStyle = ink(k.light); curve(g, [[-1.18, 1.36], [-0.7, 1.62], [-0.24, 1.42], [-0.6, 1.36], [-0.96, 1.2]]);
  g.fillStyle = ink(k.dark, 'print'); for (const [x, y, r] of [[-0.98, 1.02, 0.13], [-0.62, 1.1, 0.16], [-0.26, 1.04, 0.12], [-0.76, 0.7, 0.1], [-0.42, 0.7, 0.09]]) D.poly(g, [[x - r, y], [x, y + r * 1.1], [x + r, y], [x, y - r * 1.1]]);
  if (k.crystals) { g.fillStyle = ink(k.crystals); for (const [x, h, w, lean] of [[-1.0, 0.62, 0.22, -0.2], [-0.62, 0.86, 0.26, 0.0], [-0.24, 0.6, 0.22, 0.22]]) D.poly(g, shardPoly(x, h, w, lean).map(([px, py]) => [px, py + 1.42 - Math.abs(x + 0.6) * 0.3])); }
  g.fillStyle = ink(shade(k.body, 0.06)); curve(g, [[0.02, 0.86], [0.18, 1.18], [0.54, 1.28], [0.92, 1.1], [1.02, 0.8], [0.8, 0.54], [0.4, 0.48], [0.1, 0.6]]);
  g.fillStyle = ink(k.dark); for (const [hx, cx, fx] of [[0.26, -1.35, -1.78], [0.4, -0.5, -0.3], [0.56, 1.3, 1.2], [0.68, 1.85, 1.76]]) P2.fillLimb(g, hx, 0.7, cx, 2.35, fx, 0, 0.18, 0.07);
  g.fillStyle = ink(k.light); curve(g, [[0.8, 0.66], [0.98, 0.62], [0.98, 0.44], [0.86, 0.28, 1], [0.8, 0.46]]); curve(g, [[0.6, 0.6], [0.78, 0.58], [0.76, 0.42], [0.64, 0.26, 1], [0.58, 0.44]]);
  g.fillStyle = ink('#1c1620', 'print'); D.ell(g, 0.78, 0.96, 0.22, 0.15);
  g.fillStyle = ink(k.eye, 'print'); for (const [x, y, rr] of [[0.86, 0.98, 0.075], [0.69, 1.0, 0.065], [0.94, 0.88, 0.04], [0.76, 0.86, 0.04]]) D.ell(g, x, y, rr, rr);
  g.fillStyle = ink('#ffe6d0', 'print'); D.ell(g, 0.88, 1.0, 0.022, 0.022); D.ell(g, 0.71, 1.02, 0.02, 0.02);
}, { w: 3.7, h: k.crystals ? 2.6 : 2.0, name: k.name });
// the marsh witch facing right: a stooped crone in a green shawl and a crooked hat, a gnarled stick, a bottle at her belt
const witchPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#6b4a2e'); D.poly(g, [[0.86, 0], [0.98, 0], [1.16, 2.9], [1.32, 3.2], [1.12, 3.32], [1.02, 3.0]]);
  g.fillStyle = ink('#2a1e18'); D.ell(g, -0.32, 0.1, 0.28, 0.11); D.ell(g, 0.32, 0.1, 0.28, 0.11);
  g.fillStyle = ink('#3f4a3a'); D.poly(g, [[-0.95, 0.08], [0.8, 0.08], [0.48, 1.62], [-0.6, 1.62]]);
  g.fillStyle = ink('#7a5a8a'); D.poly(g, [[-0.5, 0.3], [-0.1, 0.3], [-0.16, 0.7], [-0.52, 0.68]]);
  g.fillStyle = ink('#5d6b4a'); D.poly(g, [[-0.82, 1.32], [0.62, 1.32], [0.5, 2.42], [-0.3, 2.56], [-0.7, 2.2]]);
  g.fillStyle = ink('#c9c4b8'); D.poly(g, [[-0.5, 2.2], [-0.12, 2.9], [0.1, 2.5], [-0.05, 1.9], [-0.62, 1.8]]);
  g.fillStyle = ink('#d9c8a8'); D.ell(g, 0.2, 2.68, 0.32, 0.34); D.poly(g, [[0.42, 2.74], [0.82, 2.56], [0.46, 2.56]]);
  g.fillStyle = ink('#c9c4b8'); D.ell(g, -0.06, 2.62, 0.16, 0.3);
  g.fillStyle = ink('#2f3a2e'); D.ell(g, 0.08, 2.98, 0.9, 0.14); D.poly(g, [[-0.42, 2.98], [0.52, 2.98], [0.08, 3.7], [-0.36, 4.16], [-0.6, 4.02], [-0.22, 3.6]]);
  g.fillStyle = ink('#7a5a8a'); D.poly(g, [[-0.38, 3.02], [0.5, 3.02], [0.42, 3.18], [-0.3, 3.18]]);
  g.fillStyle = ink('#5d6b4a'); D.poly(g, [[0.3, 2.3], [0.55, 2.34], [1.1, 1.86], [0.98, 1.68]]);
  g.fillStyle = ink('#d9c8a8'); D.ell(g, 1.06, 1.8, 0.13, 0.12);
  g.fillStyle = ink('#7ac06a'); D.ell(g, -0.62, 1.2, 0.17, 0.2); g.fillStyle = ink('#b88a5a'); D.rect(g, -0.68, 1.36, 0.12, 0.1, 0.02);
  g.fillStyle = ink('#2a1608', 'print'); D.ell(g, 0.34, 2.76, 0.045, 0.05); D.rect(g, 0.24, 2.86, 0.18, 0.04, 0.02);
  g.fillStyle = ink('#8a9a52', 'print'); D.ell(g, 0.56, 2.62, 0.04, 0.04);
  g.fillStyle = ink('#c9c4b8', 'print'); for (let i = 0; i < 6; i++) D.poly(g, [[-0.78 + i * 0.24, 1.36], [-0.66 + i * 0.24, 1.36], [-0.72 + i * 0.24, 1.16]]);
}, { w: 2.8, h: 4.3, name: 'witch' });
Object.assign(K, {
  // the witch's hut on stilts above the bog: a crooked thatch, a round green-lit window, bottles hung under the eave
  stiltHut: () => glowy(P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#4e3a2a'); for (const x of [-2.0, -0.7, 0.7, 1.9]) D.rect(g, x - 0.12, 0, 0.24, 2.1, 0.04);
    g.fillStyle = ink('#5a4030'); D.poly(g, [[0.3, 0], [0.5, 0], [-0.1, 2.0], [-0.3, 2.0]]); D.poly(g, [[-0.4, 2.0], [-0.2, 2.0], [0.5, 0], [0.3, 0]]);
    g.fillStyle = ink('#6b4a2e'); D.rect(g, -2.45, 1.86, 4.9, 0.3, 0.05);
    g.fillStyle = ink('#7a6a4e'); D.poly(g, [[-2.1, 2.12], [2.0, 2.12], [1.82, 4.2], [-2.0, 4.32]]);
    g.fillStyle = ink('#8a6f4a'); D.poly(g, [[-2.75, 3.98], [2.6, 4.08], [0.7, 6.1], [0.2, 6.3], [-0.2, 6.0]]);
    g.fillStyle = ink('#5d4a32'); D.rect(g, 1.0, 4.6, 0.4, 1.3, 0.05);
    g.fillStyle = ink('#3e2e20'); D.rect(g, -1.4, 2.16, 0.8, 1.42, 0.25);
    g.fillStyle = ink('#a8e07a'); D.ell(g, 0.8, 3.24, 0.42, 0.42);
    g.fillStyle = ink('#4e3a2a', 'print'); D.rect(g, 0.78, 2.84, 0.05, 0.8, 0.02); D.rect(g, 0.4, 3.22, 0.8, 0.05, 0.02);
    g.fillStyle = ink('#5a4632', 'print'); for (let i = 0; i < 6; i++) D.rect(g, -1.95, 2.4 + i * 0.32, 3.8, 0.04, 0.02);
    g.fillStyle = ink('#6a5634', 'print'); for (let i = 0; i < 14; i++) D.poly(g, [[-2.4 + i * 0.36, 4.06], [-2.3 + i * 0.36, 4.06], [-2.0 + i * 0.3, 5.2 - Math.abs(i - 7) * 0.08]]);
    g.fillStyle = ink('#7ac06a', 'print'); D.ell(g, -1.9, 3.7, 0.1, 0.13); g.fillStyle = ink('#c8682e', 'print'); D.ell(g, 1.6, 3.76, 0.09, 0.12); g.fillStyle = ink('#7a5a8a', 'print'); D.ell(g, -0.3, 3.9, 0.08, 0.11);
  }, { w: 5.8, h: 6.5, name: 'stiltHut' }), (g) => D.ell(g, 0.8, 3.24, 0.4, 0.4)),
  // her cauldron: a pot-bellied black kettle on three legs over embers, a green brew bubbling over its lip
  cauldron: () => glowy(P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#e3883a'); D.poly(g, [[-0.6, 0.1], [-0.4, 0.62], [-0.18, 0.42], [0, 0.8], [0.2, 0.42], [0.42, 0.64], [0.6, 0.1]]);
    g.fillStyle = ink('#2e2a28'); for (const x of [-0.9, 0.9]) D.poly(g, [[x - 0.1, 0], [x + 0.1, 0], [x * 0.7 + 0.08, 0.7], [x * 0.7 - 0.08, 0.7]]);
    g.fillStyle = ink('#34302e'); D.ell(g, 0, 1.15, 1.15, 0.75);
    g.fillStyle = ink('#4a4542'); D.ell(g, 0, 1.78, 1.12, 0.2);
    g.fillStyle = ink('#8fd86a'); D.ell(g, 0, 1.8, 0.95, 0.14); for (const [x, y, rr] of [[-0.4, 1.98, 0.14], [0.1, 2.06, 0.18], [0.5, 1.96, 0.12], [-0.06, 2.26, 0.1], [0.2, 2.28, 0.09]]) D.ell(g, x, y, rr, rr);
    g.fillStyle = ink('#5e5854', 'print'); D.ell(g, -0.5, 1.15, 0.22, 0.4);
  }, { w: 2.6, h: 2.6, name: 'cauldron' }), (g) => { D.ell(g, 0, 1.8, 0.95, 0.14); for (const [x, y, rr] of [[-0.4, 1.98, 0.14], [0.1, 2.06, 0.18], [0.5, 1.96, 0.12], [-0.06, 2.26, 0.1], [0.2, 2.28, 0.09]]) D.ell(g, x, y, rr, rr); }),
  bottle: () => glowy(P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#7ac06a'); D.ell(g, 0, 0.32, 0.3, 0.32); D.rect(g, -0.09, 0.5, 0.18, 0.3, 0.03);
    g.fillStyle = ink('#b88a5a'); D.rect(g, -0.11, 0.76, 0.22, 0.14, 0.03);
    g.fillStyle = ink('#d8f4c8', 'print'); D.ell(g, -0.12, 0.38, 0.06, 0.12);
  }, { w: 0.7, h: 0.95, name: 'bottle' }), (g) => D.ell(g, 0, 0.32, 0.26, 0.28)),
  // the ice spirit's frost shards and its icicles (tip at the foot, so they fall point first)
  shard: () => glowy(P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#bfe6f5'); D.poly(g, [[0, 0], [0.38, 0.7], [0.12, 1.6], [-0.3, 0.8]]);
    g.fillStyle = ink('#8fc6e0', 'print'); D.poly(g, [[0, 0], [0.38, 0.7], [0.12, 1.6], [0.04, 0.7]]);
  }, { w: 0.9, h: 1.7, name: 'shard' }), (g) => D.poly(g, [[0, 0.1], [0.32, 0.7], [0.12, 1.5], [-0.24, 0.8]])),
  icicle: () => glowy(P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#cfeefa'); D.poly(g, [[0, 0], [0.3, 1.6], [0.22, 2.0], [-0.22, 2.0], [-0.3, 1.6]]);
    g.fillStyle = ink('#9ccde4', 'print'); D.poly(g, [[0, 0], [0.3, 1.6], [0.22, 2.0], [0.04, 2.0]]);
  }, { w: 0.7, h: 2.1, name: 'icicle' }), (g) => D.poly(g, [[0, 0.2], [0.22, 1.6], [-0.2, 1.6]])),
  // her lantern: a little tin lamp with a warm pane, hung on her belt
  lantern: () => glowy(P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#3a2e24'); D.rect(g, -0.2, 0, 0.4, 0.08, 0.02); D.poly(g, [[-0.22, 0.6], [0.22, 0.6], [0, 0.8]]); D.ell(g, 0, 0.86, 0.08, 0.08);
    g.fillStyle = ink('#ffd27a'); D.rect(g, -0.16, 0.06, 0.32, 0.56, 0.05);
    g.fillStyle = ink('#3a2e24', 'print'); D.rect(g, -0.02, 0.06, 0.04, 0.56, 0.01);
  }, { w: 0.6, h: 0.98, name: 'lantern' }), (g) => D.rect(g, -0.15, 0.08, 0.3, 0.52, 0.05)),
});
// the ice spirit: a floating frost-maiden in a long icy robe, a crown of ice spikes; angry (its chest hollow where the
// winter heart was), calm, or whole again with the heart's blue light
const spiritPiece = (face, heart) => glowy(P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#9fc6dc'); D.poly(g, [[0.1, 0], [0.5, 0.5], [1.05, 1.45], [1.38, 2.6], [0.92, 3.08], [-0.92, 3.08], [-1.38, 2.6], [-1.0, 1.4], [-0.4, 0.55]]);
  g.fillStyle = ink('#cfe6f0'); D.poly(g, [[0.12, 0.3], [0.46, 0.7], [0.86, 1.5], [1.05, 2.6], [0.7, 2.98], [-0.7, 2.98], [-1.05, 2.6], [-0.8, 1.5], [-0.32, 0.72]]);
  g.fillStyle = ink('#b6dcec'); for (const s of [-1, 1]) D.poly(g, [[s * 0.75, 2.95], [s * 1.25, 2.7], [s * 1.75, 1.9], [s * 1.5, 1.78], [s * 0.95, 2.2]]);
  g.fillStyle = ink('#8fd0e8'); for (const [x, h] of [[-0.42, 0.42], [-0.2, 0.62], [0, 0.82], [0.2, 0.62], [0.42, 0.42]]) D.poly(g, [[x - 0.12, 3.62], [x + 0.12, 3.62], [x, 3.62 + h]]);
  g.fillStyle = ink('#eef8fc'); D.ell(g, 0, 3.34, 0.55, 0.58);
  g.fillStyle = ink('#dff1f8'); D.poly(g, [[-0.58, 3.4], [-0.7, 2.6], [-0.4, 2.9]]); D.poly(g, [[0.58, 3.4], [0.7, 2.6], [0.4, 2.9]]);
  g.fillStyle = ink(heart ? '#5fb6ff' : '#4a6a8a'); D.poly(g, [[0, 1.82], [0.24, 2.12], [0, 2.44], [-0.24, 2.12]]);
  g.fillStyle = ink('#2a4a6a', 'print');
  if (face === 'angry') { D.poly(g, [[-0.36, 3.56], [-0.08, 3.4], [-0.08, 3.46], [-0.36, 3.62]]); D.poly(g, [[0.36, 3.56], [0.08, 3.4], [0.08, 3.46], [0.36, 3.62]]); D.rect(g, -0.16, 3.06, 0.32, 0.05, 0.02); }
  else { for (const s of [-1, 1]) D.poly(g, [[s * 0.32, 3.36], [s * 0.2, 3.3], [s * 0.08, 3.36], [s * 0.1, 3.4], [s * 0.2, 3.35], [s * 0.3, 3.4]]); D.poly(g, [[-0.14, 3.12], [0, 3.05], [0.14, 3.12], [0, 3.09]]); }
  g.fillStyle = ink(face === 'angry' ? '#5fd0ff' : '#d98a98', 'print'); if (face === 'angry') { D.ell(g, -0.22, 3.34, 0.08, 0.06); D.ell(g, 0.22, 3.34, 0.08, 0.06); } else { D.ell(g, -0.34, 3.18, 0.08, 0.05); D.ell(g, 0.34, 3.18, 0.08, 0.05); }
  g.fillStyle = ink('#ffffff', 'print'); for (const [x, y] of [[-0.6, 1.2], [0.5, 0.9], [0.8, 2.2], [-0.9, 2.3], [0.1, 0.5]]) D.ell(g, x, y, 0.05, 0.05);
}, { w: 3.8, h: 4.5, name: 'spirit' }), (g) => {
  for (const [x, h] of [[-0.42, 0.42], [-0.2, 0.62], [0, 0.82], [0.2, 0.62], [0.42, 0.42]]) D.poly(g, [[x - 0.1, 3.66], [x + 0.1, 3.66], [x, 3.6 + h]]);
  if (face === 'angry') { D.ell(g, -0.22, 3.34, 0.07, 0.05); D.ell(g, 0.22, 3.34, 0.07, 0.05); }
  if (heart) D.poly(g, [[0, 1.86], [0.2, 2.12], [0, 2.4], [-0.2, 2.12]]);
});
// ---- stamps: one print, many cards (a grove of thirty trees from a dozen prints) -------------------------------------
// ---- the wood's legend: the goblins (dokkaebi) who hide in its bushes, their chief in his camp of hollow stumps; the
// great eagle of the crag whose golden egg they took. A goblin facing right: a big round green head with long pointed
// ears and one stub of a horn, a wide toothy grin, a leaf tunic, a little club, the thief's sack on its back.
const GOB_COAT = { skin: '#7fa64a', dark: '#4f6d2a', tunic: '#8a6a3a', sack: '#c9a876', horn: '#efe4c6', club: '#8a5a32' };
const goblinPiece = (k = GOB_COAT) => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(k.sack); D.ell(g, -0.62, 0.98, 0.42, 0.46); D.poly(g, [[-0.78, 1.32], [-0.48, 1.32], [-0.4, 1.62], [-0.84, 1.58]]);
  g.fillStyle = ink(k.dark); D.rect(g, -0.32, 0, 0.22, 0.62, 0.06); D.rect(g, 0.1, 0, 0.22, 0.62, 0.06); D.ell(g, -0.12, 0.07, 0.22, 0.08); D.ell(g, 0.32, 0.07, 0.22, 0.08);
  g.fillStyle = ink(k.tunic); D.poly(g, [[-0.5, 0.42], [0.52, 0.42], [0.38, 1.32], [-0.38, 1.32]]);
  g.fillStyle = ink(k.club); D.poly(g, [[0.66, 0.72], [0.82, 0.66], [1.1, 1.34], [0.98, 1.46], [0.86, 1.42]]);
  g.fillStyle = ink(k.skin); D.poly(g, [[0.24, 1.18], [0.4, 1.3], [0.84, 0.9], [0.7, 0.78]]);
  D.ell(g, 0.08, 1.74, 0.56, 0.5);
  D.poly(g, [[-0.38, 1.9], [-1.08, 2.24], [-0.42, 1.6]]); D.poly(g, [[0.56, 1.9], [1.14, 2.28], [0.6, 1.62]]);
  g.fillStyle = ink(k.horn); D.poly(g, [[-0.04, 2.16], [0.12, 2.62], [0.26, 2.14]]);
  g.fillStyle = ink(shade(k.skin, -0.2), 'print'); D.ell(g, 0.62, 1.68, 0.12, 0.1); D.poly(g, [[-0.5, 1.88], [-0.92, 2.14], [-0.5, 1.72]]);
  g.fillStyle = ink('#ffe25a', 'print'); D.ell(g, 0.18, 1.86, 0.12, 0.13); D.ell(g, 0.46, 1.86, 0.09, 0.12);
  g.fillStyle = ink('#1e1408', 'print'); D.ell(g, 0.22, 1.86, 0.05, 0.07); D.ell(g, 0.49, 1.86, 0.04, 0.07);
  D.poly(g, [[-0.14, 1.52], [0.56, 1.5], [0.4, 1.36], [0.04, 1.36]]);
  g.fillStyle = ink('#f6efd8', 'print'); for (const x of [0.02, 0.16, 0.3, 0.44]) D.poly(g, [[x, 1.51], [x + 0.1, 1.51], [x + 0.05, 1.43]]);
  g.fillStyle = ink(shade(k.club, -0.35), 'print'); for (const [x, y] of [[0.94, 1.16], [1.0, 1.3], [0.88, 1.02]]) D.ell(g, x, y, 0.03, 0.03);
  g.fillStyle = ink(shade(k.sack, -0.3), 'print'); D.rect(g, -0.84, 1.3, 0.44, 0.05, 0.02);
  g.fillStyle = ink(shade(k.tunic, -0.3), 'print'); for (let i = 0; i < 4; i++) D.poly(g, [[-0.42 + i * 0.24, 0.42], [-0.3 + i * 0.24, 0.42], [-0.36 + i * 0.24, 0.6]]);
}, { w: 2.5, h: 2.75, name: 'goblin' });
// the goblin chief: twice a goblin's size, a pot belly over a tiger-striped loincloth, two horns in a mop of black curls,
// a spiked club raised in his right fist, a grin full of fangs
const gobChiefPiece = () => P2.drawnPiece((g, ink) => {
  const S = '#6f9a3e', SD = '#4c6e2c';
  g.fillStyle = ink('#8a5a32'); D.poly(g, [[0.92, 1.56], [1.14, 1.5], [1.64, 3.2], [1.78, 3.92], [1.34, 4.06], [1.12, 3.4]]);
  g.fillStyle = ink(SD); D.rect(g, -0.64, 0, 0.44, 1.02, 0.12); D.rect(g, 0.18, 0, 0.44, 1.02, 0.12); D.ell(g, -0.48, 0.08, 0.34, 0.1); D.ell(g, 0.46, 0.08, 0.34, 0.1);
  g.fillStyle = ink(S); D.ell(g, 0, 1.66, 1.06, 0.96);
  g.fillStyle = ink('#e0a33a'); D.poly(g, [[-1.0, 0.86], [1.0, 0.86], [0.82, 1.36], [-0.86, 1.36]]); D.poly(g, [[-0.5, 0.86], [-0.1, 0.86], [-0.3, 0.5]]);
  g.fillStyle = ink(S); D.poly(g, [[0.58, 2.04], [0.86, 2.24], [1.24, 1.8], [1.02, 1.52]]); D.poly(g, [[-0.86, 2.14], [-1.3, 1.42], [-1.08, 1.3], [-0.72, 1.92]]); D.ell(g, -1.2, 1.32, 0.17, 0.15);
  D.ell(g, 0.1, 2.9, 0.8, 0.7);
  D.poly(g, [[-0.6, 3.08], [-1.4, 3.42], [-0.66, 2.7]]); D.poly(g, [[0.82, 3.08], [1.5, 3.4], [0.86, 2.72]]);
  g.fillStyle = ink('#2e2a22'); for (const [x, y, r] of [[-0.5, 3.38, 0.26], [-0.16, 3.52, 0.28], [0.22, 3.54, 0.28], [0.56, 3.38, 0.24], [-0.7, 3.14, 0.18], [0.78, 3.16, 0.18]]) D.ell(g, x, y, r, r * 0.9);
  g.fillStyle = ink('#efe4c6'); D.poly(g, [[-0.42, 3.6], [-0.62, 4.18], [-0.2, 3.7]]); D.poly(g, [[0.36, 3.66], [0.6, 4.2], [0.6, 3.6]]);
  g.fillStyle = ink('#3a2614', 'print'); for (let i = 0; i < 6; i++) D.poly(g, [[-0.86 + i * 0.3, 0.92], [-0.76 + i * 0.3, 0.92], [-0.66 + i * 0.3, 1.3], [-0.74 + i * 0.3, 1.3]]);
  g.fillStyle = ink(shade(S, 0.14), 'print'); D.ell(g, 0.1, 1.84, 0.62, 0.5); g.fillStyle = ink(SD, 'print'); D.ell(g, 0.12, 1.66, 0.05, 0.05);
  g.fillStyle = ink('#ffe25a', 'print'); D.ell(g, -0.12, 3.0, 0.16, 0.15); D.ell(g, 0.36, 3.0, 0.16, 0.15);
  g.fillStyle = ink('#1e1408', 'print'); D.ell(g, -0.08, 3.0, 0.07, 0.08); D.ell(g, 0.41, 3.0, 0.07, 0.08);
  D.poly(g, [[-0.32, 3.2], [0.04, 3.14], [0.04, 3.2]]); D.poly(g, [[0.28, 3.2], [0.64, 3.16], [0.28, 3.14]]);
  g.fillStyle = ink(shade(S, -0.22), 'print'); D.ell(g, 0.16, 2.8, 0.16, 0.12);
  g.fillStyle = ink('#5a1a14', 'print'); D.poly(g, [[-0.42, 2.58], [0.72, 2.58], [0.48, 2.3], [-0.2, 2.3]]);
  g.fillStyle = ink('#f6efd8', 'print'); D.poly(g, [[-0.3, 2.58], [-0.18, 2.58], [-0.24, 2.4]]); D.poly(g, [[0.5, 2.58], [0.62, 2.58], [0.56, 2.4]]); for (const x of [-0.06, 0.1, 0.26]) D.poly(g, [[x, 2.58], [x + 0.12, 2.58], [x + 0.06, 2.5]]);
  g.fillStyle = ink('#cfc6b2', 'print'); for (const [x, y] of [[1.36, 3.4], [1.5, 3.62], [1.44, 3.86], [1.62, 3.82], [1.3, 3.66]]) D.ell(g, x, y, 0.05, 0.05);
}, { w: 3.7, h: 4.3, name: 'gobChief' });
const eagleBodyPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#4a3020'); D.poly(g, [[-0.32, 0.9], [-0.7, 0.1], [-0.3, 0], [0, 0.12], [0.3, 0], [0.7, 0.1], [0.32, 0.9]]);
  g.fillStyle = ink('#5a3a22'); D.ell(g, 0, 1.6, 0.76, 0.96);
  g.fillStyle = ink('#c79a4e'); D.ell(g, 0, 2.72, 0.54, 0.48);
  g.fillStyle = ink('#e8b83a'); D.poly(g, [[-0.16, 2.6], [0.16, 2.6], [0.1, 2.2], [0, 2.08], [-0.1, 2.2]]);
  g.fillStyle = ink('#e8b83a'); D.ell(g, -0.24, 0.86, 0.14, 0.1); D.ell(g, 0.24, 0.86, 0.14, 0.1);
  g.fillStyle = ink('#efe4c6', 'print'); D.rect(g, -0.66, 0.06, 1.32, 0.16, 0.04);
  g.fillStyle = ink('#a87a3a', 'print'); D.ell(g, 0, 2.94, 0.36, 0.2);
  g.fillStyle = ink('#3a2414', 'print'); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) D.poly(g, [[-0.42 + i * 0.2, 1.0 + j * 0.34], [-0.32 + i * 0.2, 1.0 + j * 0.34], [-0.37 + i * 0.2, 1.12 + j * 0.34]]);
  g.fillStyle = ink('#f0a020', 'print'); D.ell(g, -0.22, 2.74, 0.1, 0.09); D.ell(g, 0.22, 2.74, 0.1, 0.09);
  g.fillStyle = ink('#1a0e06', 'print'); D.ell(g, -0.22, 2.74, 0.05, 0.06); D.ell(g, 0.22, 2.74, 0.05, 0.06);
  D.poly(g, [[-0.4, 2.9], [-0.06, 2.84], [-0.08, 2.9]]); D.poly(g, [[0.4, 2.9], [0.06, 2.84], [0.08, 2.9]]); D.poly(g, [[-0.06, 2.2], [0.06, 2.2], [0, 2.08]]);
}, { w: 1.7, h: 3.3, name: 'eagleBody' });
// one wing, the shoulder at its right end (mirrored for the other): coverts, then long flight feathers, fingered tips
const eagleWingPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#3e2818'); for (const [x, y, a, L] of [[-1.3, 1.78, 2.98, 1.12], [-1.3, 1.68, 3.16, 1.16], [-1.24, 1.56, 3.36, 1.16], [-1.1, 1.46, 3.58, 1.1], [-0.9, 1.4, 3.82, 1.1], [-0.6, 1.36, 4.06, 1.08], [-0.24, 1.34, 4.26, 1.06], [0.16, 1.32, 4.4, 1.0], [0.56, 1.32, 4.5, 0.96], [0.96, 1.32, 4.58, 0.88], [1.36, 1.34, 4.64, 0.8], [1.76, 1.36, 4.68, 0.7]]) P2.fillLeaf(g, x, y, L, a, 0.32);
  curve(g, [[2.2, 1.72, 1], [1.4, 1.9], [0.4, 2.08], [-0.8, 2.1], [-1.6, 1.94], [-1.5, 1.6], [-0.8, 1.2], [0.4, 1.0], [1.4, 1.0], [2.2, 1.04, 1]]);
  g.fillStyle = ink('#6a4628'); curve(g, [[2.2, 1.72, 1], [1.4, 1.9], [0.4, 2.06], [-0.8, 2.07], [-1.46, 1.92], [-1.0, 1.62], [0.2, 1.36], [1.4, 1.28], [2.2, 1.24, 1]]);
  g.fillStyle = ink('#a87a3a', 'print'); curve(g, [[2.1, 1.7], [1.4, 1.84], [0.4, 2.0], [-0.8, 2.0], [0.3, 1.84], [1.4, 1.68]]);
  g.fillStyle = ink('#24160c', 'print'); for (const [x, y, a] of [[-1.5, 1.78, 2.98], [-1.5, 1.6, 3.2], [-1.4, 1.42, 3.4], [-1.24, 1.24, 3.62], [-0.98, 1.1, 3.86], [-0.68, 0.98, 4.08], [-0.34, 0.92, 4.26], [0.08, 0.9, 4.4], [0.5, 0.9, 4.5], [0.92, 0.92, 4.58], [1.34, 0.94, 4.64], [1.72, 0.96, 4.68]]) P2.fillLimb(g, x, y, x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3, x + Math.cos(a) * 0.55, y + Math.sin(a) * 0.55, 0.03, 0.015);
  g.fillStyle = ink('#4e3220', 'print'); for (const [x, y, a] of [[-0.8, 1.76, 3.6], [-0.4, 1.68, 3.8], [0, 1.62, 4.0], [0.4, 1.58, 4.2], [0.8, 1.54, 4.3], [1.2, 1.52, 4.4], [1.6, 1.5, 4.5]]) P2.fillLeaf(g, x, y, 0.34, a, 0.4);
}, { w: 5.0, h: 2.3, name: 'eagleWing' });
// the eagle standing, facing right: yellow legs and talons, an upright brown body under folded wings, a golden head
// with a hooked beak and a hard bright eye
const eaglePerchPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#e8b83a'); for (const x of [-0.28, 0.3]) { D.rect(g, x - 0.09, 0.08, 0.18, 0.7, 0.05); curve(g, [[x - 0.16, 0, 1], [x - 0.12, 0.16], [x + 0.08, 0.18], [x + 0.24, 0.12], [x + 0.29, 0, 1], [x + 0.17, 0.05], [x + 0.06, 0, 1], [x - 0.06, 0.05]]); }
  g.fillStyle = ink('#3e2818'); curve(g, [[-0.5, 1.3], [-1.0, 0.8], [-1.38, 0.26, 1], [-1.0, 0.3], [-0.72, 0.3, 1], [-0.3, 0.9]]);
  g.fillStyle = ink('#4e3220'); curve(g, [[-0.56, 1.1], [-0.02, 1.1], [-0.08, 0.7], [-0.2, 0.4, 1], [-0.42, 0.66]]); curve(g, [[0.02, 1.1], [0.62, 1.1], [0.46, 0.66], [0.3, 0.4, 1], [0.12, 0.7]]);
  g.fillStyle = ink('#5a3a22'); curve(g, [[-0.62, 1.7], [-0.42, 2.5], [0.1, 2.96], [0.62, 2.7], [0.86, 2.0], [0.72, 1.2], [0.2, 0.84], [-0.36, 1.0]]);
  g.fillStyle = ink('#3e2818'); curve(g, [[-0.5, 2.5], [-0.02, 2.56], [0.3, 2.1], [0.1, 1.5], [-0.3, 1.06], [-0.7, 0.7], [-1.14, 0.62, 1], [-1.0, 1.2], [-0.82, 1.9]]);
  g.fillStyle = ink('#6a4628'); curve(g, [[-0.44, 2.44], [-0.02, 2.5], [0.24, 2.12], [-0.06, 1.86], [-0.5, 1.8], [-0.7, 2.0]]);
  g.fillStyle = ink('#c79a4e'); curve(g, [[-0.3, 2.62, 1], [-0.16, 3.2], [0.2, 3.58], [0.66, 3.54], [0.9, 3.2], [0.84, 2.86], [0.66, 2.62, 1], [0.44, 2.7], [0.24, 2.44, 1], [0.02, 2.62]]);
  g.fillStyle = ink('#e8b83a'); curve(g, [[0.8, 3.3], [1.14, 3.3], [1.38, 3.06], [1.34, 2.78, 1], [1.14, 2.94], [0.8, 2.96]]);
  g.fillStyle = ink('#2a1a10', 'print'); curve(g, [[1.24, 3.14], [1.37, 3.04], [1.34, 2.8, 1], [1.24, 2.96]]); P2.fillLimb(g, 0.76, 3.04, 0.96, 3.0, 1.14, 3.04, 0.03, 0.02); D.poly(g, [[0.44, 3.42], [0.86, 3.32], [0.84, 3.38], [0.46, 3.5]]);
  beastEye(g, ink, 0.64, 3.24, 0.085, '#f0a020');
  g.fillStyle = ink('#a87a3a', 'print'); furMarks(g, [[0.16, 3.3], [0.02, 3.06], [0.28, 3.02], [0.16, 2.84], [0.44, 2.88]], 0.24, 4.3);
  g.fillStyle = ink('#24160c', 'print'); for (const [x, y] of [[0.02, 1.76], [-0.16, 1.5], [-0.36, 1.26], [-0.3, 1.68], [-0.52, 1.42], [-0.7, 1.1]]) P2.fillLimb(g, x, y, x - 0.2, y - 0.14, x - 0.36, y - 0.4, 0.04, 0.02);
  g.fillStyle = ink('#3e2818', 'print'); furMarks(g, [[0.5, 2.3], [0.62, 2.0], [0.44, 1.9], [0.6, 1.6], [0.42, 1.5], [0.36, 1.2]], 0.18, 4.6, 0.24);
  g.fillStyle = ink('#efe4c6', 'print'); curve(g, [[-1.3, 0.38], [-1.08, 0.48], [-0.8, 0.42], [-0.74, 0.32], [-1.0, 0.33], [-1.34, 0.3]]);
}, { w: 2.9, h: 3.7, name: 'eaglePerch' });
Object.assign(K, {
  // a hollow stump the chief hides in: wide, mossy, a black hole at the top
  gobStump: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#7a4f30'); D.poly(g, [[-1.1, 0], [1.1, 0], [0.86, 0.3], [0.84, 1.26], [-0.84, 1.26], [-0.86, 0.3]]);
    g.fillStyle = ink('#c49a66'); D.ell(g, 0, 1.28, 0.86, 0.26);
    g.fillStyle = ink('#241810', 'print'); D.ell(g, 0, 1.3, 0.6, 0.16);
    g.fillStyle = ink('#5a3a22', 'print'); for (const x of [-0.6, -0.24, 0.16, 0.52]) D.rect(g, x, 0.12, 0.05, 1.0, 0.02);
    g.fillStyle = ink('#7f9454', 'print'); D.ell(g, -0.6, 0.18, 0.4, 0.14); D.ell(g, 0.7, 0.9, 0.16, 0.26);
    g.fillStyle = ink('#c84a32', 'print'); D.ell(g, 0.5, 0.36, 0.16, 0.1); g.fillStyle = ink('#f3e7cb', 'print'); D.ell(g, 0.46, 0.38, 0.03, 0.03);
  }, { w: 2.3, h: 1.6, name: 'gobStump' }),
  // a round leafy bush where a goblin lies in wait
  gobBush: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#4f7d36'); for (const [x, y, r] of [[-0.9, 0.6, 0.62], [0.9, 0.62, 0.6], [-0.4, 1.1, 0.7], [0.42, 1.16, 0.68], [0, 0.6, 0.8], [0, 1.5, 0.5]]) D.ell(g, x, y, r, r * 0.92);
    g.fillStyle = ink('#6f9a45', 'print'); for (const [x, y, r] of [[-0.5, 1.3, 0.3], [0.5, 1.4, 0.28], [-1.0, 0.8, 0.24], [1.0, 0.82, 0.24], [0.1, 1.74, 0.2]]) D.ell(g, x, y, r, r * 0.8);
    g.fillStyle = ink('#34521f', 'print'); for (let i = 0; i < 9; i++) D.ell(g, -1.2 + i * 0.3, 0.16 + (i % 2) * 0.1, 0.18, 0.1);
  }, { w: 3.1, h: 2.1, name: 'gobBush' }),
  // the glint of two yellow eyes in the leaves
  gobEyes: () => glowy(P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#2f4a1c'); D.ell(g, 0, 0.18, 0.46, 0.18);
    g.fillStyle = ink('#ffe25a', 'print'); D.ell(g, -0.2, 0.18, 0.12, 0.08); D.ell(g, 0.2, 0.18, 0.12, 0.08);
    g.fillStyle = ink('#1e1408', 'print'); D.ell(g, -0.18, 0.18, 0.04, 0.07); D.ell(g, 0.22, 0.18, 0.04, 0.07);
  }, { w: 1.0, h: 0.4, name: 'gobEyes' }), (g) => { D.ell(g, -0.2, 0.18, 0.12, 0.08); D.ell(g, 0.2, 0.18, 0.12, 0.08); }),
  // the goblins' camp: a lean-to of sticks thatched with big leaves, their loot heaped at its foot, a scrap of a flag
  gobHut: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#5a3a22'); D.poly(g, [[-2.2, 0], [-1.94, 0], [0.1, 3.6], [-0.1, 3.7]]); D.poly(g, [[2.2, 0], [1.94, 0], [-0.1, 3.6], [0.1, 3.7]]); D.rect(g, -0.06, 3.4, 0.12, 0.9, 0.03);
    g.fillStyle = ink('#c84a32'); D.poly(g, [[0.06, 4.24], [0.8, 4.02], [0.06, 3.82]]);
    g.fillStyle = ink('#5f8a3a'); D.poly(g, [[-2.3, 0.3], [0, 3.62], [2.3, 0.3], [1.6, 0.24], [0, 2.6], [-1.6, 0.24]]);
    g.fillStyle = ink('#241810'); D.poly(g, [[-1.6, 0.24], [0, 2.6], [1.6, 0.24]]);
    g.fillStyle = ink('#c9a876'); D.ell(g, -1.2, 0.36, 0.5, 0.38);
    g.fillStyle = ink('#b02f3c'); D.ell(g, 0.5, 0.22, 0.26, 0.24); g.fillStyle = ink('#e3a23a'); D.ell(g, 0.92, 0.24, 0.24, 0.24); g.fillStyle = ink('#7c3d6e'); D.ell(g, 0.7, 0.52, 0.2, 0.2);
    g.fillStyle = ink('#9a9890'); D.ell(g, 1.42, 0.3, 0.3, 0.3); g.fillStyle = ink('#c9c4b8', 'print'); D.ell(g, 1.36, 0.36, 0.12, 0.12);
    g.fillStyle = ink('#3e6a2a', 'print'); for (let i = 0; i < 7; i++) { const t = i / 6; D.ell(g, -2.0 + t * 2.0, 0.5 + t * 2.8, 0.24, 0.12); D.ell(g, 2.0 - t * 2.0, 0.5 + t * 2.8, 0.24, 0.12); }
    g.fillStyle = ink('#8a6a3a', 'print'); D.rect(g, -1.5, 0.6, 0.6, 0.05, 0.02);
  }, { w: 4.8, h: 4.4, name: 'gobHut' }),
  // the eagle's crag: a tall pillar of layered stone, a pine on a ledge, the great nest of sticks on top
  crag: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#8c8578'); D.poly(g, [[-2.6, 0], [2.7, 0], [2.3, 1.8], [2.0, 2.4], [2.1, 4.2], [1.6, 5.0], [1.7, 7.2], [1.3, 8.4], [1.4, 9.4], [-1.3, 9.4], [-1.5, 8.2], [-1.2, 6.6], [-1.8, 5.6], [-1.6, 3.6], [-2.2, 2.6], [-2.1, 1.2]]);
    g.fillStyle = ink('#3e6a2a'); D.poly(g, [[1.9, 4.6], [2.9, 4.6], [2.4, 6.4]]); D.poly(g, [[2.0, 5.3], [2.8, 5.3], [2.4, 6.8]]);
    g.fillStyle = ink('#6b4329'); D.ell(g, 0.05, 9.56, 1.9, 0.42); D.poly(g, [[-1.9, 9.6], [-2.3, 9.9], [-1.6, 9.8]]); D.poly(g, [[1.9, 9.6], [2.4, 9.94], [1.7, 9.84]]);
    g.fillStyle = ink('#a9a293', 'print'); D.poly(g, [[-1.2, 8.8], [0.4, 8.8], [0.2, 6.8], [-0.8, 5.6], [-1.2, 6.6]]); D.poly(g, [[0.6, 4.4], [1.6, 4.6], [1.2, 2.6], [0.2, 2.2]]); D.poly(g, [[-1.8, 1.2], [-0.4, 1.4], [-0.8, 0.2], [-2.2, 0.2]]);
    g.fillStyle = ink('#6a645a', 'print'); for (const [y, x0, x1] of [[1.8, -1.9, 2.2], [3.4, -1.6, 2.0], [5.2, -1.6, 1.6], [7.0, -1.2, 1.6], [8.6, -1.3, 1.3]]) D.rect(g, x0, y, x1 - x0, 0.06, 0.03);
    g.fillStyle = ink('#3a2414', 'print'); for (let i = 0; i < 10; i++) D.rect(g, -1.6 + i * 0.34, 9.4 + (i % 3) * 0.12, 0.5, 0.05, 0.02);
    g.fillStyle = ink('#7f9454', 'print'); D.ell(g, -1.6, 0.3, 0.6, 0.2); D.ell(g, 1.9, 2.3, 0.3, 0.12);
  }, { w: 5.8, h: 10.1, name: 'crag' }),
  // the golden egg (it glows a little) and the things that fly in these fights: acorns, an eagle's feathers
  goldEgg: () => glowy(P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#f2c14e'); D.ell(g, 0, 0.44, 0.32, 0.43);
    g.fillStyle = ink('#fff2b8', 'print'); D.ell(g, -0.1, 0.56, 0.08, 0.14); g.fillStyle = ink('#c8902a', 'print'); D.ell(g, 0.1, 0.26, 0.05, 0.04); D.ell(g, -0.06, 0.18, 0.04, 0.03);
  }, { w: 0.8, h: 0.95, name: 'goldEgg' }), (g) => D.ell(g, 0, 0.44, 0.3, 0.4)),
  acorn: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#b8803a'); D.ell(g, 0, 0.28, 0.22, 0.28);
    g.fillStyle = ink('#6b4329'); D.ell(g, 0, 0.5, 0.26, 0.13); D.rect(g, -0.03, 0.56, 0.06, 0.14, 0.02);
    g.fillStyle = ink('#e0b070', 'print'); D.ell(g, -0.07, 0.3, 0.05, 0.1);
  }, { w: 0.6, h: 0.75, name: 'acorn' }),
  feather: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#5a3a22'); D.poly(g, [[0, 0], [0.18, 0.4], [0.22, 1.1], [0.06, 1.5], [-0.14, 1.2], [-0.2, 0.5]]);
    g.fillStyle = ink('#efe4c6', 'print'); D.rect(g, -0.01, 0, 0.03, 1.4, 0.01); g.fillStyle = ink('#2a1a10', 'print'); for (const y of [0.5, 0.8, 1.1]) D.rect(g, -0.16, y, 0.32, 0.04, 0.02);
  }, { w: 0.5, h: 1.6, name: 'feather' }),
});
// ---- the snow plateau's bird tale: the mother crane by her reed nest, her four fluffy chicks lost in the snow, the
// great snowy owl on her dead pine. The crane facing right: long grey legs, a white body with a black bustle of
// tail plumes, a long black neck, a white head with a red crown and a long pale beak
const cranePiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#6e7076'); for (const [x, k] of [[-0.3, -0.05], [0.18, 0.04]]) { P2.fillLimb(g, x, 1.9, x, 1.4, x + k, 0.95, 0.14, 0.09); P2.fillLimb(g, x + k, 0.95, x + k, 0.5, x, 0.04, 0.1, 0.07); D.ell(g, x + k, 0.95, 0.07, 0.08); D.poly(g, [[x - 0.09, 0], [x + 0.2, 0], [x + 0.04, 0.12], [x - 0.05, 0.12]]); }
  g.fillStyle = ink('#f7f7f3'); curve(g, [[-0.94, 2.02], [-0.6, 2.5], [-0.04, 2.76], [0.5, 2.7], [0.74, 2.36], [0.56, 1.94], [0.1, 1.68], [-0.5, 1.7]]);
  g.fillStyle = ink('#222428'); for (const [a, L] of [[3.42, 0.86], [3.72, 0.92], [4.02, 0.8], [4.3, 0.6]]) P2.fillLeaf(g, -0.56, 2.24, L, a, 0.24);
  g.fillStyle = ink('#e9e9e3'); curve(g, [[0.4, 2.44], [0, 2.56], [-0.5, 2.36], [-0.84, 1.98, 1], [-0.4, 1.94], [0.1, 1.96]]);
  g.fillStyle = ink('#222428'); P2.fillLimb(g, 0.42, 2.44, 0.92, 2.86, 0.52, 3.66, 0.36, 0.2, 24);
  g.fillStyle = ink('#f7f7f3'); curve(g, [[0.36, 3.7], [0.46, 3.96], [0.7, 4.0], [0.86, 3.82], [0.78, 3.62], [0.56, 3.54]]);
  g.fillStyle = ink('#cfc7a8'); curve(g, [[0.8, 3.88], [1.1, 3.8], [1.4, 3.68, 1], [1.08, 3.68], [0.8, 3.7]]);
  g.fillStyle = ink('#d23a2e', 'print'); curve(g, [[0.46, 3.92], [0.6, 4.0], [0.76, 3.95], [0.7, 3.88], [0.54, 3.86]]);
  g.fillStyle = ink('#222428', 'print'); D.ell(g, 0.7, 3.8, 0.045, 0.05); g.fillStyle = ink('#ffffff', 'print'); D.ell(g, 0.715, 3.82, 0.015, 0.015);
  g.fillStyle = ink('#c9c9c2', 'print'); furMarks(g, [[0.16, 2.36], [-0.12, 2.36], [-0.38, 2.24], [0.04, 2.16], [-0.24, 2.12]], 0.3, 3.7, 0.12);
}, { w: 2.9, h: 4.1, name: 'crane' });
// a chick: a round puff of tawny down, a paler breast, a little dark beak, two thin legs
const chickPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#7a6248'); D.rect(g, -0.14, 0, 0.05, 0.22, 0.02); D.rect(g, 0.08, 0, 0.05, 0.22, 0.02);
  g.fillStyle = ink('#c79a6a'); D.ell(g, 0, 0.5, 0.36, 0.32); D.ell(g, 0.12, 0.86, 0.24, 0.22);
  for (const [x, y] of [[-0.3, 0.68], [-0.36, 0.46], [0.02, 1.06], [-0.1, 1.04]]) D.ell(g, x, y, 0.08, 0.06);
  g.fillStyle = ink('#efe0c4', 'print'); D.ell(g, 0.12, 0.44, 0.2, 0.18);
  g.fillStyle = ink('#3a2a1a'); D.poly(g, [[0.32, 0.9], [0.48, 0.86], [0.32, 0.82]]);
  g.fillStyle = ink('#1e1408', 'print'); D.ell(g, 0.2, 0.92, 0.04, 0.045);
  g.fillStyle = ink('#e8a8a0', 'print'); D.ell(g, 0.24, 0.82, 0.05, 0.03);
}, { w: 1.0, h: 1.2, name: 'chick' });
// the snowy owl on a branch, facing right: a great round white body flecked with dark bars, a round head with two
// short tufts, huge yellow eyes, a little black hooked beak, feathered feet with dark talons
const owlPerchPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#d8d5ca'); curve(g, [[-0.6, 1.0], [-1.0, 0.5], [-1.1, 0.1, 1], [-0.7, 0.16], [-0.36, 0.2, 1], [-0.1, 0.8]]);
  g.fillStyle = ink('#f5f3ec'); curve(g, [[-0.86, 2.4], [-1.06, 1.6], [-0.86, 0.7], [-0.3, 0.26], [0.4, 0.26], [0.92, 0.7], [1.12, 1.6], [0.94, 2.5], [0.3, 2.9], [-0.4, 2.8]]);
  g.fillStyle = ink('#e4e2da'); curve(g, [[-0.6, 2.44], [-0.98, 2.1], [-1.2, 1.4], [-1.22, 0.7], [-1.02, 0.22, 1], [-0.66, 0.6], [-0.36, 1.1], [-0.26, 1.7], [-0.34, 2.24]]);
  g.fillStyle = ink('#f7f6f0'); curve(g, [[-0.62, 3.7], [-0.7, 4.12, 1], [-0.26, 3.86], [0.2, 3.92], [0.64, 3.86], [1.02, 4.12, 1], [0.98, 3.7], [1.08, 3.2], [0.86, 2.68], [0.2, 2.44], [-0.46, 2.66], [-0.7, 3.2]]);
  g.fillStyle = ink('#ece9df'); for (const x of [-0.24, 0.42]) curve(g, [[x - 0.24, 0.5], [x + 0.24, 0.5], [x + 0.28, 0.2], [x, 0.12], [x - 0.28, 0.2]]);
  g.fillStyle = ink('#3a3a40'); for (const x of [-0.24, 0.42]) for (const k of [-0.18, 0, 0.18]) curve(g, [[x + k - 0.07, 0.2], [x + k + 0.07, 0.2], [x + k + 0.06, 0.06], [x + k + 0.02, 0, 1], [x + k - 0.05, 0.07]]);
  g.fillStyle = ink('#e6e2d4', 'print'); D.ell(g, -0.16, 3.18, 0.4, 0.44, 0.2); D.ell(g, 0.56, 3.18, 0.4, 0.44, -0.2);
  g.fillStyle = ink('#f2c23a', 'print'); D.ell(g, -0.12, 3.22, 0.22, 0.22); D.ell(g, 0.52, 3.22, 0.22, 0.22);
  g.fillStyle = ink('#14100c', 'print'); D.ell(g, -0.08, 3.22, 0.12, 0.13); D.ell(g, 0.55, 3.22, 0.12, 0.13);
  g.fillStyle = ink('#ffffff', 'print'); D.ell(g, -0.04, 3.28, 0.04, 0.04); D.ell(g, 0.59, 3.28, 0.04, 0.04);
  g.fillStyle = ink('#2a2622'); curve(g, [[0.1, 3.08], [0.2, 3.16], [0.3, 3.08], [0.26, 2.92], [0.2, 2.8, 1], [0.14, 2.92]]);
  g.fillStyle = ink('#a8a59a', 'print'); curve(g, [[-0.5, 3.52], [-0.1, 3.5], [0.18, 3.34, 1], [-0.12, 3.42], [-0.46, 3.42]]); curve(g, [[0.9, 3.52], [0.5, 3.5], [0.22, 3.34, 1], [0.52, 3.42], [0.86, 3.42]]);
  g.fillStyle = ink('#4a4640', 'print'); for (const [x, y] of [[0.0, 2.2], [0.34, 2.24], [0.68, 2.2], [-0.12, 1.84], [0.2, 1.86], [0.54, 1.86], [0.86, 1.8], [-0.1, 1.46], [0.24, 1.48], [0.58, 1.46], [0.88, 1.4], [0.0, 1.08], [0.34, 1.08], [0.68, 1.06], [0.16, 0.72], [0.5, 0.72]]) P2.fillLimb(g, x - 0.08, y + 0.03, x, y - 0.04, x + 0.08, y + 0.03, 0.035, 0.03);
  for (const [x, y] of [[-0.62, 2.0], [-0.84, 1.66], [-0.52, 1.6], [-0.96, 1.24], [-0.66, 1.2], [-1.04, 0.84], [-0.76, 0.8]]) D.ell(g, x, y, 0.1, 0.025, -0.2);
}, { w: 2.7, h: 4.3, name: 'owlPerch' });
// the owl in flight, seen from the front: a round white body, a round face with its yellow eyes, the tail spread
const owlBodyPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#e8e6de'); D.poly(g, [[-0.5, 0.9], [-0.8, 0.12], [-0.3, 0], [0, 0.1], [0.3, 0], [0.8, 0.12], [0.5, 0.9]]);
  g.fillStyle = ink('#f5f3ec'); D.ell(g, 0, 1.56, 0.84, 0.9);
  g.fillStyle = ink('#f7f6f0'); D.ell(g, 0, 2.66, 0.7, 0.6); D.poly(g, [[-0.52, 3.0], [-0.62, 3.4], [-0.3, 3.16]]); D.poly(g, [[0.52, 3.0], [0.62, 3.4], [0.3, 3.16]]);
  g.fillStyle = ink('#3a3a40'); for (const x of [-0.24, 0.24]) D.poly(g, [[x - 0.14, 0.86], [x + 0.14, 0.86], [x + 0.1, 0.62], [x, 0.7], [x - 0.1, 0.62]]);
  g.fillStyle = ink('#f2c23a', 'print'); D.ell(g, -0.26, 2.72, 0.18, 0.18); D.ell(g, 0.26, 2.72, 0.18, 0.18);
  g.fillStyle = ink('#14100c', 'print'); D.ell(g, -0.26, 2.72, 0.09, 0.1); D.ell(g, 0.26, 2.72, 0.09, 0.1);
  g.fillStyle = ink('#2a2622'); D.poly(g, [[-0.08, 2.58], [0.08, 2.58], [0, 2.36]]);
  g.fillStyle = ink('#4a4640', 'print'); for (let i = 0; i < 12; i++) { const x = -0.6 + (i % 4) * 0.34 + ((i / 4) | 0) * 0.08, y = 1.0 + ((i / 4) | 0) * 0.36; D.poly(g, [[x, y], [x + 0.14, y + 0.03], [x + 0.07, y + 0.07]]); }
  g.fillStyle = ink('#c8c6be', 'print'); D.rect(g, -0.7, 0.18, 1.4, 0.05, 0.02); D.rect(g, -0.6, 0.4, 1.2, 0.05, 0.02);
}, { w: 1.9, h: 3.6, name: 'owlBody' });
// one broad rounded wing, the shoulder at its right end, white with dark bars and fingered tips
const owlWingPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#e6e3d9'); for (const [x, y, a, L] of [[-1.2, 1.84, 2.98, 1.1], [-1.2, 1.72, 3.18, 1.12], [-1.14, 1.58, 3.4, 1.12], [-1.0, 1.48, 3.62, 1.08], [-0.78, 1.42, 3.88, 1.08], [-0.46, 1.38, 4.12, 1.06], [-0.1, 1.34, 4.3, 1.02], [0.3, 1.32, 4.42, 0.98], [0.7, 1.32, 4.52, 0.92], [1.1, 1.32, 4.6, 0.84], [1.5, 1.34, 4.66, 0.74]]) P2.fillLeaf(g, x, y, L, a, 0.36);
  curve(g, [[2.0, 1.8, 1], [1.3, 2.0], [0.3, 2.18], [-0.8, 2.18], [-1.5, 2.0], [-1.4, 1.6], [-0.7, 1.24], [0.4, 1.04], [1.3, 1.02], [2.0, 1.04, 1]]);
  g.fillStyle = ink('#f8f7f2'); curve(g, [[2.0, 1.8, 1], [1.3, 2.0], [0.3, 2.15], [-0.8, 2.15], [-1.36, 1.98], [-0.9, 1.66], [0.2, 1.4], [1.3, 1.32], [2.0, 1.28, 1]]);
  g.fillStyle = ink('#4a4640', 'print'); for (const [x, y, a] of [[-1.2, 1.84, 2.98], [-1.2, 1.72, 3.18], [-1.14, 1.58, 3.4], [-1.0, 1.48, 3.62], [-0.78, 1.42, 3.88], [-0.46, 1.38, 4.12], [-0.1, 1.34, 4.3], [0.3, 1.32, 4.42], [0.7, 1.32, 4.52], [1.1, 1.32, 4.6]]) for (const k of [0.62, 0.86]) D.ell(g, x + Math.cos(a) * k, y + Math.sin(a) * k, 0.028, 0.1, a);
  for (const [x, y] of [[-0.7, 1.86], [-0.2, 1.8], [0.3, 1.74], [0.8, 1.68], [1.3, 1.62], [-0.3, 1.58], [0.2, 1.52], [0.7, 1.48], [1.2, 1.44]]) D.ell(g, x, y, 0.09, 0.022, -0.15);
}, { w: 4.7, h: 2.4, name: 'owlWing' });
Object.assign(K, {
  // the owl's tree: a dead pine, bare and silver, snow on its broken limbs, a dark hollow, a broad limb at the top
  owlTree: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#7c7468'); D.poly(g, [[-0.9, 0], [0.9, 0], [0.5, 0.6], [0.42, 6.4], [0.2, 7.6], [-0.2, 7.6], [-0.42, 6.2], [-0.5, 0.6]]);
    D.poly(g, [[0.3, 6.6], [2.4, 7.2], [2.5, 7.0], [0.4, 6.2]]); D.poly(g, [[-0.3, 4.8], [-2.0, 5.6], [-2.1, 5.4], [-0.36, 4.4]]); D.poly(g, [[0.3, 3.4], [1.7, 4.0], [1.76, 3.8], [0.36, 3.0]]);
    D.poly(g, [[-0.3, 6.9], [-1.4, 7.6], [-1.44, 7.44], [-0.32, 6.6]]); D.poly(g, [[-0.4, 2.4], [-1.3, 2.7], [-1.32, 2.56], [-0.42, 2.2]]);
    g.fillStyle = ink('#ffffff'); D.ell(g, 1.5, 7.18, 1.1, 0.16); D.ell(g, -1.2, 5.5, 0.8, 0.14); D.ell(g, 1.1, 3.9, 0.6, 0.12); D.ell(g, -0.9, 7.42, 0.5, 0.1); D.ell(g, 0, 7.62, 0.26, 0.1);
    D.poly(g, [[-1.6, 0], [1.7, 0], [1.2, 0.36], [0.4, 0.5], [-0.6, 0.48], [-1.3, 0.3]]);
    g.fillStyle = ink('#241e18', 'print'); D.ell(g, 0.04, 4.2, 0.22, 0.32);
    g.fillStyle = ink('#9a9284', 'print'); for (const x of [-0.3, -0.1, 0.14, 0.3]) D.rect(g, x, 0.6, 0.04, 5.6, 0.02);
    g.fillStyle = ink('#5a544a', 'print'); for (const y of [1.2, 2.0, 2.9, 5.2, 6.0]) D.rect(g, -0.4, y, 0.5, 0.04, 0.02);
    g.fillStyle = ink('#dfe8ee', 'print'); D.ell(g, 1.3, 7.12, 0.8, 0.05);
  }, { w: 5.2, h: 8.0, name: 'owlTree' }),
  // the crane's nest: a ring of dry reeds round a hollow of down, tufts of reed standing out of the snow about it
  craneNest: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#b89a62'); for (const [x, h] of [[-1.6, 1.4], [-1.36, 1.8], [-1.1, 1.2], [1.2, 1.6], [1.44, 1.2], [1.66, 1.5]]) D.poly(g, [[x - 0.05, 0], [x + 0.05, 0], [x + 0.02, h], [x - 0.02, h]]);
    g.fillStyle = ink('#8a6a3a'); D.ell(g, 0, 0.36, 1.3, 0.36);
    g.fillStyle = ink('#c9a876'); D.ell(g, 0, 0.5, 1.0, 0.2);
    g.fillStyle = ink('#f3efe4'); D.ell(g, 0, 0.52, 0.7, 0.12);
    g.fillStyle = ink('#ffffff'); D.poly(g, [[-2.0, 0], [2.0, 0], [1.4, 0.16], [-1.4, 0.16]]);
    g.fillStyle = ink('#6b5130', 'print'); for (let i = 0; i < 9; i++) D.rect(g, -1.2 + i * 0.27, 0.2 + (i % 3) * 0.08, 0.36, 0.035, 0.02);
    g.fillStyle = ink('#7a5a2a', 'print'); for (const [x, h] of [[-1.6, 1.4], [-1.36, 1.8], [1.2, 1.6], [1.66, 1.5]]) D.ell(g, x, h - 0.12, 0.06, 0.18);
  }, { w: 4.2, h: 2.0, name: 'craneNest' }),
  // a heap of drift snow a chick hides behind
  snowHeap: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#f6f8fa'); for (const [x, y, r] of [[-0.8, 0.4, 0.7], [0.5, 0.42, 0.8], [-0.1, 0.8, 0.7], [0.9, 0.3, 0.5]]) D.ell(g, x, y, r, r * 0.8);
    D.rect(g, -1.5, 0, 3.0, 0.4, 0.1);
    g.fillStyle = ink('#d6e0e8', 'print'); D.ell(g, 0.3, 0.3, 0.7, 0.16); D.ell(g, -0.8, 0.2, 0.5, 0.12);
  }, { w: 3.2, h: 1.6, name: 'snowHeap' }),
  // a snowball (the owl's gust drives them along the ground)
  snowball: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#f7f9fb'); D.ell(g, 0, 0.34, 0.36, 0.34);
    g.fillStyle = ink('#cfdbe4', 'print'); D.ell(g, 0.1, 0.22, 0.2, 0.1); g.fillStyle = ink('#ffffff', 'print'); D.ell(g, -0.12, 0.46, 0.08, 0.06);
  }, { w: 0.8, h: 0.75, name: 'snowball' }),
});
// a crane in flight, side on, facing right: the long neck and beak forward, legs trailing, both wings raised
const craneFlyPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#6e7076'); P2.fillLimb(g, -0.6, 0.92, -1.4, 0.82, -2.16, 0.7, 0.13, 0.07);
  g.fillStyle = ink('#c9cbd0'); curve(g, [[-0.3, 1.0], [-0.7, 1.7], [-1.1, 2.5, 1], [-0.76, 2.52], [-0.56, 2.66, 1], [-0.28, 2.4], [0.02, 2.2, 1], [0.24, 1.6], [0.3, 1.1]]);
  g.fillStyle = ink('#222428'); for (const [a, L] of [[2.86, 0.62], [3.1, 0.7], [3.36, 0.6]]) P2.fillLeaf(g, -0.62, 0.98, L, a, 0.26);
  g.fillStyle = ink('#222428'); P2.fillLimb(g, 0.56, 1.02, 1.1, 1.0, 1.56, 1.24, 0.24, 0.13, 20);
  g.fillStyle = ink('#f7f7f3'); curve(g, [[-0.86, 0.96], [-0.4, 1.2], [0.2, 1.26], [0.7, 1.12], [0.76, 0.98], [0.4, 0.78], [-0.2, 0.72], [-0.66, 0.84]]);
  curve(g, [[-0.3, 1.04], [-0.2, 1.8], [0.06, 2.6], [0.36, 3.16, 1], [0.6, 2.9], [0.86, 2.76, 1], [0.86, 2.44], [0.98, 2.2, 1], [0.8, 1.9], [0.8, 1.6, 1], [0.56, 1.06]]);
  curve(g, [[1.46, 1.2], [1.56, 1.36], [1.74, 1.36], [1.84, 1.24], [1.74, 1.12], [1.56, 1.1]]);
  g.fillStyle = ink('#cfc7a8'); curve(g, [[1.8, 1.3], [2.08, 1.24], [2.36, 1.18, 1], [2.06, 1.16], [1.8, 1.17]]);
  g.fillStyle = ink('#d23a2e', 'print'); curve(g, [[1.54, 1.31], [1.64, 1.38], [1.76, 1.34], [1.7, 1.29]]); g.fillStyle = ink('#222428', 'print'); D.ell(g, 1.74, 1.25, 0.032, 0.034);
  curve(g, [[0.2, 2.86], [0.36, 3.12, 1], [0.58, 2.88], [0.82, 2.74, 1], [0.82, 2.46], [0.94, 2.2, 1], [0.78, 2.0], [0.66, 2.3], [0.5, 2.58]]);
  g.fillStyle = ink('#c9c9c2', 'print'); for (const [x, y] of [[0.0, 1.5], [0.24, 1.5], [0.46, 1.44], [0.12, 1.9], [0.36, 1.86], [0.58, 1.8], [0.24, 2.26], [0.46, 2.2]]) P2.fillLeaf(g, x, y, 0.32, 1.3, 0.14);
}, { w: 4.8, h: 3.3, name: 'craneFly' });
// ---- the marsh's firefly tale: the old toad on the deep pool's bank, the frogs of his choir, the great catfish under
// the pool. The toad facing right: a squat warty olive body, a pale throat, gold eyes with a bar of a pupil on two
// bumps, a lily-leaf cap, little round spectacles, a reed cane
const toadPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#8a6a3a'); D.rect(g, 1.02, 0, 0.08, 1.5, 0.03); D.ell(g, 1.05, 1.5, 0.1, 0.08);
  g.fillStyle = ink('#857c44'); curve(g, [[-0.98, 0.66], [-0.78, 1.2], [-0.3, 1.56], [0.3, 1.58], [0.8, 1.36], [0.98, 1.0], [0.92, 0.5], [0.6, 0.12], [-0.2, 0.06], [-0.8, 0.2]]);
  g.fillStyle = ink('#e3d6a0'); curve(g, [[0.14, 0.98], [0.62, 1.04], [0.95, 0.98], [0.9, 0.5], [0.58, 0.14], [0.2, 0.2], [0.04, 0.56]]);
  g.fillStyle = ink('#6f6739'); curve(g, [[-0.98, 0.36], [-0.8, 0.8], [-0.36, 0.78], [-0.16, 0.42], [0.1, 0.14], [0.22, 0.1], [0.24, 0, 1], [-0.86, 0, 1]]);
  g.fillStyle = ink('#6f6739'); curve(g, [[0.36, 0.66], [0.58, 0.68], [0.66, 0.36], [0.72, 0.12], [0.94, 0.08], [0.92, 0, 1], [0.46, 0, 1], [0.42, 0.34]]); P2.fillLimb(g, 0.62, 0.74, 0.86, 0.66, 1.04, 0.92, 0.18, 0.15); for (const y of [0.86, 0.94, 1.02]) D.ell(g, 1.08, y, 0.08, 0.04);
  g.fillStyle = ink('#857c44'); D.ell(g, 0.54, 1.52, 0.3, 0.27); D.ell(g, -0.06, 1.55, 0.28, 0.25);
  g.fillStyle = ink('#5f9a4a'); curve(g, [[-0.62, 1.7, 1], [-0.3, 1.92], [0.2, 2.02], [0.74, 1.84, 1], [0.46, 1.74], [0.16, 1.8], [-0.2, 1.7]]);
  g.fillStyle = ink('#3f7a34', 'print'); P2.fillLimb(g, -0.5, 1.74, 0.1, 1.94, 0.64, 1.84, 0.03, 0.02);
  g.fillStyle = ink('#e0b23a', 'print'); D.ell(g, 0.58, 1.5, 0.17, 0.16); D.ell(g, -0.03, 1.53, 0.15, 0.14);
  g.fillStyle = ink('#1a140a', 'print'); D.ell(g, 0.6, 1.5, 0.11, 0.035); D.ell(g, -0.01, 1.53, 0.1, 0.032);
  g.fillStyle = ink('#c9a43c', 'print'); D.poly(g, band(0.58, 1.5, 0.2, 0.235, 0, Math.PI * 1.02, 16)); D.poly(g, band(0.58, 1.5, 0.2, 0.235, Math.PI, Math.PI * 2.02, 16)); P2.fillLimb(g, 0.78, 1.44, 0.98, 1.3, 0.92, 1.02, 0.018, 0.014);
  g.fillStyle = ink('#3a3418', 'print'); P2.fillLimb(g, 0.02, 1.14, 0.5, 1.0, 0.98, 1.16, 0.05, 0.035); D.ell(g, 0.84, 1.28, 0.03, 0.02);
  g.fillStyle = ink('#5a5428', 'print'); for (const [x, y, r] of [[-0.62, 1.0, 0.09], [-0.36, 1.3, 0.08], [-0.3, 0.98, 0.06], [-0.1, 1.24, 0.06], [-0.56, 0.56, 0.08], [-0.3, 0.46, 0.06], [-0.8, 0.8, 0.05]]) D.ell(g, x, y, r, r * 0.8);
}, { w: 2.4, h: 2.1, name: 'toad' });
// a frog of the choir sitting on a lily pad, facing right, its throat puffed for a note
const frogPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#4f8a3a'); D.ell(g, 0, 0.13, 0.64, 0.12);
  g.fillStyle = ink('#3e7a2e', 'print'); D.poly(g, [[-0.05, 0.13], [0.64, 0.17], [0.62, 0.08]]);
  g.fillStyle = ink('#6aa848'); curve(g, [[-0.42, 0.26], [-0.34, 0.5], [-0.08, 0.76], [0.22, 0.8], [0.42, 0.64], [0.4, 0.4], [0.26, 0.2], [-0.2, 0.14]]);
  g.fillStyle = ink('#6aa848'); D.ell(g, 0.24, 0.79, 0.12, 0.11); D.ell(g, 0.0, 0.81, 0.11, 0.1);
  g.fillStyle = ink('#f0e6b0'); curve(g, [[0.1, 0.52], [0.4, 0.56], [0.48, 0.4], [0.36, 0.24], [0.14, 0.26]]);
  g.fillStyle = ink('#5a9640'); curve(g, [[-0.46, 0.2], [-0.36, 0.42], [-0.12, 0.38], [0.02, 0.2], [0.14, 0.13], [0.12, 0.08, 1], [-0.42, 0.08, 1]]); curve(g, [[0.12, 0.36], [0.24, 0.36], [0.26, 0.18], [0.38, 0.12], [0.36, 0.07, 1], [0.14, 0.07, 1]]);
  g.fillStyle = ink('#f2d25a', 'print'); D.ell(g, 0.26, 0.8, 0.07, 0.07); D.ell(g, 0.01, 0.82, 0.062, 0.062);
  g.fillStyle = ink('#1a2a10', 'print'); D.ell(g, 0.27, 0.8, 0.045, 0.035); D.ell(g, 0.02, 0.82, 0.04, 0.03); P2.fillLimb(g, 0.06, 0.62, 0.24, 0.55, 0.42, 0.62, 0.025, 0.02);
  g.fillStyle = ink('#2f5a22', 'print'); for (const [x, y] of [[-0.24, 0.5], [-0.08, 0.62], [-0.12, 0.46]]) D.ell(g, x, y, 0.045, 0.035);
}, { w: 1.4, h: 1.0, name: 'frog' });
// the great catfish surfacing, side on and facing right: a broad flat head, a wide grin, long whiskers, small eyes, a
// dark olive back, a pale belly, a long tail with a fringed fin
const catfishPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#3a4436'); curve(g, [[-2.2, 0.72], [-2.7, 1.0], [-3.3, 1.7, 1], [-3.06, 0.96], [-3.36, 0.24, 1], [-2.7, 0.44]]);
  g.fillStyle = ink('#3a4436'); curve(g, [[-1.0, 1.4], [-0.72, 1.98], [-0.36, 2.24, 1], [0.0, 2.1], [0.5, 1.7]]); curve(g, [[-1.2, 0.4], [-1.0, 0.06], [-0.4, 0.02, 1], [-0.3, 0.3]]);
  g.fillStyle = ink('#4e5a44'); curve(g, [[-2.6, 0.72], [-1.8, 1.14], [-0.6, 1.6], [0.8, 1.86], [1.9, 1.74], [2.5, 1.3], [2.62, 0.84], [2.3, 0.4], [1.5, 0.12], [0.3, 0.08], [-1.1, 0.3], [-2.1, 0.5]]);
  g.fillStyle = ink('#d8cfa6'); curve(g, [[-2.0, 0.58], [-0.6, 0.62], [0.9, 0.6], [2.0, 0.72], [2.56, 0.74], [2.3, 0.4], [1.5, 0.13], [0.3, 0.09], [-1.1, 0.31]]);
  g.fillStyle = ink('#3a4436'); curve(g, [[1.0, 0.72], [0.8, 0.36], [0.3, 0.16, 1], [0.36, 0.5], [0.66, 0.8]]);
  g.fillStyle = ink('#2e3428', 'print'); P2.fillLimb(g, 1.62, 0.92, 2.1, 0.7, 2.58, 0.92, 0.07, 0.05);
  g.fillStyle = ink('#2e3428'); P2.fillLimb(g, 2.36, 1.02, 3.0, 1.36, 3.36, 0.86, 0.11, 0.05); P2.fillLimb(g, 2.24, 0.94, 2.9, 0.8, 3.0, 0.2, 0.11, 0.05); P2.fillLimb(g, 1.94, 0.6, 2.1, 0.24, 2.44, 0.1, 0.09, 0.045);
  g.fillStyle = ink('#f2e6a8', 'print'); D.ell(g, 1.96, 1.36, 0.15, 0.14); g.fillStyle = ink('#14100c', 'print'); D.ell(g, 1.98, 1.36, 0.08, 0.1); P2.fillLimb(g, 1.72, 1.52, 1.98, 1.62, 2.2, 1.46, 0.05, 0.03); D.ell(g, 2.42, 1.2, 0.03, 0.025);
  g.fillStyle = ink('#ffffff', 'print'); D.ell(g, 2.01, 1.4, 0.03, 0.03);
  g.fillStyle = ink('#3a4436', 'print'); for (const [x, y, r] of [[-1.6, 0.92, 0.1], [-1.1, 1.14, 0.12], [-0.6, 1.06, 0.1], [-0.2, 1.36, 0.14], [0.3, 1.14, 0.11], [0.7, 1.5, 0.13], [1.2, 1.24, 0.11], [1.3, 1.6, 0.08], [-0.7, 1.42, 0.07]]) D.ell(g, x, y, r * 1.3, r * 0.8, 0.3);
  g.fillStyle = ink('#6a7660', 'print'); P2.fillLimb(g, 1.36, 1.3, 1.16, 0.96, 1.34, 0.66, 0.04, 0.03);
}, { w: 6.9, h: 2.3, name: 'catfish' });
// the catfish dazed, floating belly up: the pale belly on top, a little dark back below, whiskers drooping, X eyes
const catfishDazedPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#3a4436'); curve(g, [[-2.2, 0.62], [-2.7, 0.8], [-3.3, 1.3, 1], [-3.06, 0.72], [-3.34, 0.1, 1], [-2.7, 0.36]]);
  g.fillStyle = ink('#4e5a44'); curve(g, [[-2.6, 0.58], [-1.8, 0.86], [-0.6, 1.16], [0.8, 1.32], [1.9, 1.2], [2.5, 0.86], [2.6, 0.5], [2.2, 0.16], [1.2, 0.05], [-0.4, 0.08], [-1.8, 0.32]]);
  g.fillStyle = ink('#d8cfa6'); curve(g, [[-2.0, 0.7], [-0.6, 1.14], [0.8, 1.3], [1.9, 1.18], [2.42, 0.86], [1.8, 0.68], [0.6, 0.66], [-0.9, 0.56]]);
  g.fillStyle = ink('#3a4436'); curve(g, [[0.7, 0.98], [0.86, 1.3], [1.2, 1.62, 1], [1.28, 1.26], [1.1, 0.96]]);
  g.fillStyle = ink('#c4b98e', 'print'); for (let i = 0; i < 4; i++) P2.fillLimb(g, -1.3 + i * 0.6, 0.72, -1.2 + i * 0.6, 0.9, -1.02 + i * 0.6, 0.98, 0.03, 0.02);
  g.fillStyle = ink('#2e3428'); P2.fillLimb(g, 2.4, 0.66, 3.0, 0.7, 3.2, 0.06, 0.11, 0.05); P2.fillLimb(g, 2.24, 0.5, 2.6, 0.36, 2.66, 0.05, 0.1, 0.05);
  g.fillStyle = ink('#c24a3a'); curve(g, [[2.36, 0.72], [2.66, 0.74], [2.78, 0.56], [2.6, 0.46], [2.36, 0.56]]);
  g.fillStyle = ink('#14100c', 'print'); D.poly(g, [[1.72, 0.26], [2.04, 0.54], [1.99, 0.59], [1.67, 0.31]]); D.poly(g, [[1.67, 0.54], [1.99, 0.26], [2.04, 0.31], [1.72, 0.59]]);
}, { w: 6.9, h: 1.7, name: 'catfishDazed' });
Object.assign(K, {
  // a stone lantern on the pool's bank: a square foot, a post, the fire box with its window, a wide roof and a knob
  stoneLantern: () => glowy(P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#8a8674'); D.poly(g, [[-0.7, 0], [0.7, 0], [0.56, 0.28], [-0.56, 0.28]]);
    g.fillStyle = ink('#9a9682'); D.rect(g, -0.2, 0.26, 0.4, 1.1, 0.04);
    g.fillStyle = ink('#8a8674'); D.poly(g, [[-0.56, 1.34], [0.56, 1.34], [0.46, 1.5], [-0.46, 1.5]]);
    g.fillStyle = ink('#a4a08c'); D.rect(g, -0.44, 1.48, 0.88, 0.78, 0.04);
    g.fillStyle = ink('#3a362c'); D.rect(g, -0.24, 1.6, 0.48, 0.52, 0.06);
    g.fillStyle = ink('#6a6448', 'print'); D.rect(g, -0.2, 1.64, 0.4, 0.44, 0.05);
    g.fillStyle = ink('#7c7866'); D.poly(g, [[-0.86, 2.22], [0.86, 2.22], [0.5, 2.6], [-0.5, 2.6]]); D.ell(g, 0, 2.7, 0.16, 0.14);
    g.fillStyle = ink('#6f8a4a', 'print'); D.ell(g, -0.5, 2.3, 0.22, 0.05); D.ell(g, 0.3, 0.06, 0.3, 0.05); D.ell(g, -0.14, 0.9, 0.06, 0.14);
    g.fillStyle = ink('#6a6656', 'print'); D.rect(g, -0.44, 1.48, 0.88, 0.04, 0.01); D.rect(g, -0.2, 0.7, 0.4, 0.03, 0.01);
  }, { w: 1.9, h: 2.9, name: 'stoneLantern' }), (g) => D.rect(g, -0.2, 1.64, 0.4, 0.44, 0.05)),
  // a ball of pond mud the catfish spits
  mudball: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#5a4628'); D.ell(g, 0, 0.32, 0.34, 0.3); D.ell(g, 0.28, 0.5, 0.12, 0.1); D.ell(g, -0.3, 0.18, 0.1, 0.08);
    g.fillStyle = ink('#7a6440', 'print'); D.ell(g, -0.08, 0.42, 0.12, 0.07); g.fillStyle = ink('#4f7a3a', 'print'); D.rect(g, 0.04, 0.5, 0.2, 0.04, 0.02);
  }, { w: 0.9, h: 0.75, name: 'mudball' }),
});
// ---- the giant's hollow's stone tale: the old mountain goat by the singing stones, the stones themselves, the rock
// pangolin who sleeps under the hollow's west scree. An annular band (scales, horns, carved rings) as a polygon.
const band = (cx, cy, r0, r1, a0, a1, n = 14, sy = 1) => { const o = [], i = [];
  for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * sy]); i.unshift([cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * sy]); }
  return [...o, ...i]; };
// the old goat facing right on four thin legs: a shaggy cream coat with a fringe under the belly, a long white beard,
// heavy horns curling back over his neck, a red collar with a brass bell
const goatPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#bdb39a'); hindLeg(g, -0.42, 0.95, 0.62); foreLeg(g, 0.42, 0.95, 0.62);
  g.fillStyle = ink('#ece6d4'); curve(g, [[-0.86, 1.32], [-1.1, 1.62], [-1.24, 1.56, 1], [-1.14, 1.32], [-0.94, 1.12]]);
  g.fillStyle = ink('#ddd4be'); curve(g, [[-0.98, 1.0], [-0.84, 0.62, 1], [-0.62, 0.8], [-0.5, 0.52, 1], [-0.26, 0.76], [-0.1, 0.5, 1], [0.12, 0.76], [0.3, 0.52, 1], [0.5, 0.8], [0.74, 0.62, 1], [0.9, 1.0], [0.4, 1.2], [-0.6, 1.2]]);
  g.fillStyle = ink('#ece6d4'); curve(g, [[-1.0, 1.1], [-0.88, 1.44], [-0.4, 1.56], [0.2, 1.52], [0.56, 1.66], [0.82, 1.92], [1.14, 1.8], [1.1, 1.4], [0.94, 1.02], [0.5, 0.82], [-0.5, 0.8], [-0.88, 0.86]]);
  g.fillStyle = ink('#e2dac6'); hindLeg(g, -0.7, 1.06, 0.72); foreLeg(g, 0.66, 1.0, 0.68);
  g.fillStyle = ink('#4a3a2a'); for (const [x, w] of [[-0.7, 0.72], [0.66, 0.68]]) D.poly(g, [[x - 0.13 * w, 0], [x + 0.3 * w, 0], [x + 0.26 * w, 0.1], [x - 0.12 * w, 0.12]]);
  g.fillStyle = ink('#f8f4ea'); curve(g, [[0.98, 1.6], [1.38, 1.56], [1.34, 1.24], [1.24, 0.9, 1], [1.14, 1.1], [1.02, 0.94, 1], [0.98, 1.26]]);
  g.fillStyle = ink('#f2ecdc'); curve(g, [[0.7, 1.78], [0.84, 2.02], [1.1, 2.0], [1.34, 1.82], [1.58, 1.66], [1.56, 1.5], [1.3, 1.46], [1.0, 1.52], [0.8, 1.6]]);
  g.fillStyle = ink('#8a7656'); D.poly(g, band(0.62, 1.96, 0.24, 0.42, -0.25, Math.PI * 1.22, 22));
  g.fillStyle = ink('#d8cfb8'); curve(g, [[0.92, 1.92], [0.74, 1.92], [0.54, 1.76, 1], [0.76, 1.72], [0.92, 1.78]]);
  g.fillStyle = ink('#6a5a40', 'print'); for (let k = 0; k < 7; k++) { const a = -0.05 + k * 0.56; D.ell(g, 0.62 + Math.cos(a) * 0.33, 1.96 + Math.sin(a) * 0.33, 0.085, 0.018, a); }
  g.fillStyle = ink('#b8433a'); curve(g, [[0.64, 1.5], [0.86, 1.34], [1.06, 1.3], [1.08, 1.42], [0.9, 1.46], [0.7, 1.62]]);
  g.fillStyle = ink('#d8a83a'); D.ell(g, 0.92, 1.22, 0.11, 0.12); g.fillStyle = ink('#7a5a1a', 'print'); D.ell(g, 0.92, 1.15, 0.035, 0.03);
  beastEye(g, ink, 1.14, 1.82, 0.05); g.fillStyle = ink('#2a2018', 'print'); D.ell(g, 1.54, 1.62, 0.04, 0.03); P2.fillLimb(g, 1.34, 1.54, 1.44, 1.5, 1.52, 1.54, 0.02, 0.02);
  g.fillStyle = ink('#ffffff', 'print'); P2.fillLimb(g, 1.02, 1.9, 1.14, 1.97, 1.26, 1.9, 0.05, 0.03);
  g.fillStyle = ink('#c8bea4', 'print'); furMarks(g, [[-0.5, 1.36], [-0.2, 1.4], [0.1, 1.38], [0.4, 1.4], [-0.4, 1.12], [-0.05, 1.14], [0.3, 1.14], [-0.2, 0.92], [0.15, 0.92]], 0.2, 4.1);
}, { w: 3.3, h: 2.6, name: 'goat' });
// a singing stone: a tall standing stone, a little crooked, its face carved with a ring and a groove (they glow when it
// sings), moss at its foot. The carving's shape is the glow's shape too.
const ringCarve = (g) => { D.poly(g, band(0, 1.62, 0.2, 0.3, 0, Math.PI * 2, 22)); D.rect(g, -0.05, 0.62, 0.1, 0.72, 0.04); D.ell(g, 0, 1.62, 0.07, 0.07); };
const ringStonePiece = () => glowy(P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#8f897a'); D.poly(g, [[-0.62, 0], [0.6, 0], [0.66, 0.6], [0.56, 1.5], [0.46, 2.3], [0.2, 2.62], [-0.18, 2.56], [-0.46, 2.2], [-0.6, 1.4], [-0.68, 0.6]]);
  g.fillStyle = ink('#a6a092', 'print'); D.poly(g, [[-0.5, 0.1], [0.08, 0.1], [0.1, 2.4], [-0.16, 2.48], [-0.4, 2.14], [-0.52, 1.4]]);
  g.fillStyle = ink('#5a564a', 'print'); ringCarve(g);
  g.fillStyle = ink('#6f8a4a', 'print'); D.ell(g, -0.32, 0.08, 0.36, 0.09); D.ell(g, 0.36, 0.06, 0.24, 0.07); D.ell(g, 0.4, 2.2, 0.1, 0.16);
  g.fillStyle = ink('#7a7466', 'print'); D.rect(g, -0.5, 0.9, 0.3, 0.025, 0.01); D.rect(g, 0.26, 2.0, 0.22, 0.025, 0.01); D.rect(g, 0.3, 0.4, 0.24, 0.025, 0.01);
}, { w: 1.5, h: 2.8, name: 'ringStone' }), ringCarve);
// the rock pangolin, side on, facing right: a long bronze back of overlapping scales, a tapering scaly tail, a small
// pink face with a long snout, a cross brow, short legs with big digging claws
const pangoScales = (g, ink, xs, top, bot, rows, back = Math.PI * 1.12) => {   // overlapping scales between two edges, tail first, so each row laps the one behind it
  const lerp = (ys, x) => { for (let i = 1; i < xs.length; i++) if (x <= xs[i]) { const k = (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[i - 1] + (ys[i] - ys[i - 1]) * k; } return ys[ys.length - 1]; };
  const n = Math.round((xs[xs.length - 1] - xs[0]) / 0.2);
  for (let i = 0; i <= n; i++) { const x = xs[0] + (xs[xs.length - 1] - xs[0]) * i / n, t = lerp(top, x), b = lerp(bot, x), th = t - b, L = Math.max(0.16, Math.min(0.42, th * 0.42)), m = Math.max(1, Math.min(rows, Math.round(th / 0.24)));
    for (let r = 0; r < m; r++) { const y = b + th * ((r + 0.5 + (i % 2) * 0.35) / (m + 0.3)); if (y > t - 0.05) continue;
      g.fillStyle = ink('#54391f', 'print'); P2.fillLeaf(g, x + L * 0.5, y, L * 1.12, back, 0.5); g.fillStyle = ink((i + r) % 3 ? '#a37c4e' : '#8c683f', 'print'); P2.fillLeaf(g, x + L * 0.5, y + 0.012, L * 0.92, back, 0.42); } } };
const pangolinPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#a87c68'); hindLeg(g, -0.42, 0.55, 0.85); foreLeg(g, 0.44, 0.55, 0.85);
  g.fillStyle = ink('#7a5836'); curve(g, [[1.02, 0.9], [0.72, 1.42], [0.1, 1.76], [-0.7, 1.68], [-1.3, 1.24], [-1.8, 0.7], [-2.36, 0.16, 1], [-1.8, 0.1], [-1.2, 0.3], [-0.8, 0.4], [0.2, 0.36], [0.86, 0.5]]);
  pangoScales(g, ink, [-2.1, -1.8, -1.3, -0.7, 0.1, 0.72, 0.92], [0.42, 0.7, 1.22, 1.66, 1.74, 1.4, 1.1], [0.14, 0.12, 0.3, 0.42, 0.4, 0.5, 0.6], 5);
  g.fillStyle = ink('#c89a84'); hindLeg(g, -0.72, 0.62, 1.0); foreLeg(g, 0.76, 0.62, 1.0);
  g.fillStyle = ink('#d8b09a'); curve(g, [[0.8, 0.7], [0.86, 1.08], [1.16, 1.2], [1.5, 0.98], [1.82, 0.74], [2.1, 0.66], [2.1, 0.54], [1.7, 0.48], [1.2, 0.46]]);
  g.fillStyle = ink('#7a5836'); curve(g, [[0.78, 1.02], [0.98, 1.3], [1.3, 1.2], [1.52, 1.0], [1.2, 1.04], [0.96, 0.96]]);
  g.fillStyle = ink('#c89a84'); D.ell(g, 0.98, 0.92, 0.09, 0.12, 0.3);
  beastEye(g, ink, 1.34, 0.88, 0.06); g.fillStyle = ink('#3a2a1a', 'print'); D.ell(g, 2.09, 0.62, 0.05, 0.05); P2.fillLimb(g, 1.5, 0.62, 1.7, 0.56, 1.92, 0.6, 0.02, 0.02); D.poly(g, [[1.18, 1.02], [1.46, 0.98], [1.46, 1.02], [1.2, 1.08]]);
  g.fillStyle = ink('#3a2a1a', 'print'); for (const x of [-0.72, 0.76]) for (const k of [0.06, 0.15, 0.24]) D.poly(g, [[x + k, 0.09], [x + k + 0.05, 0.09], [x + k + 0.07, 0]]);
}, { w: 4.8, h: 1.9, name: 'pangolin' });
// curled up in a ball: rings of scales round a hidden face, the tail wrapped over the front; spun when it rolls
const pangolinBallPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#7a5836'); D.ell(g, 0, 1.2, 1.2, 1.2);
  for (let r = 0; r < 4; r++) { const R = 1.08 - r * 0.24, n = 15 - r * 3, L = 0.5 - r * 0.05;
    for (let i = 0; i < n; i++) { const a = (i + r * 0.5) / n * Math.PI * 2, x = Math.cos(a) * R, y = 1.2 + Math.sin(a) * R, d = a + Math.PI / 2 + 0.42;
      const cl = Math.min(L, 1.16 - Math.hypot(x + Math.cos(d) * L, y - 1.2 + Math.sin(d) * L) > 0 ? L : L * 0.75);
      g.fillStyle = ink('#54391f', 'print'); P2.fillLeaf(g, x, y, cl * 1.08, d, 0.46); g.fillStyle = ink((i + r) % 3 ? '#a37c4e' : '#8c683f', 'print'); P2.fillLeaf(g, x, y, cl * 0.92, d, 0.38); } }
  g.fillStyle = ink('#54391f', 'print'); D.ell(g, 0.06, 1.14, 0.36, 0.3);
  g.fillStyle = ink('#d8b09a', 'print'); curve(g, [[-0.2, 1.18], [0, 1.36], [0.24, 1.26], [0.38, 1.04], [0.14, 0.98], [-0.12, 1.0]]);
  g.fillStyle = ink('#3a2a1a', 'print'); D.ell(g, 0.12, 1.18, 0.045, 0.05); D.ell(g, 0.36, 1.06, 0.035, 0.035);
}, { w: 2.5, h: 2.45, name: 'pangolinBall' });
// flat on its back with its legs in the air, its soft pink belly up, the tail flopped, X eyes, its tongue out
const pangolinDazedPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#c89a84'); for (const [x, s] of [[-0.74, -0.14], [-0.3, -0.06], [0.24, 0.08], [0.66, 0.16]]) { curve(g, [[x - 0.16, 0.8], [x + 0.16, 0.8], [x + 0.12 + s, 1.24], [x + 0.2 + s, 1.48], [x + s, 1.56], [x - 0.12 + s, 1.4]]); }
  g.fillStyle = ink('#7a5836'); curve(g, [[1.0, 0.62], [0.9, 0.24], [0.2, 0.05], [-0.7, 0.05], [-1.3, 0.12], [-1.9, 0.06], [-2.4, 0.3, 1], [-1.8, 0.52], [-1.3, 0.72], [-0.7, 0.96], [0.2, 1.0], [0.8, 0.9]]);
  pangoScales(g, ink, [-2.0, -1.3, -0.7, 0.2, 0.86], [0.42, 0.62, 0.66, 0.66, 0.6], [0.1, 0.14, 0.08, 0.08, 0.3], 3, Math.PI * 0.9);
  g.fillStyle = ink('#e8c4b0'); curve(g, [[-1.2, 0.72], [-0.6, 1.02], [0.2, 1.06], [0.92, 0.86], [0.7, 0.62], [0, 0.54], [-0.8, 0.56]]);
  g.fillStyle = ink('#d8b09a'); curve(g, [[0.8, 0.84], [1.1, 0.9], [1.5, 0.62], [1.98, 0.32], [2.02, 0.2], [1.7, 0.16], [1.2, 0.24], [0.86, 0.42]]);
  g.fillStyle = ink('#c2546a'); curve(g, [[1.78, 0.24], [2.1, 0.22], [2.32, 0.08], [2.2, 0.04], [1.9, 0.1]]);
  g.fillStyle = ink('#14100c', 'print'); D.poly(g, [[1.12, 0.46], [1.36, 0.68], [1.32, 0.72], [1.08, 0.5]]); D.poly(g, [[1.08, 0.68], [1.32, 0.46], [1.36, 0.5], [1.12, 0.72]]);
  g.fillStyle = ink('#3a2a1a', 'print'); for (const [x, s] of [[-0.74, -0.14], [-0.3, -0.06], [0.24, 0.08], [0.66, 0.16]]) for (const k of [-0.06, 0.03, 0.12]) D.poly(g, [[x + s + k - 0.02, 1.45], [x + s + k + 0.04, 1.45], [x + s + k + 0.02, 1.56]]);
  g.fillStyle = ink('#d4a894', 'print'); for (let i = 0; i < 4; i++) P2.fillLimb(g, -0.8 + i * 0.42, 0.72, -0.66 + i * 0.42, 0.8, -0.5 + i * 0.42, 0.72, 0.025, 0.02);
}, { w: 4.8, h: 1.7, name: 'pangolinDazed' });
// ---- the plateau's snowman tale pieces. The snow-hare child, upright, facing right: white fur, long ears with pink
// insides, a red knit hat with a pompom, a blue scarf with a fringe, big feet
const hareKidPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#f4f6f8'); D.ell(g, -0.42, 0.15, 0.36, 0.14); D.ell(g, 0.3, 0.15, 0.38, 0.14);
  g.fillStyle = ink('#f7f9fb'); D.ell(g, 0, 0.82, 0.62, 0.72);
  g.fillStyle = ink('#ffffff', 'print'); D.ell(g, 0.08, 0.72, 0.4, 0.5);
  g.fillStyle = ink('#eef2f6'); D.ell(g, -0.62, 1.0, 0.12, 0.32, 0.4); D.ell(g, 0.62, 0.98, 0.12, 0.3, -0.5);
  g.fillStyle = ink('#f7f9fb'); D.ell(g, 0.08, 1.9, 0.56, 0.5);
  g.fillStyle = ink('#f4f6f8'); D.ell(g, -0.26, 2.74, 0.15, 0.52, 0.22); D.ell(g, 0.2, 2.8, 0.15, 0.54, -0.12);
  g.fillStyle = ink('#f2b8c0', 'print'); D.ell(g, -0.26, 2.78, 0.07, 0.38, 0.22); D.ell(g, 0.2, 2.84, 0.07, 0.4, -0.12);
  g.fillStyle = ink('#c8402e'); D.poly(g, band(0.08, 2.02, 0.0, 0.54, 0.25, Math.PI - 0.25, 12)); D.rect(g, -0.46, 2.06, 1.08, 0.16, 0.06);
  g.fillStyle = ink('#f4e8d8'); D.ell(g, 0.08, 2.58, 0.15, 0.13);
  g.fillStyle = ink('#9a2a1e', 'print'); for (let i = 0; i < 6; i++) D.rect(g, -0.36 + i * 0.17, 2.24, 0.04, 0.24, 0.02);
  g.fillStyle = ink('#3a6aa8'); D.poly(g, [[-0.5, 1.5], [0.66, 1.52], [0.7, 1.36], [-0.46, 1.32]]); D.poly(g, [[0.36, 1.4], [0.58, 1.38], [0.66, 0.9], [0.44, 0.9]]);
  g.fillStyle = ink('#f4e8d8', 'print'); for (let i = 0; i < 3; i++) D.rect(g, 0.46 + i * 0.07, 0.8, 0.03, 0.12, 0.01);
  g.fillStyle = ink('#2a6098', 'print'); for (let i = 0; i < 4; i++) D.rect(g, -0.3 + i * 0.26, 1.34, 0.06, 0.16, 0.02);
  g.fillStyle = ink('#1a1820', 'print'); D.ell(g, 0.32, 1.92, 0.08, 0.1); g.fillStyle = ink('#ffffff', 'print'); D.ell(g, 0.34, 1.96, 0.03, 0.03);
  g.fillStyle = ink('#e88a9a', 'print'); D.ell(g, 0.62, 1.78, 0.07, 0.05); g.fillStyle = ink('#f5c0c8', 'print'); D.ell(g, 0.28, 1.66, 0.12, 0.06);
  g.fillStyle = ink('#c8ccd4', 'print'); D.rect(g, 0.56, 1.72, 0.18, 0.015, 0.005); D.rect(g, 0.56, 1.66, 0.16, 0.015, 0.005);
}, { w: 1.9, h: 3.4, name: 'hareKid' });
// a big snowball, centre at (0, 1), radius 1: packed snow with a shaded underside, a few clumps and bits of leaf
// rolled into it (they show it turning as it rolls)
const bigSnowballPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#f4f6f8'); D.ell(g, 0, 1, 1, 1);
  g.fillStyle = ink('#d6dee6', 'print'); D.ell(g, 0.1, 0.62, 0.78, 0.5);
  g.fillStyle = ink('#ffffff', 'print'); D.ell(g, -0.34, 1.42, 0.36, 0.26, -0.5);
  g.fillStyle = ink('#c4cfd8', 'print'); for (const [x, y, r] of [[0.5, 1.3, 0.14], [-0.5, 0.7, 0.12], [0.2, 0.3, 0.1], [-0.1, 1.7, 0.09], [0.72, 0.82, 0.1]]) D.ell(g, x, y, r, r * 0.8);
  g.fillStyle = ink('#7a6a4a', 'print'); D.ell(g, -0.6, 1.1, 0.06, 0.03, 0.6); D.ell(g, 0.36, 0.56, 0.05, 0.025, -0.4);
  g.fillStyle = ink('#6a8a4a', 'print'); D.ell(g, 0.62, 1.52, 0.07, 0.03, 0.9);
}, { w: 2.1, h: 2.1, name: 'bigSnowball' });
// the snowman's head: a snowball with coal eyes, a carrot nose sticking out to the side, a coal smile; his twig arms
// (one card: the twig that joins them hides behind his middle)
const snowHeadPiece = () => { const [pts, paint] = bigSnowballPiece(); return [pts, (P) => { paint(P); P.layer((g) => {
  g.fillStyle = '#1e1c22'; D.ell(g, -0.3, 1.28, 0.12, 0.13); D.ell(g, 0.26, 1.3, 0.12, 0.13); for (let i = 0; i < 5; i++) { const a = Math.PI * (1.2 + i * 0.15); D.ell(g, Math.cos(a) * 0.46, 0.92 + Math.sin(a) * 0.3, 0.07, 0.07); }
}, '#1e1c22', { lip: 0.3 }); }]; };
const snowNosePiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#e8782a'); D.poly(g, [[-0.1, 0.2], [0.9, 0.08], [-0.08, 0.0]]);
  g.fillStyle = ink('#c45a1a', 'print'); D.rect(g, 0.16, 0.04, 0.025, 0.12, 0.01); D.rect(g, 0.4, 0.05, 0.025, 0.08, 0.01);
}, { w: 2.0, h: 0.25, name: 'snowNose' });
const snowArmsPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#6a4a2e'); D.rect(g, -1.0, 0.5, 2.0, 0.1, 0.03);
  D.poly(g, [[-0.3, 0.5], [-1.5, 0.86], [-1.5, 0.94], [-0.3, 0.6]]); D.poly(g, [[-1.1, 0.8], [-1.36, 1.1], [-1.32, 1.12], [-1.04, 0.82]]); D.poly(g, [[-1.3, 0.88], [-1.48, 0.7], [-1.44, 0.68], [-1.24, 0.86]]);
  D.poly(g, [[0.3, 0.5], [1.5, 0.98], [1.5, 1.06], [0.3, 0.6]]); D.poly(g, [[1.0, 0.82], [1.16, 1.2], [1.2, 1.2], [1.06, 0.82]]); D.poly(g, [[1.24, 0.94], [1.46, 0.78], [1.5, 0.82], [1.28, 0.98]]);
}, { w: 3.1, h: 1.3, name: 'snowArms' });
// the hare's snow house: a little igloo of snow blocks with a round door and a red curtain, a carrot sign
const hareHousePiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#eef2f6'); D.poly(g, band(0, 0, 0, 1.5, 0, Math.PI, 20, 0.86));
  g.fillStyle = ink('#d2dbe4', 'print'); for (let r = 0; r < 4; r++) { const y = 0.26 + r * 0.3, w = Math.sqrt(Math.max(0, 1 - (y / 1.29) ** 2)) * 1.5; D.rect(g, -w + 0.04, y, 2 * w - 0.08, 0.025, 0.01);
    for (let i = 0; i < 5; i++) { const x = -w + (i + (r % 2) * 0.5) * (2 * w / 5); if (x > -w + 0.1 && x < w - 0.1) D.rect(g, x, y - 0.29, 0.025, 0.29, 0.01); } }
  g.fillStyle = ink('#2a3040'); D.poly(g, band(0.25, 0, 0, 0.5, 0, Math.PI, 12, 1.25));
  g.fillStyle = ink('#c8402e'); D.poly(g, [[-0.2, 0.62], [0.7, 0.62], [0.62, 0.3], [0.5, 0.56], [0.25, 0.18], [0.0, 0.56], [-0.12, 0.3]]);
  g.fillStyle = ink('#ffffff', 'print'); D.ell(g, -0.6, 1.0, 0.3, 0.1, 0.4);
}, { w: 3.1, h: 1.4, name: 'hareHouse' });
// the woolly mammoth, side on, facing right: a high domed head, a humped shaggy back frosted with snow, long curling
// tusks, a trunk (down, raised to trumpet, or limp), pillar legs. Down: slumped on his belly, legs splayed, X eyes.
// Sat: on his haunches, trunk curled, a sleepy smile.
const mammothDraw = (pose) => (g, ink) => {
  const low = pose === 'down' || pose === 'sit', by = low ? 1.75 : 2.4, hx = 2.2, hy = low ? 2.6 : 3.6, s = low ? 0.83 : 1;
  const fur = '#6a4630', fur2 = '#56382a', tip = '#8a6448', B = (pts) => pts.map(([x, y, c]) => [x, by + y * s, c]);
  const pillar = (x, h, w) => { curve(g, [[x, h], [x + w, h], [x + w * 0.96, h * 0.5], [x + w * 1.06, 0.12], [x + w * 1.08, 0, 1], [x - w * 0.06, 0, 1], [x - w * 0.02, 0.14], [x + w * 0.04, h * 0.5]]); };
  const nails = (x, w) => { g.fillStyle = ink('#d8c8a8', 'print'); for (const k of [0.36, 0.64, 0.92]) D.ell(g, x + w * k, 0.08, 0.1, 0.09); };
  if (!low) { g.fillStyle = ink('#46301f'); pillar(-1.55, 2.0, 0.78); pillar(0.35, 2.0, 0.76); }
  if (pose === 'down') { g.fillStyle = ink(fur2); curve(g, [[-2.2, 0.2], [-3.3, 0.0, 1], [-3.62, 0.1], [-3.6, 0.6], [-3.1, 0.7], [-2.2, 1.0]]); curve(g, [[1.2, 0.2], [2.2, 0.0, 1], [2.62, 0.1], [2.6, 0.58], [2.1, 0.66], [1.2, 1.0]]); g.fillStyle = ink('#d8c8a8', 'print'); for (const x of [-3.56, 2.56]) for (const y of [0.14, 0.32, 0.5]) D.ell(g, x, y, 0.06, 0.08); }
  if (pose === 'sit') { g.fillStyle = ink(fur2); curve(g, [[-2.8, 0.5], [-2.4, 1.2], [-1.6, 1.1], [-1.1, 0.5], [-0.7, 0.18], [-0.7, 0, 1], [-2.6, 0, 1]]); pillar(0.96, 1.5, 0.78); nails(0.96, 0.78); }
  g.fillStyle = ink('#4a3020'); P2.fillLimb(g, -2.7, by + 0.7 * s, -3.4, by + 0.4 * s, -3.2, by - 0.5 * s, 0.24, 0.1); P2.fillLeaf(g, -3.2, by - 0.36 * s, 0.5, -1.7, 0.3);
  g.fillStyle = ink(fur2); curve(g, B([[-2.7, -0.2], [-2.3, -1.45, 1], [-2.0, -0.95], [-1.5, -1.65, 1], [-1.2, -1.0], [-0.6, -1.75, 1], [-0.3, -1.05], [0.3, -1.65, 1], [0.6, -1.0], [1.15, -1.55, 1], [1.5, -0.8], [1.8, 0]]));
  g.fillStyle = ink(fur); curve(g, B([[-2.95, 0.1], [-2.75, 0.9], [-2.0, 1.44], [-0.8, 1.66], [0.4, 1.96], [1.3, 1.8], [1.9, 1.0], [1.9, 0], [1.6, -0.85, 1], [1.2, -0.6], [0.85, -1.05, 1], [0.4, -0.7], [0, -1.15, 1], [-0.45, -0.75], [-0.95, -1.1, 1], [-1.35, -0.7], [-1.85, -1.05, 1], [-2.2, -0.6], [-2.6, -0.85, 1]]));
  g.fillStyle = ink(tip, 'print'); for (const [x, y] of [[-2.3, 0.6], [-1.8, 0.95], [-1.3, 0.5], [-0.8, 1.05], [-0.3, 0.6], [0.2, 1.2], [0.7, 0.7], [-2.1, 0], [-1.5, -0.1], [-0.9, 0], [-0.3, -0.1], [0.3, 0.1], [0.9, 0], [-1.2, -0.45], [-0.1, -0.5], [0.6, -0.4]]) P2.fillLeaf(g, x, by + y * s, 0.55, -1.8, 0.09);
  g.fillStyle = ink('#f4f6f8'); curve(g, B([[-2.68, 0.98], [-2.0, 1.46], [-0.8, 1.7], [0.4, 2.0], [1.25, 1.84], [1.55, 1.5], [1.1, 1.62], [0.8, 1.42, 1], [0.4, 1.66], [-0.2, 1.36, 1], [-0.7, 1.48], [-1.3, 1.12, 1], [-1.7, 1.26], [-2.3, 0.84, 1]]));
  g.fillStyle = ink('#d6dee6', 'print'); for (const [x, y] of [[-1.7, 1.42], [-0.4, 1.62], [0.7, 1.78]]) D.ell(g, x, by + y * s, 0.24, 0.05, 0.25);
  if (!low) { g.fillStyle = ink(fur); pillar(-2.35, 2.2, 0.96); pillar(1.0, 2.1, 0.92); nails(-2.35, 0.96); nails(1.0, 0.92); g.fillStyle = ink(tip, 'print'); for (const x of [-2.1, -1.8, 1.24, 1.54]) P2.fillLeaf(g, x, 1.5, 0.5, -1.6, 0.09); }
  // the trunk, behind the near tusk
  const trunk = () => { g.fillStyle = ink(fur2);
    if (pose === 'up') { P2.fillLimb(g, hx + 0.7, hy - 0.2, hx + 1.7, hy - 0.2, hx + 1.75, hy + 0.9, 0.72, 0.42, 24); P2.fillLimb(g, hx + 1.75, hy + 0.9, hx + 1.8, hy + 1.5, hx + 2.02, hy + 1.6, 0.42, 0.3); }
    else if (pose === 'down') { P2.fillLimb(g, hx + 0.75, hy - 0.3, hx + 1.2, hy - 1.4, hx + 1.4, hy - 1.9, 0.72, 0.42, 24); P2.fillLimb(g, hx + 1.4, hy - 1.9, hx + 1.6, hy - 2.36, hx + 2.06, hy - 2.34, 0.42, 0.26); }
    else { P2.fillLimb(g, hx + 0.72, hy - 0.3, hx + 1.25, hy - 1.1, hx + 1.02, hy - 1.9, 0.76, 0.42, 24); P2.fillLimb(g, hx + 1.02, hy - 1.9, hx + 0.95, hy - 2.42, hx + 1.44, hy - 2.36, 0.42, 0.26); } };
  g.fillStyle = ink('#d8ccb0'); D.poly(g, band(hx + 1.0, hy - 0.86, 0.66, 0.84, Math.PI * 0.98, Math.PI * 2.08, 24));
  g.fillStyle = ink(fur); curve(g, [[hx - 1.0, hy], [hx - 0.78, hy + 0.72], [hx - 0.2, hy + 1.12], [hx + 0.45, hy + 1.04], [hx + 0.92, hy + 0.5], [hx + 1.04, hy - 0.3], [hx + 0.7, hy - 0.9], [hx + 0.1, hy - 1.1], [hx - 0.7, hy - 0.8]]);
  trunk();
  g.fillStyle = ink('#4a3020', 'print'); for (let i = 0; i < 5; i++) { const k = (i + 1) / 6; const [x, y] = pose === 'up' ? [hx + 1.15 + k * 0.6, hy - 0.05 + k * k * 1.0] : pose === 'down' ? [hx + 0.9 + k * 0.5, hy - 0.5 - k * 1.4] : [hx + 0.98 + Math.sin(k * 3) * 0.06, hy - 0.6 - k * 1.3]; D.ell(g, x, y, 0.17, 0.018, pose === 'up' ? 0.9 - k * 0.8 : 0.1); }
  g.fillStyle = ink(fur2); curve(g, [[hx - 0.2, hy + 0.5], [hx - 0.72, hy + 0.62], [hx - 1.08, hy + 0.1], [hx - 0.96, hy - 0.62], [hx - 0.62, hy - 0.86, 1], [hx - 0.3, hy - 0.36], [hx - 0.08, hy + 0.1]]);
  g.fillStyle = ink('#f4f6f8'); curve(g, [[hx - 0.72, hy + 0.76], [hx - 0.2, hy + 1.16], [hx + 0.45, hy + 1.08], [hx + 0.76, hy + 0.74, 1], [hx + 0.4, hy + 0.84], [hx + 0.16, hy + 0.66, 1], [hx - 0.2, hy + 0.86]]);
  if (pose === 'down') { g.fillStyle = ink('#14100c', 'print'); const ex = hx + 0.5, ey = hy + 0.2; D.poly(g, [[ex - 0.14, ey - 0.14], [ex + 0.14, ey + 0.14], [ex + 0.1, ey + 0.18], [ex - 0.18, ey - 0.1]]); D.poly(g, [[ex - 0.14, ey + 0.14], [ex + 0.14, ey - 0.14], [ex + 0.18, ey - 0.1], [ex - 0.1, ey + 0.18]]); }
  else if (pose === 'sit') { g.fillStyle = ink('#14100c', 'print'); D.poly(g, band(hx + 0.5, hy + 0.12, 0.1, 0.15, 0.3, Math.PI - 0.3, 8)); }
  else { g.fillStyle = ink('#f3e7cb', 'print'); D.ell(g, hx + 0.52, hy + 0.2, 0.17, 0.14); beastEye(g, ink, hx + 0.55, hy + 0.2, 0.1); g.fillStyle = ink('#3a2418', 'print'); D.poly(g, [[hx + 0.26, hy + 0.48], [hx + 0.78, hy + 0.34], [hx + 0.78, hy + 0.41], [hx + 0.28, hy + 0.56]]); }
  g.fillStyle = ink(tip, 'print'); for (const [x, y] of [[-0.66, 0.3], [-0.5, -0.1], [-0.7, -0.3], [0.1, -0.5], [0.3, -0.7]]) P2.fillLeaf(g, hx + x, hy + y, 0.34, -1.7, 0.1);
  // the near tusk: a long ivory curl forward and up
  g.fillStyle = ink('#f2ead6'); D.poly(g, band(hx + 1.15, hy - 1.0, 0.7, 0.92, Math.PI * 0.95, Math.PI * 2.15, 28));
  g.fillStyle = ink('#d8ccb0', 'print'); D.poly(g, band(hx + 1.15, hy - 1.0, 0.72, 0.77, Math.PI * 1.1, Math.PI * 2.0, 24));
};
const mammothPiece = (pose) => P2.drawnPiece(mammothDraw(pose), { w: 9.0, h: pose === 'down' ? 4.5 : pose === 'sit' ? 4.6 : 6.4, name: 'mammoth' });
// the forest's acorn tale: the great hollow oak, its shakeable children, a springy toadstool, the squirrel child Tori, the
// thieving jay, the stag beetle (standing, flying, on his back) and the dead tree he fells for a bridge
const greatOakPiece = () => P2.drawnPiece((g, ink) => {
  const bark = '#7a5534', dk = '#5c3e26', lt = '#96704a';
  g.fillStyle = ink('#4f6a2c'); for (const [x, y, rx, ry] of [[-2.9, 7.2, 1.9, 1.4], [2.9, 7.4, 1.9, 1.4], [0, 8.9, 2.6, 1.5], [-1.7, 8.2, 1.9, 1.4], [1.8, 8.3, 1.9, 1.4]]) D.ell(g, x, y, rx, ry);
  g.fillStyle = ink(bark); P2.fillLimb(g, -0.7, 4.2, -1.8, 5.2, -2.9, 6.6, 0.9, 0.4); P2.fillLimb(g, 0.8, 4.4, 1.9, 5.4, 2.8, 6.8, 0.9, 0.4);
  curve(g, [[-1.36, 5.4], [-1.2, 3.4], [-1.34, 1.5], [-2.5, 0.3], [-2.9, 0, 1], [2.9, 0, 1], [2.4, 0.36], [1.34, 1.5], [1.2, 3.4], [1.4, 5.4], [0.5, 6.6], [-0.4, 6.6]]);
  g.fillStyle = ink(lt, 'print'); for (const [x0, y0, x1, y1] of [[-1.0, 5.0, -1.1, 3.4], [-0.6, 6.0, -0.7, 4.6], [0.9, 5.6, 0.95, 4.0], [1.05, 3.4, 1.2, 1.7], [-1.1, 2.6, -1.5, 1.1], [0.4, 6.2, 0.45, 5.2]]) P2.fillLimb(g, x0, y0, (x0 + x1) / 2 + 0.1, (y0 + y1) / 2, x1, y1, 0.09, 0.05);
  g.fillStyle = ink(dk, 'print'); for (const [x0, y0, x1, y1] of [[-0.8, 4.4, -0.95, 1.6], [0.7, 4.6, 0.86, 3.4], [-1.9, 0.6, -1.3, 1.2], [1.9, 0.6, 1.3, 1.3], [0.1, 6.0, 0.05, 5.0]]) P2.fillLimb(g, x0, y0, (x0 + x1) / 2 - 0.08, (y0 + y1) / 2, x1, y1, 0.08, 0.05);
  // the hollow: a rim of old bark, dark inside, a store of acorns on its sill
  g.fillStyle = ink(lt); curve(g, [[-0.86, 2.6], [-0.6, 3.6], [0.05, 3.98], [0.7, 3.5], [0.86, 2.6], [0.6, 1.9], [0, 1.66], [-0.62, 1.9]]);
  g.fillStyle = ink('#2a1a10', 'print'); curve(g, [[-0.64, 2.6], [-0.44, 3.36], [0.05, 3.7], [0.52, 3.3], [0.66, 2.6], [0.44, 2.08], [0, 1.9], [-0.46, 2.08]]);
  g.fillStyle = ink('#c79a4e', 'print'); for (const [x, y] of [[-0.3, 2.12], [-0.06, 2.06], [0.2, 2.12], [-0.18, 2.3], [0.08, 2.3]]) D.ell(g, x, y, 0.12, 0.13); g.fillStyle = ink('#7a5230', 'print'); for (const [x, y] of [[-0.3, 2.2], [-0.06, 2.14], [0.2, 2.2], [-0.18, 2.38], [0.08, 2.38]]) D.ell(g, x, y, 0.13, 0.05);
  // the sweet sap: an amber trickle down the right of the trunk
  g.fillStyle = ink('#e0962a', 'print'); P2.fillLimb(g, 1.0, 3.3, 1.12, 2.7, 1.04, 1.9, 0.16, 0.1); D.ell(g, 1.04, 1.86, 0.12, 0.15); g.fillStyle = ink('#ffd98a', 'print'); D.ell(g, 1.02, 2.9, 0.03, 0.14);
  g.fillStyle = ink('#64823a'); for (const [x, y, rx, ry] of [[-3.4, 6.7, 1.5, 1.05], [3.4, 6.9, 1.5, 1.05], [-1.9, 6.9, 1.5, 0.95], [2.0, 7.0, 1.5, 0.95], [0.1, 7.6, 2.0, 1.2]]) D.ell(g, x, y, rx, ry);
  g.fillStyle = ink('#7f9c48'); for (const [x, y, rx, ry] of [[-2.7, 7.9, 1.2, 0.8], [2.6, 8.1, 1.2, 0.8], [0, 9.2, 1.6, 0.8], [-0.9, 8.3, 1.1, 0.7]]) D.ell(g, x, y, rx, ry);
  g.fillStyle = ink('#94b058', 'print'); furMarks(g, [[-3.2, 7.0], [-2.4, 7.3], [-1.4, 7.2], [-0.4, 7.9], [0.6, 7.8], [1.6, 7.4], [2.6, 7.4], [3.6, 7.2], [-2.6, 8.2], [-0.6, 9.4], [0.6, 9.4], [2.5, 8.4], [-1.0, 8.6]], 0.42, 5.2, 0.5);
  g.fillStyle = ink('#c79a4e', 'print'); for (const [x, y] of [[-3.0, 6.5], [-1.7, 6.7], [0.3, 7.1], [1.8, 6.7], [3.3, 6.6], [-0.7, 7.6]]) D.ell(g, x, y, 0.12, 0.16);
}, { w: 10.2, h: 10.6, name: 'greatOak' });
const oakPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#4f6a2c'); for (const [x, y, rx, ry] of [[-1.4, 4.4, 1.3, 1.0], [1.4, 4.5, 1.3, 1.0], [0, 5.5, 1.6, 1.0]]) D.ell(g, x, y, rx, ry);
  g.fillStyle = ink('#7a5534'); P2.fillLimb(g, 0, 2.6, -0.7, 3.2, -1.3, 4.0, 0.42, 0.2); P2.fillLimb(g, 0.05, 2.8, 0.8, 3.3, 1.3, 4.1, 0.4, 0.2); curve(g, [[-0.42, 3.4], [-0.36, 1.6], [-0.9, 0.1], [-1.0, 0, 1], [1.0, 0, 1], [0.86, 0.12], [0.36, 1.6], [0.42, 3.4], [0, 4.2]]);
  g.fillStyle = ink('#5c3e26', 'print'); for (const [x, y] of [[-0.16, 2.6], [0.12, 1.9], [-0.1, 1.1], [0.2, 2.9]]) P2.fillLimb(g, x, y, x + 0.04, y - 0.3, x, y - 0.6, 0.06, 0.03);
  g.fillStyle = ink('#64823a'); for (const [x, y, rx, ry] of [[-1.7, 4.0, 1.1, 0.75], [1.7, 4.1, 1.1, 0.75], [0, 4.6, 1.5, 0.9]]) D.ell(g, x, y, rx, ry);
  g.fillStyle = ink('#7f9c48'); for (const [x, y, rx, ry] of [[-1.1, 5.1, 0.9, 0.55], [1.0, 5.2, 0.9, 0.55], [0, 5.9, 0.9, 0.5]]) D.ell(g, x, y, rx, ry);
  g.fillStyle = ink('#94b058', 'print'); furMarks(g, [[-1.6, 4.2], [-0.6, 4.7], [0.4, 4.7], [1.5, 4.3], [-1.1, 5.3], [0.9, 5.4], [0, 6.0]], 0.34, 5.2, 0.5);
  g.fillStyle = ink('#c79a4e', 'print'); for (const [x, y] of [[-1.9, 3.7], [-1.2, 3.8], [-0.3, 4.1], [0.7, 4.1], [1.4, 3.8], [2.0, 3.9]]) D.ell(g, x, y, 0.13, 0.17); g.fillStyle = ink('#7a5230', 'print'); for (const [x, y] of [[-1.9, 3.82], [-1.2, 3.92], [-0.3, 4.22], [0.7, 4.22], [1.4, 3.92], [2.0, 4.02]]) D.ell(g, x, y, 0.14, 0.06);
}, { w: 6.0, h: 6.7, name: 'oak' });
const springShroomPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#f0e2c0'); curve(g, [[-0.42, 0.9], [-0.36, 0.4], [-0.56, 0, 1], [0.56, 0, 1], [0.36, 0.4], [0.42, 0.9]]);
  g.fillStyle = ink('#e6cfa0'); curve(g, [[-1.3, 0.92], [-0.6, 0.74], [0.6, 0.74], [1.3, 0.92], [0, 1.08]]);
  g.fillStyle = ink('#d8432e'); curve(g, [[-1.56, 0.94], [-1.4, 1.36], [-0.8, 1.74], [0, 1.88], [0.8, 1.74], [1.4, 1.36], [1.56, 0.94], [0.8, 0.88], [0, 0.86], [-0.8, 0.88]]);
  g.fillStyle = ink('#f07a58', 'print'); curve(g, [[-1.2, 1.36], [-0.7, 1.66], [0, 1.78], [-0.3, 1.6], [-0.8, 1.42]]);
  g.fillStyle = ink('#fff4dc', 'print'); for (const [x, y, r] of [[-0.95, 1.14, 0.17], [-0.3, 1.42, 0.2], [0.42, 1.2, 0.22], [1.02, 1.2, 0.14], [0.3, 1.66, 0.12]]) D.ell(g, x, y, r * 1.15, r * 0.85);
  g.fillStyle = ink('#c9b080', 'print'); P2.fillLimb(g, -0.34, 0.5, 0, 0.42, 0.34, 0.5, 0.05, 0.05); P2.fillLimb(g, -0.38, 0.28, 0, 0.18, 0.38, 0.28, 0.05, 0.05);
}, { w: 3.3, h: 2.0, name: 'springShroom' });
const squirrelPiece = () => P2.drawnPiece((g, ink) => {
  const fur = '#b5673a', dk = '#8a4a26', cream = '#f3e4c8';
  g.fillStyle = ink(dk); curve(g, [[-0.3, 0.24], [-0.9, 0.3], [-1.3, 0.9], [-1.24, 1.7], [-1.42, 2.2], [-1.16, 2.62], [-0.72, 2.6], [-0.5, 2.24], [-0.7, 1.96], [-0.62, 1.4], [-0.3, 0.9]]);
  g.fillStyle = ink('#d58a54'); curve(g, [[-0.5, 0.46], [-0.86, 0.6], [-1.06, 1.1], [-1.0, 1.72], [-1.16, 2.2], [-0.98, 2.4], [-0.84, 2.1], [-0.84, 1.5], [-0.6, 0.9]]);
  g.fillStyle = ink(dk); curve(g, [[0.36, 1.86], [0.42, 2.2], [0.5, 2.42, 1], [0.62, 2.16], [0.6, 1.84]]);
  g.fillStyle = ink(fur); curve(g, [[-0.42, 0.5], [-0.38, 1.0], [-0.06, 1.34], [0.3, 1.3], [0.46, 0.9], [0.4, 0.4], [0.1, 0.12], [-0.3, 0.16]]);
  g.fillStyle = ink(cream); curve(g, [[0.12, 1.2], [0.44, 1.1], [0.46, 0.7], [0.3, 0.3], [0.08, 0.5], [0.04, 0.9]]);
  g.fillStyle = ink(shade(fur, -0.06)); curve(g, [[-0.44, 0.3], [-0.34, 0.72], [0.0, 0.7], [0.12, 0.3], [0.4, 0.14], [0.44, 0, 1], [-0.34, 0, 1]]);
  g.fillStyle = ink(fur); curve(g, [[-0.1, 1.5], [0.0, 1.9], [0.36, 2.04], [0.68, 1.86], [0.9, 1.56], [0.78, 1.34], [0.44, 1.22], [0.08, 1.24]]);
  g.fillStyle = ink(cream); curve(g, [[0.3, 1.32], [0.46, 1.52], [0.76, 1.54], [0.88, 1.5], [0.78, 1.32], [0.5, 1.22]]);
  g.fillStyle = ink(dk); curve(g, [[-0.04, 1.8], [-0.06, 2.2], [0.04, 2.52, 1], [0.22, 2.22], [0.26, 1.9]]);
  g.fillStyle = ink('#c79a4e'); curve(g, [[0.44, 0.98], [0.5, 0.68], [0.66, 0.52, 1], [0.82, 0.7], [0.86, 0.98]]); g.fillStyle = ink('#7a5230'); curve(g, [[0.38, 0.96], [0.46, 1.14], [0.66, 1.2], [0.86, 1.12], [0.92, 0.96]]); D.rect(g, 0.62, 1.16, 0.07, 0.12, 0.02);
  g.fillStyle = ink(fur); P2.fillLimb(g, 0.14, 1.06, 0.36, 0.8, 0.62, 0.86, 0.2, 0.14); g.fillStyle = ink(cream, 'print'); D.ell(g, 0.62, 0.86, 0.06, 0.05);
  g.fillStyle = ink('#4f7a3a'); curve(g, [[-0.02, 1.36], [0.3, 1.24], [0.66, 1.3], [0.6, 1.16], [0.3, 1.1], [0.0, 1.2]]); P2.fillLeaf(g, 0.02, 1.24, 0.4, 3.9, 0.36);
  beastEye(g, ink, 0.54, 1.68, 0.075); g.fillStyle = ink('#3a2010', 'print'); D.ell(g, 0.89, 1.54, 0.045, 0.036); P2.fillLimb(g, 0.62, 1.4, 0.72, 1.36, 0.82, 1.4, 0.022, 0.02);
  g.fillStyle = ink('#e8a090', 'print'); D.ell(g, 0.42, 1.5, 0.075, 0.05); curve(g, [[0.02, 1.96], [0.0, 2.16], [0.05, 2.34, 1], [0.13, 2.16], [0.16, 1.96]]);
  g.fillStyle = ink(dk, 'print'); furMarks(g, [[-0.2, 1.06], [-0.04, 0.96], [-0.2, 0.5], [0, 0.52]], 0.14);
}, { w: 2.9, h: 2.8, name: 'squirrel' });
const jayPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#2f3a52'); for (const [a, L] of [[2.95, 0.9], [3.14, 0.96], [3.33, 0.86]]) P2.fillLeaf(g, -0.42, 0.62, L, a, 0.2);
  g.fillStyle = ink('#3a4a68'); curve(g, [[0.1, 0.72], [-0.16, 1.2], [-0.56, 1.62, 1], [-0.3, 1.56], [-0.2, 1.72, 1], [0.04, 1.5], [0.18, 1.6, 1], [0.34, 1.2], [0.4, 0.76]]);
  g.fillStyle = ink('#c89a80'); curve(g, [[-0.6, 0.62], [-0.2, 0.86], [0.36, 0.94], [0.74, 0.76], [0.6, 0.5], [0.1, 0.32], [-0.4, 0.42]]);
  g.fillStyle = ink('#4a80c0'); curve(g, [[0.24, 0.76], [0.0, 1.0], [-0.44, 1.12, 1], [-0.36, 0.94], [-0.6, 0.84, 1], [-0.4, 0.72], [-0.5, 0.56, 1], [-0.06, 0.54], [0.2, 0.6]]);
  g.fillStyle = ink('#f0e6d6', 'print'); for (const [x, y] of [[-0.24, 0.98], [-0.32, 0.8], [-0.22, 0.64]]) D.rect(g, x, y, 0.2, 0.045, 0.02);
  g.fillStyle = ink('#c89a80'); curve(g, [[0.5, 0.74], [0.54, 1.0], [0.66, 1.22, 1], [0.8, 1.1], [1.0, 1.0], [1.04, 0.84], [0.88, 0.7], [0.66, 0.66]]);
  g.fillStyle = ink('#2a2018'); curve(g, [[1.0, 0.96], [1.18, 0.9], [1.32, 0.78, 1], [1.12, 0.8], [0.98, 0.8]]);
  g.fillStyle = ink('#2a2018', 'print'); curve(g, [[0.86, 0.8], [1.0, 0.78], [0.94, 0.66], [0.8, 0.7]]); g.fillStyle = ink('#f3e7cb', 'print'); D.ell(g, 0.86, 0.94, 0.062, 0.062); g.fillStyle = ink('#14100c', 'print'); D.ell(g, 0.875, 0.94, 0.036, 0.04);
}, { w: 2.9, h: 1.8, name: 'jay' });
const BT = { shell: '#5a2e1c', dk: '#38190e', lt: '#8a4a2a', belly: '#7a5236', horn: '#451f10' };
const beetleHorns = (g, ink, x, y, s = 1) => {   // the pincers: two antler jaws, the far one behind
  const P = (pts, dy) => pts.map(([a, b, c]) => [x + a * s, y + (b + dy) * s, c]);
  g.fillStyle = ink(shade(BT.horn, -0.12)); curve(g, P([[0, 0.1], [0.5, 0.36], [1.1, 0.42], [1.5, 0.16], [1.6, -0.2, 1], [1.72, 0.22], [1.4, 0.66], [0.96, 0.72], [0.9, 0.98, 1], [0.76, 0.7], [0.3, 0.56], [-0.06, 0.4]], 0.34));
  g.fillStyle = ink(BT.horn); curve(g, P([[0, 0.02], [0.5, -0.1], [1.0, 0.0], [1.5, 0.36], [1.66, 0.9, 1], [1.4, 0.64], [1.18, 0.44], [1.16, 0.74, 1], [0.96, 0.32], [0.5, 0.24], [0, 0.4]], 0));
};
const beetlePiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(shade(BT.dk, -0.1)); for (const [hx, kx, fx] of [[-1.0, -1.9, -2.2], [0.2, -0.3, -0.5], [1.0, 1.5, 1.7]]) { P2.fillLimb(g, hx, 0.9, (hx + kx) / 2, 1.3, kx, 0.95, 0.2, 0.15); P2.fillLimb(g, kx, 0.95, (kx + fx) / 2, 0.5, fx, 0.05, 0.14, 0.08); }
  g.fillStyle = ink(BT.belly); curve(g, [[-1.9, 0.9], [-0.6, 0.56], [0.9, 0.62], [1.7, 0.96], [0.4, 1.2], [-1.2, 1.2]]);
  g.fillStyle = ink(BT.shell); curve(g, [[-2.3, 0.86], [-2.2, 1.5], [-1.5, 2.16], [-0.5, 2.44], [0.4, 2.3], [0.76, 1.8], [0.74, 1.1], [0.2, 0.9], [-1.0, 0.8]]);
  g.fillStyle = ink(BT.shell); curve(g, [[0.6, 1.0], [0.52, 1.7], [0.74, 2.2], [1.2, 2.16], [1.58, 1.8], [1.62, 1.16], [1.2, 0.86]]);
  beetleHorns(g, ink, 1.94, 1.2, 1.0);
  g.fillStyle = ink(shade(BT.shell, -0.1)); curve(g, [[1.46, 1.0], [1.46, 1.62], [1.84, 1.86], [2.2, 1.66], [2.26, 1.16], [1.9, 0.86]]);
  g.fillStyle = ink(BT.dk); for (const [hx, kx, fx] of [[-0.7, -1.4, -1.5], [0.7, 0.4, 0.5], [1.3, 2.0, 2.3]]) { P2.fillLimb(g, hx, 0.86, (hx + kx) / 2, 1.24, kx, 0.84, 0.22, 0.17); P2.fillLimb(g, kx, 0.84, (kx + fx) / 2, 0.4, fx, 0, 0.16, 0.09); P2.fillLimb(g, fx, 0.05, fx + 0.1, 0.06, fx + 0.24, 0, 0.1, 0.05); }
  g.fillStyle = ink(BT.lt, 'print'); curve(g, [[-1.96, 1.44], [-1.36, 2.04], [-0.5, 2.3], [0.1, 2.24], [-0.6, 2.08], [-1.4, 1.7]]); curve(g, [[0.7, 1.86], [0.84, 2.1], [1.16, 2.06], [1.36, 1.84], [1.0, 1.9]]);
  g.fillStyle = ink(BT.dk, 'print'); P2.fillLimb(g, -2.16, 1.06, -0.9, 1.34, 0.66, 1.42, 0.05, 0.05); for (const y of [0.0, 0.32]) P2.fillLimb(g, -1.8, 1.4 + y, -0.8, 1.66 + y, 0.56, 1.66 + y * 0.9, 0.03, 0.03);
  g.fillStyle = ink('#ffcf5a', 'print'); D.ell(g, 1.92, 1.5, 0.13, 0.12); g.fillStyle = ink('#14100c', 'print'); D.ell(g, 1.95, 1.5, 0.06, 0.08); D.poly(g, [[1.7, 1.72], [2.12, 1.58], [2.12, 1.64], [1.72, 1.8]]); P2.fillLimb(g, 1.88, 1.16, 2.02, 1.1, 2.16, 1.2, 0.035, 0.03);
  g.fillStyle = ink('#e8b08a', 'print'); D.ell(g, 1.76, 1.32, 0.08, 0.05);
}, { w: 7.6, h: 2.7, name: 'beetle' });
const beetleFlyPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#e6dcc0'); curve(g, [[-0.2, 1.7], [-0.9, 2.6], [-2.2, 3.4], [-3.0, 3.3], [-2.8, 2.6], [-1.6, 1.9], [-0.6, 1.5]]); curve(g, [[0.2, 1.7], [-0.1, 2.8], [-0.9, 3.9], [-1.6, 4.0], [-1.6, 3.2], [-0.9, 2.2], [-0.2, 1.6]]);
  g.fillStyle = ink('#b8a882', 'print'); for (const [x, y] of [[-2.7, 3.1], [-2.3, 2.6], [-1.4, 3.7], [-1.1, 2.9]]) P2.fillLimb(g, -0.4, 1.8, (x - 0.4) / 2 - 0.1, (y + 1.8) / 2 + 0.12, x, y, 0.05, 0.025);
  g.fillStyle = ink(shade(BT.shell, -0.12)); curve(g, [[0.6, 1.7], [0.7, 2.6], [0.3, 3.5], [-0.2, 3.7], [-0.3, 3.0], [0.0, 2.1]]);
  g.fillStyle = ink(BT.dk); for (const [hx, kx, fx] of [[-1.2, -1.9, -2.1], [-0.4, -0.8, -1.0], [0.4, 0.2, 0.0], [1.0, 1.2, 1.0]]) { P2.fillLimb(g, hx, 0.9, (hx + kx) / 2, 0.6, kx, 0.5, 0.18, 0.13); P2.fillLimb(g, kx, 0.5, (kx + fx) / 2 - 0.05, 0.3, fx, 0.02, 0.12, 0.06); }
  g.fillStyle = ink(BT.belly); curve(g, [[-2.3, 0.94], [-1.7, 1.5], [-0.4, 1.76], [0.7, 1.7], [0.8, 0.96], [0, 0.7], [-1.4, 0.68]]);
  g.fillStyle = ink('#5c3a24', 'print'); for (const x of [-1.7, -1.2, -0.7, -0.2, 0.3]) P2.fillLimb(g, x, 0.76, x - 0.1, 1.1, x, 1.5, 0.05, 0.04);
  g.fillStyle = ink(BT.shell); curve(g, [[0.5, 1.6], [0.36, 2.4], [-0.3, 3.2], [-0.9, 3.4], [-0.9, 2.7], [-0.4, 1.9], [0.1, 1.5]]);
  g.fillStyle = ink(BT.lt, 'print'); curve(g, [[0.24, 1.9], [0.1, 2.4], [-0.4, 3.0], [-0.7, 3.1], [-0.36, 2.6], [0, 2.0]]);
  g.fillStyle = ink(BT.shell); curve(g, [[0.5, 0.9], [0.44, 1.6], [0.74, 1.96], [1.2, 1.9], [1.6, 1.6], [1.62, 1.04], [1.2, 0.78]]);
  beetleHorns(g, ink, 1.94, 1.1, 1.0);
  g.fillStyle = ink(shade(BT.shell, -0.1)); curve(g, [[1.46, 0.9], [1.46, 1.5], [1.84, 1.74], [2.2, 1.54], [2.26, 1.04], [1.9, 0.76]]);
  g.fillStyle = ink('#ffcf5a', 'print'); D.ell(g, 1.92, 1.38, 0.13, 0.12); g.fillStyle = ink('#14100c', 'print'); D.ell(g, 1.95, 1.36, 0.06, 0.08); D.poly(g, [[1.7, 1.6], [2.12, 1.46], [2.12, 1.52], [1.72, 1.68]]);
}, { w: 7.6, h: 4.2, name: 'beetleFly' });
const beetleDownPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(BT.dk); for (const [hx, kx, fx, h] of [[-1.3, -1.7, -1.3, 2.3], [-0.5, -0.8, -0.4, 2.5], [0.3, 0.1, 0.5, 2.45], [1.0, 1.4, 1.1, 2.3]]) { P2.fillLimb(g, hx, 1.2, (hx + kx) / 2 - 0.05, 1.5, kx, 1.8, 0.2, 0.14); P2.fillLimb(g, kx, 1.8, (kx + fx) / 2 - 0.08, 2.1, fx, h, 0.13, 0.07); }
  g.fillStyle = ink(BT.shell); curve(g, [[-2.3, 1.2], [-2.0, 0.5], [-1.2, 0.06], [-0.2, 0.0], [0.6, 0.16], [0.9, 0.6], [0.8, 1.3], [-0.6, 1.5]]);
  g.fillStyle = ink(BT.shell); curve(g, [[0.7, 1.2], [0.7, 0.4], [1.2, 0.14], [1.6, 0.4], [1.64, 1.1], [1.2, 1.34]]);
  g.fillStyle = ink(BT.belly); curve(g, [[-2.1, 1.24], [-1.4, 1.6], [-0.2, 1.72], [0.9, 1.6], [1.5, 1.2], [0.4, 0.98], [-1.2, 0.96]]);
  g.fillStyle = ink('#5c3a24', 'print'); for (const x of [-1.5, -1.0, -0.5, 0.0, 0.5]) P2.fillLimb(g, x, 1.04, x + 0.08, 1.3, x, 1.56, 0.05, 0.04);
  beetleHorns(g, ink, 1.94, 0.5, 0.95);
  g.fillStyle = ink(shade(BT.shell, -0.1)); curve(g, [[1.46, 0.36], [1.44, 0.98], [1.8, 1.2], [2.2, 1.02], [2.26, 0.5], [1.9, 0.2]]);
  g.fillStyle = ink('#fff2c8', 'print'); D.ell(g, 1.86, 0.7, 0.16, 0.15); g.fillStyle = ink('#14100c', 'print'); D.poly(g, [[1.76, 0.6], [1.98, 0.78], [1.95, 0.82], [1.73, 0.64]]); D.poly(g, [[1.73, 0.78], [1.95, 0.6], [1.98, 0.64], [1.76, 0.82]]);
  g.fillStyle = ink(BT.lt, 'print'); P2.fillLimb(g, -1.7, 0.6, -1.0, 0.24, -0.1, 0.2, 0.08, 0.04);
}, { w: 7.6, h: 2.7, name: 'beetleDown' });
const deadTreePiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#8a7660'); P2.fillLimb(g, 0.1, 5.6, 0.9, 6.4, 1.3, 7.4, 0.44, 0.12); P2.fillLimb(g, -0.1, 4.6, -0.9, 5.3, -1.2, 6.3, 0.42, 0.12); P2.fillLimb(g, 0.2, 3.6, 0.9, 4.0, 1.2, 4.7, 0.34, 0.1);
  curve(g, [[-0.6, 0, 1], [0.6, 0, 1], [0.5, 1.6], [0.44, 4.0], [0.3, 6.6], [0.18, 8.6], [0.0, 9.6, 1], [-0.22, 8.4], [-0.34, 6.0], [-0.46, 3.0], [-0.5, 1.4]]);
  g.fillStyle = ink('#6a5846', 'print'); for (const [x, y] of [[-0.1, 8.0], [0.05, 6.6], [-0.18, 5.4], [0.12, 4.6], [-0.2, 3.4], [0.18, 2.6], [-0.1, 1.6]]) P2.fillLimb(g, x, y, x + 0.06, y - 0.4, x, y - 0.9, 0.07, 0.03);
  g.fillStyle = ink('#3a2a1e', 'print'); D.ell(g, 0.02, 3.0, 0.18, 0.3); g.fillStyle = ink('#7f9c48', 'print'); D.ell(g, -0.34, 1.0, 0.14, 0.3); D.ell(g, 0.34, 0.6, 0.16, 0.24);
}, { w: 3.2, h: 9.8, name: 'deadTree' });
const logDeckPiece = () => P2.drawnPiece((g, ink) => {   // seen from above: the trunk split flat, bark along both edges
  g.fillStyle = ink('#6a5846'); D.rect(g, -5.0, 0.1, 10.0, 2.4, 0.3);
  g.fillStyle = ink('#b89a74'); D.rect(g, -4.9, 0.36, 9.8, 1.88, 0.2);
  g.fillStyle = ink('#94785a', 'print'); for (const [y, a] of [[0.7, 0.05], [1.05, -0.06], [1.45, 0.05], [1.85, -0.04]]) P2.fillLimb(g, -4.7, y, 0, y + a * 3, 4.7, y, 0.05, 0.04);
  D.ell(g, -2.4, 1.24, 0.24, 0.13); D.ell(g, 1.8, 1.0, 0.2, 0.11); g.fillStyle = ink('#7f9c48', 'print'); D.ell(g, -4.1, 0.34, 0.6, 0.14); D.ell(g, 3.4, 2.24, 0.8, 0.14);
}, { w: 10.4, h: 2.6, name: 'logDeck' });
Object.assign(K, sagaPieces({ P2, D, curve, beastEye, band, C }));   // the long story's pieces (saga-pieces.js)
const stamps = new Map();
function stamp(key, n, make, opts = {}) {
  if (!stamps.has(key)) { const save = rnd; rnd = P2.rng(key.length * 977 + n * 31 + key.charCodeAt(0)); const list = []; for (let i = 0; i < n; i++) { const [pts, paint] = make(i); const mat = H.printed(pts, paint, opts); for (const m of mat) m.userData.shared = true; list.push({ pts, mat }); } stamps.set(key, list); rnd = save; }
  const list = stamps.get(key); return list[Math.floor(rnd() * list.length)];
}
// a torn window in the tall cards that stand before her: when the lens cannot ease round them (deep in a wood) the near
// trees open round her like a page torn by hand, a pale rim of core along the tear; elsewhere they stay whole
const PEEK = { at: { value: new H.THREE.Vector4(0, 0, 0, 0) }, k: 0 };   // x, y, radius in pixels; w: her depth from the lens
function peekable(mats) {
  for (const m of [].concat(mats || [])) {
    if (!m || m.userData.peek || !m.onBeforeCompile) continue; m.userData.peek = true;
    const was = m.onBeforeCompile, key = m.customProgramCacheKey?.() || '';
    m.onBeforeCompile = (sh, r) => {
      was(sh, r); sh.uniforms.uPeek = PEEK.at;
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform vec4 uPeek;
void main() {
  float peekRim = 0.0;
  if ( uPeek.z > 1.0 && vViewPosition.z < uPeek.w ) {
    vec2 pq = ( gl_FragCoord.xy - uPeek.xy ) / uPeek.z; float pa = atan( pq.y, pq.x );
    float pr = 0.93 + 0.045 * sin( pa * 5.0 + 0.7 ) + 0.03 * sin( pa * 11.0 + 2.1 ) + 0.016 * sin( pa * 27.0 );
    float pd = length( pq * vec2( 1.12, 0.92 ) ); if ( pd < pr ) discard;
    peekRim = 1.0 - smoothstep( pr + 0.045, pr + 0.075 + 0.02 * sin( pa * 19.0 ), pd );
  }`).replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.79, 0.65 ), peekRim );');
    };
    m.customProgramCacheKey = () => key + '-peek';
  }
}
function peekStep(dt, on) {
  PEEK.k += ((on ? 1 : 0) - PEEK.k) * (1 - Math.exp(-dt * (on ? 9 : 6))); if (!on && PEEK.k < 0.02) { PEEK.k = 0; PEEK.at.value.z = 0; return; }
  const p = H.hero.group.position, cam = H.camera, sz = H.renderer.getDrawingBufferSize(_pk2); cam.updateMatrixWorld();
  _pk.set(p.x, p.y + 1.7, p.z).applyMatrix4(cam.matrixWorldInverse); const depth = -_pk.z;
  const px = sz.y / 2 / Math.tan(cam.fov * Math.PI / 360) / depth; _pk.applyMatrix4(cam.projectionMatrix);
  PEEK.at.value.set((_pk.x * 0.5 + 0.5) * sz.x, (_pk.y * 0.5 + 0.5) * sz.y, px * 2.7 * PEEK.k, depth - 0.7);
}
const _pk = new H.THREE.Vector3(), _pk2 = new H.THREE.Vector2();
const popup = (pts, paint, o) => { if (o?.sight && o.materials) peekable(o.materials); return H.popup(pts, paint, o); };
const card = (key, n, make, x, z, o = {}) => { const s = stamp(key, n, make); return popup(s.pts, null, { materials: s.mat, x, z, ...o }); };

// ---- streaming: a big page is never all standing. Scenery registers where it stands and how to make it (later); the
// pieces of a 16-unit chunk are cut and rise when the camera comes near, and fold away (their own prints freed) when it
// has gone far. Each piece is made from its own seed, so a chunk that rises again is the same. Its solids are filed once.
const CH = 16, chunks = new Map();
const VIEW = { x0: -50, x1: 50, z0: -54, z1: 30 }, DROP = 22;      // the box round the camera's target that stands
let lazy = false, opened = false;
function later(x, z, fn) {
  if (!lazy) return fn();
  const i = Math.floor(x / CH), j = Math.floor(z / CH), k = i * 4096 + j;
  let c = chunks.get(k); if (!c) chunks.set(k, c = { i, j, x0: i * CH, z0: j * CH, items: [], built: null, ever: false });
  c.items.push({ seed: (rnd() * 4294967296) >>> 0, fn });
}
const noop = () => {};
function buildChunk(c) {
  const n0 = H.hinges.length, s0 = sources.length, keep = rnd;
  if (c.ever) { walk.solid = noop; walk.wall = noop; }               // its solids are on the walk field already
  try { for (const it of c.items) { rnd = P2.rng(it.seed); it.fn(); } }
  finally { rnd = keep; if (c.ever) { delete walk.solid; delete walk.wall; } }
  c.built = { hinges: H.hinges.slice(n0), sources: sources.slice(s0) }; c.ever = true;
  if (opened) for (const h of c.built.hinges) h.set(1, 0.05 + Math.random() * 0.45);   // it pops up out of the page
  for (const h of c.built.hinges) h.group.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) for (const t of [m.map, m.emissiveMap, m.alphaMap]) if (t && !t.userData.warm) warmQ.push(t); });
}
// a chunk rises before it comes into the frame; its prints are sent to the graphics card a few a frame meanwhile, so
// the frame it first shows in never sends dozens at once (that send was the hitch while walking)
const warmQ = [];
function warmTextures(budget = 3) {
  const t0 = performance.now();
  while (warmQ.length && performance.now() - t0 < budget) {
    const t = warmQ.pop(); if (t.userData.warm || !t.image) continue;
    t.userData.warm = true; H.renderer.initTexture(t);
  }
}
function dropChunk(c) {
  const gone = new Set(c.built.hinges);
  for (const h of c.built.hinges) {
    h.group.parent?.remove(h.group);
    h.group.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.geometry.userData.shared) o.geometry.dispose();
      for (const m of [].concat(o.material)) if (!m.userData.shared) { m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose(); }
    });
  }
  let w = 0; for (const h of H.hinges) if (!gone.has(h)) H.hinges[w++] = h; H.hinges.length = w;
  if (c.built.sources.length) { const sg = new Set(c.built.sources); let k = 0; for (const q of sources) if (!sg.has(q)) sources[k++] = q; sources.length = k; }
  c.built = null;
}
const chunkGap = (c, t, m = 0) => Math.max(0, t.x + VIEW.x0 - m - (c.x0 + CH), c.x0 - (t.x + VIEW.x1 + m), t.z + VIEW.z0 - m - (c.z0 + CH), c.z0 - (t.z + VIEW.z1 + m));
// all: everything in view now (the first frame, a jump); otherwise ~5 ms a frame, nearest first, and one far chunk let go
function stream(all = false) {
  if (!chunks.size) return;
  const t = H.target, t0 = performance.now(), cam = H.camera.position;
  if (Math.hypot(cam.x - t.x, cam.z - t.z) > H.view.dist * 1.6) return;   // the camera has not caught up with a jump yet: cards face it
  const need = [], hp = H.hero ? H.hero.group.position : t, here = hp.x < 150 ? 0 : hp.z > -52 ? 2 : 1, zone = (c) => (c.x0 < 144 ? 0 : c.z0 >= -48 ? 2 : 1);   // three pages lie side by side: only the one she is on stands
  for (const c of chunks.values()) { if (!c.built && zone(c) === here && chunkGap(c, t) === 0) need.push(c); }
  need.sort((a, b) => Math.hypot(a.x0 + 8 - t.x, a.z0 + 8 - t.z) - Math.hypot(b.x0 + 8 - t.x, b.z0 + 8 - t.z));
  for (const c of need) { buildChunk(c); if (!all && performance.now() - t0 > 5) break; }
  for (const c of chunks.values()) if (c.built && (zone(c) !== here || chunkGap(c, t, DROP) > 0)) { dropChunk(c); if (!all) break; }
}

// ---- 5. fruit: small printed cards that hang on the crown plane and pluck off ------------------------------------------
const FRUIT = {
  plum: { body: C.plum, cheek: '#a2588a', size: 0.82, form: 'oval' },
  apricot: { body: C.apricot, cheek: '#f3b45c', blush: '#c8542f', size: 0.86, form: 'round' },
  pear: { body: C.pear, cheek: '#e4d67c', blush: '#b8873a', size: 0.95, form: 'pear' },
  berry: { body: C.berry, cheek: '#d8606a', size: 0.7, form: 'cluster' },
  apple: { body: C.apple, cheek: '#e8735a', blush: '#e3b24a', size: 0.9, form: 'round' },
};
const fruitPiece = (kind) => {
  const f = FRUIT[kind], s = f.size;
  return P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(C.trunk); D.rect(g, -0.05 * s, 0.7 * s, 0.1 * s, 0.32 * s, 0.03 * s);
    g.fillStyle = ink(C.leafDeep); D.ell(g, 0.2 * s, 0.94 * s, 0.24 * s, 0.1 * s, 0.45);
    g.fillStyle = ink(f.body);
    if (f.form === 'oval') D.ell(g, 0, 0.42 * s, 0.33 * s, 0.42 * s);
    else if (f.form === 'round') D.ell(g, 0, 0.4 * s, 0.42 * s, 0.4 * s);
    else if (f.form === 'pear') { D.ell(g, 0, 0.3 * s, 0.38 * s, 0.31 * s); D.ell(g, 0, 0.6 * s, 0.23 * s, 0.24 * s); }
    else { for (const [x, y] of [[-0.18, 0.22], [0.18, 0.22], [0, 0.5], [-0.2, 0.55], [0.2, 0.55]]) D.ell(g, x * s, y * s, 0.2 * s, 0.2 * s); }
    g.fillStyle = ink(f.cheek); D.ell(g, -0.1 * s, 0.48 * s, 0.13 * s, f.form === 'oval' ? 0.2 * s : 0.15 * s);
    if (f.blush) { g.fillStyle = ink(f.blush, 'print'); D.ell(g, 0.16 * s, 0.3 * s, 0.12 * s, 0.1 * s); }
    g.fillStyle = ink('#fbf1da', 'print'); D.ell(g, -0.14 * s, 0.56 * s, 0.05 * s, 0.07 * s);
  }, { w: 1.3 * s, h: 1.25 * s, name: kind });
};
const fruitMesh = {};
const fruitCard = (kind) => {
  if (!fruitMesh[kind]) { const [pts, paint] = fruitPiece(kind); fruitMesh[kind] = makeCard(pts, { paint, paper: H.paper, thickness: 0.05, edgeWidth: 0.035, pxPerUnit: 72, folds: [], back: 'mirror', seed: 900 + kind.length }); fruitMesh[kind].geometry.userData.shared = true; for (const q of fruitMesh[kind].material) q.userData.shared = true; }
  const m = fruitMesh[kind].clone(); m.name = kind; return m;
};
const sources = [];                                  // every tree or bush the hero can pick from
// hang n fruit on the front face of a crown (plane A), clear of the slot where the second plane stands
function hangFruit(node, pts, kind, n, z = 0.13) {
  const b = P2.bbox(pts), ry = b.h * 0.36, cy = b.y1 - ry, rx = b.w / 2, spots = [];
  for (let guard = 0; spots.length < n && guard < 400; guard++) {
    const a = rnd() * Math.PI * 2, rr = 0.3 + rnd() * 0.55, x = Math.cos(a) * rx * rr, y = cy + Math.sin(a) * ry * rr * 0.9;
    if (Math.abs(x) < 0.55 || spots.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 1.05)) continue;
    spots.push([x, y]);
  }
  return spots.map(([x, y]) => { const m = fruitCard(kind); m.position.set(x, y - 0.5 * FRUIT[kind].size, z); m.rotation.z = (rnd() - 0.5) * 0.4; node.add(m); return { mesh: m, regrowAt: 0, pop: 1 }; });
}

// ---- 6. trees, bushes, rocks: the structure types placed on the page --------------------------------------------------
const CROWN = {
  plum: { leaf: '#768f4a', tones: [C.leafLight, C.leafDeep, '#b9a85a'] },
  apricot: { leaf: '#839c50', tones: ['#b4c06e', '#5f7b3c', C.leafGold] },
  pear: { leaf: '#7a9852', tones: ['#a7bb6c', '#56723a', '#c7c27a'] },
  apple: { leaf: '#6f8e4a', tones: ['#a3b866', '#4f6a36', '#c9b25a'], flowers: 3 },
  wild: { leaf: '#6f8c4c', tones: ['#9fb062', '#4f6a36', C.leafGold], flowers: 6 },
  dark: { leaf: '#4f6a42', tones: ['#7d9052', '#36492c', '#9a8a4a'] },
};
function fruitTree(kind, x, z, o = {}) { if (o.fruit === false) later(x, z, () => fruitTreeNow(kind, x, z, o)); else return fruitTreeNow(kind, x, z, o); }
function fruitTreeNow(kind, x, z, { scale = 1, fruit = true } = {}) {
  const s = stamp('tree-' + kind, 4, () => { const h = between(7.4, 8.6), w = h * between(0.78, 0.88); return [crownTree(rnd, { w, h, lobes: 7 + Math.floor(rnd() * 3) }), paintCrown({ ...CROWN[kind], leaves: 27 })]; }, { cross: true });
  const h = popup(s.pts, null, { materials: s.mat, x, z, cross: true, sway: 0.7, scale, solid: 0.75, sight: true });
  if (fruit && FRUIT[kind]) sources.push({ kind, x, z, reach: 3.4 * scale, fruits: hangFruit(h.pivot.children[0], s.pts, kind, 4 + Math.floor(rnd() * 3)) });
  return h;
}
const pines = [];                                     // for the map: where the ridge's pines stand
function pine(x, z, scale = 1) { pines.push([x, z]); later(x, z, () => pineNow(x, z, scale)); }
function pineNow(x, z, scale) {
  const s = stamp('pine', 3, () => { const h = between(9, 11.5); return [pineTree(rnd, { w: h * 0.55, h }), paintPine]; }, { cross: true });
  return popup(s.pts, null, { materials: s.mat, x, z, cross: true, sway: 0.35, scale, solid: 0.6, sight: true });
}
function poplar(x, z, scale = 1) { later(x, z, () => poplarNow(x, z, scale)); }
function poplarNow(x, z, scale) {
  const s = stamp('poplar', 3, () => { const h = between(9.5, 11.5); return [poplarTree(rnd, { w: h * 0.36, h }), paintPoplar]; }, { cross: true });
  return popup(s.pts, null, { materials: s.mat, x, z, cross: true, sway: 0.5, scale, solid: 0.55, sight: true });
}
// two stacked cards on one hinge: the darker body behind, the lighter inner card ~0.4 nearer
function bush(x, z, o = {}) { later(x, z, () => bushNow(x, z, o)); }
function bushNow(x, z, { scale = 1, berries = false, yaw = null } = {}) {
  const col = berries ? '#5f7d44' : pick(['#6e8c4a', '#7d9452', '#5f7d44']);
  const body = stamp('bush-body-' + col, 3, () => { const w = between(5.2, 6.6); return [mound(w, w * 0.46, 6, 0.2), paintBushBody(shade(col, -0.08))]; });
  const inner = stamp(berries ? 'bush-berry' : 'bush-inner-' + col, 3, () => { const w = between(3.8, 4.6); return [mound(w, w * 0.4, 5, 0.14), paintBushInner(mix(col, '#e8dcae', 0.42), berries ? { dots: '#3b2717', dot: 0, flowers: 0 } : { flowers: 5 })]; });
  const g = new H.THREE.Group();
  const a = makeCard(body.pts, { paper: H.paper, materials: body.mat }), b = makeCard(inner.pts, { paper: H.paper, materials: inner.mat });
  b.position.z = 0.4; g.add(a, b);
  const h = popup(null, null, { node: g, height: 3, x, z, yaw, scale, sway: 0.5, solid: 1.1 });
  if (yaw === null) h.group.rotation.y = Math.atan2(H.camera.position.x - x, H.camera.position.z - z) + (rnd() - 0.5) * 0.4;
  if (berries) {
    const bb = P2.bbox(inner.pts), spots = [];
    for (let guard = 0; spots.length < 4 && guard < 200; guard++) { const sx = (rnd() - 0.5) * bb.w * 0.7, sy = bb.h * (0.35 + rnd() * 0.45); if (!spots.some(([px, py]) => Math.hypot(px - sx, py - sy) < 0.85)) spots.push([sx, sy]); }
    const fruits = spots.map(([sx, sy]) => { const m = fruitCard('berry'); m.position.set(sx, sy - 0.3, 0.55); m.rotation.z = (rnd() - 0.5) * 0.5; g.add(m); return { mesh: m, regrowAt: 0, pop: 1 }; });
    sources.push({ kind: 'berry', x, z, reach: 3.2 * scale, fruits });
  }
  return h;
}
const rock = (x, z, scale = 1) => later(x, z, () => card('rock', 4, ROCK, x, z, { cross: 'half', scale, solid: 1.2 }));
// a hillock: 4 sails, the back one tallest and darkest, each nearer one lower and lighter; never walked on
const sail = (w, h, lean) => { const p = [[w / 2, 0]]; for (let i = 1; i < 28; i++) { const t = i / 28, x = w / 2 - t * w, k = Math.min(1, Math.abs(x / (w / 2) - lean)); p.push([x, h * (1 - Math.pow(k, 1.8)) * (0.95 + 0.05 * Math.sin(t * 11))]); } p.push([-w / 2, 0]); return p; };
const paintSail = (col) => (P) => {
  const { box, r } = P;
  P.gradient(shade(col, 0.08), shade(col, -0.1), 0.5); P.felt(0.8);
  P.layer((g) => { g.beginPath(); P.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.save(); g.clip(); g.fillRect(box.x0, box.y1 - box.h * 0.22, box.w, box.h); g.restore(); }, shade(col, 0.16), { lip: 0.8 });
  P.layer((g) => { for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(box.x0 + box.w * (0.15 + r() * 0.7), box.y0 + box.h * (0.12 + r() * 0.3), box.w * 0.05, box.h * 0.06, 0, 0, 7); g.fill(); } }, C.cream, { lip: 0.5 });
  P.layer((g) => { g.fillRect(box.x0, box.y0, box.w, box.h * 0.1); }, shade(col, -0.2), { lip: 0.4 });
};
function hillock(x, z, o = {}) { later(x, z, () => hillockNow(x, z, o)); }
function hillockNow(x, z, { w = 9, h = 5, col = '#8fa26a' } = {}) {
  const layers = [0, 1, 2, 3].map((k) => ({ pts: P2.roughen(sail(w * (1 - k * 0.1), h * (1 - k * 0.2), 0.15 + (k % 2 ? 0.1 : -0.05)), rnd), paint: paintSail(shade(col, -0.16 + k * 0.11)), d: k * 0.7, dx: (k - 1.5) * w * 0.08 }));
  H.stack(x, z, layers, { solid: 0 });
  walk.solid(x, z, w * 0.42);
}

// ---- 7. the hut: a box fold with planked walls, a lit window with shutters, a door, a thatched roof ------------------
const paintHutFront = (P) => {
  const { box } = P;
  paintWood(C.woodLight, { planks: 7, vertical: true })(P);
  P.layer((g) => { for (let i = 0; i < 9; i++) { g.beginPath(); g.roundRect(box.x0 + i * box.w / 9 - 0.05, box.y0 - 0.1, box.w / 9 - 0.06, 0.62, 0.12); g.fill(); } }, C.stone, { lip: 0.7 });
  P.layer((g) => { g.beginPath(); g.roundRect(-0.55 + 0.9, 0, 1.25, 2.3, [0.5, 0.5, 0, 0]); g.fill(); }, '#6b4329', { lip: 0.8, rim: 0.8 });
  P.draw((g) => { g.strokeStyle = rgba('#3b2717', 0.55); g.lineWidth = P.px * 2.2; for (const x of [0.62, 0.97]) { g.beginPath(); g.moveTo(x, 0.1); g.lineTo(x, 2.05); g.stroke(); } g.fillStyle = '#d9a640'; g.beginPath(); g.arc(1.4, 1.15, 0.07, 0, 7); g.fill(); });
  P.layer((g) => { g.fillRect(-2.25, 1.45, 0.42, 1.2); g.fillRect(-0.95, 1.45, 0.42, 1.2); }, '#b8503a', { lip: 0.7 });
  P.layer((g) => { g.fillRect(-1.85, 1.45, 0.92, 1.2); }, '#6b4329', { lip: 0.6 });
  P.layer((g) => { g.fillRect(-1.76, 1.54, 0.34, 0.47); g.fillRect(-1.36, 1.54, 0.34, 0.47); g.fillRect(-1.76, 2.07, 0.34, 0.47); g.fillRect(-1.36, 2.07, 0.34, 0.47); }, '#ffcf6a', { lip: 0.3, shadow: 0.6 });
  P.glow((g) => { g.fillRect(-1.76, 1.54, 0.74, 1.0); });
  P.layer((g) => { g.fillRect(-2.0, 1.28, 1.2, 0.2); }, '#8a5a34', { lip: 0.6 });
  P.layer((g) => { for (let i = 0; i < 5; i++) { g.fillStyle = [C.poppy, C.cream, C.poppy, C.cornflower, C.cream][i]; g.beginPath(); g.arc(-1.9 + i * 0.25, 1.52, 0.11, 0, 7); g.fill(); } }, C.poppy, { lip: 0.5 });
  P.innerShade('#4a2e14', { alpha: 0.28, blurPx: 10 });
};
const paintHutGable = (P) => {
  const { box } = P;
  paintWood(C.wood, { planks: 5, vertical: true })(P);
  P.layer((g) => { g.fillRect(box.x0, box.y0 - 0.1, box.w, 0.6); }, C.stone, { lip: 0.7 });
  P.layer((g) => { g.beginPath(); g.arc((box.x0 + box.x1) / 2, box.y0 + box.h * 0.72, 0.38, 0, 7); g.fill(); }, '#6b4329', { lip: 0.6 });
  P.layer((g) => { g.beginPath(); g.arc((box.x0 + box.x1) / 2, box.y0 + box.h * 0.72, 0.27, 0, 7); g.fill(); }, '#ffcf6a', { lip: 0.3 });
  P.glow((g) => { g.beginPath(); g.arc((box.x0 + box.x1) / 2, box.y0 + box.h * 0.72, 0.27, 0, 7); g.fill(); });
  P.innerShade('#4a2e14', { alpha: 0.3, blurPx: 10 });
};
const paintThatch = (P) => {
  const { box } = P;
  P.gradient(shade(C.straw, 0.1), shade(C.straw, -0.1), 0.5); P.felt(0.6);
  P2.scallopTiles(P, { x0: box.x0, x1: box.x1, y0: box.y0, y1: box.y1 }, { color: C.straw, rows: 6 });
  P.marks('hatch', { color: shade(C.straw, -0.4), alpha: 0.35, size: 0.05, angle: 1.4 });
};

// ---- 8. the hero: a forager, a papertoy of folded tubes ------------------------------------------------------------------
// Every part is a volume folded from one strip of card: the head an octagonal tube (the face printed across its three
// front panels, the hair wrapping round to the back), the body a flared tube (a tunic, a dress, overalls, a vest),
// arms and legs six-sided tubes on shoulder and hip pivots, boots little boxes, hats cones, discs and drums. Seen from
// any side it is the same solid; nothing is printed where it should not be (no face on the back of her head). Parts
// stand apart: limbs beside the body, things on the back behind it, hair and hats outside the head.
// Panel names are 'part#i': the panels of one folded part meet at their creases (the clip check lets those touch).
// her look: the dressing room's choices. Colours: hood (the hat's colour), tunic (the outfit's), trousers, skin, hair,
// satchel (the back item's); shapes: hat, hairStyle, outfit, back, tool; badge: a little pin on the hat.
const LOOK0 = { hood: '#2f6272', tunic: '#bf5236', trousers: '#4b3b52', skin: '#f3dcbf', hair: '#8a4a26', satchel: '#b9873f', badge: 'leaf', hat: 'hood', hairStyle: 'bob', outfit: 'tunic', back: 'satchel', tool: 'staff' };
const heroDoll = (look = LOOK0) => {
  const THREE = H.THREE, g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const L = { ...LOOK0, ...look };
  const T = 0.03, AIR = 0.006;
  const PRINT = { paper: H.paper, thickness: T, edgeWidth: 0.022, pxPerUnit: 60, back: 'kraft', folds: [], contact: { amount: 0, height: 0.4 } };   // one folded sheet: no contact shade at each panel's foot
  const OUT = L.outfit, shirtly = OUT === 'overalls' || OUT === 'vest', dress = OUT === 'dress';
  const tunic = L.tunic, trim = '#efdcb4', belt = '#5a3a22', shirt = '#ece0c4', hood = L.hood, skin = L.skin, hair = L.hair, satchel = L.satchel;
  const trousers = OUT === 'overalls' ? L.tunic : L.trousers, boot = '#4a2c1a', straw = '#d6ae5a', cream = '#f1e3c4', leaf = '#6f8f45';
  const HAT = L.hat, HS = L.hairStyle, HOOD = HAT === 'hood';
  const flat = (c) => (P) => { P.gradient(shade(c, 0.06), shade(c, -0.08), 0.5); P.felt(0.5); P.innerShade(shade(c, -0.5), { alpha: 0.2, blurPx: 6 }); };
  const named = (m, n) => { m.traverse((o) => { if (o.isMesh) o.name = n; }); return m; };
  // a folded tube: n panels round a polygon (apothem aB at the foot, aT at the top), their art drawn once on the
  // unrolled strip (u: arc length from the front centre, y: up the panel); lids and a cone roof of the same card
  const crease = (x0, y0, x1, y1) => Math.abs(y1 - y0) > 1e-6;   // the slanted sides of a panel: folds round the tube
  const tube = (name, { n, aB, aT = aB, y0 = 0, h, x = 0, z = 0, parent = body, base, art = null, top = null, bottom = null, cone = 0, coneBase = base, coneArt = null, only = null, seed = 500, lap = 0 }) => {
    const grp = new THREE.Group(); grp.position.set(x, y0, z); parent.add(grp);
    // panel widths at the outer face, so the corners close (the inner faces overlap inside, out of sight)
    const al = 2 * Math.PI / n, tn = Math.tan(al / 2), wB = 2 * (aB + T / 2) * tn, wT = 2 * (aT + T / 2) * tn, s = Math.hypot(h, aB - aT), tilt = Math.atan2(aB - aT, h), wM = (wB + wT) / 2, per = n * wM;
    const lo = -Math.floor((n - 1) / 2);
    for (let si = lo; si < lo + n; si++) {
      if (only && !only(si)) continue;
      const phi = si * al, pv = new THREE.Group(); pv.position.set(aB * Math.sin(phi), 0, aB * Math.cos(phi)); pv.rotation.y = phi; grp.add(pv);
      const paint = (P) => {
        P.gradient(shade(base, 0.06), shade(base, -0.08), 0.5);
        if (art) for (const k of [-per, 0, per]) P.draw((gg) => { gg.translate(-si * wM + k, 0); art(gg, s); });
        P.felt(0.5); P.innerShade(shade(base, -0.5), { alpha: 0.07, blurPx: 6 });
      };
      const m = makeCard([[-wB / 2 - (wB - wT) / 2 * lap / s, -lap], [wB / 2 + (wB - wT) / 2 * lap / s, -lap], [wT / 2, s], [-wT / 2, s]], { ...PRINT, paint, seed: seed + si * 7, edgeColor: shade(base, -0.04), folds: crease });
      m.rotation.x = -tilt; m.name = `${name}#${si}`; pv.add(m);
      if (cone) {   // the roof: a triangle on each top edge, leaning in to an apex above the centre
        const cv = new THREE.Group(); cv.position.set(aT * Math.sin(phi), h, aT * Math.cos(phi)); cv.rotation.y = phi; grp.add(cv);
        const sl = Math.hypot(cone, aT), wTc = wT;
        const cpaint = (P) => { P.gradient(shade(coneBase, 0.08), shade(coneBase, -0.08), 0.5); if (coneArt) P.draw((gg) => coneArt(gg, si, sl, wTc)); P.felt(0.5); P.innerShade(shade(coneBase, -0.5), { alpha: 0.2, blurPx: 6 }); };
        const c = makeCard([[-wT / 2, 0], [wT / 2, 0], [0, sl]], { ...PRINT, paint: cpaint, seed: seed + 300 + si * 7, edgeColor: shade(coneBase, -0.04), folds: () => true });
        c.rotation.x = -Math.atan2(aT, cone); c.name = `${name}#c${si}`; cv.add(c);
      }
    }
    const lid = (a, y, up, color, tag) => {   // the polygon closing an end (its corners on the panels' corners)
      const r = a / Math.cos(al / 2), pts = [];
      for (let k = 0; k < n; k++) { const t = (k + 0.5) * al + (lo % 2 ? 0 : 0); pts.push([r * Math.sin(t), up ? -r * Math.cos(t) : r * Math.cos(t)]); }
      if (pts.reduce((A, [px, py], i) => { const [qx, qy] = pts[(i + 1) % n]; return A + px * qy - qx * py; }, 0) < 0) pts.reverse();
      const m = makeCard(pts, { ...PRINT, paint: flat(color), seed: seed + 900 + (up ? 1 : 2) });
      m.rotation.x = up ? -Math.PI / 2 : Math.PI / 2; m.position.y = y + (up ? 1 : -1) * (T / 2 + AIR); m.name = `${name}#${tag}`; grp.add(m);
    };
    if (top) lid(aT, h, true, top, 'top');
    if (bottom) lid(aB, 0, false, bottom, 'bottom');
    return { grp, s, wM, per, aAt: (y) => aB + (aT - aB) * (y / h), R: (a) => a / Math.cos(al / 2) };
  };
  // a little box (boots, the satchel): four walls and a lid
  const box = (name, { w, d, h, x = 0, y = 0, z = 0, parent = body, base, front = null, seed = 700 }) => {
    const grp = new THREE.Group(); grp.position.set(x, y, z); parent.add(grp);
    const wall = (W, px, pz, ry, art, tag, k) => {
      const paint = (P) => { P.gradient(shade(base, 0.06), shade(base, -0.1), 0.5); if (art) P.draw((gg) => art(gg, W, h)); P.felt(0.5); P.innerShade(shade(base, -0.5), { alpha: 0.2, blurPx: 6 }); };
      const m = makeCard([[-W / 2, 0], [W / 2, 0], [W / 2, h], [-W / 2, h]], { ...PRINT, paint, seed: seed + k, edgeColor: shade(base, -0.04), folds: crease });
      m.position.set(px, 0, pz); m.rotation.y = ry; m.name = `${name}#${tag}`; grp.add(m);
    };
    wall(w, 0, d / 2, 0, front, 'f', 1); wall(w, 0, -d / 2, Math.PI, null, 'b', 2);
    wall(d, w / 2, 0, Math.PI / 2, null, 'r', 3); wall(d, -w / 2, 0, -Math.PI / 2, null, 'l', 4);
    const lid = makeCard([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], { ...PRINT, paint: flat(shade(base, -0.06)), seed: seed + 5 });
    lid.rotation.x = -Math.PI / 2; lid.position.y = h + T / 2 + AIR; lid.name = `${name}#lid`; grp.add(lid);
    return grp;
  };
  const disc = (name, { n = 14, r, y, x = 0, z = 0, tiltZ = 0, parent = body, base, art = null, seed = 800 }) => {   // a level disc: a brim, a beret
    const pts = []; for (let k = 0; k < n; k++) { const t = k / n * Math.PI * 2; pts.push([r * Math.cos(t), r * Math.sin(t)]); }
    const paint = (P) => { P.gradient(shade(base, 0.08), shade(base, -0.08), 0.5); if (art) P.draw((gg) => art(gg, r)); P.felt(0.5); P.innerShade(shade(base, -0.5), { alpha: 0.2, blurPx: 6 }); };
    const m = makeCard(pts, { ...PRINT, paint, seed }); const pv = new THREE.Group(); pv.position.set(x, y, z); pv.rotation.z = tiltZ; parent.add(pv);
    m.rotation.x = -Math.PI / 2; m.name = name; pv.add(m); return pv;
  };
  const ball = (name, { r, x = 0, y, z = 0, parent = body, base, seed = 850 }) => {   // a round bead: a slotted cross of two circles
    const pts = []; for (let k = 0; k < 12; k++) { const t = k / 12 * Math.PI * 2; pts.push([r * Math.cos(t), r + r * Math.sin(t)]); }
    const m = crossCard(pts, { paint: flat(base), paper: H.paper, thickness: 0.025, edgeWidth: 0.02, pxPerUnit: 60, seed, folds: [] });
    m.position.set(x, y - r, z); parent.add(named(m, name)); return m;
  };

  // ---- the body ----------------------------------------------------------------------------------------------------------
  const SHOULDER = 1.95;
  const sleeve = shirtly ? shirt : tunic;
  let torso;   // { aAt(yWorld) } for laying out what hangs beside and behind it
  if (dress) {
    const bod = tube('bodice', { n: 10, aB: 0.3, aT: 0.29, y0: 1.31, h: SHOULDER - 1.31, base: tunic, top: tunic, seed: 401,
      art: (gg, s) => {
        gg.fillStyle = trim; D.poly(gg, [[-0.13, s], [0.13, s], [0.02, s - 0.2], [-0.02, s - 0.2]]);
        gg.fillStyle = shade(tunic, -0.3); D.rect(gg, -9, 0, 18, 0.11);
        gg.fillStyle = leaf; D.ell(gg, 0.14, s - 0.25, 0.06, 0.035, 0.6);
      } });
    const sk = tube('skirt', { n: 12, aB: 0.54, aT: 0.3, y0: 0.44, h: 0.85, base: tunic, seed: 421,
      art: (gg, s) => {
        gg.fillStyle = trim; D.rect(gg, -9, 0.04, 18, 0.12);
        gg.fillStyle = cream; for (let u = -3; u <= 3; u += 0.28) D.ell(gg, u, 0.26, 0.035, 0.035);
        gg.fillStyle = shade(tunic, -0.22); D.rect(gg, 0.12, 0.38, 0.17, 0.15, 0.04);
      } });
    torso = { aAt: (y) => (y >= 1.3 ? 0.3 : sk.aAt(Math.max(0, y - 0.44))), R: (a) => a / Math.cos(Math.PI / 10) };
    void bod;
  } else {
    const hem = OUT === 'tunic' ? 0.8 : 0.86, aB = OUT === 'tunic' ? 0.38 : 0.33;
    const art = OUT === 'tunic' ? (gg, s) => {
      gg.fillStyle = trim; D.rect(gg, -9, 0, 18, 0.12);
      gg.fillStyle = belt; D.rect(gg, -9, 0.45, 18, 0.12);
      gg.fillStyle = '#d9a640'; D.rect(gg, -0.06, 0.46, 0.12, 0.1, 0.02);
      gg.fillStyle = trim; D.poly(gg, [[-0.14, s], [0.14, s], [0.02, s - 0.24], [-0.02, s - 0.24]]);
      gg.fillStyle = leaf; D.ell(gg, 0.15, s - 0.3, 0.06, 0.035, 0.6);
    } : OUT === 'overalls' ? (gg, s) => {
      gg.fillStyle = shade(shirt, -0.12); D.poly(gg, [[-0.12, s], [0.12, s], [0, s - 0.12]]);
      gg.fillStyle = tunic; D.rect(gg, -9, 0, 18, 0.42);
      D.rect(gg, -0.17, 0.3, 0.34, 0.45, 0.03);
      D.poly(gg, [[-0.17, 0.72], [-0.09, 0.72], [-0.13, s], [-0.22, s]]); D.poly(gg, [[0.17, 0.72], [0.09, 0.72], [0.13, s], [0.22, s]]);
      for (const c of [-1, 1]) D.poly(gg, [[c * 1.05 - 0.05, s], [c * 1.05 + 0.04, s], [c * 0.8 + 0.04, 0.4], [c * 0.8 - 0.05, 0.4]]);
      gg.fillStyle = shade(tunic, -0.18); D.rect(gg, -0.09, 0.45, 0.18, 0.14, 0.02); D.rect(gg, -0.005, 0, 0.01, 0.3);
      gg.fillStyle = '#d9a640'; D.ell(gg, -0.13, 0.69, 0.03, 0.03); D.ell(gg, 0.13, 0.69, 0.03, 0.03);
    } : (gg, s) => {   // vest
      gg.fillStyle = belt; D.rect(gg, -9, 0.3, 18, 0.1);
      gg.fillStyle = tunic; D.poly(gg, [[0.05, 0.14], [9, 0.14], [9, s], [0.15, s], [0.05, s - 0.4]]); D.poly(gg, [[-0.05, 0.14], [-9, 0.14], [-9, s], [-0.15, s], [-0.05, s - 0.4]]);
      gg.fillStyle = shade(tunic, -0.22); D.rect(gg, -0.3, 0.42, 0.14, 0.025); D.rect(gg, 0.16, 0.42, 0.14, 0.025);
      gg.fillStyle = '#d9a640'; for (const y of [0.3, 0.5, 0.7]) D.ell(gg, -0.09, y, 0.025, 0.025);
      gg.fillStyle = leaf; D.ell(gg, 0.2, s - 0.3, 0.06, 0.035, 0.6);
    };
    const tb = tube('torso', { n: 12, aB, aT: 0.29, y0: hem, h: SHOULDER - hem, base: shirtly ? shirt : tunic, top: shirtly ? shirt : tunic, art, seed: 401 });
    torso = { aAt: (y) => tb.aAt(Math.max(0, y - hem)), R: tb.R };
  }
  // the satchel's strap, printed across the chest: a thin card band would only stand off the body
  // legs: trousers, laced boots (boxes, toes forward)
  const HIP = 0.95, hipX = 0.17;
  const legs = [-hipX, hipX].map((x, i) => {
    const hip = new THREE.Group(); hip.position.set(x, HIP, 0); body.add(hip);
    tube(`leg${i}`, { n: 6, aB: 0.095, aT: 0.1, y0: -HIP + 0.19, h: HIP - 0.19, parent: hip, base: trousers, seed: 410 + i * 20,
      art: (gg) => { gg.fillStyle = boot; D.rect(gg, -9, 0, 18, 0.14); gg.fillStyle = trim; D.rect(gg, -9, 0.12, 18, 0.03); } });
    box(`leg${i}`, { w: 0.22, d: 0.32, h: 0.15, y: -HIP, z: 0.05, parent: hip, base: boot, seed: 470 + i * 9,
      front: (gg, w) => { gg.fillStyle = shade(boot, 0.15); D.rect(gg, -w / 2 + 0.03, 0.02, w - 0.06, 0.03); } });
    return hip;
  });
  // arms beside the body: sleeves, cuffs, hands (the hand is the tube's foot and its lid)
  const ARM = 0.72, armA = 0.085, armR = armA / Math.cos(Math.PI / 6);
  const shoulderX = torso.R(torso.aAt(SHOULDER - ARM)) + armR + 0.022;
  const arms = [-shoulderX, shoulderX].map((x, i) => {
    const sh = new THREE.Group(); sh.position.set(x, SHOULDER - 0.02, 0); body.add(sh);
    tube(`arm${i}`, { n: 6, aB: armA, y0: -ARM, h: ARM, parent: sh, base: sleeve, top: sleeve, bottom: skin, seed: 430 + i * 20,
      art: (gg) => { gg.fillStyle = skin; D.rect(gg, -9, 0, 18, 0.13); gg.fillStyle = shirtly ? shade(shirt, -0.12) : trim; D.rect(gg, -9, 0.12, 18, 0.07); } });
    return sh;
  });
  tube('neck', { n: 6, aB: 0.12, y0: SHOULDER + 0.04, h: 0.09, base: skin, seed: 490 });

  // ---- the head ----------------------------------------------------------------------------------------------------------
  const HEAD = 2.0, CHIN = 0.13, HH = 0.37, TOPH = 0.1, headA = 0.37, headAT = 0.385, crownA = 0.3;
  const PENT = (gg, cx, cy, r, c) => { gg.fillStyle = c; for (let k = 0; k < 5; k++) { const t = k / 5 * 6.283; D.ell(gg, cx + Math.cos(t) * r, cy + Math.sin(t) * r, r * 0.8, r * 0.8); } gg.fillStyle = '#d9a640'; D.ell(gg, cx, cy, r * 0.6, r * 0.6); };
  const faceArt = (gg, s) => {
    if (!HOOD) {
      gg.fillStyle = skin; if (HS === 'short') D.rect(gg, -9, 0, 18, 0.12);   // the nape under short hair
      gg.fillStyle = skin; D.rect(gg, -0.36, -0.1, 0.72, 0.36, 0.12);
      gg.fillStyle = hair;   // the fringe, by style
      if (HS === 'short') { D.rect(gg, -0.36, 0.24, 0.72, 0.2); for (const u of [-0.2, -0.07, 0.07, 0.2]) D.ell(gg, u, 0.25, 0.07, 0.05); }
      else if (HS === 'braids') { D.ell(gg, -0.15, 0.29, 0.2, 0.07, 0.25); D.ell(gg, 0.15, 0.29, 0.2, 0.07, -0.25); D.rect(gg, -0.4, 0.3, 0.8, 0.2); }
      else if (HS === 'ponytail') { D.ell(gg, -0.05, 0.28, 0.3, 0.07, 0.2); D.rect(gg, -0.4, 0.3, 0.8, 0.2); D.ell(gg, -0.3, 0.2, 0.07, 0.1); }
      else if (HS === 'curly') { for (let u = -0.32; u <= 0.33; u += 0.11) D.ell(gg, u, 0.28 - Math.abs(u) * 0.08, 0.07, 0.07); D.rect(gg, -0.4, 0.3, 0.8, 0.2); gg.fillStyle = shade(hair, -0.2); for (let u = -3; u < 3; u += 0.16) if (Math.abs(u) > 0.45) D.ell(gg, u, 0.1 + (Math.abs(u * 7) % 2) * 0.12, 0.03, 0.03); }
      else { D.rect(gg, -0.36, 0.26, 0.72, 0.2); D.ell(gg, -0.29, 0.18, 0.08, 0.12); D.ell(gg, 0.29, 0.18, 0.08, 0.12); for (const u of [-0.1, 0.1]) D.ell(gg, u, 0.26, 0.12, 0.05); }
    } else {
      gg.fillStyle = skin; D.rect(gg, -0.33, -0.1, 0.66, 0.37, 0.13);
      gg.fillStyle = trim; D.rect(gg, -0.37, 0.26, 0.74, 0.045, 0.02); D.rect(gg, -0.39, -0.1, 0.045, 0.4); D.rect(gg, 0.345, -0.1, 0.045, 0.4);
      gg.fillStyle = hair; for (const u of [-0.18, -0.06, 0.06, 0.18]) D.ell(gg, u, 0.26, 0.08, 0.045);
      if (HS === 'braids') { D.rect(gg, -0.33, -0.1, 0.05, 0.28); D.rect(gg, 0.28, -0.1, 0.05, 0.28); }
    }
    const lum = [1, 3, 5].reduce((t, k, i) => t + parseInt(skin.slice(k, k + 2), 16) / 255 * [0.3, 0.59, 0.11][i], 0);
    if (lum < 0.5) { gg.fillStyle = '#f4ead6'; D.ell(gg, -0.11, 0.13, 0.05, 0.064); D.ell(gg, 0.11, 0.13, 0.05, 0.064); }   // on a dark face the eyes get their whites
    gg.fillStyle = '#2a1608'; D.ell(gg, -0.11, 0.13, 0.036, 0.05); D.ell(gg, 0.11, 0.13, 0.036, 0.05);
    gg.fillStyle = '#fff6e6'; D.ell(gg, -0.1, 0.15, 0.013, 0.013); D.ell(gg, 0.12, 0.15, 0.013, 0.013);
    gg.fillStyle = '#e59a84'; D.ell(gg, -0.22, 0.06, 0.055, 0.035); D.ell(gg, 0.22, 0.06, 0.055, 0.035);
    gg.fillStyle = '#8a3a22'; D.rect(gg, -0.05, 0.015, 0.1, 0.025, 0.012);
  };
  const roof = { hood: 0.34, cap: 0.7, crown: 0.12, none: 0.13, curly: 0.16 };
  const coneH = HOOD ? roof.hood : HAT === 'cap' ? roof.cap : (HAT === 'straw' || HAT === 'beret') ? 0 : HS === 'curly' ? roof.curly : HAT === 'crown' ? roof.crown : roof.none;
  const capColor = HOOD || HAT === 'cap' ? hood : hair;
  // the chin band below the face: skin in front, hair (or hood) behind; the face band; the crown band leaning in
  tube('head', { n: 10, aB: 0.27, aT: headA, y0: HEAD, h: CHIN, base: HOOD ? hood : HS === 'bob' || HS === 'braids' ? hair : skin, seed: 521,
    art: (gg, s) => {
      gg.fillStyle = skin; D.rect(gg, -0.3, -0.1, 0.6, s + 0.2, 0.08);
      if (!HOOD && (HS === 'bob')) { gg.fillStyle = hair; D.rect(gg, -0.36, -0.1, 0.08, s + 0.2); D.rect(gg, 0.28, -0.1, 0.08, s + 0.2); }
      if (HOOD) { gg.fillStyle = trim; D.rect(gg, -0.34, -0.1, 0.045, s + 0.2); D.rect(gg, 0.295, -0.1, 0.045, s + 0.2); }
    } });
  const head = tube('head', { n: 10, aB: headA, aT: headAT, y0: HEAD + CHIN, h: HH, lap: 0.012, base: HOOD ? hood : hair, art: faceArt, seed: 501 });
  tube('head', { n: 10, aB: headAT, aT: crownA, y0: HEAD + CHIN + HH, h: TOPH, lap: 0.012, base: capColor, cone: coneH, coneBase: capColor, seed: 541,
    top: coneH ? null : hair,
    art: HAT === 'cap' ? (gg) => { gg.fillStyle = trim; D.rect(gg, -9, 0, 18, 0.06); } : null,
    coneArt: HAT === 'cap' ? (gg, si, sl) => { gg.fillStyle = shade(hood, 0.3); if (si % 2 === 0) { D.ell(gg, -0.04, sl * 0.3, 0.025, 0.025); D.ell(gg, 0.03, sl * 0.55, 0.02, 0.02); } } : null });
  const ring = (name, { n = 8, y, a, r, colors, kind = 'flower', seed = 560, skip = null }) => {   // small round cards standing out from the head's panels
    for (let k = 0; k < n; k++) {
      if (skip && skip(k)) continue;
      const phi = k / n * Math.PI * 2, c = colors[k % colors.length];
      const piece = P2.drawnPiece((gg, ink) => {
        if (kind === 'flower') { gg.fillStyle = ink(leaf); D.ell(gg, 0.06, r * 0.7, 0.07, 0.035, 0.5); gg.fillStyle = ink(c); for (let p = 0; p < 5; p++) { const t = p / 5 * 6.283; D.ell(gg, Math.cos(t) * r * 0.55, r + Math.sin(t) * r * 0.55, r * 0.5, r * 0.5); } gg.fillStyle = ink('#d9a640', 'print'); D.ell(gg, 0, r, r * 0.3, r * 0.3); }
        else { gg.fillStyle = ink(c); D.ell(gg, -r * 0.35, r * 0.9, r * 0.7, r * 0.7); D.ell(gg, r * 0.35, r * 1.05, r * 0.72, r * 0.72); D.ell(gg, 0, r * 0.55, r * 0.6, r * 0.55); }   // a puff of three curls, plain
      }, { w: r * 3.6, h: r * 3, name });
      const pv = new THREE.Group(); pv.position.set((a + T + AIR) * Math.sin(phi), y - r, (a + T + AIR) * Math.cos(phi)); pv.rotation.y = phi; body.add(pv);
      const m = makeCard(piece[0], { ...PRINT, paint: piece[1], seed: seed + k }); m.name = `${name}${k}`; pv.add(m);
    }
  };
  const headTop = HEAD + CHIN + HH + TOPH;
  if (HAT === 'straw') {
    disc('straw#brim', { r: 0.56, y: headTop + 0.062, base: shade(straw, 0.06), seed: 811, art: (gg, r) => { gg.fillStyle = shade(straw, -0.2); for (let k = 0.2; k < r; k += 0.12) { gg.beginPath(); gg.arc(0, 0, k, 0, 6.283); gg.lineWidth = 0.012; gg.strokeStyle = shade(straw, -0.25); gg.stroke(); } } });
    tube('straw', { n: 10, aB: 0.29, aT: 0.27, y0: headTop + 0.084, h: 0.2, base: straw, top: straw, seed: 820,
      art: (gg) => { gg.fillStyle = hood; D.rect(gg, -9, 0.02, 18, 0.07); gg.fillStyle = shade(straw, -0.22); D.rect(gg, -9, 0.13, 18, 0.012); D.rect(gg, -9, 0.16, 18, 0.012); } });
  } else if (HAT === 'beret') {
    disc('beret', { n: 12, r: 0.5, y: headTop + 0.1, x: 0.04, tiltZ: -0.12, base: hood, seed: 830, art: (gg, r) => { gg.lineWidth = 0.02; gg.strokeStyle = shade(hood, -0.25); gg.beginPath(); gg.arc(0, 0, r * 0.82, 0, 6.283); gg.stroke(); } });
    ball('beret stalk', { r: 0.045, x: 0.02, y: headTop + 0.185, base: shade(hood, -0.2), seed: 835 });
  } else if (HAT === 'cap') {
    ball('pompom', { r: 0.075, y: headTop + roof.cap + 0.085, base: cream, seed: 840 });
  } else if (HAT === 'crown') {
    ring('crown', { n: 10, y: headTop - TOPH - 0.005, a: headAT, r: 0.075, colors: [hood, cream], seed: 860 });
  }
  if (HS === 'curly') ring('curl', { n: 10, skip: (k) => k <= 1 || k >= 9, y: HEAD + CHIN + 0.12, a: headAT + 0.004, r: 0.085, colors: [hair], kind: 'curl', seed: 870 });
  // hair that hangs: braids down her back (outside whatever she carries there), a ponytail from the back of her head
  const backA = L.back === 'cape' ? 0.41 : 0.33;   // braids hang outside whatever is on her back
  if (HS === 'braids') for (const bx of [-0.15, 0.15]) {
    tube(`braid${bx > 0 ? 1 : 0}`, { n: 6, aB: 0.05, aT: 0.06, y0: 1.66, h: 0.27, x: bx, z: -(backA + 0.09), base: hair, top: hair, bottom: hair, seed: 880 + (bx > 0 ? 9 : 0),
      art: (gg) => { gg.fillStyle = shade(hair, -0.22); for (let y = 0.06; y < 0.4; y += 0.08) D.rect(gg, -9, y, 18, 0.015); gg.fillStyle = hood; D.rect(gg, -9, 0.01, 18, 0.05); } });
  }
  if (HS === 'ponytail') tube('ponytail', { n: 6, aB: 0.05, aT: 0.08, y0: 1.82, h: 0.43, z: -(headAT + 0.14), base: hair, top: hair, bottom: hair, seed: 890,
    art: (gg, s) => { gg.fillStyle = hood; D.rect(gg, -9, s - 0.08, 18, 0.05); gg.fillStyle = shade(hair, -0.2); D.rect(gg, -9, s * 0.4, 18, 0.012); } });
  // the badge: a little die-cut pin on the hat (on the hair for the bare-headed)
  if (L.badge !== 'none' && HAT !== 'crown') {
    const pin = P2.drawnPiece((gg, ink) => {
      if (L.badge === 'leaf') { gg.fillStyle = ink(leaf); D.ell(gg, 0.02, 0.08, 0.09, 0.045, 0.7); gg.fillStyle = ink('#9ab35e'); D.ell(gg, -0.05, 0.12, 0.07, 0.035, -0.5); }
      else if (L.badge === 'flower') PENT(gg, 0, 0.08, 0.05, ink(cream));
      else if (L.badge === 'feather') { gg.fillStyle = ink('#c8432f'); D.ell(gg, 0, 0.12, 0.04, 0.12, -0.4); gg.fillStyle = ink('#f3dcbf', 'print'); D.rect(gg, -0.005, 0.02, 0.01, 0.18); }
      else { gg.fillStyle = ink('#e3b23c'); const pts = []; for (let k = 0; k < 10; k++) { const t = k / 10 * 6.283 + Math.PI / 2, r = k % 2 ? 0.03 : 0.075; pts.push([Math.cos(t) * r, 0.08 + Math.sin(t) * r]); } D.poly(gg, pts); }
    }, { w: 0.26, h: 0.28, name: 'badge' });
    const onStraw = HAT === 'straw', phi = Math.PI / 5, y = onStraw ? headTop + 0.2 : HEAD + CHIN + 0.24;
    const a = onStraw ? 0.28 : head.aAt(y - HEAD - CHIN);
    const pv = new THREE.Group(); pv.position.set((a + T + AIR) * Math.sin(phi), y - 0.08, (a + T + AIR) * Math.cos(phi)); pv.rotation.y = phi; body.add(pv);
    const m = makeCard(pin[0], { ...PRINT, paint: pin[1], seed: 899 }); m.rotation.x = onStraw ? -Math.atan2(0.02, 0.2) : -Math.atan2(headA - headAT, HH); m.name = 'badge'; pv.add(m);
  }

  // ---- what she carries ---------------------------------------------------------------------------------------------------
  // the tool: a slotted cross (two printed planes, the way the kit builds a post), hung beside the hand, its grip at
  // y ~1.0 of the art: a hazel staff, a wooden sword, a shepherd's crook, a fruit net
  const TOOLS = {
    staff: [0.3, 2.65, (gg, ink) => {
      gg.fillStyle = ink('#9a6a3e'); D.rect(gg, -0.07, 0, 0.14, 2.5, 0.06);
      gg.fillStyle = ink('#b07c4a'); D.ell(gg, 0, 2.5, 0.12, 0.12);
      gg.fillStyle = ink(leaf, 'print'); D.ell(gg, 0.02, 2.2, 0.06, 0.1, 0.4);
      gg.fillStyle = ink('#5e3c20', 'print'); for (const y of [0.5, 1.15, 1.9]) D.rect(gg, -0.07, y, 0.14, 0.05);
    }],
    sword: [0.3, 2.65, (gg, ink) => {
      gg.fillStyle = ink('#6a4426'); D.rect(gg, -0.055, 0.72, 0.11, 0.5, 0.04); D.ell(gg, 0, 0.72, 0.08, 0.08);
      gg.fillStyle = ink('#c9a26a'); D.poly(gg, [[-0.075, 1.24], [0.075, 1.24], [0.075, 2.32], [0, 2.5], [-0.075, 2.32]]);
      gg.fillStyle = ink('#8a5a30'); D.rect(gg, -0.11, 1.18, 0.22, 0.09, 0.04);
      gg.fillStyle = ink('#a8804e', 'print'); D.rect(gg, -0.012, 1.3, 0.024, 1.05);
      gg.fillStyle = ink('#3e2614', 'print'); for (const y of [0.82, 0.94, 1.06]) D.rect(gg, -0.055, y, 0.11, 0.025);
    }],
    crook: [0.84, 2.65, (gg, ink) => {
      gg.fillStyle = ink('#8a5e36'); D.rect(gg, -0.06, 0, 0.12, 2.2, 0.05);
      for (let k = 0; k <= 12; k++) { const t = Math.PI - k / 12 * Math.PI * 1.25; D.ell(gg, 0.16 + Math.cos(t) * 0.16, 2.2 + Math.sin(t) * 0.16, 0.065, 0.065); }
      gg.fillStyle = ink('#c8432f', 'print'); D.rect(gg, -0.06, 1.62, 0.12, 0.08);
      gg.fillStyle = ink('#5e3c20', 'print'); for (const y of [0.45, 1.25]) D.rect(gg, -0.06, y, 0.12, 0.04);
    }],
    net: [0.76, 2.7, (gg, ink) => {
      const cx = 0.12;
      gg.fillStyle = ink('#9a6a3e'); D.rect(gg, -0.045, 0, 0.09, 2.1, 0.04);
      gg.fillStyle = ink('#7a5230'); D.ell(gg, cx, 2.3, 0.22, 0.28);
      gg.fillStyle = ink('#ebe1c8'); D.ell(gg, cx, 2.3, 0.18, 0.24);
      gg.fillStyle = ink('#b8aa88', 'print');
      for (let k = -3; k <= 3; k++) { D.rect(gg, cx + k * 0.05 - 0.006, 2.08, 0.012, 0.44); D.rect(gg, cx - 0.17, 2.3 + k * 0.06 - 0.006, 0.34, 0.012); }
      gg.fillStyle = ink(C.plum, 'print'); D.ell(gg, cx + 0.05, 2.15, 0.07, 0.07);
    }],
  };
  const [tw, th, tdraw] = TOOLS[L.tool] || TOOLS.staff;
  const toolArt = P2.drawnPiece(tdraw, { w: tw, h: th, name: 'tool' });
  const staff = crossCard(toolArt[0], { paint: toolArt[1], paper: H.paper, thickness: 0.04, edgeWidth: 0.03, pxPerUnit: 64, seed: 450, folds: [] });
  // held, not hung: the tool arm reaches a little forward and the tool stands upright through the middle of her hand
  // (the grip passes through the hand's skin band, so the fist closes round it); the arm swings, the grip stays
  const HOLD = 0.42, grip = new THREE.Group(); grip.position.set(0, -ARM + 0.07, 0); grip.rotation.x = HOLD; arms[1].add(grip);
  staff.position.set(0, -1.08, 0); grip.add(named(staff, 'staff'));
  // on her back: a satchel (a box), a basket of fruit (a flared tube with fruit beads), a short cape (three panels of
  // a cone, narrower than her shoulders so the swinging arms pass beside it), or nothing
  const backAt = (y) => torso.R(torso.aAt(y));
  if (L.back === 'satchel') {
    const y0 = 1.05, d = 0.2, zf = -(Math.max(backAt(y0), backAt(1.6)) + T + 0.02);
    box('satchel', { w: 0.5, d, h: 0.52, y: y0, z: zf - d / 2, base: satchel, seed: 720,
      front: null });
    const flap = makeCard([[-0.25, 0], [0.25, 0], [0.25, 0.26], [-0.25, 0.26]], { ...PRINT, seed: 725, paint: (P) => { P.gradient(shade(satchel, -0.16), shade(satchel, -0.26), 0.5); P.draw((gg) => { gg.fillStyle = '#d9a640'; D.ell(gg, 0, 0.05, 0.035, 0.035); }); P.felt(0.5); } });
    flap.position.set(0, y0 + 0.28, zf - d - T - AIR); flap.rotation.y = Math.PI; flap.name = 'satchel flap'; body.add(flap);
  } else if (L.back === 'basket') {
    const y0 = 1.2, h = 0.36, aT = 0.21, zc = -(backAt(y0 + h) + T + 0.03 + aT / Math.cos(Math.PI / 8));
    tube('basket', { n: 8, aB: 0.17, aT, y0, h, z: zc, base: shade(satchel, 0.06), bottom: shade(satchel, -0.1), seed: 740,
      art: (gg, s) => { gg.fillStyle = shade(satchel, -0.22); for (let y = 0.07; y < s - 0.06; y += 0.08) D.rect(gg, -9, y, 18, 0.014); for (let u = -3; u < 3; u += 0.07) D.rect(gg, u, 0, 0.012, s - 0.06); gg.fillStyle = shade(satchel, -0.12); D.rect(gg, -9, s - 0.07, 18, 0.07); } });
    ball('fruit0', { r: 0.085, x: -0.06, y: y0 + h + 0.12, z: zc + 0.02, base: C.apricot, seed: 750 });
    ball('fruit1', { r: 0.08, x: 0.07, y: y0 + h + 0.1, z: zc - 0.04, base: C.plum, seed: 751 });
  } else if (L.back === 'cape') {
    tube('cape', { n: 12, aB: 0.46, aT: 0.36, y0: 1.05, h: SHOULDER - 0.02 - 1.05, base: satchel, only: (si) => Math.abs(si) >= 5, seed: 760,
      art: (gg, s) => { gg.fillStyle = shade(satchel, -0.2); D.rect(gg, -9, s - 0.1, 18, 0.1); gg.fillStyle = trim; D.rect(gg, -9, 0.02, 18, 0.04); } });
  }
  // the stride: legs linear in distance in the stance, eased in the swing; arms opposite; the tool arm less
  const legLen = 0.95 * 1.25, stepLen = 1.2, R = stepLen / (2 * legLen);
  const leg = (ph, gait) => { const u = (ph / Math.PI) % 2, A = gait * R; if (u >= 1) return A * (3 - 2 * u); const e = u * u * (3 - 2 * u); return A * (2 * e - 1); };
  let staffBase = -HOLD; arms[1].rotation.x = staffBase;
  g.userData.stride = (walked, gait) => {
    const ph = walked / stepLen * Math.PI, l0 = leg(ph, gait), l1 = leg(ph + Math.PI, gait);
    legs[0].rotation.x = -l0; legs[1].rotation.x = -l1;
    arms[0].rotation.x = l0 * 0.7; staffBase = -HOLD + l1 * 0.7 * 0.25; arms[1].rotation.x = staffBase;
    body.position.y = Math.abs(Math.sin(ph)) * 0.05 * gait;
  };
  g.userData.swing = (a) => { arms[1].rotation.x = staffBase + a; };   // the strike: rotation about the shoulder only
  g.userData.body = body;
  return g;
};

// ---- 9. the beasts: flat cards that flip to face the way they go ------------------------------------------------------
const boarPiece = () => P2.drawnPiece((g, ink) => {
  // a chunky thorn-backed boar facing right: one high-shouldered body, a bristling crest, a long wedge of a head, tusks
  g.fillStyle = ink(shade(C.boarDark, -0.1)); hindLeg(g, -0.62, 1.05, 0.85); foreLeg(g, 0.38, 1.0, 0.9);
  g.fillStyle = ink(C.boarDark); P2.fillLimb(g, -1.3, 1.6, -1.72, 1.86, -1.74, 1.4, 0.13, 0.07); D.ell(g, -1.74, 1.34, 0.09, 0.13);
  g.fillStyle = ink(C.boarDark); for (const [x, y, a] of [[-1.3, 1.62, 2.4], [-1.12, 1.86, 2.25], [-0.86, 2.02, 2.15], [-0.56, 2.1, 2.05], [-0.24, 2.14, 1.98], [0.08, 2.14, 1.95], [0.38, 2.08, 1.95], [0.64, 1.94, 1.95]]) P2.fillLeaf(g, x, y - 0.1, 0.52, a, 0.24);
  g.fillStyle = ink(C.boar); curve(g, [[-1.45, 1.2], [-1.32, 1.74], [-0.75, 2.06], [0.05, 2.14], [0.72, 1.96], [1.08, 1.6], [1.08, 1.02], [0.6, 0.7], [-0.4, 0.62], [-1.2, 0.76]]);
  g.fillStyle = ink('#a87c60'); curve(g, [[-1.02, 0.84], [-0.2, 0.92], [0.7, 0.9], [0.5, 0.68], [-0.4, 0.62], [-0.96, 0.7]]);
  g.fillStyle = ink(shade(C.boar, -0.06)); hindLeg(g, -0.95, 1.22, 1.05); foreLeg(g, 0.68, 1.1, 1.0);
  g.fillStyle = ink(C.boarDark); curve(g, [[0.86, 1.72], [0.84, 2.18], [0.98, 2.4, 1], [1.16, 2.12], [1.16, 1.78]]);
  g.fillStyle = ink(shade(C.boar, 0.09)); curve(g, [[0.42, 1.52], [0.62, 1.9], [1.02, 1.92], [1.4, 1.6], [1.86, 1.44], [1.92, 1.02], [1.55, 0.86], [1.02, 0.78], [0.56, 1.02]]);
  g.fillStyle = ink(C.boarDark); curve(g, [[0.6, 1.76], [0.5, 2.2], [0.62, 2.46, 1], [0.86, 2.16], [0.9, 1.8]]);
  g.fillStyle = ink('#c98b7a'); D.ell(g, 1.87, 1.22, 0.1, 0.24);
  g.fillStyle = ink(C.cream); curve(g, [[1.4, 0.98], [1.54, 0.92], [1.72, 1.2], [1.7, 1.56, 1], [1.56, 1.32]]);
  g.fillStyle = ink('#b88672', 'print'); curve(g, [[0.64, 1.82], [0.6, 2.12], [0.64, 2.26, 1], [0.76, 2.08], [0.78, 1.84]]);
  beastEye(g, ink, 1.14, 1.58, 0.075); g.fillStyle = ink('#2a1608', 'print'); D.poly(g, [[0.98, 1.74], [1.3, 1.66], [1.3, 1.71], [1.0, 1.8]]); D.ell(g, 1.88, 1.28, 0.03, 0.05); D.ell(g, 1.88, 1.14, 0.03, 0.05); P2.fillLimb(g, 1.2, 0.98, 1.45, 0.9, 1.72, 1.0, 0.035, 0.03);
  g.fillStyle = ink(shade(C.boarDark, -0.1), 'print'); furMarks(g, [[-0.85, 1.75], [-0.5, 1.88], [-0.15, 1.9], [0.2, 1.84], [-0.7, 1.45], [-0.3, 1.52], [0.1, 1.5], [0.4, 1.36], [-0.35, 1.18], [0.02, 1.16]], 0.24);
  g.fillStyle = ink('#24140c', 'print'); for (const x of [-0.95, 0.68]) D.poly(g, [[x - 0.14, 0], [x + 0.28, 0], [x + 0.26, 0.1], [x - 0.13, 0.14]]);
}, { w: 4.0, h: 2.6, name: 'boar' });
const WOLF_COAT = { body: C.wolf, dark: C.wolfDark, belly: '#e9dfc8', eye: '#e0a03a' };
const wolfPiece = (k = WOLF_COAT) => P2.drawnPiece((g, ink) => {
  // a lean wolf facing right: a deep chest and a tucked belly, bent hind legs, a drooping brush, a ruff, a long muzzle
  g.fillStyle = ink(shade(k.dark, -0.12)); hindLeg(g, -0.58, 1.2, 0.8); foreLeg(g, 0.46, 1.2, 0.8);
  g.fillStyle = ink(k.dark); curve(g, [[-0.86, 1.72], [-1.35, 1.74], [-1.76, 1.36], [-2.0, 0.72, 1], [-1.62, 0.8], [-1.28, 1.1], [-0.94, 1.36]]);
  g.fillStyle = ink(k.belly); curve(g, [[-1.72, 1.02], [-1.9, 0.98], [-2.0, 0.72, 1], [-1.66, 0.8]]);
  g.fillStyle = ink(k.body); curve(g, [[-1.12, 1.34], [-0.96, 1.72], [-0.4, 1.82], [0.24, 1.82], [0.7, 2.06], [1.12, 1.96], [1.1, 1.4], [0.76, 0.96], [0.3, 0.92], [-0.3, 1.1], [-0.8, 1.04]]);
  g.fillStyle = ink(k.dark); curve(g, [[-1.0, 1.62], [-0.5, 1.84], [0.1, 1.86], [0.6, 2.08], [0.9, 2.1], [0.6, 1.84], [0.1, 1.64], [-0.5, 1.6]]);
  g.fillStyle = ink(k.body); hindLeg(g, -0.84, 1.42, 0.98); g.fillStyle = ink(shade(k.body, 0.05)); foreLeg(g, 0.74, 1.3, 0.9);
  if (k.mane) { g.fillStyle = ink(k.mane); for (const [x, y, a] of [[0.0, 1.76, 2.5], [0.2, 1.84, 2.35], [0.42, 1.96, 2.2], [0.62, 2.08, 2.1], [0.34, 1.62, 3.0], [0.46, 1.44, 3.5], [0.6, 1.76, 2.7]]) P2.fillLeaf(g, x + 0.12, y - 0.08, 0.56, a, 0.3); }
  g.fillStyle = ink(k.belly); curve(g, [[0.72, 1.92], [1.16, 1.78], [1.22, 1.5], [1.04, 1.36, 1], [1.0, 1.18], [0.86, 1.04, 1], [0.78, 1.24], [0.58, 1.3, 1], [0.66, 1.6]]);
  g.fillStyle = ink(shade(k.dark, -0.1)); curve(g, [[1.0, 2.18], [1.04, 2.52], [1.16, 2.72, 1], [1.28, 2.46], [1.28, 2.18]]);
  g.fillStyle = ink(k.body); curve(g, [[0.66, 1.94], [0.76, 2.26], [1.06, 2.36], [1.32, 2.2], [1.52, 2.02], [1.8, 1.94], [1.82, 1.76], [1.5, 1.64], [1.16, 1.6], [0.84, 1.68]]);
  g.fillStyle = ink(k.belly); curve(g, [[0.84, 1.8], [1.06, 1.9], [1.36, 1.84], [1.78, 1.82], [1.8, 1.74], [1.5, 1.62], [1.12, 1.58], [0.9, 1.5, 1]]);
  g.fillStyle = ink(k.dark); curve(g, [[0.74, 2.12], [0.72, 2.5], [0.84, 2.76, 1], [1.0, 2.5], [1.06, 2.2]]);
  g.fillStyle = ink('#c79a94', 'print'); curve(g, [[0.8, 2.2], [0.8, 2.44], [0.85, 2.6, 1], [0.93, 2.44], [0.96, 2.22]]);
  beastEye(g, ink, 1.22, 2.08, 0.065, k.eye); g.fillStyle = ink('#2a1608', 'print'); D.poly(g, [[1.06, 2.22], [1.36, 2.12], [1.36, 2.16], [1.08, 2.27]]); D.ell(g, 1.81, 1.89, 0.07, 0.055); P2.fillLimb(g, 1.32, 1.72, 1.55, 1.68, 1.76, 1.78, 0.03, 0.025);
  g.fillStyle = ink('#fff8e6', 'print'); D.poly(g, [[1.6, 1.74], [1.66, 1.75], [1.63, 1.65]]);
  g.fillStyle = ink(shade(k.dark, -0.12), 'print'); furMarks(g, [[-0.5, 1.5], [-0.15, 1.52], [0.2, 1.5], [-0.3, 1.3], [0.08, 1.26], [0.4, 1.22]], 0.22); toes(g, -0.84, 0.98); toes(g, 0.74, 0.9);
  if (k.scar) { g.fillStyle = ink(k.scar, 'print'); P2.fillLimb(g, 1.12, 2.3, 1.18, 2.1, 1.3, 1.92, 0.035, 0.03); }
}, { w: 4.2, h: 2.8, name: k.name || 'wolf' });
// a red fox facing right: a slim body on fine black legs, a long brush with a white tip, a pointed muzzle, tall ears
const foxPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#2e1d14'); hindLeg(g, -0.46, 0.95, 0.62); foreLeg(g, 0.44, 0.95, 0.62);
  g.fillStyle = ink(C.fox); curve(g, [[-0.66, 1.2], [-1.12, 1.44], [-1.64, 1.4], [-2.04, 1.08], [-2.16, 0.6, 1], [-1.76, 0.62], [-1.3, 0.7], [-0.82, 0.92]]);
  g.fillStyle = ink(C.cream); curve(g, [[-1.76, 1.3], [-2.04, 1.08], [-2.16, 0.6, 1], [-1.78, 0.62], [-1.66, 0.82, 1], [-1.84, 0.94], [-1.7, 1.12, 1]]);
  g.fillStyle = ink(C.fox); curve(g, [[-0.94, 1.06], [-0.76, 1.36], [-0.24, 1.42], [0.36, 1.4], [0.74, 1.58], [1.0, 1.42], [0.94, 1.02], [0.6, 0.74], [0.14, 0.78], [-0.36, 0.86], [-0.74, 0.8]]);
  g.fillStyle = ink(C.foxDark); curve(g, [[-0.84, 1.26], [-0.3, 1.43], [0.32, 1.42], [0.62, 1.54], [0.3, 1.3], [-0.3, 1.26]]);
  g.fillStyle = ink(C.fox); hindLeg(g, -0.68, 1.1, 0.72); foreLeg(g, 0.66, 1.0, 0.68);
  g.fillStyle = ink('#2e1d14'); D.rect(g, -0.83, 0, 0.18, 0.3, 0.04); D.rect(g, 0.585, 0, 0.16, 0.42, 0.04); D.rect(g, -0.8, 0, 0.32, 0.09, 0.04); D.rect(g, 0.6, 0, 0.27, 0.09, 0.04);
  g.fillStyle = ink(C.cream); curve(g, [[0.7, 1.4], [1.02, 1.34], [1.04, 1.06], [0.9, 0.96, 1], [0.82, 0.82], [0.7, 0.92, 1], [0.6, 1.12]]);
  g.fillStyle = ink(C.foxDark); curve(g, [[0.98, 1.72], [1.02, 2.06], [1.14, 2.28, 1], [1.22, 2.02], [1.2, 1.7]]);
  g.fillStyle = ink(C.fox); curve(g, [[0.6, 1.5], [0.7, 1.82], [0.98, 1.92], [1.24, 1.76], [1.46, 1.52], [1.78, 1.36], [1.76, 1.24], [1.36, 1.18], [0.98, 1.2], [0.74, 1.28]]);
  g.fillStyle = ink(C.cream); curve(g, [[0.7, 1.36], [0.94, 1.48], [1.24, 1.42], [1.72, 1.32], [1.74, 1.24], [1.36, 1.16], [1.0, 1.14], [0.8, 1.04, 1]]);
  g.fillStyle = ink(C.foxDark); curve(g, [[0.64, 1.7], [0.6, 2.06], [0.7, 2.32, 1], [0.88, 2.08], [0.94, 1.8]]);
  g.fillStyle = ink('#f0dcc0', 'print'); curve(g, [[0.7, 1.78], [0.68, 2.02], [0.72, 2.18, 1], [0.8, 2.02], [0.84, 1.8]]);
  beastEye(g, ink, 1.12, 1.62, 0.055, '#e9c34a'); g.fillStyle = ink('#2a1608', 'print'); D.ell(g, 1.77, 1.33, 0.055, 0.045); P2.fillLimb(g, 1.3, 1.26, 1.5, 1.2, 1.68, 1.27, 0.022, 0.02);
  g.fillStyle = ink(C.foxDark, 'print'); furMarks(g, [[-0.2, 1.14], [0.12, 1.12], [0.4, 1.06], [-1.2, 1.2], [-1.44, 1.06], [-1.1, 1.0]], 0.18);
}, { w: 4.5, h: 2.4, name: 'fox' });
// a badger facing right: a low wide grey body, short black legs, a striped wedge of a head, a stubby tail
const badgerPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(shade(C.badgerDark, -0.15)); hindLeg(g, -0.56, 0.6, 0.85); foreLeg(g, 0.4, 0.6, 0.85);
  g.fillStyle = ink(C.badger); curve(g, [[-1.04, 0.92], [-1.4, 1.1], [-1.66, 0.94, 1], [-1.44, 0.72], [-1.06, 0.62]]);
  g.fillStyle = ink(C.badger); curve(g, [[-1.28, 0.7], [-1.1, 1.1], [-0.55, 1.36], [0.12, 1.36], [0.72, 1.18], [0.96, 0.84], [0.76, 0.42], [-0.2, 0.3], [-1.05, 0.36]]);
  g.fillStyle = ink(shade(C.badger, 0.14)); curve(g, [[-1.02, 1.08], [-0.52, 1.34], [0.12, 1.34], [0.6, 1.2], [0.1, 1.08], [-0.5, 1.06]]);
  g.fillStyle = ink(C.badgerDark); curve(g, [[-1.1, 0.5], [-0.3, 0.52], [0.8, 0.6], [0.74, 0.36], [-0.2, 0.26], [-1.0, 0.32]]);
  g.fillStyle = ink(C.badgerDark); hindLeg(g, -0.82, 0.74, 0.98); foreLeg(g, 0.68, 0.7, 0.95);
  g.fillStyle = ink('#efe8d8'); curve(g, [[0.52, 0.98], [0.76, 1.22], [1.06, 1.16], [1.36, 0.94], [1.72, 0.72], [1.72, 0.56], [1.34, 0.46], [0.88, 0.46], [0.6, 0.62]]);
  g.fillStyle = ink(C.badgerDark); curve(g, [[0.62, 0.92], [0.88, 1.06], [1.18, 0.96], [1.58, 0.7], [1.3, 0.68], [0.98, 0.76], [0.7, 0.74]]);
  g.fillStyle = ink(C.badgerDark); D.ell(g, 0.7, 1.16, 0.15, 0.14); g.fillStyle = ink('#efe8d8', 'print'); D.ell(g, 0.7, 1.19, 0.08, 0.07);
  g.fillStyle = ink('#fff8e6', 'print'); D.ell(g, 1.14, 0.85, 0.05, 0.045); g.fillStyle = ink('#0e0a08', 'print'); D.ell(g, 1.15, 0.85, 0.03, 0.034);
  g.fillStyle = ink('#2a1608', 'print'); D.ell(g, 1.71, 0.65, 0.065, 0.055); P2.fillLimb(g, 1.3, 0.54, 1.48, 0.5, 1.62, 0.56, 0.02, 0.02);
  g.fillStyle = ink(shade(C.badger, -0.22), 'print'); furMarks(g, [[-0.8, 1.0], [-0.5, 1.1], [-0.2, 1.12], [0.1, 1.1], [0.4, 1.04], [-0.66, 0.78], [-0.3, 0.84], [0.06, 0.84], [0.4, 0.8]], 0.2);
  g.fillStyle = ink('#e9dfc8', 'print'); for (const [x, w] of [[-0.82, 0.98], [0.68, 0.95]]) for (const k of [0.02, 0.12, 0.22]) D.poly(g, [[x + k * w, 0.07], [x + (k + 0.05) * w, 0.07], [x + (k + 0.07) * w, 0]]);
}, { w: 3.6, h: 1.6, name: 'badger' });
// the ridge's bear facing right: a big round hump, a heavy head with round ears and a pale muzzle, thick legs
const bearPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(shade(C.bearDark, -0.1)); hindLeg(g, -0.66, 1.3, 1.45); foreLeg(g, 0.56, 1.3, 1.55);
  g.fillStyle = ink(C.bearDark); D.ell(g, 1.62, 2.62, 0.17, 0.18);
  g.fillStyle = ink(C.bear); D.ell(g, -1.6, 1.62, 0.16, 0.16); curve(g, [[-1.62, 1.25], [-1.5, 1.95], [-0.9, 2.3], [-0.2, 2.38], [0.5, 2.62], [1.12, 2.4], [1.36, 1.7], [1.1, 0.86], [0.3, 0.72], [-0.6, 0.7], [-1.36, 0.74]]);
  g.fillStyle = ink(shade(C.bear, 0.1)); curve(g, [[-1.3, 1.98], [-0.8, 2.26], [-0.1, 2.34], [0.5, 2.58], [0.86, 2.44], [0.4, 2.2], [-0.4, 2.04]]);
  g.fillStyle = ink(shade(C.bear, -0.05)); hindLeg(g, -1.12, 1.6, 1.7); foreLeg(g, 1.0, 1.5, 1.65);
  g.fillStyle = ink(shade(C.bear, 0.05)); curve(g, [[0.78, 2.1], [0.92, 2.56], [1.34, 2.72], [1.7, 2.5], [1.92, 2.18], [2.24, 2.08], [2.26, 1.8], [1.9, 1.6], [1.4, 1.5], [0.94, 1.7]]);
  g.fillStyle = ink(C.bearDark); D.ell(g, 1.06, 2.68, 0.23, 0.23); g.fillStyle = ink('#c9a57a', 'print'); D.ell(g, 1.08, 2.66, 0.12, 0.12);
  g.fillStyle = ink('#c9a57a'); curve(g, [[1.72, 2.02], [2.0, 2.14], [2.25, 2.06], [2.27, 1.8], [1.96, 1.62], [1.7, 1.74]]);
  beastEye(g, ink, 1.62, 2.26, 0.075); g.fillStyle = ink('#1e140c', 'print'); D.ell(g, 2.2, 2.05, 0.11, 0.085); P2.fillLimb(g, 1.84, 1.8, 2.02, 1.7, 2.18, 1.82, 0.03, 0.025); D.poly(g, [[1.46, 2.42], [1.76, 2.38], [1.76, 2.43], [1.48, 2.48]]);
  g.fillStyle = ink(shade(C.bear, -0.2), 'print'); furMarks(g, [[-0.9, 1.9], [-0.5, 1.98], [-0.1, 2.0], [0.3, 2.1], [0.66, 2.1], [-0.6, 1.6], [-0.2, 1.66], [0.2, 1.7], [0.56, 1.66], [-0.4, 1.24], [0, 1.26], [0.4, 1.28]], 0.28);
  g.fillStyle = ink('#f3e7cb', 'print'); for (const [x, w] of [[-1.12, 1.7], [1.0, 1.65]]) for (const k of [0.02, 0.11, 0.2]) D.poly(g, [[x + k * w, 0.12], [x + (k + 0.045) * w, 0.12], [x + (k + 0.05) * w, 0]]);
}, { w: 4.8, h: 3.0, name: 'bear' });
const BEAST = {
  boar: { piece: boarPiece, hp: 4, speed: 4.4, aggro: 12, reach: 2.6, windup: 0.42, cool: 1.4, scale: 1.2, colors: [C.boar, C.boarDark, C.cream] },
  wolf: { piece: () => wolfPiece(), hp: 3, speed: 5.3, aggro: 14, reach: 2.8, windup: 0.32, cool: 1.15, scale: 1.15, colors: [C.wolf, C.wolfDark, '#e9dfc8'] },
  // the pack's chief: a big soot-grey wolf with a black ruff and a red eye; it wakes when the pack is beaten
  chief: { piece: () => wolfPiece({ body: '#545866', dark: '#2e313c', belly: '#cfc6b2', eye: '#d8452a', mane: '#23252e', scar: '#e9dfc8', name: 'chief' }), hp: 14, dmg: 2, speed: 5.8, aggro: 22, reach: 3.6, windup: 0.55, cool: 0.95, scale: 1.95, colors: ['#545866', '#2e313c', '#d8452a'] },
  // the brook's foxes: quick and frail, they dart in and snatch fruit from her bag
  fox: { piece: foxPiece, hp: 2, speed: 6.4, aggro: 15, reach: 2.5, windup: 0.24, cool: 1.0, scale: 1.05, steals: true, colors: [C.fox, C.foxDark, C.cream] },
  // the ridge's badgers: low, slow and stubborn, a long dig before the rush
  badger: { piece: badgerPiece, hp: 6, speed: 3.7, aggro: 10, reach: 2.4, windup: 0.5, cool: 1.25, scale: 1.25, colors: [C.badger, C.badgerDark, '#efe8d8'] },
  // the bear: sleeps in its cave until the badgers are beaten; slow to rise, heavy when it lands
  bear: { piece: bearPiece, hp: 20, dmg: 2, speed: 4.3, aggro: 20, reach: 3.9, windup: 0.7, cool: 1.1, scale: 2.05, kb: 2.5, keep: 2.8, colors: [C.bear, C.bearDark, '#c9a57a'] },
  // the far country: white wolves on the snow plateau, the wood's big tuskers, the marsh's silver foxes
  snowwolf: { piece: () => wolfPiece({ body: '#e8ebee', dark: '#aab4bf', belly: '#ffffff', eye: '#4f86c6', name: 'snowwolf' }), hp: 5, speed: 5.6, aggro: 15, reach: 2.9, windup: 0.3, cool: 1.1, scale: 1.25, colors: ['#e8ebee', '#aab4bf', '#ffffff'] },
  tusker: { piece: boarPiece, swap: { boar: '#5a4652', boarDark: '#33262e' }, hp: 7, speed: 4.6, aggro: 13, reach: 2.8, windup: 0.45, cool: 1.3, scale: 1.4, colors: ['#5a4652', '#33262e', C.cream] },
  silverfox: { piece: foxPiece, swap: { fox: '#a3a6ad', foxDark: '#5e6169' }, hp: 3, speed: 6.6, aggro: 15, reach: 2.5, windup: 0.24, cool: 1.0, scale: 1.08, steals: true, colors: ['#a3a6ad', '#5e6169', C.cream] },
  // the cave bats at the giant's door: they fly, swoop and scratch
  bat: { piece: batPiece, hp: 2, speed: 6.2, aggro: 13, reach: 2.4, windup: 0.22, cool: 1.05, scale: 1.0, fly: true, colors: ['#4a3a4e', '#6a5670', '#e9c34a'] },
  // the crystal mine: stone spiders, their crystal-backed chief (asleep in the deep hall till she comes), the mine's bats
  spider: { piece: () => spiderPiece(), hp: 4, speed: 4.8, aggro: 10, reach: 2.4, windup: 0.32, cool: 1.15, scale: 1.0, colors: ['#6d6775', '#3f3a48', '#e0442a'] },
  spiderking: { piece: () => spiderPiece({ body: '#5d566a', dark: '#2f2a38', light: '#7a7290', eye: '#ff5a2a', crystals: '#b9a6d6', name: 'spiderking' }), hp: 18, dmg: 2, speed: 4.6, aggro: 16, reach: 3.6, windup: 0.5, cool: 1.0, scale: 2.0, kb: 2.5, keep: 2.6, colors: ['#5d566a', '#b9a6d6', '#e0442a'] },
  // the wood's goblins: quick little thieves that lie in the bushes; they grab at her bag and bolt
  goblin: { piece: () => goblinPiece(), hp: 4, speed: 5.4, aggro: 10, reach: 2.3, windup: 0.26, cool: 1.0, scale: 1.18, steals: true, colors: ['#7fa64a', '#4f6d2a', '#c9a876'] },
  cavebat: { piece: batPiece, hp: 2, speed: 6.0, aggro: 11, reach: 2.4, windup: 0.24, cool: 1.1, scale: 0.95, fly: true, colors: ['#4a3a4e', '#6a5670', '#e9c34a'] },
};
for (const k of Object.keys(SAGA_BEASTS)) BEAST[k] = { piece: K[k], ...SAGA_BEASTS[k] };
const beastMat = {};
const beasts = [];
function beast(kind, x, z) {
  const B = BEAST[kind];
  if (!beastMat[kind]) swapC(B.swap || {}, () => { const [pts, paint] = B.piece(); beastMat[kind] = { pts, mat: H.printed(pts, paint) }; for (const m of beastMat[kind].mat) m.userData.shared = true; });
  const { pts, mat } = beastMat[kind];
  const h = popup(pts, null, { materials: mat, x, z, scale: B.scale, yaw: 0 });
  h.group.children[0].children[0].name = kind;
  beasts.push({ kind, B, h, home: [x, z], hp: B.hp, dead: false, face: 1, flipS: 1, hop: 0, vx: 0, vz: 0, kx: 0, kz: 0, hurt: 0, wind: -1, cool: 0, wander: null, pause: rnd() * 2, y0: h.group.position.y, tilt: 0 });
  return h;
}

// the orchard keeper: a stooped granny with a white bun, an ochre shawl and a basket on her arm, facing right
const grannyPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#2a1a10'); for (const x of [-0.28, 0.32]) curve(g, [[x - 0.2, 0, 1], [x - 0.16, 0.18], [x + 0.08, 0.2], [x + 0.26, 0.1], [x + 0.26, 0, 1]]);
  g.fillStyle = ink('#3f5a5c'); curve(g, [[-0.5, 1.7], [-0.64, 1.1], [-0.84, 0.16, 1], [-0.5, 0.08], [-0.2, 0.14], [0.14, 0.07], [0.46, 0.14], [0.78, 0.12, 1], [0.64, 1.0], [0.48, 1.7]]);
  g.fillStyle = ink('#efe3c4'); curve(g, [[0.04, 1.62, 1], [0.48, 1.62, 1], [0.58, 1.0], [0.66, 0.34], [0.5, 0.24], [0.34, 0.3], [0.18, 0.24], [0.0, 0.32], [0.0, 1.0]]);
  g.fillStyle = ink('#7a4a3a'); curve(g, [[-0.5, 1.52], [-0.6, 2.0], [-0.4, 2.36], [0.4, 2.36], [0.52, 1.96], [0.48, 1.52]]);
  g.fillStyle = ink('#c99a3c'); curve(g, [[-0.4, 2.44], [-0.64, 2.2], [-0.74, 1.84, 1], [-0.5, 1.86], [-0.34, 1.64, 1], [-0.16, 1.68], [0.02, 1.4, 1], [0.2, 1.68], [0.4, 1.72, 1], [0.56, 1.98], [0.52, 2.3], [0.3, 2.46]]);
  g.fillStyle = ink('#ece6da'); D.ell(g, -0.34, 2.98, 0.22, 0.21);
  g.fillStyle = ink('#e9c39b'); curve(g, [[-0.2, 2.72], [-0.1, 3.0], [0.3, 3.04], [0.46, 2.88], [0.48, 2.76], [0.58, 2.66], [0.48, 2.6], [0.4, 2.42], [0.14, 2.34], [-0.1, 2.46]]);
  g.fillStyle = ink('#ece6da'); curve(g, [[-0.3, 2.62], [-0.32, 2.94], [-0.1, 3.12], [0.24, 3.14], [0.48, 2.96], [0.3, 2.94], [0.08, 2.88], [-0.04, 2.7], [-0.14, 2.54]]);
  g.fillStyle = ink('#7a4a3a'); P2.fillLimb(g, 0.3, 2.16, 0.72, 1.98, 0.76, 1.62, 0.3, 0.2);
  g.fillStyle = ink('#8a6236'); D.poly(g, band(0.76, 1.48, 0.27, 0.34, 0.1, Math.PI - 0.1, 14));
  g.fillStyle = ink(C.plum); D.ell(g, 0.56, 1.52, 0.14, 0.14); g.fillStyle = ink(C.apricot); D.ell(g, 0.78, 1.56, 0.15, 0.14); g.fillStyle = ink(C.pear); D.ell(g, 1.0, 1.5, 0.13, 0.14);
  g.fillStyle = ink(C.woodLight); curve(g, [[0.32, 1.48, 1], [1.18, 1.48, 1], [1.1, 1.2], [1.02, 1.02, 1], [0.46, 1.02, 1], [0.4, 1.2]]);
  g.fillStyle = ink('#e9c39b'); D.ell(g, 0.77, 1.76, 0.12, 0.1);
  g.fillStyle = ink(shade(C.woodLight, -0.25), 'print'); for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) D.rect(g, 0.42 + i * 0.135 + (r % 2) * 0.06, 1.07 + r * 0.13, 0.09, 0.06, 0.02);
  g.fillStyle = ink('#2a1608', 'print'); P2.fillLimb(g, 0.24, 2.76, 0.31, 2.82, 0.38, 2.76, 0.035, 0.03); P2.fillLimb(g, 0.26, 2.54, 0.34, 2.49, 0.42, 2.55, 0.025, 0.02);
  g.fillStyle = ink('#c9a43c', 'print'); D.poly(g, band(0.31, 2.76, 0.1, 0.125, 0, Math.PI * 1.02, 12)); D.poly(g, band(0.31, 2.76, 0.1, 0.125, Math.PI, Math.PI * 2.02, 12)); P2.fillLimb(g, 0.2, 2.78, 0.08, 2.8, -0.02, 2.76, 0.02, 0.02);
  g.fillStyle = ink('#d98a78', 'print'); D.ell(g, 0.2, 2.6, 0.08, 0.055); g.fillStyle = ink('#c9c2b2', 'print'); P2.fillLimb(g, -0.2, 2.72, -0.12, 2.96, 0.14, 3.04, 0.025, 0.02); P2.fillLimb(g, -0.42, 3.04, -0.32, 2.9, -0.24, 3.02, 0.025, 0.02);
  g.fillStyle = ink('#a8742e', 'print'); for (const [x, y] of [[-0.5, 2.0], [-0.28, 1.94], [-0.06, 1.82], [0.14, 1.88], [0.34, 1.98], [-0.36, 2.2], [-0.1, 2.12], [0.16, 2.16]]) D.poly(g, [[x - 0.05, y], [x, y + 0.07], [x + 0.05, y], [x, y - 0.07]]);
  g.fillStyle = ink('#d9cdb2', 'print'); D.rect(g, 0.12, 0.62, 0.36, 0.34, 0.05); g.fillStyle = ink('#33494b', 'print'); for (const x of [-0.6, -0.4, -0.2]) P2.fillLimb(g, x * 0.75, 1.4, x * 0.92, 0.9, x * 1.05, 0.34, 0.03, 0.02);
}, { w: 2.4, h: 3.3, name: 'granny' });
// the fisher by the brook: a lanky old man in a wide straw hat and a blue smock, a white beard, a rod over his shoulder
const fisherPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#c49a66'); P2.fillLimb(g, -0.46, 1.5, 0.4, 2.8, 1.16, 4.16, 0.11, 0.05);
  g.fillStyle = ink('#2a1a10'); for (const x of [-0.27, 0.27]) curve(g, [[x - 0.17, 0, 1], [x - 0.17, 0.5], [x + 0.17, 0.5], [x + 0.14, 0.22], [x + 0.27, 0.1], [x + 0.27, 0, 1]]);
  g.fillStyle = ink('#5b4a3a'); for (const x of [-0.26, 0.26]) curve(g, [[x - 0.15, 0.44, 1], [x + 0.15, 0.44, 1], [x + 0.19, 1.14], [x - 0.19, 1.14]]);
  g.fillStyle = ink('#4f6f98'); curve(g, [[-0.62, 0.94, 1], [0, 0.88], [0.62, 0.94, 1], [0.5, 1.5], [0.5, 2.1], [0.3, 2.42], [-0.28, 2.42], [-0.52, 2.1], [-0.52, 1.5]]);
  g.fillStyle = ink(shade('#4f6f98', -0.18)); curve(g, [[-0.62, 0.92, 1], [0, 0.86], [0.62, 0.92, 1], [0.57, 1.1], [0, 1.04], [-0.57, 1.1]]);
  g.fillStyle = ink('#e9c39b'); curve(g, [[-0.2, 2.68], [-0.14, 2.94], [0.32, 2.94], [0.35, 2.76], [0.48, 2.67], [0.37, 2.6], [0.28, 2.4], [0.04, 2.36], [-0.14, 2.48]]); D.ell(g, -0.12, 2.68, 0.08, 0.1);
  g.fillStyle = ink('#f1ece2'); curve(g, [[-0.16, 2.62], [0.04, 2.58], [0.2, 2.62], [0.42, 2.58], [0.42, 2.34], [0.34, 2.06], [0.2, 1.8, 1], [0.04, 2.0], [-0.1, 2.3]]);
  g.fillStyle = ink('#d8b35c'); curve(g, [[-0.8, 2.86, 1], [-0.34, 3.0], [0.44, 3.0], [0.94, 2.84, 1], [0.44, 2.8], [-0.34, 2.8]]); curve(g, [[-0.34, 2.92, 1], [-0.24, 3.2], [0.04, 3.32], [0.32, 3.2], [0.42, 2.92, 1]]);
  g.fillStyle = ink(shade('#4f6f98', -0.1)); P2.fillLimb(g, 0.34, 2.18, 0.72, 1.96, 0.72, 1.56, 0.3, 0.2);
  g.fillStyle = ink('#6e4a28'); D.poly(g, band(0.76, 1.24, 0.24, 0.29, 0, Math.PI, 14));
  g.fillStyle = ink('#9fb0b0'); curve(g, [[0.62, 1.24], [0.6, 1.5], [0.76, 1.62, 1], [0.86, 1.44], [0.84, 1.24]]);
  g.fillStyle = ink('#9a6a3a'); D.poly(g, [[0.5, 1.3], [1.04, 1.3], [0.98, 0.84], [0.56, 0.84]]);
  g.fillStyle = ink('#e9c39b'); D.ell(g, 0.75, 1.5, 0.12, 0.1);
  g.fillStyle = ink('#7a5028', 'print'); D.poly(g, [[0.52, 1.18], [1.03, 1.18], [1.02, 1.12], [0.53, 1.12]]); D.poly(g, [[0.55, 0.96], [1.0, 0.96], [0.99, 0.9], [0.555, 0.9]]);
  beastEye(g, ink, 0.22, 2.74, 0.04); g.fillStyle = ink('#f1ece2', 'print'); P2.fillLimb(g, 0.13, 2.83, 0.22, 2.87, 0.32, 2.82, 0.045, 0.03);
  g.fillStyle = ink('#d98a78', 'print'); D.ell(g, 0.12, 2.65, 0.06, 0.04); g.fillStyle = ink('#cfc6b6', 'print'); for (const [x, y] of [[0.02, 2.4], [0.16, 2.36], [0.3, 2.4], [0.1, 2.16], [0.24, 2.14]]) P2.fillLimb(g, x, y + 0.08, x + 0.03, y, x + 0.02, y - 0.1, 0.022, 0.015); g.fillStyle = ink('#8a4a3a', 'print'); P2.fillLimb(g, 0.24, 2.54, 0.31, 2.5, 0.38, 2.54, 0.03, 0.02);
  g.fillStyle = ink('#a8742e', 'print'); D.poly(g, [[-0.33, 2.96], [0.41, 2.96], [0.4, 3.04], [-0.32, 3.04]]);
  g.fillStyle = ink('#f3e7cb', 'print'); for (const y of [1.3, 1.6, 1.9]) D.ell(g, -0.08, y, 0.045, 0.045); g.fillStyle = ink('#3f5a80', 'print'); D.rect(g, -0.42, 1.24, 0.24, 0.22, 0.04);
}, { w: 2.8, h: 4.4, name: 'fisher' });
const NPC_AT = [13.8, 1.6], CHIEF_AT = [-12, -32.5];
const FISHER_AT = [-47.5, -2.4], BEAR_AT = [-21, -58.5], CAVE_AT = [-22, -63.5];
// the two keepers of errands: who stands where, their name on the talk card, where she wakes after a fall near them
const npcs = [];
let npc = null, fisher = null, farmer = null;
function placeNpc(id, piece, x, z, scale) {
  const [pts, paint] = piece();
  const h = popup(pts, null, { materials: H.printed(pts, paint), x, z, scale, yaw: 0, solid: 0.6 });
  h.group.children[0].children[0].name = id;
  const o = { id, h, x, z, face: -1, flipS: -1, bob: 0, y0: h.group.position.y, who: id === 'granny' ? '과수원 할머니' : id === 'fisher' ? '개울가 어부 할아버지' : id === 'ranger' ? '골짜기 산지기 아주머니' : '당근밭 농부 아저씨' };
  npcs.push(o); return o;
}
function placeGranny(x, z) { npc = placeNpc('granny', grannyPiece, x, z, 1.15); }

// ---- 10. ?test: the material on a few cards under the final light and lens ------------------------------------------
const flowerSpots = [], skeps = [];
let heroDollNode = null;
const keepOut = [], mark = (x, z, r) => keepOut.push([x, z, r]);
const free = (x, z, m = 0) => TRACKS.every((T) => T.dist(x, z) > 2.4 + m) && STREAM.dist(x, z) > 3.2 + m && keepOut.every(([hx, hz, r]) => Math.hypot(x - hx, z - hz) > r + m)
  && !(x > 50 && z < -70 && inLake(x, z, 1.5 + m)) && !(x < -66 && inPond(x, z, 1.2 + m));
function placeHero(x, z) {
  heroDollNode = heroDoll(SAVED_LOOK());
  H.setHero(popup(null, null, { node: heroDollNode, height: 3.1, x, z, sway: 0.15, scale: 1.25 }), { stride: (w, g) => heroDollNode.userData.stride(w, g) });
}

// ---- 11b. the far country: the farm and its folk, the lake, the mushroom wood, the snow plateau, the marsh -------------
const sprouts = [], critters = [], ducks = [], shrooms = [], OLD_WALK = { x0: -64, x1: 28, z0: -68, z1: 9 };
function shroom(x, z, scale = 1) {
  shrooms.push([x, z]);
  later(x, z, () => { const s = stamp('shroom', 4, (i) => { const [cap, spots] = SHROOMS[i % SHROOMS.length]; const h = between(4.6, 6.4); return shroomPiece(cap, spots, h * between(0.9, 1.1), h); }, { cross: true });
    popup(s.pts, null, { materials: s.mat, x, z, cross: true, scale, solid: 0.5 * Math.max(0.6, scale), sway: 0.08, sight: scale > 0.8 }); });
}
function snowPine(x, z, scale = 1) {
  pines.push([x, z, 1]);
  later(x, z, () => { const s = stamp('snowpine', 3, () => { const h = between(8, 10.5); return [pineTree(rnd, { w: h * 0.55, h }), paintSnowPine]; }, { cross: true });
    popup(s.pts, null, { materials: s.mat, x, z, cross: true, sway: 0.2, scale, solid: 0.6, sight: true }); });
}
function willow(x, z, scale = 1) { later(x, z, () => { const s = stamp('willow', 3, K.willowLake, { cross: true }); popup(s.pts, null, { materials: s.mat, x, z, cross: true, sway: 0.8, scale, solid: 0.7, sight: true }); }); }
function snag(x, z, scale = 1) { later(x, z, () => card('snag', 2, snagPiece, x, z, { cross: true, scale, solid: 0.45 })); }
const snowRock = (x, z, scale = 1) => later(x, z, () => card('snowrock', 3, () => [ROCK()[0], paintSnowRock], x, z, { cross: 'half', scale, solid: 1.2 }));
const prop = (k, n, x, z, o = {}) => later(x, z, () => card(k, n, K[k], x, z, o));
// a ring of things round a centre, each where it is free (water, tracks, clearings kept)
const scatter = (cx, cz, rx, rz, n, fn, m = 1) => { for (let i = 0, tries = 0; i < n && tries < n * 12; tries++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()), x = cx + Math.cos(a) * rx * d, z = cz + Math.sin(a) * rz * d; if (!free(x, z, m)) continue; fn(x, z); i++; } };
const box = (o) => boxFold({ paper: H.paper, paints: { front: paintHutFront, gable: paintHutGable, roof: paintThatch }, ...o });
function buildFarCountry() {
  // water: no wading in the lake or the ponds (the jetty is planked, the frozen pond is too thin)
  walk.block((x, z) => (x > 55 && z < -76 && inLake(x, z)) || (x < -70 && z > -130 && inPond(x, z, -0.3)));
  // ---- the farm: the farmer's house, the hen house in its fenced yard, the carrot field, hay, a scarecrow
  H.glowing(popup(null, null, { node: box({ w: 5.4, d: 4.2, wallH: 3.3, roofH: 2.6, seed: 91, print: H.cardOpts(FARM.x, FARM.z) }), height: 6, x: FARM.x, z: FARM.z, yaw: FARM.yaw, solid: 3.2 }).group);
  mark(FARM.x, FARM.z, 4.4); mark(FARMER_AT[0], FARMER_AT[1], 4); mark(FARMER_AT[0], FARMER_AT[1] + 3.2, 3.6);
  popup(null, null, { node: box({ w: 3.8, d: 2.8, wallH: 2.3, roofH: 1.8, seed: 93, print: H.cardOpts(HENHOUSE.x, HENHOUSE.z) }), height: 4, x: HENHOUSE.x, z: HENHOUSE.z, yaw: HENHOUSE.yaw, solid: 2.2 });
  { const { x, z, w, d } = HENYARD, fence = (fx, fz, yaw, s = 1) => { card('fence', 2, K.fence, fx, fz, { yaw, scale: s }); const L = 2.6 * s; walk.wall(fx - Math.cos(yaw) * L, fz + Math.sin(yaw) * L, fx + Math.cos(yaw) * L, fz - Math.sin(yaw) * L, { r: 0.35, name: 'fence' }); };
    fence(x - w / 4 - 0.55, z + d / 2, 0, 0.9); fence(x + w / 4 + 0.55, z + d / 2, 0, 0.9);        // the front, a gate gap in the middle
    fence(x - w / 2, z, Math.PI / 2, d / 5.2); fence(x + w / 2, z, Math.PI / 2, d / 5.2);
    fence(x - w / 4 - 0.6, z - d / 2, 0, 1.0); fence(x + w / 4 + 0.6, z - d / 2, 0, 1.0);
    mark(x, z, Math.max(w, d) / 2 + 1.5); }
  for (let z = CARROTS.z0; z <= CARROTS.z1 + 0.1; z += 3) for (let x = CARROTS.x0 + 1; x <= CARROTS.x1 - 0.5; x += 2.6) {
    const sx = x + (rnd() - 0.5) * 0.5, sz = z + (rnd() - 0.5) * 0.3;
    const s = stamp('sprout', 2, sproutPiece);
    const h = popup(s.pts, null, { materials: s.mat, x: sx, z: sz, sway: 0.5, scale: between(1.5, 1.75) });
    sprouts.push({ h, x: sx, z: sz, pulled: false, regrowAt: 0 });
  }
  mark((CARROTS.x0 + CARROTS.x1) / 2, (CARROTS.z0 + CARROTS.z1) / 2, 11);
  card('scarecrow', 1, K.scarecrow, CARROTS.x1 + 3, (CARROTS.z0 + CARROTS.z1) / 2, { yaw: -0.2, solid: 0.4, sway: 0.15 });
  for (const [k, x, z, yaw] of [['haystack', 79, -32, 0.2], ['haystack', 105, -31, -0.3], ['haystack', 62, -21, 0.1], ['sacks', FARM.x + 4.6, FARM.z + 3, -0.2], ['basket', FARM.x - 5, FARM.z + 3.4, 0.1], ['logs', FARM.x + 6, FARM.z - 1.5, 0.3], ['sign', 31, 3.5, -0.2], ['crate', HENYARD.x + 7.4, HENYARD.z + 2.6, 0.2]]) {
    card(k, k === 'haystack' ? 2 : 1, K[k], x, z, { yaw: Math.atan2(H.camera.position.x - x, H.camera.position.z - z) * 0.3 + yaw, solid: k === 'haystack' ? 1.4 : 0.5 }); mark(x, z, k === 'haystack' ? 3 : 1.6);
  }
  for (let x = WHEAT.x0 + 1.5; x < WHEAT.x1; x += 3.2) for (let z = WHEAT.z0 + 1.5; z < WHEAT.z1; z += 3.4) { const px = x + (rnd() - 0.5), pz = z + (rnd() - 0.5); prop('wheat', 3, px, pz, { scale: between(0.9, 1.15), sway: 0.9, edge: 0.03 }); }
  mark((WHEAT.x0 + WHEAT.x1) / 2, (WHEAT.z0 + WHEAT.z1) / 2, 10);
  for (const [x, z, yaw] of [[CARROTS.x0 + 5, CARROTS.z0 - 2.6, 0.05], [CARROTS.x0 + 10.4, CARROTS.z0 - 2.9, -0.05], [CARROTS.x1 - 2.5, CARROTS.z0 - 2.7, 0.03]]) prop('fence', 2, x, z, { yaw });
  // ---- the lake: reeds round the shore, willows behind them, a boat at the end of the jetty, ducks on the water
  for (let i = 0; i < 46; i++) {
    const a = i / 46 * 6.283 + rnd() * 0.08, k = 1.08 + rnd() * 0.06, x = LAKE.x + Math.cos(a) * LAKE.rx * k, z = LAKE.z + Math.sin(a) * LAKE.rz * k;
    if (Math.hypot(x - DOCK.x0, z - DOCK.z) < 5 || x > WALK.x1 + 6 || !free(x, z, -1.2)) continue;
    prop('reeds', 3, x, z, { sway: 0.8, scale: between(0.85, 1.15), edge: 0.03 });
  }
  for (let i = 0; i < 12; i++) { const a = rnd() * 6.283, k = 1.4 + rnd() * 0.3, x = LAKE.x + Math.cos(a) * LAKE.rx * k, z = LAKE.z + Math.sin(a) * LAKE.rz * k; if (z > LAKE.z && Math.abs(x - LAKE.x) < 16) continue; if (free(x, z, 1)) { willow(x, z, between(0.9, 1.1)); mark(x, z, 3); } }
  card('punt', 1, K.punt, DOCK.x1 + 1.6, DOCK.z + 1.8, { yaw: 0.25 });
  mark((DOCK.x0 + DOCK.x1) / 2, DOCK.z, 5);
  for (let i = 0; i < 6; i++) { const [pts, paint] = duckPiece(); const s = ducks.length ? ducks[0].s : { pts, mat: H.printed(pts, paint) }; for (const m of s.mat) m.userData.shared = true;
    const a = i / 6 * 6.283, d = 0.35 + 0.35 * (i % 3) / 2, h = popup(s.pts, null, { materials: s.mat, x: LAKE.x + Math.cos(a) * LAKE.rx * d, z: LAKE.z + Math.sin(a) * LAKE.rz * d, yaw: 0, scale: 0.9 });
    ducks.push({ h, s, a, d, sp: (0.05 + rnd() * 0.05) * (i % 2 ? 1 : -1), bob: rnd() * 6, face: 1, flipS: 1, y0: h.group.position.y }); }
  // ---- the mushroom wood: giant toadstools in clusters, dark trees, pines, fallen logs
  for (const [x, z, r] of [[GOB_CAMP.x, GOB_CAMP.z - 2, 9.5], [EYRIE.x, EYRIE.z, 5], [EAGLE_AT.x, EAGLE_AT.z, 8.5], [EAGLE_LAND[0], EAGLE_LAND[1], 4], ...GOB_BUSHES.map(([x, z]) => [x, z + 0.6, 2.6])]) mark(x, z, r);
  for (const [x, z, r] of [[OAK.x, OAK.z, OAK.r + 1], [OAK_TREE[0], OAK_TREE[1], 6], [BEETLE_REST[0], BEETLE_REST[1], 4], [LOGB.x - 1, LOGB.dz, 4], [LOGB.x1 + 1, LOGB.dz, 4], ...OAK_SPOTS.map(([x, z]) => [x, z, 3.2])]) mark(x, z, r);   // the acorn glade
  rnd = P2.rng(611);
  for (const [cx, cz, n] of [[-4, -82, 3], [18, -90, 4], [-24, -92, 3], [-2, -126, 4], [22, -110, 3], [-26, -140, 3], [8, -146, 3], [-50, -96, 3], [-52, -126, 3], [26, -138, 2]]) scatter(cx, cz, 6, 5, n, (x, z) => { shroom(x, z, between(0.75, 1.15)); mark(x, z, 2.6); });
  for (const [cx, cz, n] of [[-36, -78, 2], [24, -78, 2], [-30, -112, 2], [12, -100, 2], [-6, -140, 2], [-56, -110, 2]]) scatter(cx, cz, 6, 5, n, (x, z) => { (rnd() < 0.5 ? (a, b, c) => fruitTree('dark', a, b, { fruit: false, scale: c }) : pine)(x, z, between(0.9, 1.1)); mark(x, z, 3.2); });
  // ---- the snow plateau: snowy pines, snow-capped boulders, drifts, a snowman by the frozen pond
  for (const [x, z, r] of [[CRANE_AT[0], CRANE_AT[1] - 1, 7], [CRANE_AT[0], CRANE_AT[1] + 5, 4], [OWL_AT.x, OWL_AT.z - 2, 11.5], [OWL_AT.x, OWL_AT.z + 8, 5], [CHICK_HEAP[0], CHICK_HEAP[1], 3], [CHICK_SPOTS[3][0], CHICK_SPOTS[3][1] + 3, 3]]) mark(x, z, r);
  rnd = P2.rng(613);
  for (const [cx, cz, n] of [[-80, -76, 3], [-120, -72, 3], [-138, -96, 4], [-86, -110, 3], [-122, -132, 4], [-78, -144, 3], [-108, -150, 3], [-140, -140, 2], [-72, -126, 2]]) scatter(cx, cz, 7, 5, n, (x, z) => { snowPine(x, z, between(0.85, 1.12)); mark(x, z, 3); });
  for (const [x, z] of [[-92, -96], [-128, -86], [-110, -136], [-136, -120]]) if (free(x, z, 1)) { for (let k = 0; k < 3; k++) snowRock(x + (k - 1) * 1.9, z + (k % 2) * 0.8, between(0.8, 1.15)); mark(x, z, 3.6); }
  card('snowman', 1, K.snowman, ICE.x + ICE.rx + 3, ICE.z + 3, { yaw: -0.15, solid: 0.6 }); mark(ICE.x + ICE.rx + 3, ICE.z + 3, 2);
  // ---- the marsh: reeds round every pond, dead snags, hummocks
  for (const [x, z, r] of [[TOAD_AT[0], TOAD_AT[1], 2.8], ...LANTERNS.map(([x, z]) => [x, z, 4.2]), ...SWARM_SPOTS.map(([x, z]) => [x, z, 3.2]), [...poolAt(TOAD_A - 0.35, 1.18), 3], [...poolAt(TOAD_A - 0.8, 1.18), 2.6]]) mark(x, z, r);   // a gap in the reeds: the catfish seen from the toad's bank
  rnd = P2.rng(617);
  for (const [cx, cz, rx, rz] of PONDS) for (let i = 0, n = Math.round((rx + rz) * 2.2); i < n; i++) {
    const a = i / n * 6.283 + rnd() * 0.2, k = 1.12 + rnd() * 0.12, x = cx + Math.cos(a) * rx * k, z = cz + Math.sin(a) * rz * k;
    if (rnd() < 0.35 || !free(x, z, -1.4)) continue; prop('reeds', 3, x, z, { sway: 0.8, scale: between(0.8, 1.05), edge: 0.03 });
  }
  for (const [cx, cz, n] of [[-96, 4, 2], [-126, -12, 3], [-142, -48, 2], [-100, -46, 2], [-76, -18, 2], [-140, 4, 2], [-114, -56, 2]]) scatter(cx, cz, 6, 4, n, (x, z) => { snag(x, z, between(0.9, 1.15)); mark(x, z, 2.4); });
  // ---- the far country's beasts: after every older one, so an older save keeps its order
  for (const [[x, z], kinds] of [...WOOD_DENS, ...SNOW_DENS, ...MARSH_DENS]) kinds.forEach((k, i) => beast(k, x + i * 2.6 - (kinds.length - 1) * 1.3, z + i * 0.8));
  // ---- the farm's folk: the farmer, rabbits round the carrot field, hens in their yard
  farmer = placeNpc('farmer', farmerPiece, FARMER_AT[0], FARMER_AT[1], 1.1);
  for (const [x, z] of [[80, -33], [96, -34], [106, -25], [107, -12], [86, -8], [100, -6], [72, -24]]) critter('rabbit', x, z);
  for (let i = 0; i < 5; i++) critter('hen', HENYARD.x - 3.5 + i * 1.8, HENYARD.z - 1 + (i % 2) * 1.6);
}
const WOOD_DENS = [[[2, -96], ['tusker', 'tusker']], [[-24, -124], ['tusker']], [[2, -142], ['tusker', 'tusker']]];
const SNOW_DENS = [[[-93, -80], ['snowwolf', 'snowwolf']], [[-130, -104], ['snowwolf']], [[-98, -138], ['snowwolf', 'snowwolf']]];
const MARSH_DENS = [[[-108, -8], ['silverfox', 'silverfox']], [[-132, -30], ['silverfox']], [[-86, -40], ['silverfox']]];
// the farm's friendly folk: rabbits that hop and come close to a carrot, hens that peck and lay when fed
const CRITTER = { rabbit: { piece: () => rabbitPiece(), scale: 1.0, speed: 3.2 }, hen: { piece: () => henPiece(), scale: 0.95, speed: 1.6 } };
const critterMat = {};
function critter(kind, x, z) {
  const B = CRITTER[kind];
  if (!critterMat[kind]) { const [pts, paint] = B.piece(); critterMat[kind] = { pts, mat: H.printed(pts, paint) }; for (const m of critterMat[kind].mat) m.userData.shared = true; }
  const { pts, mat } = critterMat[kind];
  const h = popup(pts, null, { materials: mat, x, z, scale: B.scale, yaw: 0 });
  h.group.children[0].children[0].name = kind;
  critters.push({ kind, B, h, home: [x, z], fed: false, follow: 0, eat: 0, face: 1, flipS: 1, hop: 0, tilt: 0, wander: null, pause: rnd() * 2, y0: h.group.position.y, peck: rnd() * 3 });
}
// a mallard on the lake: a green head, a brown breast, a grey body
const duckPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#9a9a92'); curve(g, [[-0.98, 0.62, 1], [-0.7, 0.54], [-0.3, 0.62], [0.2, 0.62], [0.62, 0.5], [0.66, 0.24], [0.4, 0.1], [-0.4, 0.08], [-0.8, 0.24]]);
  g.fillStyle = ink('#7a4a32'); curve(g, [[0.24, 0.62], [0.52, 0.66], [0.7, 0.42], [0.6, 0.18], [0.36, 0.14], [0.22, 0.36]]);
  g.fillStyle = ink('#e3b23a'); curve(g, [[0.72, 0.9], [0.84, 0.84], [1.0, 0.82], [0.98, 0.74], [0.74, 0.74]]);
  g.fillStyle = ink('#2f6a4a'); curve(g, [[0.32, 0.56], [0.4, 0.86], [0.56, 1.04], [0.76, 0.96], [0.8, 0.78], [0.66, 0.66], [0.62, 0.54]]);
  g.fillStyle = ink('#7c7c74'); curve(g, [[0.26, 0.46], [-0.1, 0.62], [-0.52, 0.56], [-0.84, 0.44, 1], [-0.5, 0.32], [-0.1, 0.26]]);
  g.fillStyle = ink('#f3ece0', 'print'); P2.fillLimb(g, 0.33, 0.58, 0.48, 0.52, 0.64, 0.58, 0.05, 0.05);
  g.fillStyle = ink('#4a6aa0', 'print'); curve(g, [[-0.14, 0.44], [-0.46, 0.44], [-0.6, 0.4], [-0.44, 0.35], [-0.16, 0.35]]);
  beastEye(g, ink, 0.64, 0.88, 0.035); g.fillStyle = ink('#fff8e6', 'print'); P2.fillLimb(g, -0.7, 0.2, 0, 0.12, 0.3, 0.16, 0.03, 0.02);
}, { w: 2.2, h: 1.2, name: 'duck' });
K.snowman = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#f6f6f2'); D.ell(g, 0, 0.6, 0.7, 0.6); D.ell(g, 0, 1.55, 0.5, 0.45); D.ell(g, 0, 2.3, 0.36, 0.34);
  g.fillStyle = ink('#3b2a22'); D.rect(g, -0.3, 2.55, 0.6, 0.12, 0.04); D.rect(g, -0.2, 2.62, 0.4, 0.42, 0.04);
  g.fillStyle = ink('#c84a3a'); D.rect(g, -0.42, 1.88, 0.84, 0.16, 0.06); D.rect(g, 0.18, 1.5, 0.16, 0.42, 0.05);
  g.fillStyle = ink('#6b4329'); D.poly(g, [[0.4, 1.6], [1.2, 2.0], [1.16, 2.06], [0.38, 1.7]]); D.poly(g, [[-0.4, 1.6], [-1.2, 2.0], [-1.16, 2.06], [-0.38, 1.7]]);
  g.fillStyle = ink('#e3762a', 'print'); D.poly(g, [[0.04, 2.28], [0.4, 2.22], [0.04, 2.2]]);
  g.fillStyle = ink('#2a1608', 'print'); D.ell(g, -0.12, 2.38, 0.04, 0.04); D.ell(g, 0.12, 2.38, 0.04, 0.04); for (const y of [1.3, 1.5, 0.8]) D.ell(g, 0, y, 0.05, 0.05);
}, { w: 2.6, h: 3.2, name: 'snowman' });

// ---- 11c. the giant's hollow: a stone floor under a cave cliff at the page's north-east edge, stepped crags down both
// sides, crystals and spires, his soup pot; the ranger's camp at the gate by the lake. The giant himself is a papertoy of
// six cards on joints (built once, always standing by), and a seventh card of him asleep in the cave mouth.
const GIANT_CRAGS = [[55.5, -150, 1.0], [52, -143.5, 0.9], [51.2, -136.5, 0.78], [53.2, -130, 0.6], [92.5, -150, 1.0], [96, -143.5, 0.9], [96.8, -136.5, 0.78], [94.8, -130, 0.6]];
const GIANT_DENS = [[[64, -129], ['bat', 'bat']], [[85, -131], ['bat', 'bat']]];
let ranger = null, rig = null, sleepH = null, giantNpc = null;
function buildGiantHollow() {
  later(HOLLOW.x, -152.6, () => card('cliff', 1, K.cliff, HOLLOW.x, -152.6, {}));
  walk.wall(55, -151.3, 93, -151.3, { r: 0.6, name: 'cliff' });
  mark(HOLLOW.x, -156, 19); mark(HOLLOW.x, -141, 15); mark(60, -139, 7); mark(88, -139, 7); mark(HOLLOW.x, -128, 6);
  for (const [x, z, s] of GIANT_CRAGS) {
    later(x, z, () => card('crag', 3, K.crag, x, z, { scale: s, yaw: x < HOLLOW.x ? 0.14 : -0.14 }));
    walk.wall(x - 4.7 * s, z, x + 4.7 * s, z, { r: 0.7, name: 'crag' }); mark(x, z, 5.6 * s);
  }
  for (const [x, z, s] of [[63, -149.3, 1.2], [66.2, -149.9, 0.8], [83, -149.6, 1.1], [86.4, -149.1, 0.9], [57.6, -145.2, 1.0], [90.6, -145.4, 1.1], [59.5, -133, 0.8], [89, -134, 0.9], [70.5, -125.5, 0.6], [77.8, -125, 0.7]])
    later(x, z, () => card('crystal', 3, K.crystal, x, z, { scale: s, solid: 0.6 * s }));
  for (const [x, z, s] of [[60.4, -140.5, 1.0], [88.6, -140, 1.15], [57.8, -127.2, 0.9], [90.4, -126.6, 1.0], [66.4, -124.6, 0.75], [82.4, -124.2, 0.85]])
    later(x, z, () => card('spire', 2, K.spire, x, z, { scale: s, solid: 0.6 }));
  later(64.4, -147.4, () => card('pot', 1, K.pot, 64.4, -147.4, { solid: 2.0 }));
  later(60.2, -145.6, () => card('logs', 2, K.logs, 60.2, -145.6, { scale: 1.7, solid: 1.0 }));
  for (const [x, z, s] of [[58.5, -137.2, 1.5], [91.5, -137.6, 1.4], [68.2, -126.8, 1.2], [81, -127.4, 1.0]]) rock(x, z, s);
  // the ranger's camp at the gate, between the lake and the hollow
  ranger = placeNpc('ranger', rangerPiece, RANGER_AT[0], RANGER_AT[1], 1.12);
  mark(RANGER_AT[0], RANGER_AT[1], 6); mark(56, -109.6, 7.5);
  later(58.6, -110.6, () => card('tent', 1, K.tent, 58.6, -110.6, { yaw: -0.25, solid: 1.9 }));
  later(55.6, -109.4, () => card('campfire', 1, K.campfire, 55.6, -109.4, { solid: 0.6 }));
  later(52.2, -109.6, () => card('logs', 2, K.logs, 52.2, -109.6, { scale: 0.8, solid: 0.6 }));
  prop('sign', 1, 47.6, -119.4, { yaw: 0.2, solid: 0.4 });
  // the bats at the cave's gate
  for (const [[x, z], kinds] of GIANT_DENS) kinds.forEach((k, i) => beast(k, x + i * 2.6 - (kinds.length - 1) * 1.3, z + i * 0.8));
  // the giant: asleep in his cave mouth (a card on a hinge); awake, a rig of six cards that stands before it
  { const [pts, paint] = giantSleep(); sleepH = popup(pts, paint, { x: HOLLOW.x, z: -151.05, scale: 1 }); }
  buildGiantRig();
  walk.solid(GIANT_HOME[0], GIANT_HOME[1], 2.3);
  giantNpc = { id: 'giant', x: GIANT_HOME[0], z: GIANT_HOME[1] + 2.6, r: 7.6, rig: true, who: '동굴 거인', can: () => ['thorn', 'freed', 'feast', 'done'].includes(G.giant) };
  npcs.push(giantNpc);
}
function buildGiantRig() {
  const mk = ([pts, paint], seed) => { const m = makeCard(pts, { paint, paper: H.paper, thickness: 0.09, edgeWidth: 0.06, pxPerUnit: 44, folds: [], back: 'mirror', seed }); m.castShadow = true; return m; };
  const root = new H.THREE.Group(), body = new H.THREE.Group(); root.add(body);
  const joint = (x, y, z, mesh, dy) => { const j = new H.THREE.Group(); j.position.set(x, y, z); mesh.position.y = -dy; j.add(mesh); body.add(j); return j; };
  const legL = joint(-1.05, 4.4, -0.14, mk(giantLeg(-1), 701), 4.4), legR = joint(1.05, 4.4, -0.14, mk(giantLeg(1), 702), 4.4);
  const torso = mk(giantTorso(), 703); torso.position.set(0, 3.55, 0); body.add(torso);
  const armL = joint(-2.3, 8.05, 0.12, mk(giantArm(-1), 704), 4.55), armR = joint(2.3, 8.05, 0.12, mk(giantArm(1), 705), 4.55);
  const head = new H.THREE.Group(); head.position.set(0, 8.1, 0.2); body.add(head);
  const angry = mk(giantHead('angry'), 706), kind = mk(giantHead('kind'), 707);
  for (const m of [angry, kind]) { m.position.y = -0.45; head.add(m); }
  kind.visible = false;
  const thorn = mk(giantThorn(), 708); thorn.position.set(0.62, -4.3, 0.3); thorn.rotation.z = -0.55; thorn.scale.setScalar(1.6); legR.add(thorn);
  const stars = [0, 1, 2].map((i) => { const m = mk(K.star(), 709 + i); m.scale.setScalar(1.4); m.visible = false; head.add(m); return m; });
  const rock = mk(ROCK(), 712); rock.scale.setScalar(0.45); rock.position.set(-0.9, -4.2, 0.5); rock.visible = false; armR.add(rock);
  root.position.set(GIANT_HOME[0], 0, GIANT_HOME[1]); root.visible = false; H.scene.add(root);
  rig = { root, body, legL, legR, armL, armR, head, angry, kind, thorn, thorn0: thorn.position.clone(), stars, rock, mk };
}

// ---- 11d. the legends' places. Bau's crystal mine: the maze's walls (rock ledges across the page, files of pillars
// into it), glowing crystals at the dead walls, timber posts at the passages, chests in the far dead ends and the
// spider chief's hoard in the deep hall, the rope ladder up to Bau's cave; three lamps (her lantern, the daylight down
// the shaft, the hall's crystals) that only the cave's light turns on. The marsh witch's clearing: her stilt hut, her
// cauldron, two silver foxes asleep at her feet. The ice spirit by the frozen pond: a rig of cards (three faces, three
// frost shards) that rises out of the ice when its tale comes.
let mineChests = [], lanternRig = null, witchH = null, witchNpc = null, potH = null, spiritRig = null, spiritNpc = null;
const familiars = [];
const glowStamp = (key, n, make, col, k) => {
  const s = stamp(key, n, make);
  for (const it of stamps.get(key)) { const m = it.mat[0]; if (m.emissiveMap && !m.userData.tinted) { m.emissive.set(col); m.emissiveIntensity = k; m.userData.tinted = true; } }
  return s;
};
const gcard = (key, n, make, col, k, x, z, o = {}) => { const s = glowStamp(key, n, make, col, k); return popup(s.pts, null, { materials: s.mat, x, z, ...o }); };
const fxCard = ([pts, paint], seed, col, glow, px = 60) => makeCard(pts, { paint, paper: H.paper, thickness: 0.04, edgeWidth: 0.03, pxPerUnit: px, folds: [], back: 'mirror', seed, glowColor: col, glow });
function buildMine() {
  const cs = MINE.cs;
  for (const [x0, z0, x1, z1, dir] of MAZE.walls) {
    walk.wall(x0, z0, x1, z1, { r: 0.75, name: 'mine' });
    if (dir === 'h') { const x = (x0 + x1) / 2; later(x, z0, () => gcard('mineWall', 4, K.mineWall, '#b48cff', 0.9, x, z0, {})); }
    else for (let k = 0; k < 4; k++) { const z = z0 + 1 + k * 2; later(x0, z, () => card('minePillar', 4, K.minePillar, x0 + (rnd() - 0.5) * 0.25, z, { scale: between(0.86, 1.06) })); }
  }
  // crystals against the dead north walls, timber posts at the passages north, a few loose rocks
  const r = P2.rng(9300);
  for (const c of MAZE.cells) {
    if (c.hall) continue;
    const [cx, cz] = mineCell(c.i, c.j), north = c.open.some(([, dj]) => dj === -1);
    if (!north && r() < 0.5) { const x = cx + (r() - 0.5) * 4.4, z = cz - cs / 2 + 1.1, s = 0.62 + r() * 0.35; later(x, z, () => gcard('gcrystal', 4, K.gcrystal, '#b48cff', 0.75, x, z, { scale: s, solid: 0.5 * s })); }
    if (north && r() < 0.55) for (const sx of [-1, 1]) { const x = cx + sx * (cs / 2 - 0.75), z = cz - cs / 2 + 0.2; later(x, z, () => gcard('minePost', 2, K.minePost, '#ffb45a', 1.8, x, z, { solid: 0.3 })); }
    if (r() < 0.3) { const x = cx + (r() - 0.5) * 3.6, z = cz + (r() - 0.5) * 3.6, s = 0.55 + r() * 0.3; later(x, z, () => card('minePillar', 4, K.minePillar, x, z, { scale: s * 0.6, solid: 0.45 })); }
  }
  // the deep hall: tall crystals round its walls, the hoard
  for (const [x, z, s] of [[188.6, -148.6, 1.3], [192.4, -149, 1.0], [203.6, -149, 1.1], [207.6, -148.4, 1.35], [187.6, -140, 0.9], [208.6, -139.4, 1.0], [195, -148.8, 0.7], [201.2, -148.9, 0.75]])
    later(x, z, () => gcard('gcrystal', 4, K.gcrystal, '#b48cff', 0.75, x, z, { scale: s, solid: 0.6 * s }));
  // the entrance chamber: the ladder down from Bau's cave in its shaft of daylight, the ore cart on its rails
  gcard('ladder', 1, K.ladder, '#ffe6a0', 1.3, MINE_LADDER[0], MINE_LADDER[1] - 1.0, { yaw: 0.32 });
  gcard('cart', 1, K.cart, '#b48cff', 1.4, 198, -60.6, { solid: 1.3 });
  for (const [x, z] of [[187.4, -68.6], [208.6, -68.6]]) gcard('minePost', 2, K.minePost, '#ffb45a', 1.8, x, z, { solid: 0.3 });
  // the chests: the three far dead ends, the hoard in the hall (each a shut card and an open one)
  const spots = MAZE.chests.map((e, k) => { const [cx, cz] = mineCell(e.i, e.j); return { k, x: cx - e.exit[0] * 2.0, z: cz - e.exit[1] * 2.0, exit: e.exit }; });
  spots.push({ k: 3, x: MINE_HOARD[0], z: MINE_HOARD[1], hoard: true, exit: [0, 1] });
  mineChests = spots.map((c) => {
    const sc = c.hoard ? 1.45 : 1.1, shut = card('chestShut', 1, K.chestShut, c.x, c.z, { scale: sc, solid: 0.9 * sc }), open = gcard('chestOpen', 1, K.chestOpen, '#ffd27a', 1.6, c.x, c.z, { scale: sc });
    open.group.visible = false;
    return { ...c, shut, open, sc, popT: 1 };
  });
  if (mineChests[3]) for (const [dx, s] of [[-2.4, 0.8], [2.5, 0.9]]) gcard('gcrystal', 4, K.gcrystal, '#b48cff', 0.75, MINE_HOARD[0] + dx, MINE_HOARD[1] - 0.4, { scale: s });
  // the beasts of the mine: stone spiders and cave bats in cells away from the door; the chief asleep in the hall
  const rr = P2.rng(9401), pool = MAZE.cells.filter((c) => !c.hall && c.d >= 3).map((c) => ({ c, k: rr() })).sort((a, b) => a.k - b.k).map((o) => o.c), used = [];
  const take = () => { const c = pool.find((q) => used.every((u) => Math.abs(u.i - q.i) + Math.abs(u.j - q.j) > 1)) || pool[0]; used.push(c); pool.splice(pool.indexOf(c), 1); return mineCell(c.i, c.j); };
  for (let k = 0; k < 6; k++) { const [x, z] = take(); beast('spider', x, z); }
  for (let k = 0; k < 4; k++) { const [x, z] = take(); beast('cavebat', x, z + 1); }
  beast('spiderking', MINE_HALL_AT[0], MINE_HALL_AT[1]); beasts[beasts.length - 1].dormant = true;
  // the lamps (made dark; only the cave's light turns them up): her lantern, the shaft's daylight, the hall's glow
  H.lamp(MINE_DOOR[0], 2.4, MINE_DOOR[1], 9, 15); H.lamp(MINE_LADDER[0], 4.6, MINE_LADDER[1] + 1.4, 5, 13); H.lamp(198, 3.4, -144, 6, 18);
  // her lantern: two crossed cards on her belt, shown in the mine
  { const pc = K.lantern(); lanternRig = new H.THREE.Group(); for (const yaw of [0, Math.PI / 2]) { const m = fxCard(pc, 861, '#ffc45a', 2.4, 90); m.rotation.y = yaw; lanternRig.add(m); }
    lanternRig.position.set(-0.6, 1.0, 0.25); lanternRig.scale.setScalar(0.75); lanternRig.visible = false; H.hero.pivot.add(lanternRig); }
}
function buildWitch() {
  mark(WITCH.x, WITCH.z, 10); mark(WITCH_HUT[0], WITCH_HUT[1], 5.5); mark(WITCH_POT[0], WITCH_POT[1], 2.5);
  later(WITCH_HUT[0], WITCH_HUT[1], () => gcard('stiltHut', 1, K.stiltHut, '#8fe06a', 0.9, WITCH_HUT[0], WITCH_HUT[1], { yaw: 0.12, solid: 2.7 }));
  potH = gcard('cauldron', 1, K.cauldron, '#8fe06a', 1.2, WITCH_POT[0], WITCH_POT[1], { solid: 1.1 });
  const [pts, paint] = witchPiece(); witchH = popup(pts, paint, { x: WITCH.x, z: WITCH.z, scale: 1.18, yaw: 0 });
  witchH.group.children[0].children[0].name = 'witch';
  witchNpc = { id: 'witch', x: WITCH.x, z: WITCH.z, r: 5, rig: true, who: '안개 늪 마녀', can: () => taleAt('witchTalk') };
  npcs.push(witchNpc);
  for (const [dx, dz] of [[-4.2, 2.4], [4.4, 2.8]]) { beast('silverfox', WITCH.x + dx, WITCH.z + dz); const b = beasts[beasts.length - 1]; b.dormant = true; familiars.push(b); }
}
function buildSpirit() {
  mark(SPIRIT.x, SPIRIT.z, 9);
  const mk = (pc, seed, glow = 1.4) => { const m = fxCard(pc, seed, '#a8e4ff', glow, 48); m.castShadow = true; return m; };
  const root = new H.THREE.Group(), body = new H.THREE.Group(); root.add(body);
  const angry = mk(spiritPiece('angry', false), 801), calm = mk(spiritPiece('calm', false), 802), whole = mk(spiritPiece('calm', true), 803);
  body.add(angry, calm, whole);
  const shards = [0, 1, 2].map((i) => { const m = mk(K.shard(), 804 + i, 1.3); m.scale.setScalar(1.25); root.add(m); return m; });
  root.position.set(SPIRIT.x, 0, SPIRIT.z); root.visible = false; H.scene.add(root);
  spiritRig = { root, body, angry, calm, whole, shards };
  spiritNpc = { id: 'spirit', x: SPIRIT.x, z: SPIRIT.z + 1.2, r: 5.5, rig: true, who: '얼음 정령', can: () => taleAt('spiritTalk') };
  npcs.push(spiritNpc);
}

// the wood's legend: the goblins' camp (five hollow stumps round a leaf lean-to, the golden egg on their heap of loot),
// six goblins lying in bushes along the wood's ways, three more asleep in the camp; the eagle's crag, its nest, the
// eagle itself (a flying rig of a body and two wings that beat at the shoulders, and a standing card)
let gobH = null, gobNpc = null, eagleRig = null, eagleNpc = null, campEgg = null, nestEgg = null;
const gobStumps = [], gobLurkers = [], gobCrew = [];
function buildWoodTale() {
  for (const [x, z] of GOB_STUMPS) gobStumps.push({ x, z, h: card('gobStump', 1, K.gobStump, x, z + 0.4, { solid: 0.9 }), wob: 0 });
  card('gobHut', 1, K.gobHut, GOB_HUT[0], GOB_HUT[1], { solid: 2.2 });
  campEgg = fxCard(K.goldEgg(), 881, '#ffd86a', 1.3); campEgg.position.set(GOB_HUT[0] - 0.3, 0.05, GOB_HUT[1] + 1.7); campEgg.scale.setScalar(1.15); H.scene.add(campEgg);
  const [pts, paint] = gobChiefPiece(); gobH = popup(pts, paint, { x: GOB_STUMPS[4][0], z: GOB_STUMPS[4][1], scale: 1.15, yaw: 0 });
  gobH.group.children[0].children[0].name = 'gobChief';
  gobNpc = { id: 'gob', x: GOB_STUMPS[4][0], z: GOB_STUMPS[4][1] + 1.2, r: 5, rig: true, who: '도깨비 대장 뚝딱이', can: () => gobAt('gobTalk') };
  npcs.push(gobNpc);
  const eyes0 = fxCard(K.gobEyes(), 883, '#ffe25a', 1.8);
  for (const [x, z] of GOB_BUSHES) {
    const bush = card('gobBush', 1, K.gobBush, x, z, { solid: 0.8 });
    beast('goblin', x, z + 1.4); const b = beasts[beasts.length - 1]; b.dormant = true;
    const eyes = eyes0.clone(); eyes.position.set(x + 0.15, 1.05, z + 0.45); H.scene.add(eyes);
    b.lurk = { bush, eyes, x, z, wob: 0, blink: rnd() * 3 }; gobLurkers.push(b);
  }
  for (const [x, z] of GOB_CREW) { beast('goblin', x, z); const b = beasts[beasts.length - 1]; b.dormant = true; gobCrew.push(b); }
  // the crag, the nest's egg (shown once it is home)
  card('crag', 1, K.crag, EYRIE.x, EYRIE.z, { solid: 2.5 });
  nestEgg = fxCard(K.goldEgg(), 882, '#ffd86a', 1.5); nestEgg.position.set(EYRIE.x + 0.5, 9.5, EYRIE.z + 0.35); nestEgg.scale.setScalar(1.1); nestEgg.visible = false; H.scene.add(nestEgg);
  const mk = ([p, pt], seed) => { const m = makeCard(p, { paint: pt, paper: H.paper, thickness: 0.05, edgeWidth: 0.035, pxPerUnit: 56, folds: [], back: 'mirror', seed }); m.castShadow = true; return m; };
  const root = new H.THREE.Group(), face = new H.THREE.Group(), fly = new H.THREE.Group(); root.add(face); face.add(fly);
  const body = mk(eagleBodyPiece(), 891); body.position.set(0, -1.6, 0.05); fly.add(body);
  const wingPc = eagleWingPiece();
  const wings = [-1, 1].map((s) => { const piv = new H.THREE.Group(); piv.position.set(s * 0.45, 0.15, -0.04); const w = mk(wingPc, 892); w.position.set(-2.2, -1.35, 0); piv.add(w); piv.scale.x = s < 0 ? 1 : -1; fly.add(piv); return piv; });
  fly.scale.setScalar(1.55);
  const perch = mk(eaglePerchPiece(), 893); perch.scale.setScalar(2.0); face.add(perch);
  root.position.set(0, 13, -112); H.scene.add(root);
  eagleRig = { root, face, fly, wings, perch, lastX: null };
  eagleNpc = { id: 'eagle', x: EAGLE_LAND[0], z: EAGLE_LAND[1] + 1.6, r: 5.5, rig: true, who: '큰 독수리 바람깃', can: () => gobAt('eagleTalk') };
  npcs.push(eagleNpc);
}

// the snow plateau's bird tale: the mother crane at her reed nest, four chicks in their hiding places (a card each, out
// of sight until the tale asks for them), the owl's dead pine and two snowy rocks she lands on, the owl itself (a flying
// rig of a body and two wings beating at the shoulders, and a sitting card), three cranes the whistle calls
let craneH = null, craneNpc = null, owlRig = null, owlNpc = null;
const chicks = [], callCranes = [];
function buildSnowTale() {
  card('craneNest', 1, K.craneNest, CRANE_NEST[0], CRANE_NEST[1], { solid: 0.9 });
  const [pts, paint] = cranePiece(); craneH = popup(pts, paint, { x: CRANE_AT[0], z: CRANE_AT[1], scale: 1.25, yaw: 0 });
  craneH.group.children[0].children[0].name = 'crane';
  craneNpc = { id: 'crane', x: CRANE_AT[0], z: CRANE_AT[1] + 1.2, r: 5, rig: true, who: '두루미 어멈', can: () => craneAt('meet') };
  npcs.push(craneNpc);
  card('snowHeap', 1, K.snowHeap, CHICK_HEAP[0], CHICK_HEAP[1], { solid: 0.9 });
  const [cp, cpaint] = chickPiece(), cmat = H.printed(cp, cpaint, {});
  CHICK_SPOTS.forEach(([x, z], i) => {
    const h = popup(cp, null, { materials: cmat, x, z, scale: 1.2, yaw: 0 }); h.group.visible = false;
    chicks.push({ i, h, spot: [x, z], state: 'hide', hop: Math.random() * 6, flip: 1, peep: 1 + Math.random() * 3, home: null });
  });
  card('owlTree', 1, K.owlTree, OWL_TREE[0], OWL_TREE[1], { solid: 1.1 });
  for (const [x, , z] of OWL_PERCHES.slice(1)) card('snowrock', 3, () => [ROCK()[0], paintSnowRock], x, z + 0.3, { cross: 'half', scale: 1.15, solid: 1.3 });
  const mk = ([p, pt], seed) => { const m = makeCard(p, { paint: pt, paper: H.paper, thickness: 0.05, edgeWidth: 0.035, pxPerUnit: 56, folds: [], back: 'mirror', seed }); m.castShadow = true; return m; };
  const root = new H.THREE.Group(), face = new H.THREE.Group(), fly = new H.THREE.Group(); root.add(face); face.add(fly);
  const body = mk(owlBodyPiece(), 951); body.position.set(0, -1.8, 0.05); fly.add(body);
  const wingPc = owlWingPiece();
  const wings = [-1, 1].map((s) => { const piv = new H.THREE.Group(); piv.position.set(s * 0.5, 0.1, -0.04); const w = mk(wingPc, 952); w.position.set(-2.0, -1.4, 0); piv.add(w); piv.scale.x = s < 0 ? 1 : -1; fly.add(piv); return piv; });
  fly.scale.setScalar(1.35);
  const perch = mk(owlPerchPiece(), 953); perch.scale.setScalar(OWL_SIT); face.add(perch);
  root.position.set(...OWL_PERCHES[0]); H.scene.add(root);
  owlRig = { root, face, fly, wings, perch, lastX: null };
  owlNpc = { id: 'owl', x: OWL_AT.x, z: OWL_AT.z, r: 5.5, rig: true, who: '하얀 부엉이 서리눈', can: () => craneAt('owlTalk') };
  npcs.push(owlNpc);
  const fc = craneFlyPiece();
  for (let k = 0; k < 3; k++) { const m = mk(fc, 961 + k); m.visible = false; m.scale.setScalar(0.9); H.scene.add(m); callCranes.push({ m, a: 0 }); }
}

// the marsh's firefly tale: the toad on the deep pool's south bank, three stone lanterns round the pool (each its own
// print, so each lights alone), the swarms' clouds, the jar's cloud round her, the choir's frogs on lily pads (out of
// sight until a lantern is lit), the catfish (a card that sinks below the water's face, and a belly-up card for a daze)
// fireflies: soft round specks drifting in a cloud (one Points per swarm, per lantern, and the jar's round her)
let FF_MAT = null;
const ffMat = () => FF_MAT ??= (() => { const THREE = H.THREE;
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,255,226,1)'); r.addColorStop(0.28, 'rgba(236,255,120,1)'); r.addColorStop(0.62, 'rgba(196,236,70,0.4)'); r.addColorStop(1, 'rgba(196,236,70,0)');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.PointsMaterial({ map: t, size: 1.0, transparent: true, depthWrite: false, alphaTest: 0.02 });
})();
function fireflies(n) {
  const THREE = H.THREE, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const m = new THREE.Points(geo, ffMat()); m.frustumCulled = false; m.visible = false; m.renderOrder = 6; H.scene.add(m);
  return { m, n, seed: Array.from({ length: n }, () => [Math.random() * 6.283, 0.5 + Math.random() * 0.9, Math.random() * 6.283, 0.35 + Math.random() * 0.65]) };
}
function flyCloud(f, cx, cy, cz, r, t, n = f.n, wild = 1) {
  const a = f.m.geometry.attributes.position;
  for (let i = 0; i < f.n; i++) {
    if (i >= n) { a.setXYZ(i, cx, -40, cz); continue; }
    const [p0, sp, ph, rr] = f.seed[i], u = t * sp * wild + p0;
    a.setXYZ(i, cx + Math.cos(u) * r * rr + Math.sin(t * 1.9 + ph) * 0.3 * wild, cy + Math.sin(t * 2.2 * sp + ph) * 0.35 * r, cz + Math.sin(u) * r * rr * 0.8 + Math.cos(t * 1.4 + ph) * 0.3 * wild);
  }
  a.needsUpdate = true;
}
let toadH = null, toadNpc = null, fishRig = null, fishNpc = null, carried = null;
const lanterns = [], swarms = [], frogs = [];
function buildMarshTale() {
  const [tp, tpaint] = toadPiece(); toadH = popup(tp, tpaint, { x: TOAD_AT[0], z: TOAD_AT[1], scale: 1.35, yaw: 0, solid: 0.9 });
  toadH.group.children[0].children[0].name = 'toad';
  toadNpc = { id: 'toad', x: TOAD_AT[0], z: TOAD_AT[1] + 1.2, r: 5, rig: true, who: '두꺼비 영감', can: () => frogAt('meet') };
  npcs.push(toadNpc);
  const [lp, lpaint] = K.stoneLantern();
  LANTERNS.forEach(([x, z], i) => {
    const h = popup(lp, lpaint, { x, z, scale: 1.15, yaw: 0, solid: 0.7 }), glow = [];
    h.group.children[0].children[0].name = 'stoneLantern';
    h.group.traverse((o) => { if (o.userData.setGlow) glow.push(o.userData.setGlow); }); glow.forEach((f) => f(0));
    lanterns.push({ i, h, x, z, glow, k: 0, flash: 0, cool: 0, ff: fireflies(9) });
  });
  SWARM_SPOTS.forEach(([x, z], i) => swarms.push({ i, home: [x, z], x, z, vx: 0, vz: 0, t: Math.random() * 9, ff: fireflies(14) }));
  carried = fireflies(18);
  const [fp, fpaint] = frogPiece(), fmat = H.printed(fp, fpaint, {});
  FROG_PADS.forEach(([x, z], i) => { const h = popup(fp, null, { materials: fmat, x, z, scale: 1.15, yaw: 0 }); h.group.visible = false; frogs.push({ i, h, sing: 2 + Math.random() * 4, puff: 0 }); });
  const mk = ([p, pt], seed) => { const m = makeCard(p, { paint: pt, paper: H.paper, thickness: 0.05, edgeWidth: 0.035, pxPerUnit: 48, folds: [], back: 'mirror', seed }); m.castShadow = true; return m; };
  const root = new H.THREE.Group(), face = new H.THREE.Group(); root.add(face);
  const body = mk(catfishPiece(), 981), dazed = mk(catfishDazedPiece(), 982); dazed.visible = false; face.add(body, dazed);
  face.scale.setScalar(FISH_S); root.position.set(POOL.x, -6, POOL.z); root.visible = false; H.scene.add(root);
  fishRig = { root, face, body, dazed };
  fishNpc = { id: 'catfish', x: POOL.x, z: POOL.z, r: 6, rig: true, who: '메기 대왕 먹보', can: () => frogAt('fishTalk') };
  npcs.push(fishNpc);
}

// the hollow's stone tale: the goat by the ring; the five singing stones (each its own card, glowing in its own colour
// when it sings); the scree over the pangolin's den; the pangolin, a rig of three cards (on his feet, a ball that spins
// as it rolls, belly up) that stays out of sight in his den until the stones wake him
let goatH = null, goatNpc = null, pangoRig = null, pangoNpc = null;
const ringStones = [];
function buildRockTale() {
  for (const [x, z, r] of [[RING.x, RING.z, 10.5], [RING.x - 8, RING.z + 5, 4.5], [RING.x + 8, RING.z + 5, 4.5], [RING.x - 9, RING.z - 4, 4], [GOAT_AT[0], GOAT_AT[1], 2.8], [GOAT_AT[0] - 1, GOAT_AT[1] + 3, 2.6], [PANGO_DEN[0], PANGO_DEN[1], 3.8]]) mark(x, z, r);
  const [gp, gpaint] = goatPiece(); goatH = popup(gp, gpaint, { x: GOAT_AT[0], z: GOAT_AT[1], scale: 1.3, yaw: 0, solid: 0.9 });
  goatH.group.children[0].children[0].name = 'goat';
  goatNpc = { id: 'goat', x: GOAT_AT[0], z: GOAT_AT[1] + 1.4, r: 5, rig: true, who: '산양 할아버지', can: () => rockAt('meet') };
  npcs.push(goatNpc);
  const [sp, spaint] = ringStonePiece();
  STONES.forEach(([x, z], i) => {
    const m = makeCard(sp, { paint: spaint, paper: H.paper, thickness: 0.09, edgeWidth: 0.06, pxPerUnit: 46, folds: [], back: 'mirror', seed: 1001 + i, glowColor: STONE_GLOW[i], glow: 0 });
    m.castShadow = true; m.name = 'ringStone';
    const h = popup(null, null, { node: m, height: 2.8 * STONE_S[i], x, z, scale: STONE_S[i], solid: 0.55 });
    m.userData.setGlow(0);
    ringStones.push({ i, h, x, z, set: m.userData.setGlow, k: 0, ring: 0, wob: 0 });
  });
  for (const [dx, dz, s] of [[-1.6, 0.2, 1.3], [0.4, -0.5, 1.6], [2.2, 0.4, 1.1], [-0.4, 1.3, 0.8]]) rock(PANGO_DEN[0] + dx, PANGO_DEN[1] + dz, s);
  const mk = ([p, pt], seed) => { const m = makeCard(p, { paint: pt, paper: H.paper, thickness: 0.06, edgeWidth: 0.04, pxPerUnit: 48, folds: [], back: 'mirror', seed }); m.castShadow = true; return m; };
  const root = new H.THREE.Group(), face = new H.THREE.Group(), spin = new H.THREE.Group(); root.add(face);
  const body = mk(pangolinPiece(), 1011), dazed = mk(pangolinDazedPiece(), 1012), ball = mk(pangolinBallPiece(), 1013);
  spin.position.y = 1.22; ball.position.y = -1.22; spin.add(ball); face.add(body, dazed, spin); dazed.visible = false; spin.visible = false;
  root.position.set(PANGO_DEN[0], 0, PANGO_DEN[1]); root.visible = false; H.scene.add(root);
  pangoRig = { root, face, body, dazed, spin, ball };
  pangoNpc = { id: 'pangolin', x: PANGO_REST[0], z: PANGO_REST[1] + 1.8, r: 5.5, rig: true, who: '천산갑 데굴대왕', can: () => rockAt('rollTalk') };
  npcs.push(pangoNpc);
}

let hareH = null, kidNpc = null, mamRig = null, mamNpc = null, snowman = null;
const BALLS = [], SM = { n: 0, r: [0, 0, 0], hint: '', near: null, rise: 0, faceT: -1 };   // SM: the snowman so far (its balls' sizes)
function buildSnowmanTale() {
  for (const [x, z, r] of [[YARD.x, YARD.z, YARD.r - 1], [HARE_HOUSE[0], HARE_HOUSE[1], 3], [HARE_AT[0], HARE_AT[1], 2.4], [MAM_REST[0], MAM_REST[1], 5], [MAM_DEN[0], MAM_DEN[1] + 3, 6], [MAM_DEN[0], MAM_DEN[1] + 12, 4]]) mark(x, z, r);
  const mk = ([p, pt], seed, ppu = 48) => { const m = makeCard(p, { paint: pt, paper: H.paper, thickness: 0.06, edgeWidth: 0.04, pxPerUnit: ppu, folds: [], back: 'mirror', seed }); m.castShadow = true; return m; };
  // the child and her snow house
  const [hp, hpaint] = hareKidPiece(); hareH = popup(hp, hpaint, { x: HARE_AT[0], z: HARE_AT[1], scale: 0.95, yaw: 0, solid: 0.6 });
  hareH.group.children[0].children[0].name = 'hareKid';
  kidNpc = { id: 'hareKid', x: HARE_AT[0], z: HARE_AT[1] + 1.4, r: 5, rig: true, who: '눈토끼 꼬마 솜이', can: () => mamAt('meet') && G.mam !== 'mamFight' };
  npcs.push(kidNpc);
  const [hh, hhp] = hareHousePiece(); popup(hh, hhp, { x: HARE_HOUSE[0], z: HARE_HOUSE[1], scale: 1.25, solid: 1.6 });
  // the ice field: frosted rocks and drifts round the mammoth's hollow, open toward the yard
  for (const [dx, dz, s] of [[-6.5, -2, 1.3], [5.8, -2.6, 1.5], [-8.2, 4.2, 1.0], [7.6, 3.4, 1.1]]) { const x = MAM_DEN[0] + dx, z = MAM_DEN[1] + dz; later(x, z, () => card('snowrock', 4, K.snowrock, x, z, { scale: s, solid: 1.1 * s })); }
  for (const [dx, dz, s] of [[-2.4, -5.4, 1.2], [3.2, -6.0, 1.0]]) { const x = MAM_DEN[0] + dx, z = MAM_DEN[1] + dz; later(x, z, () => card('drift', 3, K.drift, x, z, { scale: s, solid: 0.9 })); }
  // the snowman: three balls stacked at the site (shown as they go up), a face, twig arms
  const sg = new H.THREE.Group(); sg.position.set(SITE[0], 0, SITE[1]); H.scene.add(sg);
  const parts = [0, 1, 2].map((i) => { const g = new H.THREE.Group(), m = mk(i === 2 ? snowHeadPiece() : bigSnowballPiece(), 1101 + i, 40); g.add(m); g.visible = false; sg.add(g); return g; });
  const face = mk(snowNosePiece(), 1104, 70), arms = mk(snowArmsPiece(), 1105, 50); face.visible = arms.visible = false; sg.add(face, arms);
  snowman = { root: sg, parts, face, arms, wob: 0 };
  walk.block((x, z) => SM.n > 0 && Math.hypot(x - SITE[0], z - SITE[1]) < SM.r[0] * 0.85);
  // the loose snowballs: a card that faces the lens and spins about its middle as it rolls, a soft shadow under it
  BALL_HOMES.forEach(([x, z], i) => {
    const root = new H.THREE.Group(), spin = new H.THREE.Group(), m = mk(bigSnowballPiece(), 1111 + i, 40); m.position.y = -1; spin.add(m); root.add(spin);
    root.position.set(x, 0, z); root.visible = false; H.scene.add(root);
    BALLS.push({ i, x, z, r: 0.5, vx: 0, vz: 0, home: [x, z], root, spin, sh: null, mode: 'off', t: 0, rot: 0, roll: 0, kick: 0 });
  });
  // the mammoth: standing, trunk raised, slumped dazed, sat calm
  const root = new H.THREE.Group(), body = new H.THREE.Group(); root.add(body);
  const poses = {}; for (const [k, seed] of [['stand', 1121], ['up', 1122], ['down', 1123], ['sit', 1124]]) { poses[k] = mk(mammothPiece(k), seed, 36); poses[k].visible = false; body.add(poses[k]); }
  root.position.set(MAM_DEN[0], 0, MAM_DEN[1]); root.visible = false; H.scene.add(root);
  mamRig = { root, body, poses };
  mamNpc = { id: 'mammoth', x: MAM_REST[0], z: MAM_REST[1] + 2.6, r: 6, rig: true, who: '눈보라 매머드 뭉게', can: () => mamAt('mamTalk') };
  npcs.push(mamNpc);
}

// the forest's acorn glade (its tale runs in the legends' part below)
function buildOakTale() {
  const mk = ([p, pt], seed, ppu = 48) => { const m = makeCard(p, { paint: pt, paper: H.paper, thickness: 0.06, edgeWidth: 0.04, pxPerUnit: ppu, folds: [], back: 'mirror', seed }); m.castShadow = true; return m; };
  const [gp, gpaint] = greatOakPiece(); popup(gp, gpaint, { x: OAK_TREE[0], z: OAK_TREE[1], yaw: 0, solid: 2.3, sway: 0.06, sight: true });
  for (const [x, z] of OAK_SPOTS) { const [p, pt] = oakPiece(); OAKS.push({ x, z, h: popup(p, pt, { x, z, yaw: 0, solid: 0.6, sight: true }), wob: 0, rest: 0 }); }
  for (const [x, z] of SPRING_SPOTS) { const [p, pt] = springShroomPiece(); SPRINGS.push({ x, z, h: popup(p, pt, { x, z, yaw: 0, solid: 0.6 }), wob: 0 }); }
  const [tp, tpaint] = squirrelPiece(); toriH = popup(tp, tpaint, { x: TORI_AT[0], z: TORI_AT[1], yaw: 0, solid: 0.6 });
  toriH.group.children[0].children[0].name = 'tori';
  toriNpc = { id: 'tori', x: TORI_AT[0], z: TORI_AT[1] + 1.4, r: 5, rig: true, who: '다람쥐 토리', can: () => oakAt('meet') && G.oak !== 'beetleFight' };
  npcs.push(toriNpc);
  // the jay, off beyond the trees until acorns lie about
  { const root = new H.THREE.Group(), body = new H.THREE.Group(); const m = mk(jayPiece(), 1211, 60); m.position.y = -0.7; body.add(m); root.add(body); root.visible = false; H.scene.add(root); jayRig = { root, body }; }
  // the stag beetle: on his feet, flying, on his back
  const root = new H.THREE.Group(), body = new H.THREE.Group(); root.add(body);
  const poses = {}; for (const [k, make, seed] of [['stand', beetlePiece, 1221], ['fly', beetleFlyPiece, 1222], ['down', beetleDownPiece, 1223]]) { poses[k] = mk(make(), seed, 42); poses[k].visible = false; body.add(poses[k]); }
  root.position.set(OAK.x, 0, OAK.z); root.visible = false; H.scene.add(root); beetleRig = { root, body, poses };
  beetleNpc = { id: 'beetle', x: BEETLE_REST[0], z: BEETLE_REST[1] + 2.4, r: 6, rig: true, who: '뿔대장 집게', can: () => oakAt('beetleTalk') };
  npcs.push(beetleNpc);
  // the dead tree by the brook, and the split log that shows once it lies across
  const [dp, dpaint] = deadTreePiece(); logTree = popup(dp, dpaint, { x: LOGB.x, z: LOGB.z, yaw: 0, solid: 0.5, sight: true });
  logDeck = new H.THREE.Group(); const deck = mk(logDeckPiece(), 1231, 40); deck.rotation.x = -Math.PI / 2; logDeck.add(deck); logDeck.position.set((LOGB.x + LOGB.x1) / 2, 0.08, LOGB.dz + 1.3); logDeck.visible = false; H.scene.add(logDeck);
}

// the long story (saga.js): its engine is made here, given the rest of the game (bind) once everything exists
const saga = createSaga({ H, P2, K, walk, card, later, mark, beast, beasts, npcs, THREE: H.THREE });

// ---- 11. the world: the hut and its yard, groves, dens, then the fill ---------------------------------------------
function buildWorld() {
  // the hut, a door scene, a fence run along the yard
  const hut = boxFold({ w: 5.6, d: 4.2, wallH: 3.4, roofH: 2.6, paper: H.paper, seed: 71, paints: { front: paintHutFront, gable: paintHutGable, roof: paintThatch }, print: H.cardOpts(HUT.x, HUT.z) });
  H.glowing(popup(null, null, { node: hut, height: 6, x: HUT.x, z: HUT.z, yaw: HUT.yaw, solid: 3.3 }).group);
  mark(HUT.x, HUT.z, 4.2);
  for (const [x, z, k, yaw] of [[HUT.x - 4.4, HUT.z + 2.6, 'crate', 0.2], [HUT.x - 5.6, HUT.z + 1.2, 'basket', -0.1], [HUT.x + 3.6, HUT.z + 2.4, 'logs', -0.3], [HUT.x - 2.0, HUT.z + 3.6, 'skep', 0.1], [HUT.x - 7.0, HUT.z - 0.5, 'skep', -0.2]]) {
    card(k, 2, K[k], x, z, { yaw: Math.atan2(H.camera.position.x - x, H.camera.position.z - z) + yaw, solid: 0.5 });
    if (k === 'skep') skeps.push([x, z]);
    mark(x, z, 1.2);
  }
  for (const [x, z, yaw] of [[HUT.x + 0.5, HUT.z + 6.8, -0.1], [HUT.x + 5.6, HUT.z + 5.2, -0.7]]) { card('fence', 2, K.fence, x, z, { yaw }); walk.wall(x - Math.cos(yaw) * 2.6, z + Math.sin(yaw) * 2.6, x + Math.cos(yaw) * 2.6, z - Math.sin(yaw) * 2.6, { r: 0.35, name: 'fence' }); mark(x, z, 2.8); }
  { const x = 6.6, z = 3.2; card('sign', 1, K.sign, x, z, { yaw: -0.3, solid: 0.3 }); mark(x, z, 1.4); }
  // the groves (fruit trees in loose rows), the dens (open clearings), a few hillocks for volume
  const groves = [[PLUM_GROVE, 'plum'], [APRICOT_GROVE, 'apricot'], [PEAR_GROVE, 'pear'], [[17, -15], 'apricot'], [[-2, 0], 'plum'], [APPLE_GROVE, 'apple'], [[-52, -44], 'pear']];
  const DENS = [[[-23, -3], ['boar']], [[-3, -14], ['wolf']], [[14, -26], ['boar', 'boar']], [[-27, -18], ['wolf', 'wolf']], [[-6, -31], ['boar']], [[24, -13], ['wolf']]];
  for (const [[x, z]] of DENS) mark(x, z, 3.6);
  mark(CHIEF_AT[0], CHIEF_AT[1], 5); mark(CHIEF_AT[0], CHIEF_AT[1] + 6, 4);   // the chief's clearing, open toward the lens
  mark(NPC_AT[0], NPC_AT[1], 1.6); mark(NPC_AT[0], NPC_AT[1] + 3.2, 2.8);         // nothing tall between the keeper and the lens
  mark(HERO_AT[0], HERO_AT[1], 2.5);
  // the new regions' clearings: the fisher's yard, the fox earths, the badger setts, the bear's cave mouth
  const WEST_DENS = [[[-49, -19], ['fox', 'fox']], [[-57, 3], ['fox']], [[-46, -33], ['fox', 'fox']]];
  const RIDGE_DENS = [[[-1, -44], ['badger']], [[17, -57], ['badger']], [[-17, -48], ['badger']]];
  for (const [[x, z]] of [...WEST_DENS, ...RIDGE_DENS]) mark(x, z, 3.6);
  mark(MILL.x, MILL.z, 4.2); mark(FISHER_AT[0], FISHER_AT[1], 1.6); mark(FISHER_AT[0], FISHER_AT[1] + 3.2, 2.8);
  mark(BEAR_AT[0], BEAR_AT[1], 5); mark(BEAR_AT[0], BEAR_AT[1] + 6, 4); mark(CAVE_AT[0], CAVE_AT[1], 4.5);
  // the brook: no wading (the bridge is the way across); its railings; reeds along both banks
  walk.block((x, z) => inBrook(x, z, -0.2));
  for (const dz of [-1.75, 1.75]) {
    card('railing', 1, K.railing, BRIDGE.x, BRIDGE.z + dz, { yaw: 0, solid: 0 });
    walk.wall(BRIDGE.x - BRIDGE.half - 0.4, BRIDGE.z + dz, BRIDGE.x + BRIDGE.half + 0.4, BRIDGE.z + dz, { r: 0.3, name: 'railing' });
  }
  mark(BRIDGE.x, BRIDGE.z, 5.5);
  rnd = P2.rng(331);
  for (let i = 4; i < STREAM.pts.length - 4; i += 3) {
    const [x0, z0] = STREAM.pts[i], [x1, z1] = STREAM.pts[i + 1], n = Math.hypot(x1 - x0, z1 - z0) || 1, side = rnd() < 0.5 ? -1 : 1;
    const x = x0 - (z1 - z0) / n * 3.0 * side, z = z0 + (x1 - x0) / n * 3.0 * side;
    if (Math.hypot(x - BRIDGE.x, z - BRIDGE.z) < 6.5 || (Math.abs(z - LOGB.dz) < 4 && x > LOGB.x - 2 && x < LOGB.x1 + 2) || x < WALK.x0 - 20 || z < WALK.z0 - 24 || z > WALK.z1 + 16 || keepOut.some(([hx, hz, r]) => Math.hypot(x - hx, z - hz) < r)) continue;
    later(x, z, () => card('reeds', 3, K.reeds, x, z, { sway: 0.8, scale: between(0.85, 1.1), edge: 0.03 }));
  }
  // the fisher's hut on the far bank: a smaller box fold, his punt pulled up on the bank, a rack of drying fish
  { const mill = boxFold({ w: 4.6, d: 3.6, wallH: 3.0, roofH: 2.3, paper: H.paper, seed: 83, paints: { front: paintHutFront, gable: paintHutGable, roof: paintThatch }, print: H.cardOpts(MILL.x, MILL.z) });
    H.glowing(popup(null, null, { node: mill, height: 5.4, x: MILL.x, z: MILL.z, yaw: MILL.yaw, solid: 2.8 }).group); }
  for (const [k, x, z, yaw] of [['punt', -43.2, 5.5, 0.15], ['rack', MILL.x + 5.6, MILL.z + 1.4, -0.2], ['logs', MILL.x - 3.6, MILL.z + 2.6, 0.2], ['basket', MILL.x + 2.4, MILL.z + 3.2, 0], ['sign', -30, -4.2, 0.2]]) {
    card(k, 1, K[k], x, z, { yaw: Math.atan2(H.camera.position.x - x, H.camera.position.z - z) * 0.3 + yaw, solid: 0.5 }); mark(x, z, 1.6);
  }
  // the ridge: the bear's cave against the slope, stands of pines, the stone-apple grove, boulders
  card('cave', 1, K.cave, CAVE_AT[0], CAVE_AT[1], { yaw: 0.1, solid: 2.6 });
  rnd = P2.rng(417);
  for (const [cx, cz, n] of [[-29, -66, 3], [-6, -68, 3], [14, -68, 3], [26, -62, 2], [27, -45, 2], [-31, -44, 2], [-2, -52, 1], [20, -52, 1]]) {
    for (let i = 0, tries = 0; i < n && tries < 30; tries++) {
      const x = cx + (rnd() - 0.5) * 7, z = cz + (rnd() - 0.5) * 5;
      if (!free(x, z, 0.8) || x < WALK.x0 + 1 || x > WALK.x1 + 3) continue;
      pine(x, z, between(0.85, 1.1)); mark(x, z, 3.2); i++;
    }
  }
  for (const [x, z] of [[-20, -40], [10, -40], [-28, -60], [24, -46], [2, -66]]) if (free(x, z, 1)) { for (let k = 0; k < 3; k++) rock(x + (k - 1) * 1.9, z + (k % 2) * 0.8, between(0.85, 1.2)); mark(x, z, 3.6); }
  // the brook side: willows (wild crowns), poplars along the far bank
  for (const [x, z] of [[-60, -8], [-52, 8], [-58, -40], [-62, -26], [-50, -52], [-44, -62], [-56, 14]]) if (free(x, z, 1)) { if (rnd() < 0.5) poplar(x, z, between(0.9, 1.05)); else fruitTree('wild', x, z, { fruit: false, scale: between(0.9, 1.05) }); mark(x, z, 3.4); }
  rnd = P2.rng(211);
  for (const [[gx, gz], kind] of groves) {
    const n = kind === 'plum' && gx > -5 ? 3 : 7;
    for (let i = 0, tries = 0; i < n && tries < 60; tries++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * (n > 3 ? 8 : 4), x = gx + Math.cos(a) * r * 1.2, z = gz + Math.sin(a) * r * 0.8;
      if (!free(x, z, 0.8)) continue;
      fruitTree(kind, x, z, { scale: between(0.92, 1.08) }); mark(x, z, 3.6); i++;
    }
    for (let i = 0; i < 2; i++) { const x = gx + between(-7, 7), z = gz + between(-5, 5); if (free(x, z, 0.5)) { bush(x, z, { berries: true, scale: between(0.85, 1) }); mark(x, z, 2.6); } }
  }
  for (const [x, z, o] of [[-30, -10, { col: '#8fa26a' }], [26, -20, { col: '#9aa86e', w: 8 }], [-12, -40.5, { col: '#879c66', w: 11, h: 6 }], [12, -40, { col: '#93a46c' }]]) if (free(x, z, 2)) { hillock(x, z, o); mark(x, z, 6); }
  for (const [x, z] of [[-17, -3], [-4, -25], [24, -30], [-28, -27]]) if (free(x, z, 1)) { const n = 3; for (let k = 0; k < n; k++) rock(x + (k - 1) * 1.9, z + (k % 2) * 0.8, between(0.8, 1.1)); mark(x, z, 3.6); }
  // the hero by the track, near the hut
  placeHero(HERO_AT[0], HERO_AT[1]);
  // the beasts at their dens
  for (const [[x, z], kinds] of DENS) kinds.forEach((k, i) => beast(k, x + i * 2.6 - (kinds.length - 1) * 1.3, z + i * 0.8));
  beast('chief', CHIEF_AT[0], CHIEF_AT[1]); beasts[beasts.length - 1].dormant = true;
  // the new regions' beasts come after the chief (a save made before them keeps its order)
  for (const [[x, z], kinds] of [...WEST_DENS, ...RIDGE_DENS]) kinds.forEach((k, i) => beast(k, x + i * 2.6 - (kinds.length - 1) * 1.3, z + i * 0.8));
  beast('bear', BEAR_AT[0], BEAR_AT[1]); beasts[beasts.length - 1].dormant = true;
  placeGranny(NPC_AT[0], NPC_AT[1]);
  fisher = placeNpc('fisher', fisherPiece, FISHER_AT[0], FISHER_AT[1], 1.1);
  buildFarCountry();
  buildGiantHollow();
  buildMine(); buildWitch(); buildSpirit(); buildWoodTale(); buildSnowTale(); buildMarshTale(); buildRockTale(); buildSnowmanTale(); buildOakTale(); saga.buildWorld();   // the legends' beasts come last, the long story's after them (a save keeps its order)

  // the fill: a slow noise decides wild trees (high), groups (middle) and clearings (low), only where the walking
  // camera can show it. Every cell draws from its own seed, so the same pieces stand at the same places.
  const cellSeed = (gx, gz, salt) => (Math.imul(Math.round(gx * 10), 73856093) ^ Math.imul(Math.round(gz * 10), 19349663) ^ Math.imul(salt, 83492791)) >>> 0;
  rnd = P2.rng(202);
  const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  const lush = (x, z) => 0.5 + 0.26 * Math.sin(x * 0.11 + ph[0]) * Math.sin(z * 0.13 + ph[1]) + 0.18 * Math.sin(x * 0.19 + z * 0.14 + ph[2]);
  const placed = [], trees = [];
  // what grows where: each region its own dressing (groups of 3-5 different pieces) and its own tall trees
  const DRESS = {
    orchard: ['bush', 'bush', 'rock', 'tuft', 'tuft', 'flowers', 'flowers', 'mushrooms', 'stump', 'logs', 'berry'],
    farm: ['tuft', 'tuft', 'flowers', 'flowers', 'haystack', 'wheat', 'bush', 'berry', 'logs'],
    lake: ['bush', 'tuft', 'reeds', 'flowers', 'rock', 'berry', 'tuft'],
    wood: ['mushrooms', 'mushrooms', 'stump', 'logs', 'bush', 'tuft', 'shroomS', 'shroomS'],
    snow: ['snowrock', 'drift', 'drift', 'snowrock', 'stump'],
    marsh: ['reeds', 'reeds', 'hummock', 'mushrooms', 'tuft', 'stump'],
    giant: ['rock', 'rock', 'spireS', 'crystalS', 'tuft', 'stump', 'logs'],
  };
  DRESS.brook = DRESS.ridge = DRESS.orchard;
  const SMALL = { orchard: ['tuft', 'flowers', 'tuft', 'mushrooms'], farm: ['tuft', 'flowers', 'wheat', 'flowers'], lake: ['tuft', 'reeds', 'flowers', 'tuft'], wood: ['mushrooms', 'tuft', 'mushrooms', 'stump'], snow: ['drift', null, null, 'drift'], marsh: ['reeds', 'hummock', 'tuft', 'tuft'], giant: ['tuft', null, 'tuft', null] };
  SMALL.brook = SMALL.ridge = SMALL.orchard;
  const kindsFor = (n, R) => { const D0 = DRESS[R], out = []; for (let guard = 0; out.length < n && guard < 60; guard++) { const k = D0[Math.floor(rnd() * D0.length)]; if (!out.includes(k)) out.push(k); } return out; };
  const ORDER = ['bush', 'berry', 'haystack', 'shroomS', 'spireS', 'crystalS', 'rock', 'snowrock', 'drift', 'hummock', 'logs', 'stump', 'reeds', 'wheat', 'flowers', 'tuft', 'mushrooms'];
  const piece = (k, px, pz, size) => {
    if (k === 'bush' || k === 'berry') bush(px, pz, { berries: k === 'berry', scale: size * between(0.8, 1.0) });
    else if (k === 'rock') rock(px, pz, size * between(0.75, 1));
    else if (k === 'snowrock') snowRock(px, pz, size * between(0.75, 1));
    else if (k === 'shroomS') shroom(px, pz, size * between(0.45, 0.65));
    else if (k === 'spireS' || k === 'crystalS') { const sc = size * between(0.55, 0.85); later(px, pz, () => card(k === 'spireS' ? 'spire' : 'crystal', 2, K[k === 'spireS' ? 'spire' : 'crystal'], px, pz, { scale: sc, solid: 0.5 })); }
    else {
      const sway = ['tuft', 'flowers', 'reeds', 'wheat'].includes(k) ? 0.6 : 0, solid = ['logs', 'stump'].includes(k) ? 0.5 : k === 'haystack' ? 1.3 : k === 'hummock' || k === 'drift' ? 0.9 : 0;
      later(px, pz, () => card(k, ['tuft', 'flowers', 'reeds', 'wheat', 'drift'].includes(k) ? 3 : 2, K[k], px, pz, { scale: size * between(0.85, 1.1), sway, solid, ...(k === 'reeds' || k === 'wheat' ? { edge: 0.03 } : {}) }));
      if (k === 'flowers') flowerSpots.push([px, pz]);
    }
  };
  const group = (x, z, kinds, size = 1) => {
    kinds = kinds.slice().sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    kinds.forEach((k, i) => {
      const a = i * 2.4 + rnd() * 0.8, r = i === 0 ? 0 : 1.4 + i * 0.5, px = x + Math.cos(a) * r * size, pz = z + Math.sin(a) * r * size * 0.7 + i * 0.35;
      if (free(px, pz, 0.2)) piece(k, px, pz, size);
    });
  };
  // the tall trees of each region: the old orchard keeps its own rule (only behind and beside the old walk); the far
  // country grows them in its open ground too, apart, never by a track
  const tallTree = (R, x, z) => {
    const s = between(0.9, 1.12);
    if (R === 'snow') snowPine(x, z, s);
    else if (R === 'wood') { const k = rnd(); if (k < 0.4) shroom(x, z, s); else if (k < 0.7) pine(x, z, s); else fruitTree('dark', x, z, { fruit: false, scale: s }); }
    else if (R === 'lake') { if (rnd() < 0.6) willow(x, z, s); else poplar(x, z, s); }
    else if (R === 'giant') { if (rnd() < 0.6) pine(x, z, s); else { const sc = s * 1.5; later(x, z, () => card('spire', 2, K.spire, x, z, { scale: sc, solid: 0.8 })); } }
    else if (R === 'marsh') { const k = rnd(); if (k < 0.5) snag(x, z, s); else if (k < 0.75) poplar(x, z, s); else fruitTree('wild', x, z, { fruit: false, scale: s }); }
    else if (R === 'farm') { if (rnd() < 0.5) poplar(x, z, s); else fruitTree('wild', x, z, { fruit: false, scale: s }); }
    else if (z < -40) pine(x, z, s); else if (rnd() < 0.45) poplar(x, z, s); else fruitTree('wild', x, z, { fruit: false, scale: s });
  };
  const SEE = { x0: WALK.x0 - 44, x1: WALK.x1 + 40, z0: WALK.z0 - 36, z1: WALK.z1 + 22 };
  const near = new Map(), cellOf = (x, z) => Math.floor(x / 8) * 4096 + Math.floor(z / 8);
  const crowded = (x, z, d) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [px, pz] of near.get(cellOf(x + i * 8, z + j * 8)) || []) if (Math.hypot(x - px, z - pz) < d) return true; return false; };
  const put = (x, z) => { const k = cellOf(x, z); if (!near.has(k)) near.set(k, []); near.get(k).push([x, z]); placed.push([x, z]); };
  const fill = (cell) => {
    for (let gz = SEE.z0; gz <= SEE.z1; gz += cell) for (let gx = SEE.x0; gx <= SEE.x1; gx += cell) {
      rnd = P2.rng(cellSeed(gx, gz, 19));
      const x = gx + (rnd() - 0.5) * cell * 0.8, z = gz + (rnd() - 0.5) * cell * 0.8, l = lush(x, z), R = REGION(x, z);
      if (l < 0.3 || crowded(x, z, cell * 0.95)) continue;
      put(x, z);
      const outside = x < WALK.x0 - 3 || x > WALK.x1 + 3 || z < WALK.z0 - 2;
      const inOld = x > OLD_WALK.x0 - 5 && x < OLD_WALK.x1 + 5 && z > OLD_WALK.z0 - 2;
      const tall = z < WALK.z1 - 3 && (outside || (inOld ? false : R !== 'orchard' && R !== 'brook' && R !== 'ridge' && l > 0.58 && rnd() < 0.6));
      if (l > 0.56 && tall && free(x, z, 1.4) && trees.every(([tx, tz]) => Math.hypot(x - tx, z - tz) > (outside ? 5 : 7))) { trees.push([x, z]); tallTree(R, x, z); }
      else if (free(x, z, 0.8)) group(x, z, kindsFor(3 + Math.floor(rnd() * 3), R), 1.05);
    }
  };
  fill(4.2);
  // small fillers between the groups: tufts and flowers (the snow: drifts), never in the clearings
  for (let gz = SEE.z0 + 4; gz <= WALK.z1 + 9; gz += 3.4) for (let gx = SEE.x0 + 6; gx <= SEE.x1 - 8; gx += 3.4) {
    rnd = P2.rng(cellSeed(gx, gz, 69));
    const x = gx + (rnd() - 0.5) * 2.4, z = gz + (rnd() - 0.5) * 2.4, R = REGION(x, z);
    if (lush(x, z) < 0.33 || !free(x, z, 0.3) || crowded(x, z, 2.4)) continue;
    const k = SMALL[R][Math.floor(rnd() * 4)]; if (!k) continue;
    put(x, z);
    later(x, z, () => card(k, k === 'mushrooms' || k === 'hummock' ? 2 : 3, K[k], x, z, { scale: 0.6 + rnd() * 0.25, sway: k === 'mushrooms' || k === 'drift' || k === 'hummock' ? 0 : 0.6, ...(k === 'reeds' || k === 'wheat' ? { edge: 0.03 } : {}) }));
    if (k === 'flowers') flowerSpots.push([x, z]);
  }
}

// the build: everything above is declared; the test card, or the world
if (flags.TEST) {
  placeHero(2, -4);
  fruitTree('apricot', -3, -8); bush(6.5, -6, { berries: true }); rock(-1, -2.5);
  beast('boar', 7.5, -1.5); beast('wolf', -4.5, -1.5);
  card('flowers', 3, K.flowers, 2.5, -9.5);
} else { lazy = true; buildWorld(); stream(true); }

// ---- 12. a living world: butterflies at the wildflowers, bees at the skeps, a flock, leaves, cloud shadows ----------
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: H.heroHeight, seed: 23, wind: [0.9, 0.42] });
if (!flags.TEST) {
  life.fallers({ count: 26, cut: 'leaf', colors: ['#a8b964', C.leafGold, '#8a9a4c', '#c58a3a'], size: [0.18, 0.26], land: 8 });
  life.flyers({ count: 10, colors: ['#e8b84a', '#d97a3a', '#6f8fc4'], anchors: flowerSpots.slice(0, 12), roam: 1.4 });
  life.flyers({ count: 8, colors: ['#e0b43a', '#c9962a'], size: 0.11, anchors: skeps, roam: 0.7, height: [0.4, 0.9], flap: 18 });
  life.flock({ size: 5, height: 3.6, colors: ['#6b5646', '#584536'] });
  life.cloudShadows({ count: 4, color: '#3a2c10' });
}
const sparks = life.bursts({ capacity: 160, cut: 'confetti', colors: [C.cream, C.leafGold], size: [0.12, 0.2] });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));

// ---- 13. the game: the orchard keeper's errands ----------------------------------------------------------------------
// A chain of errands gives the wandering a point: meet the keeper, pick fruit for her jam, drive off the boars, beat the
// wolf pack, then its chief wakes at the north-west end of the track. Each errand pays: a heart more, a harder staff.
const NEED = { plum: 3, apricot: 3, pear: 2 }, NEED_APPLE = 4;
const NAME = { plum: '자두', apricot: '살구', pear: '배', apple: '돌사과', berry: '산딸기', carrot: '당근', grain: '모이', egg: '달걀' };
const FARM_ITEMS = ['carrot', 'grain', 'egg'], ITEM_COLOR = { carrot: '#e3762a', grain: '#e3c068', egg: '#f6ead2' };
const G = { hp: 5, maxHp: 5, bonusHp: 0, power: 1, boots: false, region: 'orchard', regionT: 0, bag: { plum: 0, apricot: 0, pear: 0, apple: 0, berry: 0, carrot: 0, grain: 0, egg: 0 }, farm: 'meet', giant: 'none', picked: 0, taken: 0, invuln: 0, atk: -1, atkHit: false,
  dead: false, deadT: 0, won: false, armed: false, flights: [], flinch: 0, t: 0, playT: 0, quest: 'meet', talk: null,
  mode: 'title', started: false, name: '채집꾼' };
// settings: sound, the camera's height and distance, the lens, difficulty (kept between visits when storage allows)
const SET0 = { sound: true, music: true, volume: 0.8, height: 'mid', dist: 'mid', blur: 'mid', quality: 'auto', diff: 'normal', text: 'mid' };
const S = { ...SET0, ...(store.get(SET_KEY, {}) || {}) };
const DIFF = { easy: { hp: 2, beastHp: 1, speed: 0.85, cool: 1.35, name: '쉬움' }, normal: { hp: 0, beastHp: 1, speed: 1, cool: 1, name: '보통' }, hard: { hp: -1, beastHp: 1.5, speed: 1.12, cool: 0.8, name: '어려움' } };
const DF = () => DIFF[S.diff] || DIFF.normal;
const beastMax = (b) => Math.ceil(b.B.hp * DF().beastHp);
const fitHp = () => { const m = Math.max(3, 5 + G.bonusHp + DF().hp); G.hp = Math.max(1, Math.min(m, G.hp + (m - G.maxHp))); G.maxHp = m; };
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const NM = () => esc((G.name || '채집꾼').replace(/\|/g, '¦'));   // the bar is what marks a speaker's name in a line
const hero = () => H.hero.group.position;
const heading = () => H.hero.group.rotation.y;
const THREE = H.THREE;
const _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const burst = (x, y, z, colors, count = 12, scale = 1) => sparks.spawn([x, y, z], { count, colors, speed: [0.9, 1.8], upBoost: 1.1, scale, life: [0.7, 1.2] });
const sound = (size, up) => H.recordFlap({ size, up });
// music and effects (audio.js): a score per scene, recordings for the deeds, placed by where they happen
const AU = createAudio(H);
addEventListener('keydown', () => AU.boot()); addEventListener('pointerdown', () => AU.boot());
const BEAST_VOICE = { goblin: ['goblin_giggle', 'goblin_hurt', 1.05], boar: ['boar_alert', 'boar_hurt', 1], wolf: ['wolf_alert', 'wolf_hurt', 1], chief: ['wolf_alert', 'wolf_hurt', 0.72],
  fox: ['fox_alert', 'fox_hurt', 1], badger: ['badger_alert', 'badger_hurt', 1], bear: ['bear_roar', 'bear_hurt', 1],
  snowwolf: ['wolf_alert', 'wolf_hurt', 0.86], tusker: ['boar_alert', 'boar_hurt', 0.8], silverfox: ['fox_alert', 'fox_hurt', 1.1], bat: ['bat_screech', 'bat_hurt', 1],
  spider: ['spider_hiss', 'spider_hurt', 1], spiderking: ['spider_hiss', 'spider_hurt', 0.7], cavebat: ['bat_screech', 'bat_hurt', 1.12], ...SAGA_VOICE };
function sfxAt(name, q, { vol = 1, rate = 1 } = {}) {
  const p = hero(), qx = q.x ?? q[0], qz = q.z ?? q[1], d = Math.hypot(qx - p.x, qz - p.z);   // a point or an [x, z]
  AU.sfx(name, { vol: vol * Math.max(0.12, 1 - d / 28), rate, pan: Math.max(-0.7, Math.min(0.7, (qx - p.x) / 14)) });
}
const of = (kind) => beasts.filter((b) => b.kind === kind);
const beaten = (kind) => of(kind).filter((b) => b.dead).length;
const chief = () => of('chief')[0];
const bear = () => of('bear')[0];
const nearAt = (list) => { const p = hero(); let best = null, bd = Infinity; for (const o of list) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; best = o; } } return best; };
const posOf = (b) => ({ x: b.h.group.position.x, z: b.h.group.position.z });
const haveFruit = () => Object.entries(NEED).every(([k, n]) => G.bag[k] >= n);
const npcSpot = () => npc && { x: npc.x, z: npc.z };
const fisherSpot = () => fisher && { x: fisher.x, z: fisher.z };
const fruitTo = (kind) => { const want = sources.filter((s) => s.kind === kind); return nearAt(want.filter((s) => s.fruits.some((f) => f.mesh.visible))) || nearAt(want); };
const huntTo = (kind) => () => nearAt(of(kind).filter((b) => !b.dead).map(posOf));
const QUEST = {
  meet: { title: '오두막 할머니에게 말 걸기', prog: () => '할머니 곁에서 스페이스', to: npcSpot },
  fruit: { title: '잼 열매 모아 오기', prog: () => Object.entries(NEED).map(([k, n]) => `${NAME[k]} ${Math.min(G.bag[k], n)}/${n}`).join(' · '),
    to: () => { if (haveFruit()) return npcSpot(); const want = sources.filter((s) => NEED[s.kind] && G.bag[s.kind] < NEED[s.kind]); return nearAt(want.filter((s) => s.fruits.some((f) => f.mesh.visible))) || nearAt(want); } },
  boar: { title: '멧돼지 쫓아내기', prog: () => `멧돼지 ${beaten('boar')}/${of('boar').length}`, to: () => nearAt(of('boar').filter((b) => !b.dead).map(posOf)) },
  boarBack: { title: '할머니에게 알리기', prog: () => '멧돼지를 모두 쫓아냈다', to: npcSpot },
  wolf: { title: '늑대 무리 물리치기', prog: () => `늑대 ${beaten('wolf')}/${of('wolf').length}`, to: () => nearAt(of('wolf').filter((b) => !b.dead).map(posOf)) },
  chief: { title: '늑대 우두머리 물리치기', prog: () => `북서쪽 언덕 아래 · 우두머리 기운 ${Math.max(0, chief().hp)}/${beastMax(chief())}`, to: () => posOf(chief()) },
  home: { title: '할머니에게 돌아가기', prog: () => '과수원을 지켜 냈다', to: npcSpot },
  // the second half: across the bridge to the fisher, then up the old track to the pine ridge
  fisher: { title: '개울가 어부 할아버지 찾아가기', prog: () => '서쪽 길 · 나무다리 건너', to: fisherSpot },
  fox: { title: '여우 쫓아내기', prog: () => `여우 ${beaten('fox')}/${of('fox').length}`, to: huntTo('fox') },
  foxBack: { title: '어부 할아버지에게 알리기', prog: () => '여우들이 달아났다', to: fisherSpot },
  badger: { title: '오소리 쫓아내기', prog: () => `북쪽 솔바람 능선 · 오소리 ${beaten('badger')}/${of('badger').length}`, to: huntTo('badger') },
  bear: { title: '능선의 큰곰 물리치기', prog: () => `동굴 앞 · 큰곰 기운 ${Math.max(0, bear().hp)}/${beastMax(bear())}`, to: () => posOf(bear()) },
  apple: { title: '돌사과 따서 할머니께', prog: () => (G.bag.apple >= NEED_APPLE ? '할머니에게 가져가자' : `돌사과 ${G.bag.apple}/${NEED_APPLE}`), to: () => (G.bag.apple >= NEED_APPLE ? npcSpot() : fruitTo('apple')) },
  done: { title: '과수원에 평화가', prog: () => '', to: () => null },
};

// the ledger: a torn sheet with cut-paper icons (hearts, the bag of fruit) and the errand with a cut-paper arrow
const fibre = (() => { const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'); const r = P2.rng(5); for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '120,90,50' : '255,250,235'},${0.05 + r() * 0.08})`; g.lineWidth = 0.6 + r(); g.beginPath(); const x = r() * 160, y = r() * 160, a = r() * 6.28, l = 2 + r() * 7; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } return `url(${c.toDataURL()})`; })();
const tornClip = (n, amp, seed) => { const r = P2.rng(seed), p = []; for (let i = 0; i <= n; i++) p.push(`${(i / n * 100).toFixed(1)}% ${(r() * amp).toFixed(2)}%`); for (let i = 0; i <= n; i++) p.push(`${(100 - r() * amp * 0.6).toFixed(2)}% ${(i / n * 100).toFixed(1)}%`); for (let i = n; i >= 0; i--) p.push(`${(i / n * 100).toFixed(1)}% ${(100 - r() * amp).toFixed(2)}%`); for (let i = n; i >= 0; i--) p.push(`${(r() * amp * 0.6).toFixed(2)}% ${(i / n * 100).toFixed(1)}%`); return `polygon(${p.join(',')})`; };
document.documentElement.style.setProperty('--fibre', fibre);
document.documentElement.style.setProperty('--torn', tornClip(18, 4, 11));
document.documentElement.style.setProperty('--torn2', tornClip(28, 2.2, 12));
document.documentElement.style.setProperty('--torn3', tornClip(30, 3, 13));
const heartSVG = `<svg viewBox="0 0 22 20"><path d="M11 18.6C5.2 14.3 1.6 10.9 1.6 6.7 1.6 3.8 3.8 1.6 6.5 1.6c1.9 0 3.5 1 4.5 2.6 1-1.6 2.6-2.6 4.5-2.6 2.7 0 4.9 2.2 4.9 5.1 0 4.2-3.6 7.6-9.4 11.9z" fill="#b8433a" stroke="#4a2414" stroke-width="1.1"/><path d="M6.6 4.2c-1.6 0-2.8 1.2-2.8 2.9 0 .6.1 1.1.4 1.6" fill="none" stroke="#f3cfa8" stroke-width="1.3" stroke-linecap="round" opacity=".85"/><path d="M12.6 9.6c.9 2.1-.1 4.4-1.6 6" fill="none" stroke="#7a221c" stroke-width="1" opacity=".5"/></svg>`;
const fruitIcon = (kind) => {
  if (kind === 'carrot') return `<svg viewBox="0 0 22 22" width="22" height="22"><path d="M10.4 6.2 8 2.6M11.6 6 12.4 1.8M12.4 6.4 15.6 3.2" stroke="#58743a" stroke-width="1.6" stroke-linecap="round"/><path d="M7.6 7.4c1.8-1.6 5-1.6 6.8 0 .6.6-3 12.6-3.4 12.8-.4-.2-4-12.2-3.4-12.8z" fill="#e3762a" stroke="#4a2414" stroke-width="1.1"/><path d="M9.4 10.6h2M10 13.6h1.6" stroke="#b9531a" stroke-width=".9" stroke-linecap="round"/></svg>`;
  if (kind === 'grain') return `<svg viewBox="0 0 22 22" width="22" height="22"><path d="M5.6 9.4c0-1.6 1.4-2.4 5.4-2.4s5.4.8 5.4 2.4l-.8 9.6c-.2 1-2 1.4-4.6 1.4s-4.4-.4-4.6-1.4z" fill="#c9b48a" stroke="#4a2414" stroke-width="1.1"/><ellipse cx="11" cy="8" rx="4.6" ry="1.6" fill="#e3c068" stroke="#4a2414" stroke-width=".9"/><path d="M8.2 6.2 7 3.4M11 6 11 2.6M13.8 6.2 15 3.4" stroke="#b8923e" stroke-width="1.3" stroke-linecap="round"/></svg>`;
  if (kind === 'egg') return `<svg viewBox="0 0 22 22" width="22" height="22"><path d="M11 3.2c3.4 0 6 5.4 6 9.4 0 3.6-2.6 6-6 6s-6-2.4-6-6c0-4 2.6-9.4 6-9.4z" fill="#f6ead2" stroke="#4a2414" stroke-width="1.1"/><path d="M8.2 8.6c.6-1.6 1.4-2.6 2.4-3" fill="none" stroke="#fffaf0" stroke-width="1.5" stroke-linecap="round"/></svg>`;
  const f = FRUIT[kind], body = kind === 'berry'
    ? [[8, 14], [14, 14], [11, 9.6], [7.4, 9.4], [14.6, 9.4]].map(([x, y]) => `<circle cx="${x}" cy="${y + 1.4}" r="3.6" fill="${f.body}" stroke="#4a2414" stroke-width=".9"/>`).join('')
    : kind === 'pear' ? `<path d="M11 6.4c2.2 0 3.2 2 3.2 3.8 0 1.4 3.6 2.8 3.6 6.4 0 3.2-3 4.6-6.8 4.6s-6.8-1.4-6.8-4.6c0-3.6 3.6-5 3.6-6.4 0-1.8 1-3.8 3.2-3.8z" fill="${f.body}" stroke="#4a2414" stroke-width="1.1"/>`
    : `<ellipse cx="11" cy="13.4" rx="${kind === 'plum' ? 6.2 : 7.4}" ry="7.2" fill="${f.body}" stroke="#4a2414" stroke-width="1.1"/>`;
  return `<svg viewBox="0 0 22 22" width="22" height="22"><path d="M11 6.6 11.4 2.4" stroke="#6b4329" stroke-width="1.6" stroke-linecap="round"/><path d="M11.6 3.6c2.2-1.6 4.6-1.3 5.6-.2-1.4 1.4-3.6 1.6-5.6.2z" fill="#58743a" stroke="#2f3a1a" stroke-width=".7"/>${body}<path d="M7.2 11.4c.4-1.8 1.4-2.9 2.8-3.2" fill="none" stroke="${f.cheek}" stroke-width="1.5" stroke-linecap="round"/></svg>`;
};
const arrowSVG = `<svg id="arrow" viewBox="0 0 24 24" width="26" height="26"><path d="M12 2.2 20 12.4h-4.6v9.2H8.6v-9.2H4z" fill="#bf5236" stroke="#4a2414" stroke-width="1.2" stroke-linejoin="round"/><path d="M12 5.2 16.4 11" stroke="#f3cfa8" stroke-width="1.2" stroke-linecap="round" opacity=".8"/></svg>`;
// with more than three side tales open, those of other lands fold down to one line, so the ledger stays on the page
const SIDE_LAND = { side: ['farm'], side2: ['giant'], side3: ['mine'], side4: ['marsh', 'snow'], side5: ['wood'], side6: ['snow'], side7: ['marsh'], side8: ['giant'], side9: ['snow'], side10: ['wood'] };
function sideFold() {
  const open = Object.keys(SIDE_LAND).map((id) => document.getElementById(id)).filter((el) => el && el.style.display !== 'none'), many = open.length > 3;
  for (const el of open) el.classList.toggle('fold', many && !SIDE_LAND[el.id].includes(G.region));
}
const ledger = document.createElement('div'); ledger.className = 'ledger';
ledger.innerHTML = `<div class="title">들판 일지<span class="region" id="region"></span></div><div class="hearts" id="hearts"></div><div class="rule"></div>
  <div class="bag">${Object.keys(NAME).map((k) => `<span class="item" title="${NAME[k]}">${fruitIcon(k)}<b id="n-${k}">0</b></span>`).join('')}</div><div class="rule"></div>
  <div class="quest"><div class="qhead">${arrowSVG}<span>할 일</span><span class="qstaff" id="qstaff"></span></div><div class="qtitle" id="qtitle"></div><div class="qprog" id="qprog"></div>
  <div class="side" id="side"><span class="stag">농장</span><span class="stitle" id="stitle"></span><span class="sprog" id="sprog"></span></div>
  <div class="side giant" id="side2"><span class="stag">거인</span><span class="stitle" id="stitle2"></span><span class="sprog" id="sprog2"></span></div>
  <div class="side mine" id="side3"><span class="stag">광산</span><span class="stitle" id="stitle3"></span><span class="sprog" id="sprog3"></span></div>
  <div class="side tale" id="side4"><span class="stag">전설</span><span class="stitle" id="stitle4"></span><span class="sprog" id="sprog4"></span></div>
  <div class="side wood" id="side5"><span class="stag">숲</span><span class="stitle" id="stitle5"></span><span class="sprog" id="sprog5"></span></div>
  <div class="side snow" id="side6"><span class="stag">고원</span><span class="stitle" id="stitle6"></span><span class="sprog" id="sprog6"></span></div>
  <div class="side frog" id="side7"><span class="stag">늪</span><span class="stitle" id="stitle7"></span><span class="sprog" id="sprog7"></span></div>
  <div class="side rock" id="side8"><span class="stag">돌</span><span class="stitle" id="stitle8"></span><span class="sprog" id="sprog8"></span></div>
  <div class="side mam" id="side9"><span class="stag">눈</span><span class="stitle" id="stitle9"></span><span class="sprog" id="sprog9"></span></div>
  <div class="side oak" id="side10"><span class="stag">도토리</span><span class="stitle" id="stitle10"></span><span class="sprog" id="sprog10"></span></div></div>`;
const sheet = document.createElement('div'); sheet.className = 'sheet';
const talkEl = document.createElement('div'); talkEl.className = 'talk';
const noteEl = document.createElement('div'); noteEl.className = 'note';
if (!Q.has('capture') || Q.has('ledger')) document.body.append(ledger, sheet, talkEl, noteEl);
const $ = (id) => ledger.querySelector('#' + id);
const arrowEl = $('arrow');
const owned = () => [G.power > 3 ? '수정 지팡이' : G.power > 2 ? '거인의 돌 지팡이' : G.power > 1 && '참나무 지팡이', G.boots && '갈대 장화', G.lantern && '등불', G.charm && '얼음 부적', G.pouch && '도깨비 주머니', G.ride && '독수리 깃털', G.scarf && '솜털 목도리', G.whistle && '두루미 피리', G.pearl && '늪 진주', G.ffjar && '반딧불이 병', G.roll && '데굴 구르기', G.bell && '산양 방울', G.snowbag && '눈 주머니', G.mitts && '털장갑', G.shell && '등딱지 방패', G.necklace && '도토리 목걸이'].filter(Boolean);
function ui(bump = null) {
  const hearts = $('hearts');
  if (hearts.children.length !== G.maxHp) hearts.innerHTML = heartSVG.repeat(G.maxHp);
  hearts.querySelectorAll('svg').forEach((s, i) => s.classList.toggle('lost', i >= G.hp));
  for (const k of Object.keys(NAME)) { const el = $('n-' + k); el.textContent = G.bag[k]; el.parentElement.classList.toggle('want', (G.quest === 'fruit' && NEED[k] > G.bag[k]) || (G.quest === 'apple' && k === 'apple' && G.bag.apple < NEED_APPLE)); }
  const q = saga.S.ready ? saga.ledger() : { title: QUEST[G.quest].title, prog: QUEST[G.quest].prog() }; $('qtitle').textContent = q.title; $('qprog').innerHTML = q.prog;
  $('qstaff').textContent = owned()[0] || '';
  { const mq = MQUEST[G.mine] || MQUEST.none, el = $('side3'); el.style.display = mineLive() ? '' : 'none'; $('stitle3').textContent = mq.title; $('sprog3').textContent = mq.prog(); }
  { const wq = WQUEST[G.gob] || WQUEST.none, el = $('side5'); el.style.display = gobLive() ? '' : 'none'; $('stitle5').textContent = wq.title; $('sprog5').textContent = wq.prog(); }
  { const kq = KQUEST[G.frog] || KQUEST.none, el = $('side7'); el.style.display = frogLive() ? '' : 'none'; $('stitle7').textContent = kq.title; $('sprog7').textContent = kq.prog(); }
  { const nq = NQUEST[G.mam] || NQUEST.none, el = $('side9'); el.style.display = mamLive() ? '' : 'none'; $('stitle9').textContent = nq.title; $('sprog9').textContent = nq.prog(); }
  { const oq = OQUEST[G.oak] || OQUEST.none, el = $('side10'); el.style.display = oakLive() ? '' : 'none'; $('stitle10').textContent = oq.title; $('sprog10').textContent = oq.prog(); }
  sideFold();
  { const rq = RQUEST[G.rock] || RQUEST.none, el = $('side8'); el.style.display = rockLive() ? '' : 'none'; $('stitle8').textContent = rq.title; $('sprog8').textContent = rq.prog(); }
  { const cq = CQUEST[G.crane] || CQUEST.none, el = $('side6'); el.style.display = craneLive() ? '' : 'none'; $('stitle6').textContent = cq.title; $('sprog6').textContent = cq.prog(); }
  { const tq = TQUEST[G.tale] || TQUEST.none, el = $('side4'); el.style.display = taleLive() ? '' : 'none'; $('stitle4').textContent = tq.title; $('sprog4').textContent = tq.prog(); }
  $('region').textContent = (saga.S.ready ? `${saga.ledger().tag} · ` : '') + (REGION_NAME[G.region] || '');
  { const gq = GQUEST[G.giant], el = $('side2'); el.style.display = giantLive() ? '' : 'none'; $('stitle2').textContent = gq.title; $('sprog2').textContent = gq.prog(); }
  { const fq = FQUEST[G.farm], el = $('side'); el.style.display = G.farm === 'done' || !G.seen?.farm ? 'none' : ''; $('stitle').textContent = fq.title; $('sprog').textContent = fq.prog(); }
  { const ask = saga.S.ready ? saga.cur().need || {} : {}; let n = 0; for (const k of Object.keys(NAME)) { const el = $('n-' + k).parentElement, want = el.classList.contains('want') || ask[k] > G.bag[k]; el.classList.toggle('want', !!want); const on = G.bag[k] > 0 || want; el.style.display = on ? '' : 'none'; n += on; } ledger.querySelector('.bag').style.display = n ? '' : 'none'; ledger.querySelector('.bag').nextElementSibling.style.display = n ? '' : 'none'; }
  if (bump) { const el = $(bump)?.closest('.item, .quest, .hearts'); if (el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } }
}
function showSheet(html) { sheet.innerHTML = `<div class="neat">${html}</div>`; sheet.classList.add('on'); }
function hideSheet() { sheet.classList.remove('on'); }
let noteT = 0;
function note(html, secs = 3.6) { noteEl.innerHTML = html; noteEl.classList.add('on'); noteT = secs; }
function setQuest(id, announce = true) {
  G.quest = id; ui('qtitle'); save.soon();
  if (announce && id !== 'done') { note(`<small>새 할 일</small>${QUEST[id].title}`); AU.jingle('quest'); }
  checkQuest();
}
// errands that finish by themselves (the beasts); the keeper's errands finish when she is spoken to
function checkQuest() {
  if (G.quest === 'boar' && beaten('boar') >= of('boar').length) { G.quest = 'boarBack'; ui('qtitle'); AU.jingle('quest'); note('<small>멧돼지를 모두 쫓아냈다</small>할머니에게 알리자'); }
  else if (G.quest === 'wolf' && beaten('wolf') >= of('wolf').length) summonChief();
  else if (G.quest === 'chief' && chief().dead) { G.quest = 'home'; ui('qtitle'); AU.jingle('quest'); note('<small>우두머리가 쓰러졌다</small>할머니에게 돌아가자'); }
  else if (G.quest === 'fox' && beaten('fox') >= of('fox').length) { G.quest = 'foxBack'; ui('qtitle'); AU.jingle('quest'); note('<small>여우들이 달아났다</small>어부 할아버지에게 알리자'); }
  else if (G.quest === 'badger' && beaten('badger') >= of('badger').length) summonBear();
  else if (G.quest === 'bear' && bear().dead) { G.quest = 'apple'; ui('qtitle'); AU.jingle('quest'); note('<small>큰곰이 산 너머로 달아났다</small>돌사과를 따서 할머니께 가져가자', 4.4); }
}
function wake(b, roar, rate) {
  b.dormant = false; b.hp = beastMax(b);
  H.fold(b.h, true, 0.4);
  AU.jingle('wake'); setTimeout(() => AU.sfx(roar, { vol: 1, jitter: 0, rate }), 250);
  setTimeout(() => { const q = b.h.group.position; burst(q.x, 2, q.z, b.B.colors, 30, 1.6); sound(0.9, true); }, 500);
}
function summonChief() {
  wake(chief(), 'chief_roar', 1);
  G.quest = 'chief'; ui('qtitle'); note('<small>멀리서 우렁찬 울음소리…</small>늑대 우두머리가 깨어났다!', 4.4);
}
function summonBear() {
  wake(bear(), 'bear_roar', 0.9);
  G.quest = 'bear'; ui('qtitle'); note('<small>능선 동굴에서 땅이 울린다…</small>큰곰이 잠에서 깼다!', 4.4);
}

// the keeper's lines: Space turns the page; what she says depends on the errand
const SAY = {
  meet: () => ({ lines: [`어서 오렴, ${NM()}.`, '올여름엔 짐승들이 산에서 내려와 과수원을 온통 헤집어 놓았단다.', '우선 잼을 쑬 열매가 필요해. <b>자두 3개, 살구 3개, 배 2개</b>를 따다 주겠니?', '나무 곁에서 스페이스를 누르면 열매를 딸 수 있어. 덤불의 <b>산딸기</b>는 네 몫이란다. 다치면 E 키로 먹으렴.', '아, 갈림길에서 <b>동쪽 길</b> 끝엔 당근밭 농부가 산단다. 짬이 나면 들러 보렴.'], then: () => setQuest('fruit') }),
  fruit: () => haveFruit()
    ? { lines: ['오, 잘 익은 것만 골라 왔구나!', '자, 갓 쑨 잼을 한 숟갈 먹으렴. 마음이 하나 더 단단해질 거야. <small>최대 마음 +1</small>', '이제 멧돼지들 차례야. 덤불을 파헤치는 <b>멧돼지 4마리</b>를 쫓아내 주렴.'],
      then: () => { for (const [k, n] of Object.entries(NEED)) G.bag[k] -= n; G.bonusHp++; fitHp(); G.hp = G.maxHp; ui('hearts'); setQuest('boar'); } }
    : { lines: [`아직 열매가 모자라는구나. ${QUEST.fruit.prog()}`, '왼쪽 숲엔 자두, 위쪽엔 살구, 북서쪽엔 배나무가 있단다.'] },
  boar: () => ({ lines: [`멧돼지가 아직 ${of('boar').length - beaten('boar')}마리 남았구나. 뿔뿔이 굴에 숨어 있단다.`, '돌진하기 전에 몸을 움츠리니, 그때 옆으로 비키렴.'] }),
  boarBack: () => ({ lines: ['멧돼지들이 조용해졌구나! 고맙다.', '영감이 쓰던 참나무 지팡이 끝을 달아 주마. 한 번에 두 배로 아플 게다. <small>공격력 ×2</small>', '남은 건 <b>늑대 무리</b>야. 늑대 4마리를 물리쳐 주렴.'],
    then: () => { G.power = 2; G.hp = G.maxHp; ui('qstaff'); setQuest('wolf'); } }),
  wolf: () => ({ lines: [`늑대가 아직 ${of('wolf').length - beaten('wolf')}마리 남았어. 날쌔니 조심하렴.`] }),
  chief: () => ({ lines: ['우두머리는 북서쪽 언덕 아래 굴에 산단다. 덩치가 크고 한 번 물면 마음 두 개가 날아가.', '움츠렸다 덤빌 때 피하고, 그 틈에 때리렴. 산딸기도 넉넉히 챙기고!'] }),
  home: () => ({ lines: ['해냈구나! 우두머리가 사라지니 과수원이 다시 숨을 쉬는구나.', `네 덕에 잼 항아리가 가득하겠어. 정말 고맙다, ${NM()}.`,
    '그런데 걱정이 하나 남았단다. 서쪽 개울가에 사는 <b>어부 할아버지</b>가 한참 소식이 없어.', '갈림길에서 <b>서쪽 길</b>로 가서 나무다리를 건너면 그 집이 보일 게다. 한번 들여다봐 주렴.'],
    then: () => { G.hp = G.maxHp; ui('hearts'); setQuest('fisher', false); } }),
  fisher: () => ({ lines: ['어부 할아버지는 서쪽 개울 건너에 산단다. 개울엔 다리가 하나뿐이니 길을 따라가렴.'] }),
  fox: () => ({ lines: ['여우라니, 고약한 녀석들! 가방을 꼭 여미렴.'] }),
  foxBack: () => ({ lines: ['어부 할아버지에게 먼저 알려 드리렴. 기다리고 계실 게다.'] }),
  badger: () => ({ lines: ['솔바람 능선은 옛길을 따라 북쪽 끝까지 올라가면 나온단다. 오소리는 굼떠도 한 번 들이받으면 아프단다.'] }),
  bear: () => ({ lines: ['큰곰이라니! 몸집이 커서 한 번 덮치면 마음 두 개가 날아가. 일어서는 틈을 노리렴.', '산딸기를 넉넉히 챙겨 가거라.'] }),
  apple: () => (G.bag.apple >= NEED_APPLE
    ? { lines: ['세상에, 능선의 돌사과로구나! 이 향을 얼마 만에 맡아 보는지.', '오늘 밤엔 사과 파이를 굽자꾸나. 어부 영감도 불러야지.', `과수원도, 개울도, 능선도 네가 다 지켜 냈구나. 정말 고맙다, ${NM()}.`],
      then: () => { G.bag.apple -= NEED_APPLE; G.ended = true; setQuest('done', false); } }
    : { lines: [`돌사과는 능선 사과나무에 달려 있단다. ${QUEST.apple.prog()}`] }),
  done: () => ({ lines: [G.farm === 'done' ? '당근밭 일까지 거들었다며? 온 동네가 네 얘기뿐이란다.' : '실컷 둘러보고 오렴. 동쪽 당근밭 농부도 일손이 모자란다더구나.'] }),
};
// the fisher's lines: the brook's errands are his; on the orchard's errands he only chats
const SAY_FISHER = {
  fisher: () => ({ lines: [`허허, 낯선 손님이로군. 과수원 할멈이 보냈다고? 반갑네, ${NM()}.`, '요즘 개울가에 <b>여우</b>들이 들끓어서 말이야. 그물에 든 물고기를 몽땅 채 간다네.', '<b>여우 5마리</b>를 쫓아내 주게. 날쌔고 약은 놈들이라, 물리면 가방 속 <b>열매를 훔쳐</b> 달아나니 조심하고.'],
    then: () => setQuest('fox') }),
  fox: () => ({ lines: [`여우가 아직 ${of('fox').length - beaten('fox')}마리 남았네. 개울 위아래 굴에 숨어 있지.`, '움츠렸다가 튀어나오니, 그때 옆으로 비키게.'] }),
  foxBack: () => ({ lines: ['고맙네! 이제야 그물을 편히 걷겠구먼.', '내가 엮은 <b>갈대 장화</b>일세. 가볍고 질겨서 발이 훨씬 빨라질 게야. <small>이동 속도 +20%</small>',
    '그런데 북쪽 <b>솔바람 능선</b>이 소란하다네. <b>오소리</b>들이 돌사과나무 뿌리를 파헤친다지 뭔가.', '오소리 3마리를 쫓아 주게. 할멈 과수원 옛길을 따라 북쪽 끝까지 오르면 능선이야.'],
    then: () => { G.boots = true; applyBoots(); G.hp = G.maxHp; ui('qstaff'); ui('hearts'); setQuest('badger'); } }),
  badger: () => ({ lines: [`오소리가 아직 ${of('badger').length - beaten('badger')}마리 남았다지. 굼떠도 땅을 파다 들이받는 힘이 세다네.`] }),
  bear: () => ({ lines: ['큰곰이 깼다고? 그 녀석은 겨울잠 자는 동굴을 오소리들이 지켜 주던 게야.', '덮치기 전에 몸을 크게 일으키니, 그 틈에 비켜서 치게.'] }),
  apple: () => ({ lines: ['돌사과라… 할멈이 좋아하던 게지. 얼른 가져다드리게.'] }),
};
const FISHER_IDLE = () => ({ lines: ['허허, 물고기가 통 안 무는구먼.', '할멈 과수원 일부터 도와드리게. 나중에 내 얘기도 좀 들어 주고.'] });
// ---- the farm's errands (a second, gentler line beside the keeper's): pull carrots and feed the rabbits, feed the
// hens and bring their eggs, then drive the wood's tuskers off the field. The farmer pays in hearts.
const NEED_RABBITS = 4, NEED_EGGS = 3;
const farmerSpot = () => farmer && { x: farmer.x, z: farmer.z };
const rabbits = () => critters.filter((c) => c.kind === 'rabbit'), hens = () => critters.filter((c) => c.kind === 'hen');
const fedRabbits = () => rabbits().filter((c) => c.fed).length;
const nearOf = (list) => nearAt(list.map((c) => ({ x: c.h.group.position.x, z: c.h.group.position.z })));
const FQUEST = {
  meet: { title: '당근밭 농부 아저씨 만나기', prog: () => '오두막 앞 갈림길에서 동쪽 길로', to: farmerSpot },
  rabbit: { title: '토끼에게 당근 먹이기', prog: () => `배부른 토끼 ${Math.min(fedRabbits(), NEED_RABBITS)}/${NEED_RABBITS} · 당근 ${G.bag.carrot}`,
    to: () => (fedRabbits() >= NEED_RABBITS ? farmerSpot() : G.bag.carrot > 0 ? nearOf(rabbits().filter((c) => !c.fed)) : nearAt(sprouts.filter((s) => !s.pulled))) },
  hen: { title: '닭에게 모이 주고 달걀 모으기', prog: () => `달걀 ${Math.min(G.bag.egg, NEED_EGGS)}/${NEED_EGGS} · 모이 ${G.bag.grain}`,
    to: () => (G.bag.egg >= NEED_EGGS || (!G.bag.grain && !eggs.length) ? farmerSpot() : eggs.length ? nearAt(eggs) : nearOf(hens())) },
  tusker: { title: '숲의 엄니멧돼지 쫓아내기', prog: () => `북쪽 버섯 숲 · 엄니멧돼지 ${beaten('tusker')}/${of('tusker').length}`, to: huntTo('tusker') },
  tuskerBack: { title: '농부 아저씨에게 알리기', prog: () => '엄니멧돼지들이 숲으로 돌아갔다', to: farmerSpot },
  done: { title: '', prog: () => '', to: () => null },
};
function setFarm(id, announce = true) {
  G.farm = id; ui('stitle'); save.soon();
  if (announce && id !== 'done') { note(`<small>농장 부탁</small>${FQUEST[id].title}`); AU.jingle('quest'); }
}
function checkFarm() {
  if (G.farm === 'rabbit' && fedRabbits() >= NEED_RABBITS && !G.toldRabbit) { G.toldRabbit = true; AU.jingle('quest'); note('<small>토끼들이 배불러 졸고 있다</small>농부 아저씨에게 알리자'); }
  else if (G.farm === 'hen' && G.bag.egg >= NEED_EGGS && !G.toldEgg) { G.toldEgg = true; AU.jingle('quest'); note('<small>달걀을 다 모았다</small>농부 아저씨에게 가져가자'); }
  else if (G.farm === 'tusker' && beaten('tusker') >= of('tusker').length) { G.farm = 'tuskerBack'; ui('stitle'); AU.jingle('quest'); note('<small>엄니멧돼지들이 숲속으로 달아났다</small>농부 아저씨에게 알리자'); save.soon(); }
}
const SAY_FARM = {
  meet: () => ({ lines: [`오, 손님인가! 난 이 당근밭을 일구는 농부라네. 반갑네, ${NM()}.`, '요 녀석들 좀 보게. 밭 둘레의 <b>토끼</b>들이 배가 고파 밭을 기웃거린다네.',
    '밭에서 <b>당근</b>을 뽑아다 토끼 <b>4마리</b>에게 먹여 주겠나? 당근 싹 옆에서 스페이스를 누르면 쑥 뽑힌다네.', '당근을 들고 있으면 토끼들이 슬금슬금 다가올 게야. 곁에서 스페이스로 건네주게.'],
    then: () => setFarm('rabbit') }),
  rabbit: () => (fedRabbits() >= NEED_RABBITS
    ? { lines: ['허허, 토끼들 배가 빵빵하구먼! 이제 밭을 덜 파헤치겠어.', `이번엔 닭장 일일세. 이 <b>모이 6줌</b>을 받게. 닭에게 모이를 주면 기분이 좋아서 <b>달걀</b>을 낳는다네.`, `달걀 <b>${NEED_EGGS}개</b>를 모아다 주게. 닭장 문은 앞쪽 가운데에 있네.`],
      then: () => { G.bag.grain += 6; ui('n-grain'); setFarm('hen'); } }
    : { lines: [`아직 배고픈 토끼가 있구먼. ${FQUEST.rabbit.prog()}`, '당근이 모자라면 밭에서 더 뽑게. 뽑힌 자리엔 금세 새 싹이 올라온다네.'] }),
  hen: () => (G.bag.egg >= NEED_EGGS
    ? { lines: ['오오, 따끈한 달걀이로군! 고맙네.', '자, 갓 삶은 달걀 하나 먹고 기운 내게. 마음이 하나 더 튼튼해질 걸세. <small>최대 마음 +1 · 달걀은 E로 먹으면 마음 2개</small>',
      '그런데 큰일이야. 밤마다 북쪽 <b>버섯 숲</b>에서 <b>엄니멧돼지</b>들이 내려와 밭을 헤집는다네.', '덩치가 크고 엄니가 날카로우니 조심하게. 숲에 사는 엄니멧돼지들을 모두 쫓아 주겠나? 오두막 옛길로 능선을 넘어 북쪽 끝이라네.'],
      then: () => { G.bag.egg -= NEED_EGGS; G.bonusHp++; fitHp(); G.hp = G.maxHp; ui('hearts'); ui('n-egg'); setFarm('tusker'); } }
    : { lines: [`${FQUEST.hen.prog()}. 닭 곁에서 스페이스로 모이를 주면, 잠시 뒤 그 자리에 달걀이 놓인다네.`, ...(G.bag.grain ? [] : ['모이가 떨어졌나? 여기 더 있네. <small>모이 +4</small>'])],
      then: () => { if (!G.bag.grain) { G.bag.grain += 4; ui('n-grain'); } } }),
  tusker: () => ({ lines: [`엄니멧돼지가 아직 ${of('tusker').length - beaten('tusker')}마리 남았다지. 북쪽 버섯 숲 깊은 곳에 산다네.`, '돌진하기 전에 고개를 숙이니, 그때 옆으로 비키게.'] }),
  tuskerBack: () => ({ lines: ['정말 해냈구먼! 이제 밭이 무사하겠어.', `이건 우리 밭에서 제일 크게 자란 <b>황금 당근</b>일세. 먹으면 힘이 펄펄 날 게야. <small>최대 마음 +1</small>`, `언제든 놀러 오게, ${NM()}. 토끼들도 자네를 기억할 걸세.`],
    then: () => { G.bonusHp++; fitHp(); G.hp = G.maxHp; ui('hearts'); setFarm('done', false); AU.jingle('win'); note('<small>농장 부탁을 모두 들어주었다</small>황금 당근을 받았다!', 4); } }),
};
const FARM_IDLE = () => ({ lines: ['허허, 오늘도 당근이 잘 자라는구먼.', '토끼들한테 당근을 하나씩 주고 가게. 좋아들 할 걸세.'] });

// the friendly folk: rabbits (curious when she carries a carrot, shy otherwise; a fed one hops after her a while),
// hens (peck about the yard; fed, they peck fast and lay an egg), eggs to gather
const eggs = [];
const itemMesh = {};
const itemCard = (kind) => {
  if (!itemMesh[kind]) { const [pts, paint] = (kind === 'carrot' ? carrotPiece : kind === 'egg' ? eggPiece : grainPiece)(); itemMesh[kind] = makeCard(pts, { paint, paper: H.paper, thickness: 0.05, edgeWidth: 0.035, pxPerUnit: 72, folds: [], back: 'mirror', seed: 950 + kind.length }); itemMesh[kind].geometry.userData.shared = true; for (const q of itemMesh[kind].material) q.userData.shared = true; }
  const m = itemMesh[kind].clone(); m.name = kind; return m;
};
function layEgg(x, z) {
  const s = stamp('egg', 1, eggPiece);
  const h = popup(s.pts, null, { materials: s.mat, x, z, scale: 1.3, yaw: 0 });
  H.fold(h, true, 0.05);
  eggs.push({ h, x, z });
  AU.sfx('hen_cluck', { vol: 0.7, rate: 1.1 });
}
function flyItem(kind, x, y, z, s = 1) {
  const m = itemCard(kind); m.position.set(x, y, z); m.scale.setScalar(s); m.quaternion.setFromEuler(new THREE.Euler(0, Math.atan2(H.camera.position.x - x, H.camera.position.z - z), 0)); H.scene.add(m);
  G.flights.push({ m, t: 0, from: m.position.clone(), s0: s, q0: m.quaternion.clone(), kind });
}
function farmAct() {
  const p = hero();
  if (beasts.some((b) => !b.dead && !b.dormant && Math.hypot(b.h.group.position.x - p.x, b.h.group.position.z - p.z) < 4)) return false;
  const dist = (o) => Math.hypot(o.x - p.x, o.z - p.z), cpos = (c) => c.h.group.position;
  // an egg at her feet
  const egg = eggs.filter((e) => dist(e) < 2.3).sort((a, b) => dist(a) - dist(b))[0];
  if (egg) { pickEgg(egg); return true; }
  // a rabbit or a hen beside her
  const cr = critters.filter((c) => Math.hypot(cpos(c).x - p.x, cpos(c).z - p.z) < (c.kind === 'hen' ? 2.6 : 2.9)).sort((a, b) => Math.hypot(cpos(a).x - p.x, cpos(a).z - p.z) - Math.hypot(cpos(b).x - p.x, cpos(b).z - p.z))[0];
  if (cr && cr.kind === 'rabbit') {
    if (!G.bag.carrot) { note('<small>토끼가 코를 씰룩인다</small>당근이 있으면 먹여 줄 수 있어요', 2.4); return true; }
    if (cr.eat > 0) return true;
    G.bag.carrot--; const first = !cr.fed; cr.fed = true; cr.eat = 1.6; cr.follow = 22; ui('n-carrot');
    const q = cpos(cr); burst(q.x, 1.4, q.z, ['#e3762a', '#e8909a', C.cream], 12, 0.9); AU.sfx('munch', { vol: 0.9 }); sound(0.12, true);
    if (first) { ui('sprog'); checkFarm(); save.soon(); }
    return true;
  }
  if (cr && cr.kind === 'hen') {
    if (!G.bag.grain) { note(`<small>닭이 꼬꼬 운다</small>${G.farm === 'meet' || G.farm === 'rabbit' ? '모이는 농부 아저씨가 갖고 있어요' : '모이가 없어요'}`, 2.4); return true; }
    if (cr.eat > 0 || cr.cool > 0) { note('<small>배가 부른가 봐요</small>다른 닭에게 주세요', 1.8); return true; }
    G.bag.grain--; cr.eat = 2.6; cr.cool = 18; ui('n-grain'); save.soon();
    const q = cpos(cr); burst(q.x, 0.4, q.z, ['#e3c068', '#c9a650', '#f3e7cb'], 16, 0.7); AU.sfx('hen_cluck', { vol: 0.85 }); sound(0.1, true);
    return true;
  }
  // a carrot in the row
  const sp = sprouts.filter((s) => !s.pulled && dist(s) < 2.1).sort((a, b) => dist(a) - dist(b))[0];
  if (sp) {
    sp.pulled = true; sp.regrowAt = G.t + 40; H.fold(sp.h, false, 0);
    flyItem('carrot', sp.x, 0.8, sp.z, 1.3); burst(sp.x, 0.5, sp.z, ['#7a5232', '#b88a5e', '#6a9a3e'], 10, 0.7);
    AU.sfx('carrot_pull', { vol: 0.9 }); sound(0.12, true);
    return true;
  }
  return false;
}
function pickEgg(e) {
  eggs.splice(eggs.indexOf(e), 1);
  const q = e.h.group.position; flyItem('egg', q.x, 0.5, q.z, 1.3);
  e.h.group.parent?.remove(e.h.group); const i = H.hinges.indexOf(e.h); if (i >= 0) H.hinges.splice(i, 1);
  AU.sfx('pick', { vol: 0.75, rate: 1.2 }); sound(0.1, true);
}
const _cv = { x: 0, z: 0 };
function critterStep(t, dt, p, alive) {
  const cam = H.camera.position;
  for (const c of critters) {
    const q = c.h.group.position, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), hx = c.home[0] - q.x, hz = c.home[1] - q.z, hd = Math.hypot(hx, hz);
    let vx = 0, vz = 0, sp = 0;
    c.cool = Math.max(0, (c.cool || 0) - dt);
    if (c.kind === 'rabbit') {
      if (c.eat > 0) c.eat -= dt;                                               // nibbling: sits still, nods
      else if (c.follow > 0 && alive) {                                          // fed: hops along behind her a while
        c.follow -= dt; if (d > 3) { const k = Math.min(6.5, 1.6 + d * 0.9); vx = dx / d * k; vz = dz / d * k; sp = 1; }
      } else if (alive && G.armed && G.bag.carrot > 0 && !c.fed && d < 10) {     // a carrot! curious, it comes close and sits up
        if (d > 2.2) { vx = dx / d * 2.8; vz = dz / d * 2.8; sp = 1; }
      } else if (alive && G.armed && d < 3.4 && !c.fed && c.follow <= 0) {          // shy: hops away
        vx = -dx / (d || 1) * 5; vz = -dz / (d || 1) * 5; sp = 1;
      } else if (hd > 14) { vx = hx / hd * 3.5; vz = hz / hd * 3.5; sp = 1; }      // a long way from its burrow: home
      else if (c.pause > 0) c.pause -= dt;
      else {
        if (!c.wander) { const a = Math.random() * 6.283, r = 1 + Math.random() * 4; c.wander = [c.home[0] + Math.cos(a) * r, c.home[1] + Math.sin(a) * r]; }
        const wx = c.wander[0] - q.x, wz = c.wander[1] - q.z, wd = Math.hypot(wx, wz);
        if (wd < 0.4) { c.wander = null; c.pause = 1 + Math.random() * 3; } else { vx = wx / wd * 2.4; vz = wz / wd * 2.4; sp = 1; }
      }
    } else {                                                                      // a hen: pecks about her yard
      if (c.eat > 0) { c.eat -= dt; if (c.eat <= 0) layEgg(q.x + (Math.random() - 0.5) * 0.8, q.z + 0.6); }
      else if (c.pause > 0) c.pause -= dt;
      else {
        if (!c.wander) { c.wander = [HENYARD.x + (Math.random() - 0.5) * (HENYARD.w - 2.4), HENYARD.z + (Math.random() - 0.5) * (HENYARD.d - 2.2)]; }
        const wx = c.wander[0] - q.x, wz = c.wander[1] - q.z, wd = Math.hypot(wx, wz);
        if (wd < 0.3) { c.wander = null; c.pause = 0.8 + Math.random() * 2.5; } else { vx = wx / wd * c.B.speed; vz = wz / wd * c.B.speed; sp = 0.6; }
      }
      if (alive && d < 1.6) { vx -= dx / (d || 1) * 2.5; vz -= dz / (d || 1) * 2.5; }   // out from under her feet
    }
    if (vx || vz) { moveBeast(c, vx * dt, vz * dt); if (Math.abs(vx) > 0.15) c.face = Math.sign(vx); }
    for (const o of critters) if (o !== c) { const ox = q.x - o.h.group.position.x, oz = q.z - o.h.group.position.z, od = Math.hypot(ox, oz); if (od < 1.3 && od > 1e-3) moveBeast(c, ox / od * (1.3 - od) * 0.5, oz / od * (1.3 - od) * 0.5); }
    if (c.eat > 0 || (!vx && !vz && d < 4)) c.face = p.x >= q.x ? 1 : -1;      // it looks at her while it eats or waits
    c.flipS += (c.face - c.flipS) * (1 - Math.exp(-dt * 14)); if (Math.abs(c.flipS) < 0.3) c.flipS = 0.3 * Math.sign(c.face);
    c.h.pivot.scale.x = c.flipS;
    const moving = Math.hypot(vx, vz) > 0.1;
    if (c.kind === 'rabbit') { c.hop += moving ? dt * 11 : 0; q.y = c.y0 + (moving ? Math.abs(Math.sin(c.hop)) * 0.45 : 0); c.tilt = c.eat > 0 ? Math.sin(t * 22) * 0.06 + 0.08 * c.face : moving ? -0.12 * c.face * Math.cos(c.hop) : 0; }
    else { c.peck += dt * (c.eat > 0 ? 9 : 1); const pk = c.eat > 0 ? Math.max(0, Math.sin(c.peck * 2)) : Math.max(0, Math.sin(c.peck * 2.2) - 0.75) * 4; c.hop += moving ? dt * 12 : 0; q.y = c.y0 + (moving ? Math.abs(Math.sin(c.hop)) * 0.06 : 0); c.tilt = 0.32 * pk * c.face; }
    c.h.group.rotation.set(0, Math.atan2(cam.x - q.x, cam.z - q.z), c.tilt);
  }
  // ducks drift round the lake
  for (const k of ducks) {
    k.a += k.sp * dt; k.bob += dt * 1.8;
    const x = LAKE.x + Math.cos(k.a) * LAKE.rx * k.d, z = LAKE.z + Math.sin(k.a) * LAKE.rz * k.d, q = k.h.group.position;
    const want = x >= q.x ? 1 : -1; q.x = x; q.z = z; q.y = k.y0 + Math.sin(k.bob) * 0.04;
    k.flipS += (want - k.flipS) * (1 - Math.exp(-dt * 6)); if (Math.abs(k.flipS) < 0.3) k.flipS = 0.3 * Math.sign(want);
    k.h.pivot.scale.x = k.flipS; k.h.group.rotation.set(0, Math.atan2(cam.x - x, cam.z - z), Math.sin(k.bob * 0.7) * 0.05);
  }
  // pulled carrots grow back: the sprout pops up again; eggs nobody picks up stay where they were laid
  for (const s of sprouts) if (s.pulled && t >= s.regrowAt) { s.pulled = false; H.fold(s.h, true, 0); }
  if (alive) for (const e of eggs.slice()) if (Math.hypot(e.x - p.x, e.z - p.z) < 1.0) pickEgg(e);
}

// ---- the giant's tale (a third line beside the keeper's and the farm's): the ground shakes now and then; the ranger at
// the hollow's gate knows why. Drive off the bats, wake the giant, weather his stomps and boulders until he sits down;
// then he can say what is wrong: a thorn in his heel. Pull it, bring him a meal, and he carries her anywhere.
const NEED_GCARROT = 6, NEED_GPEAR = 3, R_STOMP = 7.2;
const GS = { mode: 'sleep', t: 0, hp: 0, cool: 1, pull: 0, tug: 0, hurt: 0, throws: 0, ring: null, rocks: [], zees: [], zT: 0, snoreT: 0, tremorT: 55, shake: 0, amp: 0, clangT: 0, vx: 0, vz: 0, lp: null, waveT: 4 };
const GIANT_MAX = () => Math.ceil(24 * DF().beastHp);
const rangerSpot = () => ranger && { x: ranger.x, z: ranger.z };
const giantSpot = () => ({ x: GIANT_HOME[0], z: GIANT_HOME[1] + 4 });
const _gw = new THREE.Vector3();
const thornSpot = () => { if (!rig) return null; rig.thorn.getWorldPosition(_gw); return { x: _gw.x - H.scene.position.x, z: _gw.z - H.scene.position.z }; };
const haveFeast = () => G.bag.carrot >= NEED_GCARROT && G.bag.pear >= NEED_GPEAR;
const GQUEST = {
  none: { title: '', prog: () => '', to: () => null },
  rumor: { title: '땅울림의 정체 찾기', prog: () => '거울 호수 북쪽, 골짜기 입구의 산지기에게', to: rangerSpot },
  ranger: { title: '튼튼한 지팡이 얻어 오기', prog: () => (G.power >= 2 ? '참나무 지팡이를 얻었다! 산지기에게 돌아가자' : '할머니 일을 거들면 참나무 지팡이를 주신대요'), to: () => (G.power >= 2 ? rangerSpot() : null) },
  bats: { title: '동굴 박쥐 쫓아내기', prog: () => `거인의 골짜기 · 박쥐 ${beaten('bat')}/${of('bat').length}`, to: huntTo('bat') },
  wake: { title: '동굴의 거인 살펴보기', prog: () => '골짜기 안쪽의 커다란 동굴로', to: () => ({ x: GIANT_HOME[0], z: GIANT_HOME[1] + 7 }) },
  fight: { title: '성난 거인 진정시키기', prog: () => `거인 기운 ${Math.max(0, GS.hp)}/${GIANT_MAX()} · 발 구를 땐 멀리, 비틀거릴 때 다리를!`, to: giantSpot },
  thorn: { title: '주저앉은 거인에게 말 걸기', prog: () => '어딘가 아파 보인다', to: giantSpot },
  pull: { title: '거인의 발에 박힌 가시 뽑기', prog: () => `오른발 곁에서 스페이스를 여러 번 · ${Math.round(GS.pull * 100)}%`, to: thornSpot },
  freed: { title: '거인에게 말 걸기', prog: () => '가시가 빠졌다!', to: giantSpot },
  feast: { title: '배고픈 거인에게 먹을 것 가져가기', prog: () => `당근 ${Math.min(G.bag.carrot, NEED_GCARROT)}/${NEED_GCARROT} · 배 ${Math.min(G.bag.pear, NEED_GPEAR)}/${NEED_GPEAR}`,
    to: () => (haveFeast() ? giantSpot() : G.bag.carrot < NEED_GCARROT ? nearAt(sprouts.filter((s) => !s.pulled)) : fruitTo('pear')) },
  done: { title: '', prog: () => '', to: () => null },
};
const giantLive = () => G.giant !== 'none' && G.giant !== 'done';
function setGiant(id, announce = true) {
  G.giant = id; ui('stitle2'); save.soon();
  if (announce && GQUEST[id].title) { note(`<small>거인 이야기</small>${GQUEST[id].title}`); AU.jingle('quest'); }
  checkGiant();
}
function checkGiant() {
  if (G.giant === 'bats' && beaten('bat') >= of('bat').length) { G.giant = 'wake'; ui('stitle2'); AU.jingle('quest'); note('<small>박쥐들이 동굴 속으로 달아났다</small>이제 거인을 살펴보러 가자'); save.soon(); }
  else if (G.giant === 'feast' && haveFeast() && !G.toldFeast) { G.toldFeast = true; AU.jingle('quest'); note('<small>먹을 것을 다 모았다</small>거인에게 가져가자'); }
}
const ro = (w) => { const b = (w.charCodeAt(w.length - 1) - 0xac00) % 28; return b === 0 || b === 8 ? '로' : '으로'; };
const GNAME = () => (['freed', 'feast', 'done'].includes(G.giant) ? '동굴 거인 바우' : '동굴 거인');
// the ranger's lines
const SAY_RANGER = {
  none: () => SAY_RANGER.rumor(),
  rumor: () => ({ lines: [`어머, 여기까지 왔구나! 난 이 골짜기를 지키는 산지기란다. 반가워, ${NM()}.`, '요즘 땅이 쿵쿵 울리는 거 느꼈니? 저 골짜기 안쪽 동굴엔 <b>백 년째 잠든 거인</b>이 있단다.',
    '그런데 요새 잠결에 끙끙 앓으며 발을 굴러 대서, 온 산이 흔들리고 바위가 굴러 내려와.',
    ...(G.power >= 2 ? ['동굴 앞엔 놀라 깬 <b>박쥐</b>들이 들끓어. 그 녀석들부터 쫓아 주겠니? 그래야 거인 곁에 다가갈 수 있어.']
      : ['동굴 앞엔 놀라 깬 <b>박쥐</b>들이 들끓는단다. 그 가는 지팡이로는 어림없겠구나.', '과수원 할머니 일을 거들고 <b>튼튼한 지팡이</b>를 얻어 오렴. 그때 다시 이야기하자.'])],
    then: () => setGiant(G.power >= 2 ? 'bats' : 'ranger') }),
  ranger: () => (G.power >= 2
    ? { lines: ['오, 참나무 지팡이로구나! 이제 해 볼 만하겠어.', '동굴 앞에 들끓는 <b>박쥐</b>들부터 쫓아 주겠니? 그래야 거인 곁에 다가갈 수 있어.'], then: () => setGiant('bats') }
    : { lines: ['튼튼한 지팡이를 얻으면 다시 오렴. 과수원 할머니께서 도와주실 거야.'] }),
  bats: () => ({ lines: [`박쥐가 아직 ${of('bat').length - beaten('bat')}마리 남았어. 날쌔게 내려와 할퀴니 조심하렴.`] }),
  wake: () => ({ lines: ['박쥐들이 사라졌구나! 이제 동굴로 가서 거인을 살펴보렴. 왜 앓는지 알아내야 해.',
    '혹시 거인이 성을 내면 잘 들으렴. <b>발을 들어 올리면 멀리 피했다가</b>, 쿵 구르고 <b>비틀거릴 때 다리를 치는 거야.</b>', '멀리 있으면 바위를 던질 거야. 땅에 <b>그림자</b>가 지면 얼른 비키렴.'] }),
  fight: () => ({ lines: ['거인이 깨어났어! 발을 들면 멀리, 비틀거리면 그때야!'] }),
  thorn: () => ({ lines: ['거인이 털썩 주저앉았다고? 무언가 할 말이 있는 것 같구나. 곁에 가서 말을 걸어 보렴.'] }),
  pull: () => ({ lines: ['가시라니! 그래서 그렇게 아파했구나. 얼른 뽑아 주렴.'] }),
  freed: () => ({ lines: ['가시를 뽑았다고? 장하구나! 거인이 너를 기다리는 것 같아.'] }),
  feast: () => ({ lines: ['백 년을 굶었다니 얼마나 배가 고플까. 당근은 호수 남쪽 당근밭에, 배는 과수원 북서쪽 배나무에 있단다.'] }),
};
const RANGER_IDLE = () => ({ lines: ['이제 밤마다 골짜기에서 콧노래가 들린단다. 다 네 덕이야.', '거인 바우에게 부탁하면 어깨에 태워 먼 곳까지 데려다줄 거야.'] });
// the giant's lines (once he has sat down)
const TRAVEL = () => [['과수원 할머니 오두막', HERO_AT], ['개울가 어부 할아버지 집', [FISHER_AT[0] + 2.4, FISHER_AT[1] + 0.8]], ['동쪽 당근밭', [FARMER_AT[0] + 2.4, FARMER_AT[1] + 0.8]], ['골짜기 산지기 야영지', [RANGER_AT[0] + 2.2, RANGER_AT[1] + 1.6]], ...(G.mine !== 'none' ? [MINE_TRIP] : [])];
const SAY_BIG = {
  thorn: () => ({ lines: ['으으으… 잠깐, 잠깐만… 그만 때리거라, 꼬마야.', '미안하다. 너를 다치게 하려던 게 아니었단다.',
    '백 년 잠에서 깨어 보니 <b>발뒤꿈치에 커다란 가시</b>가 박혀 있었어. 얼마나 아픈지 저절로 발을 구르게 되더구나.',
    '내 손가락은 너무 굵어서 뽑을 수가 없어… 네가 뽑아 주겠니? <small>오른발 곁에서 스페이스를 여러 번 눌러요</small>'],
    then: () => setGiant('pull') }),
  freed: () => ({ lines: ['아아… 시원하다! 이제야 살 것 같구나!', `내 이름은 <b>바우</b>란다. 고맙다, 작은 친구 ${NM()}.`,
    '백 년 전엔 이 골짜기에 거인이 여럿 살았지. 다들 먼 산 너머로 떠나고, 나만 남아 깊은 잠이 들었단다.',
    `그런데… 백 년을 굶었더니 배가 너무 고프구나. <b>당근 ${NEED_GCARROT}개</b>와 <b>배 ${NEED_GPEAR}개</b>만 가져다주겠니?`],
    then: () => { G.toldFeast = false; setGiant('feast'); } }),
  feast: () => (haveFeast()
    ? { lines: ['오오! 이 냄새! 고맙다, 고마워!', '(우적우적… 아삭… 꿀꺽!)', '답례로 동굴 깊은 곳에서 캔 <b>거인의 돌</b>로 네 지팡이 머리를 깎아 주마. <small>공격력 3 · 최대 마음 +1</small>',
      '그리고 먼 곳에 가고 싶으면 언제든 말하렴. 내 <b>어깨에 태워</b> 성큼성큼 데려다주마!'],
      then: () => { G.bag.carrot -= NEED_GCARROT; G.bag.pear -= NEED_GPEAR; G.power = Math.max(G.power, 3); G.bonusHp++; fitHp(); G.hp = G.maxHp; ui('hearts'); ui('qstaff'); setGiant('done', false); AU.jingle('win'); AU.sfx('giant_laugh', { vol: 0.9 }); note('<small>거인 바우의 선물</small>거인의 돌 지팡이 (공격력 3) · 최대 마음 +1', 4.6); } }
    : { lines: [`배가 고프구나… ${GQUEST.feast.prog()}`, '당근은 동쪽 당근밭에서 뽑고, 배는 과수원 북서쪽 배나무에서 따 오렴.'] }),
  done: () => (G.mine === 'none' ? SAY_MINE() : G.mine === 'cleared' ? SAY_MINE_DONE() : { lines: [`오, 작은 친구 ${NM()}로구나! 어디로 데려다줄까?`], choices: [...TRAVEL().map(([n]) => n), '괜찮아요'], sel: 0, pick: (i) => travel(i) }),
};
function travel(i) {
  const dest = i === -1 ? MINE_TRIP : TRAVEL()[i];
  if (!dest) { note('<small>거인 바우</small>언제든 말하렴!', 2.2); return; }
  G.busy = true; AU.sfx('giant_laugh', { vol: 0.8 });
  showSheet(`<h2>성큼, 성큼…</h2>${dest[2] || `거인 바우의 어깨에 올라 ${dest[0]}${ro(dest[0])} 가요`}`);
  let n = 0; const stomp = () => { if (n++ < 3) { AU.sfx('giant_stomp', { vol: 0.45, rate: 1.1 }); sound(0.5, true); setTimeout(stomp, 430); } }; setTimeout(stomp, 250);
  setTimeout(() => { window.__papercraft.place(dest[1][0], dest[1][1]); if (lazy) stream(true); hideSheet(); G.busy = false; note(`<small>바우가 손을 흔들며 돌아간다</small>${dest[0]}에 도착!`, 3); save.soon(); }, 1750);
}
// shake the page: the whole book jolts (the camera stays put, the scene moves)
const shake = (secs, amp) => { GS.shake = Math.max(GS.shake, secs); GS.amp = Math.max(GS.shake > 0 ? GS.amp : 0, amp); };
function tremor() {
  AU.sfx('rumble', { vol: 0.95 }); shake(1.7, 0.32); sound(0.7, true);
  if (G.giant === 'none') setTimeout(() => { setGiant('rumor', false); AU.jingle('quest'); note('<small>쿵… 쿠웅…</small>어디선가 땅이 울린다! 거울 호수 북쪽 골짜기 쪽인가?', 4.6); }, 900);
  else if (G.giant === 'rumor' || G.giant === 'ranger') setTimeout(() => note('<small>쿠웅…</small>또 땅이 울린다', 2.4), 700);
}
// a decal on the ground: the stomp's warning ring and its wave, a boulder's shadow
const decal = (geo, col, a) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: a, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.05; m.renderOrder = 3; m.visible = false; H.scene.add(m); return m; };
const warnRing = decal(new THREE.RingGeometry(0.95, 1, 72), '#8a3020', 0.4), waveRing = decal(new THREE.RingGeometry(0.8, 1, 72), '#5a3a22', 0.55);
const SHADOW_GEO = new THREE.CircleGeometry(1, 36);
const zeeMesh = (() => { let base = null; return () => { if (!base) { const [pts, paint] = K.zee(); base = makeCard(pts, { paint, paper: H.paper, thickness: 0.04, edgeWidth: 0.03, pxPerUnit: 60, folds: [], back: 'mirror', seed: 77 }); } return base.clone(); }; })();
const ease = (k) => k * k * (3 - 2 * k);
// the giant's pose, by his stage: asleep in the mouth; standing (angry); sitting with his legs out (thorn in, or out)
function applyGiantStage() {
  if (!rig) return;
  const asleep = ['none', 'rumor', 'ranger', 'bats', 'wake'].includes(G.giant), sit = !asleep && G.giant !== 'fight';
  rig.root.visible = !asleep; rig.root.scale.setScalar(1);
  if (sleepH) H.fold(sleepH, asleep, 0);
  GS.mode = asleep ? 'sleep' : sit ? 'sit' : 'idle'; GS.t = 0; GS.cool = 1.4; GS.hp = GIANT_MAX(); GS.pull = 0;
  rig.angry.visible = G.giant === 'fight'; rig.kind.visible = !rig.angry.visible;
  rig.thorn.visible = ['fight', 'thorn', 'pull'].includes(G.giant); rig.thorn.position.copy(rig.thorn0);
  clearGiantFx(); poseGiant(sit ? 1 : 0, 0);
}
function clearGiantFx() {
  for (const r of GS.rocks) { H.scene.remove(r.m); H.scene.remove(r.sh); } GS.rocks.length = 0;
  GS.ring = null; warnRing.visible = waveRing.visible = false; rig.rock.visible = false; for (const s of rig.stars) s.visible = false;
}
// sit: 0 standing, 1 sitting with legs out (the body drops so his hips rest on the floor)
function poseGiant(sit, t) {
  const b = rig.body, br = Math.sin(t * 1.4) * 0.06;
  b.position.y = -3.0 * sit + br; b.rotation.z = 0;
  rig.legL.rotation.z = -1.3 * sit; rig.legR.rotation.z = 1.3 * sit;
  rig.armL.rotation.z = -0.35 * sit + Math.sin(t * 1.1) * 0.04; rig.armR.rotation.z = 0.35 * sit - Math.sin(t * 1.1 + 1) * 0.04 + (rig.thorn.visible ? sit * (1.75 + Math.sin(t * 2.6) * 0.14) : 0); // the thorn still in: he waves that hand, ouch, ouch
  rig.head.rotation.z = Math.sin(t * 0.7) * 0.05 * (1 + sit);
}
function wakeGiant() {
  GS.mode = 'intro'; GS.t = 0; G.giant = 'fight'; GS.hp = GIANT_MAX(); ui('stitle2'); save.soon();
  AU.sfx('rumble', { vol: 1 }); shake(1.6, 0.4); AU.jingle('wake');
  H.fold(sleepH, false, 0.35); sound(0.9, false);
  note('<small>동굴 속에서 땅이 울린다…</small>거인이 깨어났다!', 4.4);
  rig.angry.visible = true; rig.kind.visible = false; rig.thorn.visible = true;
  closeShot('boss', bossShot({ x: GIANT_HOME[0], z: GIANT_HOME[1] }, 7, 30, 4.4, rig.root), 3.0);
}
function giantFalls() {
  GS.mode = 'kneel'; GS.t = 0; clearGiantFx();
  AU.sfx('giant_groan', { vol: 1 }); shake(0.9, 0.5); sound(0.9, true);
  const q = rig.root.position; burst(q.x, 1.0, q.z + 1, [C.stone, '#7c7262', C.cream], 40, 2);
  G.giant = 'thorn'; ui('stitle2'); AU.jingle('quest'); save.now();
  note('<small>거인이 털썩 주저앉았다</small>어딘가 아파 보인다… 말을 걸어 보자', 4.4);
}
// her staff against his shins: only while he reels does it tell
function strikeGiant(p) {
  if (G.giant !== 'fight' || !rig?.root.visible || GS.mode === 'intro') return 0;
  if (Math.hypot(p.x - GIANT_HOME[0], p.z - GIANT_HOME[1]) > 5.4) return 0;
  const q = rig.root.position;
  if (GS.mode === 'dizzy') {
    GS.hp -= POW(); GS.hurt = 0.3; ui('sprog2');
    burst(p.x + (q.x - p.x) * 0.4, 2.2, p.z + (q.z - p.z) * 0.4, [GC.trousers, GC.skin, C.cream], 12);
    AU.sfx('hit', { vol: 0.95, rate: 0.8 }); sound(0.3, false); if (Math.random() < 0.5) sfxAt('giant_groan', q, { vol: 0.6, rate: 1.25 });
    if (GS.hp <= 0) giantFalls();
  } else {
    AU.sfx('hit', { vol: 0.7, rate: 0.55 }); burst(p.x + (q.x - p.x) * 0.4, 1.6, p.z + (q.z - p.z) * 0.4, [C.stone, C.cream], 6, 0.7);
    if (G.t > GS.clangT) { GS.clangT = G.t + 5; note('<small>쿵!</small>단단한 다리에 지팡이가 튕겨 나왔다. 비틀거릴 때를 노리자', 2.6); }
  }
  return 1;
}
// Space by his right foot pulls at the thorn; the pull slips back if she stops
function giantAct() {
  if (G.giant !== 'pull') return false;
  const s = thornSpot(), p = hero(); if (!s || Math.hypot(s.x - p.x, s.z - p.z) > 4.8) return false;
  GS.pull = Math.min(1, GS.pull + 0.12); GS.tug = 0.22; ui('sprog2');
  AU.sfx('swing', { vol: 0.5, rate: 0.75 + GS.pull * 0.4 }); sound(0.1, true);
  if (Math.random() < 0.3) sfxAt('giant_groan', rig.root.position, { vol: 0.45, rate: 1.3 });
  if (GS.pull >= 1) pullOut();
  return true;
}
function pullOut() {
  const s = thornSpot(); rig.thorn.visible = false;
  const fly = rig.mk(giantThorn(), 720); rig.thorn.getWorldPosition(fly.position); fly.position.sub(H.scene.position); H.scene.add(fly);
  GS.rocks.push({ m: fly, sh: new THREE.Object3D(), t: 0, dur: 1.1, from: fly.position.clone(), to: new THREE.Vector3(s.x + 5, 0.2, s.z + 3), arc: 5, thorn: true });
  AU.sfx('thorn_pop', { vol: 1 }); burst(s.x, 1.2, s.z, ['#e9c34a', C.cream, '#d98a78'], 26, 1.4); shake(0.3, 0.2);
  setTimeout(() => AU.sfx('giant_laugh', { vol: 1 }), 500);
  G.giant = 'freed'; rig.angry.visible = false; rig.kind.visible = true; GS.waveT = 0; ui('stitle2'); save.now();
  note('<small>쑥!</small>가시가 빠졌다!', 2.4);
  setTimeout(() => { if (G.giant === 'freed' && !G.talk && !G.dead) startTalk(giantNpc); }, 1700);
}
function startStomp() { GS.mode = 'stomp'; GS.t = 0; }
function startThrow() { GS.mode = 'throw'; GS.t = 0; rig.rock.visible = true; }
function giantStep(t, dt, p, alive) {
  if (!rig) return;
  const gx = GIANT_HOME[0], gz = GIANT_HOME[1], d = Math.hypot(p.x - gx, p.z - gz), cam = H.camera.position;
  // the page shakes
  if (GS.shake > 0) { GS.shake = Math.max(0, GS.shake - dt); const k = GS.amp * Math.min(1, GS.shake * 2); H.scene.position.set((Math.random() - 0.5) * k, (Math.random() - 0.5) * k * 0.4, (Math.random() - 0.5) * k); }
    else if (H.scene.position.lengthSq()) H.scene.position.set(0, 0, 0);
  // her speed, for leading a throw
  if (GS.lp) { const k = 1 - Math.exp(-dt * 6); GS.vx += ((p.x - GS.lp[0]) / Math.max(dt, 1e-3) - GS.vx) * k; GS.vz += ((p.z - GS.lp[1]) / Math.max(dt, 1e-3) - GS.vz) * k; }
  GS.lp = [p.x, p.z];
  // the tremors of a sleeper with a thorn in his heel
  if (G.mode === 'play' && G.started && alive && GS.mode === 'sleep' && G.quest !== 'meet' && ['none', 'rumor', 'ranger'].includes(G.giant)) { GS.tremorT -= dt; if (GS.tremorT <= 0 && d > 40) { GS.tremorT = 80 + Math.random() * 40; tremor(); } }
  rig.root.rotation.y = Math.atan2(cam.x - rig.root.position.x, cam.z - rig.root.position.z);
  // near the standing giant the camera steps back and up, so all of him fits on the page
  { const want = rig.root.visible && d < 30 && G.mode === 'play' ? 1 : 0; GS.camK = (GS.camK || 0) + (want - (GS.camK || 0)) * (1 - Math.exp(-dt * 1.6));
    const P0 = { low: 27, mid: 34, high: 44 }[S.height] ?? 34, D0 = { near: 34, mid: 40, far: 47 }[S.dist] ?? 40;
    if (GS.camK > 0.002 || GS.camSet) { H.view.dist = D0 + 18 * GS.camK; H.view.tpitch = P0 + 10 * GS.camK; GS.camSet = GS.camK > 0.002; } }
  GS.t += dt;
  // asleep: snores and paper Zs out of the cave mouth; she comes close once the bats are gone, and he wakes
  if (GS.mode === 'sleep') {
    if (d < 46) { GS.zT -= dt; if (GS.zT <= 0) { GS.zT = 1.5; const m = zeeMesh(); m.position.set(gx + 0.6, 3.8, gz - 4.2); H.scene.add(m); GS.zees.push({ m, t: 0, x: gx + 0.6 }); } }
    if (d < 34) { GS.snoreT -= dt; if (GS.snoreT <= 0) { GS.snoreT = 4.4; sfxAt('giant_snore', { x: gx, z: gz - 4 }, { vol: 0.85 }); } }
    if (G.giant === 'wake' && alive && d < 12.5) wakeGiant();
  }
  for (let i = GS.zees.length - 1; i >= 0; i--) {
    const z = GS.zees[i]; z.t += dt; const u = z.t / 2.8;
    z.m.position.set(z.x + Math.sin(z.t * 2) * 0.4 + z.t * 0.5, 3.8 + z.t * 1.2, gz - 4.2); z.m.scale.setScalar(0.6 + u * 0.9 * (u > 0.8 ? (1 - u) * 5 : 1));
    z.m.rotation.set(0, Math.atan2(cam.x - z.m.position.x, cam.z - z.m.position.z), Math.sin(z.t * 3) * 0.2);
    if (u >= 1 || GS.mode !== 'sleep') { H.scene.remove(z.m); GS.zees.splice(i, 1); }
  }
  if (GS.mode === 'sleep') return;
  // waking: he rises out of the cave like a page turning up, then roars
  if (GS.mode === 'intro') {
    const k = Math.max(0, GS.t - 0.6) / 0.9, s = k <= 0 ? 0.001 : k < 0.6 ? (k / 0.6) * 1.08 : k < 1 ? 1.08 - 0.08 * Math.sin((k - 0.6) / 0.4 * Math.PI / 2) : 1;
    rig.root.visible = GS.t > 0.6; rig.root.scale.setScalar(Math.max(0.001, s)); poseGiant(0, t);
    if (GS.t > 1.5 && !GS.roared) { GS.roared = true; sfxAt('giant_roar', rig.root.position, { vol: 1 }); shake(1.0, 0.45); burst(gx, 0.6, gz + 1.5, [C.stone, '#7c7262', C.cream], 30, 1.8); rig.armL.rotation.z = -1.2; rig.armR.rotation.z = 1.2; }
    if (GS.t > 1.5 && GS.t < 2.5) { rig.armL.rotation.z = -1.2 - Math.sin(GS.t * 20) * 0.1; rig.armR.rotation.z = 1.2 + Math.sin(GS.t * 20) * 0.1; }
    if (GS.t > 2.7) { GS.mode = 'idle'; GS.t = 0; GS.cool = 1.2; GS.roared = false; }
    return;
  }
  // sitting: breathing, nodding; once he is a friend, now and then a wave
  if (GS.mode === 'kneel') { const k = Math.min(1, GS.t / 0.9); poseGiant(ease(k), t); if (k >= 1) GS.mode = 'sit'; }
  if (GS.mode === 'sit') {
    poseGiant(1, t);
    if (G.giant === 'pull') { if (!G.talk) GS.pull = Math.max(0, GS.pull - dt * 0.1); GS.tug = Math.max(0, GS.tug - dt); rig.thorn.position.copy(rig.thorn0); rig.thorn.position.x += GS.pull * 0.5; rig.thorn.position.y += GS.pull * 0.9; rig.thorn.rotation.z = -0.55 + Math.sin(GS.tug * 60) * 0.12 * (GS.tug > 0 ? 1 : 0); rig.head.rotation.z += GS.tug > 0 ? 0.08 : 0; }
    if (['freed', 'feast', 'done'].includes(G.giant)) { GS.waveT -= dt; if (GS.waveT < 0) { const k = -GS.waveT; rig.armR.rotation.z = 0.35 + Math.sin(Math.min(1, k / 0.4) * Math.PI / 2) * 2.2 + Math.sin(k * 9) * 0.25 * (k < 2.2 ? 1 : 0); if (k > 2.6) GS.waveT = 6 + Math.random() * 5; } }
  }
  if (G.giant !== 'fight') { stepRocks(dt, p, alive); return; }
  // the fight
  const footX = gx + 1.5, footZ = gz + 0.8;
  if (GS.hurt > 0) GS.hurt -= dt;
  if (GS.mode === 'idle') {
    poseGiant(0, t); rig.body.rotation.z = GS.hurt > 0 ? 0.06 : 0;
    GS.cool -= dt;
    if (GS.cool <= 0 && alive && G.armed && d < 34) { if (d < R_STOMP) startStomp(); else startThrow(); }
  } else if (GS.mode === 'stomp') {
    const TEL = 1.3 / DF().speed, k = Math.min(1, GS.t / TEL), e = ease(k);
    poseGiant(0, t); rig.legR.rotation.z = 0.95 * e; rig.body.rotation.z = -0.08 * e; rig.armL.rotation.z = -0.6 * e; rig.armR.rotation.z = 0.6 * e; rig.body.position.y = 0.25 * e;
    warnRing.visible = true; warnRing.position.set(footX, 0.05, footZ); warnRing.scale.setScalar(R_STOMP); warnRing.material.opacity = 0.2 + 0.25 * (0.5 + 0.5 * Math.sin(GS.t * 14));
    if (k >= 1) {
      warnRing.visible = false; GS.ring = { x: footX, z: footZ, r: 1.2, hit: false };
      sfxAt('giant_stomp', { x: footX, z: footZ }, { vol: 1 }); shake(0.6, 0.6); sound(0.9, false);
      burst(footX, 0.4, footZ, [C.stone, '#7c7262', C.cream], 26, 1.6);
      GS.mode = 'dizzy'; GS.t = 0;
    }
  } else if (GS.mode === 'dizzy') {
    const DUR = 2.5 * DF().cool, k = GS.t / DUR;
    poseGiant(0, t); rig.body.position.y = -0.3 * Math.max(0, 1 - GS.t * 3) + Math.sin(GS.t * 6) * 0.05; rig.legR.rotation.z = 0;
    rig.body.rotation.z = Math.sin(GS.t * 3.2) * 0.07 + (GS.hurt > 0 ? 0.08 : 0); rig.head.rotation.z = Math.sin(GS.t * 4) * 0.18;
    rig.armL.rotation.z = -0.25 + Math.sin(GS.t * 3) * 0.15; rig.armR.rotation.z = 0.25 - Math.sin(GS.t * 3) * 0.15;
    rig.stars.forEach((s, i) => { const a = GS.t * 4 + i * 2.09; s.visible = true; s.position.set(Math.cos(a) * 1.7, 3.9 + Math.sin(a * 2) * 0.1, Math.sin(a) * 1.1); });
    if (k >= 1) { for (const s of rig.stars) s.visible = false; GS.mode = 'idle'; GS.cool = 0.9 * DF().cool; }
  } else if (GS.mode === 'throw') {
    const WIND = 1.0 / DF().speed;
    poseGiant(0, t);
    if (GS.t < WIND) { const e = ease(GS.t / WIND); rig.armR.rotation.z = -0.4 + 3.0 * e; rig.body.rotation.z = 0.06 * e; }
    else if (!GS.thrown) {
      GS.thrown = true; rig.rock.visible = false;
      const from = new THREE.Vector3(); rig.rock.getWorldPosition(from); from.sub(H.scene.position);
      let tx = p.x + GS.vx * 0.7, tz = p.z + GS.vz * 0.7; const td = Math.hypot(tx - gx, tz - gz); if (td > 30) { tx = gx + (tx - gx) * 30 / td; tz = gz + (tz - gz) * 30 / td; }
      const m = rig.mk(ROCK(), 730 + (GS.throws % 4)); m.scale.setScalar(0.45); m.position.copy(from); H.scene.add(m);
      const sh = new THREE.Mesh(SHADOW_GEO, new THREE.MeshBasicMaterial({ color: '#3b2717', transparent: true, opacity: 0.0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      sh.rotation.x = -Math.PI / 2; sh.position.set(tx, 0.05, tz); sh.renderOrder = 3; H.scene.add(sh);
      GS.rocks.push({ m, sh, t: 0, dur: 1.3 / DF().speed, from, to: new THREE.Vector3(tx, 0.6, tz), arc: 9 });
      GS.throws++; sfxAt('lunge', rig.root.position, { vol: 0.8, rate: 0.6 });
    } else { const k = Math.min(1, (GS.t - WIND) / 0.25); rig.armR.rotation.z = 2.6 - 3.2 * ease(k); if (GS.t > WIND + 0.5) { GS.mode = 'idle'; GS.thrown = false; GS.cool = 1.2 * DF().cool; } }
  }
  // the stomp's wave runs out over the floor: it catches her if she is on its rim
  if (GS.ring) {
    const r = GS.ring; r.r += dt * 14; waveRing.visible = true; waveRing.position.set(r.x, 0.05, r.z); waveRing.scale.setScalar(r.r); waveRing.material.opacity = 0.55 * Math.max(0, 1 - r.r / (R_STOMP + 1));
    const dr = Math.hypot(p.x - r.x, p.z - r.z);
    if (!r.hit && alive && Math.abs(dr - r.r) < 1.1) { r.hit = true; hurtHero({ B: { dmg: 2 } }); }
    if (r.r > R_STOMP + 0.6) { GS.ring = null; waveRing.visible = false; }
  }
  stepRocks(dt, p, alive);
}
// boulders (and the pulled thorn) on their arcs; a boulder's shadow darkens and grows where it will land
function stepRocks(dt, p, alive) {
  for (let i = GS.rocks.length - 1; i >= 0; i--) {
    const r = GS.rocks[i]; r.t += dt; const u = Math.min(1, r.t / r.dur);
    r.m.position.lerpVectors(r.from, r.to, u); r.m.position.y += Math.sin(u * Math.PI) * r.arc; r.m.rotation.set(0, r.t * 2, r.t * (r.thorn ? 9 : 4));
    if (!r.thorn) { r.sh.material.opacity = 0.15 + 0.4 * u; r.sh.scale.setScalar(0.6 + 1.6 * u); }
    if (u < 1) continue;
    H.scene.remove(r.m); H.scene.remove(r.sh); GS.rocks.splice(i, 1);
    if (r.thorn) continue;
    burst(r.to.x, 0.6, r.to.z, [C.stone, shade(C.stone, -0.2), C.cream], 18, 1.3); sfxAt('rock_crash', r.to, { vol: 1 }); shake(0.3, 0.25);
    if (alive && Math.hypot(p.x - r.to.x, p.z - r.to.z) < 2.1) hurtHero({ B: { dmg: 1 } });
  }
}
// she falls: the giant settles, his boulders vanish, he gets his strength back
function resetGiantFight() { if (G.giant !== 'fight') return; clearGiantFx(); GS.mode = 'idle'; GS.cool = 2; GS.hp = GIANT_MAX(); GS.thrown = false; poseGiant(0, 0); }

// ---- the legends (a fourth and fifth line beside the others). Bau's crystal mine: once he is a friend he tells of the
// mine under his cave, gives her a lantern and lets her down the shaft: a dark maze of stone spiders and bats, three
// chests in its far dead ends, the spider chief in the deep hall on its hoard. The marsh and the snow: a cackle in the
// marsh's fog; the witch who sets the silver foxes on travellers, beaten, tells why (frost from the plateau is killing
// her marsh); the ice spirit by the frozen pond, beaten, tells why it rages (the stone spiders stole its winter heart).
const TALE_ORDER = ['none', 'witch', 'witchFight', 'witchTalk', 'spirit', 'spiritFight', 'spiritTalk', 'heart', 'done'];
const taleAt = (s) => TALE_ORDER.indexOf(G.tale) >= TALE_ORDER.indexOf(s);
Object.assign(G, { mine: 'none', tale: 'none', lantern: false, charm: false, heart: false, light: 1, chests: [0, 0, 0, 0] });
const inMine = (p = hero()) => REGION(p.x, p.z) === 'mine';
const spiderKing = () => of('spiderking')[0];
const hoardSpot = () => ({ x: MINE_HOARD[0], z: MINE_HOARD[1] + 1.6 });
const chestTo = () => nearAt(mineChests.filter((c) => !G.chests[c.k] && (!c.hoard || spiderKing()?.dead)).map((c) => ({ x: c.x, z: c.z + 1.2 })));
const MQUEST = {
  none: { title: '', prog: () => '', to: () => null },
  open: { title: '수정 광산의 돌거미 대장 물리치기', prog: () => `보물 상자 ${G.chests.filter(Boolean).length}/4 · 돌거미 ${beaten('spider')}/${of('spider').length}`,
    to: () => (inMine() ? (spiderKing()?.dead ? chestTo() : posOf(spiderKing())) : giantSpot()) },
  cleared: { title: '바우에게 알리기', prog: () => (G.chests[3] ? '사다리를 타고 올라가 바우에게' : '대장의 보물 더미를 열어 보자'),
    to: () => (inMine() ? (G.chests[3] ? { x: MINE_LADDER[0], z: MINE_LADDER[1] + 1 } : hoardSpot()) : giantSpot()) },
  done: { title: '', prog: () => '', to: () => null },
};
const witchSpot = () => ({ x: witchNpc.x, z: witchNpc.z });
const spiritSpot = () => ({ x: SPIRIT.x, z: SPIRIT.z + 1.2 });
const WITCH_MAX = () => Math.ceil(16 * DF().beastHp), SPIRIT_MAX = () => Math.ceil(18 * DF().beastHp);
const TQUEST = {
  none: { title: '', prog: () => '', to: () => null },
  witch: { title: '안개 속 웃음소리 쫓기', prog: () => '안개 늪 · 서쪽 길이 끝나는 곳', to: witchSpot },
  witchFight: { title: '안개 늪 마녀 혼내 주기', prog: () => `마녀 기운 ${Math.max(0, WS.hp)}/${WITCH_MAX()} · 초록 그림자를 피해요`, to: witchSpot },
  witchTalk: { title: '마녀의 이야기 듣기', prog: () => '주저앉은 마녀에게 말을 걸어요', to: witchSpot },
  spirit: { title: '눈꽃 고원의 얼음 정령 달래기', prog: () => '북쪽 눈길 · 얼어붙은 연못가', to: spiritSpot },
  spiritFight: { title: '성난 얼음 정령 진정시키기', prog: () => (SS.bare > 0 ? `지금이에요! 정령 기운 ${Math.max(0, SS.hp)}/${SPIRIT_MAX()}` : `둘레의 얼음 조각부터 · 정령 기운 ${Math.max(0, SS.hp)}/${SPIRIT_MAX()}`), to: spiritSpot },
  spiritTalk: { title: '얼음 정령에게 말 걸기', prog: () => '정령이 잠잠해졌다', to: spiritSpot },
  heart: { title: '도둑맞은 겨울 심장 찾기', prog: () => (G.heart ? '겨울 심장을 찾았다! 얼음 정령에게' : G.mine !== 'none' ? '수정 광산 깊은 방 · 돌거미 대장의 보물 더미' : '동쪽 끝 거인의 동굴 깊은 곳'),
    to: () => (G.heart ? spiritSpot() : inMine() ? hoardSpot() : G.giant === 'done' ? giantSpot() : rangerSpot()) },
  done: { title: '', prog: () => '', to: () => null },
};
const mineLive = () => G.mine === 'open' || G.mine === 'cleared', taleLive = () => G.tale !== 'none' && G.tale !== 'done';
function setMine(id, announce = true) {
  G.mine = id; ui('stitle3'); save.soon();
  if (announce && MQUEST[id].title) { note(`<small>수정 광산</small>${MQUEST[id].title}`); AU.jingle('quest'); }
}
function setTale(id, announce = true) {
  G.tale = id; ui('stitle4'); save.soon();
  if (announce && TQUEST[id].title) { note(`<small>늪과 고원의 전설</small>${TQUEST[id].title}`); AU.jingle('quest'); }
}
function checkMine() {
  if (G.mine === 'open' && spiderKing()?.dead) { G.mine = 'cleared'; ui('stitle3'); AU.jingle('quest'); note('<small>돌거미 대장이 쓰러졌다!</small>깊은 방의 보물 더미를 열어 보자', 4.2); save.now(); }
}
// Bau's lines once he is a friend: the mine's tale and the lantern; the reward for the spider chief; the rides
const MINE_TRIP = ['바우의 수정 광산', [MINE_DOOR[0], MINE_DOOR[1]], '바우가 동굴 깊은 곳까지 데려다주고, 밧줄 사다리로 광산에 내려가요'];
const SAY_MINE = () => ({ lines: [`오, 작은 친구 ${NM()}로구나! 마침 잘 왔다. 들려줄 이야기가 있단다.`,
  '내 동굴 깊은 곳엔 <b>수정 광산</b>이 있어. 백 년 전 거인들이 반짝이는 수정을 캐던 굴이지.',
  '그런데 내가 잠든 사이 땅속의 <b>돌거미</b>들이 굴을 몽땅 차지해 버렸지 뭐냐. 박쥐들도 그 녀석들 등쌀에 밖으로 쫓겨난 게야.',
  '<b>돌거미 대장</b>은 굴 맨 안쪽 큰 방에서 무언가 <b>차갑게 빛나는 보물</b>을 지키고 있단다. 굴은 미로처럼 얽혀 있고, 막다른 곳마다 옛 거인들이 숨겨 둔 <b>보물 상자</b>가 있지.',
  '굴속은 몹시 어두우니 이 <b>등불</b>을 가져가렴. 내 손톱만 한 등불이지만 네겐 꼭 맞을 게다. <small>등불을 얻었어요</small>',
  '내 손은 굴에 들어가지도 않는구나… 네가 가 주겠니? 입구까지는 내가 데려다주마.'],
  choices: ['지금 데려가 줘요', '나중에 갈게요'], sel: 0,
  pick: (i) => { G.lantern = true; setMine('open'); ui('qstaff'); if (i === 0) setTimeout(() => travel(-1), 300); } });
const SAY_MINE_DONE = () => ({ lines: ['돌거미 대장을 물리쳤다고? 허허허, 장하구나, 정말 장해!', '이제 광산에서 다시 수정 캐는 소리가 나겠구나. 박쥐들도 제집으로 돌아갈 테고.',
  ...(G.heart ? ['그 차가운 푸른 수정은… 대장이 지키던 보물이로구나. 그건 이 골짜기 물건이 아닌 것 같다. 눈꽃 고원의 냄새가 나는구나.'] : []),
  '답례로 광산 가장 깊은 곳의 수정으로 네 지팡이 머리를 새로 깎아 주마. <small>수정 지팡이 · 공격력 4</small>'],
  then: () => { G.power = Math.max(G.power, 4); G.hp = G.maxHp; ui('hearts'); ui('qstaff'); setMine('done', false); AU.jingle('win'); AU.sfx('giant_laugh', { vol: 0.9 }); setTimeout(() => AU.sfx('crystal_chime', { vol: 0.9 }), 400); note('<small>거인 바우의 선물</small>수정 지팡이 (공격력 4)', 4.6); } });
// the mine: chests, the ladder out
const CHEST_GIFT = [
  { name: '마음 수정 · 최대 마음 +1', give: () => { G.bonusHp++; fitHp(); G.hp = G.maxHp; ui('hearts'); } },
  { name: '산딸기 꾸러미 · 산딸기 +6', give: () => { G.bag.berry += 6; ui('n-berry'); } },
  { name: '빛 수정 · 등불이 한결 밝아졌다', give: () => { G.light = 1.5; } },
  { name: '겨울 심장 · 손이 시릴 만큼 차가운 푸른 수정', give: () => { G.heart = true; if (G.tale === 'heart') setTimeout(() => note('<small>겨울 심장을 찾았다</small>얼음 정령에게 가져가자', 4), 4200); } },
];
function showChest(c, open, pop = true) { c.shut.group.visible = !open; c.open.group.visible = open; c.popT = open && pop ? 0 : 1; }
function openChest(c) {
  if (c.hoard && !spiderKing()?.dead) { note('<small>보물 더미</small>돌거미 대장이 지키고 있다!', 2.4); return; }
  G.chests[c.k] = 1; showChest(c, true);
  AU.sfx('chest_open', { vol: 0.9 }); setTimeout(() => AU.sfx('crystal_chime', { vol: 0.8 }), 350); sound(0.4, true);
  burst(c.x, 1.6, c.z, ['#ffe08a', '#b9a6d6', C.cream], 26, 1.2);
  CHEST_GIFT[c.k].give(); note(`<small>${c.hoard ? '돌거미 대장의 보물' : '보물 상자를 열었다'}</small>${CHEST_GIFT[c.k].name}`, 4); AU.jingle('quest');
  ui(); save.now();
}
function climbOut() {
  G.busy = true; showSheet('<h2>영차, 영차…</h2>밧줄 사다리를 타고 바우의 동굴로 올라가요');
  AU.sfx('swing', { vol: 0.5, rate: 0.7 });
  setTimeout(() => { window.__papercraft.place(GIANT_HOME[0] + 4.5, GIANT_HOME[1] + 6.8); if (lazy) stream(true); hideSheet(); G.busy = false; note('<small>바우의 동굴</small>밝은 데로 나왔다!', 2.4); save.soon(); }, 1400);
}
function mineAct() {
  if (!inMine()) return false;
  const p = hero();
  for (const c of mineChests) if (!G.chests[c.k] && Math.hypot(c.x - p.x, c.z - p.z) < 2.9) { openChest(c); return true; }
  if (Math.hypot(MINE_LADDER[0] - p.x, MINE_LADDER[1] - p.z) < 3.4) { climbOut(); return true; }
  return false;
}
// the cave's light: the day fades to the mine's dark while she is in it; her lantern goes with her
const CAVE_BG = new THREE.Color('#141018'), MS = { k: 0, lastK: 0, lit: false, bg0: null, kingT: 0 };
function mineStep(t, dt, p, alive) {
  const want = inMine(p) ? 1 : 0;
  MS.k += (want - MS.k) * (1 - Math.exp(-dt * 3.5)); if (Math.abs(want - MS.k) < 0.004) MS.k = want;
  if (MS.k !== MS.lastK) {
    H.mixMood('day', 'cave', MS.k); MS.lastK = MS.k;
    if (!MS.lit && H.lampLights.length >= 3) { MS.lit = true; H.lampLights[1].color.set('#ffe2a8'); H.lampLights[2].color.set('#b48cff'); }
    if (H.scene.background?.isColor) { MS.bg0 ??= H.scene.background.clone(); H.scene.background.copy(MS.bg0).lerp(CAVE_BG, MS.k); }
    document.body.toggleAttribute('data-cave', MS.k > 0.5);
  }
  const L = H.lampLights[0];
  if (L && MS.k > 0) { const a = heading(); L.position.set(p.x + Math.sin(a) * 0.5 - 0.4, 2.7, p.z + Math.cos(a) * 0.5 + 0.6); L.distance = 15 * G.light * (G.ffjar ? 1.2 : 1); L.intensity = MS.k * 9 * G.light * (G.ffjar ? 1.2 : 1) * (0.95 + Math.sin(t * 11) * 0.03 + Math.sin(t * 6.7) * 0.02); }
  if (lanternRig) lanternRig.visible = G.lantern && MS.k > 0.02;
  for (const c of mineChests) if (c.popT < 1) { c.popT = Math.min(1, c.popT + dt / 0.5); const k = c.popT, s = k < 0.6 ? (k / 0.6) * 1.12 : 1.12 - 0.12 * Math.sin((k - 0.6) / 0.4 * Math.PI / 2); c.open.group.scale.setScalar(Math.max(0.001, s)); }
  // the chief wakes when she steps into its hall
  const king = spiderKing();
  if (king && king.dormant && !king.dead && G.mine === 'open' && alive && p.x > MINE.x0 + MINE_HALL.i0 * MINE.cs && p.x < MINE.x0 + (MINE_HALL.i1 + 1) * MINE.cs && p.z < MINE.z0 + (MINE_HALL.j1 + 1) * MINE.cs - 0.8) {
    wake(king, 'spider_hiss', 0.6); note('<small>쉬이이익…</small>돌거미 대장이 깨어났다!', 4);
  }
}
// ---- the marsh witch: she casts bottles of green brew on an arc (a green shadow marks where each lands, a poison
// puddle stays a while); struck twice she blinks away in a puff; at half her strength she whistles up two silver foxes
const WS = { mode: 'hidden', t: 0, hp: 0, cool: 2, hits: 0, half: false, hurt: 0, flip: 1, bottles: [], puddles: [], tilt: 0, bob: 0 };
const PUDDLE_GEO = new THREE.CircleGeometry(1, 40);
const puddlePool = Array.from({ length: 8 }, () => decal(PUDDLE_GEO, '#5fae3e', 0.5)), bottleShadows = Array.from({ length: 6 }, () => decal(SHADOW_GEO, '#2f5a22', 0.3));
const fxPool = (make) => { let base = null; return () => { base ??= make(); return base.clone(); }; };
const bottleMesh = fxPool(() => fxCard(K.bottle(), 851, '#8fe06a', 1.8));
const witchAt = () => witchH.group.position;
function witchAppear() {
  WS.mode = 'intro'; WS.t = 0; WS.hp = WITCH_MAX(); WS.hits = 0; WS.half = false; WS.cool = 1.6;
  G.tale = 'witchFight'; ui('stitle4'); save.soon();
  H.fold(witchH, true, 0.3); AU.jingle('wake'); setTimeout(() => sfxAt('witch_cackle', witchAt(), { vol: 1 }), 300);
  setTimeout(() => { const q = witchAt(); burst(q.x, 2, q.z, ['#5d6b4a', '#8fe06a', C.cream], 30, 1.6); AU.sfx('poof', { vol: 0.8 }); }, 350);
  note('<small>낄낄낄… 누가 내 늪에 발을 들였느냐!</small>안개 늪 마녀가 나타났다!', 4.4);
  closeShot('boss', bossShot(witchAt(), 3.4, 15, 3.6, witchH.group), 2.4);
}
function clearWitchFx() {
  for (const b of WS.bottles) { H.scene.remove(b.m); b.sh.visible = false; } WS.bottles.length = 0;
  for (const pd of WS.puddles) pd.m.visible = false; WS.puddles.length = 0;
}
function throwBottle(tx, tz) {
  const q = witchAt(), m = bottleMesh(), from = new THREE.Vector3(q.x + WS.flip * 1.1, 2.6, q.z); m.position.copy(from); m.scale.setScalar(1.4); H.scene.add(m);
  const sh = bottleShadows.find((s) => !s.visible) || bottleShadows[0]; sh.visible = true; sh.position.set(tx, 0.05, tz); sh.scale.setScalar(0.3);
  WS.bottles.push({ m, sh, t: 0, dur: 1.15 / DF().speed, from, to: new THREE.Vector3(tx, 0.4, tz), arc: 5.5 });
}
function witchBlink() {
  const q = witchAt(); AU.sfx('poof', { vol: 0.9 }); burst(q.x, 1.8, q.z, ['#7a5a8a', '#5d6b4a', C.cream], 26, 1.4);
  H.fold(witchH, false, 0); WS.mode = 'blinkOut'; WS.t = 0;
}
function witchFalls() {
  WS.mode = 'down'; WS.t = 0; clearWitchFx();
  for (const b of familiars) if (!b.dead && !b.dormant) { b.dormant = true; H.fold(b.h, false, 0.2); const q = b.h.group.position; burst(q.x, 1.2, q.z, b.B.colors, 14); }
  const q = witchAt(); burst(q.x, 1.6, q.z, ['#5d6b4a', '#7a5a8a', '#8fe06a', C.cream], 40, 2);
  sfxAt('witch_hurt', q, { vol: 1, rate: 0.85 }); witchNpc.x = q.x; witchNpc.z = q.z;
  G.tale = 'witchTalk'; ui('stitle4'); AU.jingle('quest'); save.now();
  note('<small>마녀가 털썩 주저앉았다</small>"항복, 항복이다!" 말을 걸어 보자', 4.4);
  setTimeout(() => { if (G.tale === 'witchTalk' && !G.talk && !G.dead) startTalk(witchNpc); }, 1600);
}
function witchHome() {
  const y = witchAt().y; WS.mode = 'home'; witchH.group.position.set(WITCH.x, y, WITCH.z); witchNpc.x = WITCH.x; witchNpc.z = WITCH.z;
}
function strikeWitch(p) {
  if (G.tale !== 'witchFight' || !['idle', 'cast'].includes(WS.mode)) return 0;
  const q = witchAt(); if (Math.hypot(p.x - q.x, p.z - q.z) > 3.8) return 0;
  WS.hp -= POW(); WS.hurt = 0.3; WS.hits++; ui('sprog4'); save.soon();
  burst(q.x, 2, q.z, ['#5d6b4a', '#7a5a8a', C.cream], 12); AU.sfx('hit', { vol: 0.9 }); sfxAt('witch_hurt', q, { vol: 0.8 });
  if (WS.hp <= 0) { witchFalls(); return 1; }
  if (!WS.half && WS.hp <= WITCH_MAX() / 2) {
    WS.half = true; for (const b of familiars) if (!b.dead) wake(b, 'fox_alert', 0.85);
    note('<small>삐이익! 마녀가 휘파람을 분다</small>은여우들이 달려온다!', 3.4);
  }
  if (WS.hits % 2 === 0) setTimeout(() => { if (G.tale === 'witchFight' && WS.mode !== 'down') witchBlink(); }, 220);
  return 1;
}
function witchStep(t, dt, p, alive) {
  if (!witchH) return;
  const q = witchAt(), cam = H.camera.position, d = Math.hypot(p.x - q.x, p.z - q.z);
  if (G.tale === 'none' && G.mode === 'play' && G.started && alive && G.region === 'marsh' && G.power >= 2 && G.quest !== 'meet') {
    setTale('witch', false); AU.jingle('quest'); setTimeout(() => sfxAt('witch_cackle', witchAt(), { vol: 0.7 }), 400);
    note('<small>낄낄낄… 안개 속에서 웃음소리가 들린다</small>서쪽 길이 끝나는 늪 깊은 곳에 누가 사는 걸까?', 4.8);
  }
  if (G.tale === 'witch' && alive && WS.mode === 'hidden' && d < 13) witchAppear();
  // she turns to face her, stands a little hunched, bobs; the brew bubbles
  const want = p.x >= q.x ? 1 : -1; WS.flip += (want - WS.flip) * (1 - Math.exp(-dt * 9)); if (Math.abs(WS.flip) < 0.3) WS.flip = 0.3 * Math.sign(want);
  witchH.pivot.scale.x = WS.flip; WS.bob += dt * 2.2;
  if (potH) { potH.pivot.scale.y = 1 + Math.sin(t * 5) * 0.015; if (G.region === 'marsh' && Math.random() < dt * 0.25 && Math.hypot(p.x - WITCH_POT[0], p.z - WITCH_POT[1]) < 18) sfxAt('cauldron', { x: WITCH_POT[0], z: WITCH_POT[1] }, { vol: 0.35 }); }
  WS.t += dt; if (WS.hurt > 0) WS.hurt -= dt;
  let tilt = Math.sin(WS.bob) * 0.03 + (WS.hurt > 0 ? -0.18 * WS.flip : 0);
  if (G.tale === 'witchFight') {
    if (WS.mode === 'intro') { if (WS.t > 1.2) { WS.mode = 'idle'; WS.t = 0; } }
    else if (WS.mode === 'idle') { WS.cool -= dt; if (WS.cool <= 0 && alive && G.armed && d < 26) { WS.mode = 'cast'; WS.t = 0; } }
    else if (WS.mode === 'cast') {
      const WIND = 0.75 / DF().speed; tilt += -0.22 * WS.flip * Math.min(1, WS.t / WIND);
      if (WS.t >= WIND) {
        const lx = p.x + GS.vx * 0.6, lz = p.z + GS.vz * 0.6, n = WS.hp <= WITCH_MAX() / 2 ? 3 : 1, a = Math.atan2(lx - q.x, lz - q.z);
        throwBottle(lx, lz); if (n > 1) for (const s of [-1, 1]) throwBottle(lx + Math.cos(a) * 2.8 * s, lz - Math.sin(a) * 2.8 * s);
        sfxAt('witch_cackle', q, { vol: 0.55, rate: 1.15 }); WS.mode = 'idle'; WS.cool = (WS.half ? 1.5 : 2.1) * DF().cool;
      }
    } else if (WS.mode === 'blinkOut') {
      if (WS.t > 0.4) {
        const spots = WITCH_SPOTS.filter(([x, z]) => Math.hypot(x - p.x, z - p.z) > 6 && Math.hypot(x - q.x, z - q.z) > 3), [nx, nz] = spots[Math.floor(Math.random() * spots.length)] || WITCH_SPOTS[0];
        q.x = nx; q.z = nz; H.fold(witchH, true, 0); AU.sfx('poof', { vol: 0.7, rate: 1.2 }); burst(nx, 1.8, nz, ['#7a5a8a', '#5d6b4a', C.cream], 20, 1.2);
        WS.mode = 'blinkIn'; WS.t = 0;
      }
    } else if (WS.mode === 'blinkIn') { if (WS.t > 0.45) { WS.mode = 'idle'; WS.cool = 0.7 * DF().cool; sfxAt('witch_cackle', q, { vol: 0.6, rate: 1.25 }); } }
  } else if (WS.mode === 'down') tilt = 0.08 * Math.sin(t * 3);
  else if (WS.mode === 'home') tilt += Math.sin(t * 1.3) * 0.04;
  WS.tilt += (tilt - WS.tilt) * (1 - Math.exp(-dt * 12));
  witchH.group.rotation.set(0, Math.atan2(cam.x - q.x, cam.z - q.z), WS.tilt);
  // the bottles fly; their shadows darken and grow; each leaves a puddle that bites while she stands in it
  for (let i = WS.bottles.length - 1; i >= 0; i--) {
    const b = WS.bottles[i]; b.t += dt; const u = Math.min(1, b.t / b.dur);
    b.m.position.lerpVectors(b.from, b.to, u); b.m.position.y += Math.sin(u * Math.PI) * b.arc; b.m.rotation.set(0, Math.atan2(cam.x - b.m.position.x, cam.z - b.m.position.z), b.t * 9);
    b.sh.material.opacity = 0.12 + 0.4 * u; b.sh.scale.setScalar(0.4 + 1.3 * u);
    if (u < 1) continue;
    H.scene.remove(b.m); b.sh.visible = false; WS.bottles.splice(i, 1);
    sfxAt('potion_smash', b.to, { vol: 0.9 }); burst(b.to.x, 0.6, b.to.z, ['#8fe06a', '#5fae3e', C.cream], 18, 1.1);
    if (alive && Math.hypot(p.x - b.to.x, p.z - b.to.z) < 1.6) hurtHero({ B: { dmg: 1 } });
    const m = puddlePool.find((s) => !s.visible) || puddlePool[0]; m.visible = true; m.position.set(b.to.x, 0.04, b.to.z); WS.puddles.push({ m, t: 0, life: 4.5 });
  }
  for (let i = WS.puddles.length - 1; i >= 0; i--) {
    const pd = WS.puddles[i]; pd.t += dt; const r = 1.9 * Math.min(1, pd.t / 0.25);
    pd.m.scale.set(r, r * 0.8, r); pd.m.material.opacity = 0.5 * Math.min(1, (pd.life - pd.t) / 0.8);
    if (alive && pd.t > 0.2 && pd.t < pd.life - 0.4 && Math.hypot((p.x - pd.m.position.x) / r, (p.z - pd.m.position.z) / (r * 0.8)) < 0.92) hurtHero({ B: { dmg: 1 } });
    if (pd.t >= pd.life) { pd.m.visible = false; WS.puddles.splice(i, 1); }
  }
}
function resetWitchFight() {
  if (G.tale !== 'witchFight') return;
  clearWitchFx(); WS.hp = WITCH_MAX(); WS.hits = 0; WS.half = false; WS.cool = 2; WS.mode = 'idle';
  const y = witchAt().y; witchH.group.position.set(WITCH.x, y, WITCH.z); H.fold(witchH, true, 0);
  for (const b of familiars) if (!b.dead) { b.dormant = true; H.fold(b.h, false, 0); b.h.group.position.x = b.home[0]; b.h.group.position.z = b.home[1]; }
}
// ---- the ice spirit: three frost shards circle it; while one stands, her staff rings off the ice. Break all three and
// it sinks, bare, for a few breaths. It answers with icicle rain (rings on the snow, then the ice falls) and frost bolts.
const SS = { mode: 'hidden', t: 0, hp: 0, cool: 2.5, bare: 0, broken: [false, false, false], ang: 0, rings: [], bolts: [], n: 0, clangT: 0, hurt: 0, toldBare: false };
const RING_GEO = new THREE.RingGeometry(0.86, 1, 48), icePool = Array.from({ length: 8 }, () => decal(RING_GEO, '#2a5a8a', 0.45));
const icicleMesh = fxPool(() => fxCard(K.icicle(), 871, '#a8e4ff', 1.2)), boltMesh = fxPool(() => fxCard(K.shard(), 872, '#a8e4ff', 1.8));
const _sw = new THREE.Vector3();
const shardAt = (i) => { spiritRig.shards[i].getWorldPosition(_sw); return { x: _sw.x - H.scene.position.x, z: _sw.z - H.scene.position.z }; };
function spiritFaces() {
  const R = spiritRig; R.angry.visible = G.tale === 'spiritFight'; R.whole.visible = G.tale === 'done'; R.calm.visible = !R.angry.visible && !R.whole.visible;
  R.shards.forEach((m, i) => { m.visible = G.tale === 'spiritFight' && !SS.broken[i] && SS.mode === 'fight'; });
}
function spiritAppear() {
  SS.mode = 'rise'; SS.t = 0; SS.hp = SPIRIT_MAX(); SS.broken = [false, false, false]; SS.bare = 0; SS.cool = 2.2;
  G.tale = 'spiritFight'; ui('stitle4'); save.soon(); spiritFaces();
  spiritRig.root.visible = true; spiritRig.root.scale.setScalar(0.001);
  sfxAt('spirit_wail', SPIRIT, { vol: 1 }); AU.jingle('wake'); shake(0.9, 0.3); burst(SPIRIT.x, 1, SPIRIT.z, ['#ffffff', '#cfeefa', '#8fd0e8'], 34, 1.8);
  note('<small>쩌어엉… 얼음이 갈라진다</small>얼음 정령이 깨어났다! 둘레를 도는 얼음 조각부터 깨요', 4.8);
  closeShot('boss', bossShot(SPIRIT, 3.8, 15, 4.0, spiritRig.root), 2.6);
}
function clearSpiritFx() {
  for (const r of SS.rings) { r.m.visible = false; if (r.ice) H.scene.remove(r.ice); } SS.rings.length = 0;
  for (const b of SS.bolts) H.scene.remove(b.m); SS.bolts.length = 0;
}
function spiritCalms() {
  SS.mode = 'calm'; SS.bare = 0; clearSpiritFx();
  G.tale = 'spiritTalk'; ui('stitle4'); spiritFaces(); AU.jingle('quest'); save.now();
  sfxAt('spirit_calm', SPIRIT, { vol: 1 }); burst(SPIRIT.x, 2.4, SPIRIT.z, ['#ffffff', '#cfeefa', '#8fd0e8'], 40, 2);
  note('<small>정령이 고요해졌다</small>얼음 정령에게 말을 걸어 보자', 4.2);
  setTimeout(() => { if (G.tale === 'spiritTalk' && !G.talk && !G.dead) startTalk(spiritNpc); }, 1700);
}
function spiritHealed() {
  G.heart = false; G.charm = true; setTale('done', false); spiritFaces(); ui('qstaff');
  AU.jingle('win'); sfxAt('spirit_calm', SPIRIT, { vol: 1, rate: 1.1 }); setTimeout(() => AU.sfx('crystal_chime', { vol: 0.9 }), 500);
  burst(SPIRIT.x, 2.4, SPIRIT.z, ['#5fb6ff', '#ffffff', '#cfeefa'], 50, 2.2); save.now();
  note('<small>얼음 정령의 선물</small>얼음 부적 · 공격을 받을 때 가끔 막아 줘요', 4.6);
}
function strikeSpirit(p) {
  if (G.tale !== 'spiritFight' || SS.mode !== 'fight') return 0;
  let hit = 0;
  for (let i = 0; i < 3; i++) {
    if (SS.broken[i]) continue; const s = shardAt(i);
    if (Math.hypot(s.x - p.x, s.z - p.z) < 2.3) { SS.broken[i] = true; hit++; sfxAt('ice_shatter', s, { vol: 0.9 }); burst(s.x, 1.6, s.z, ['#ffffff', '#cfeefa', '#8fd0e8'], 16, 1); }
  }
  if (hit) {
    spiritFaces();
    if (SS.broken.every(Boolean)) { SS.bare = 4.5 * DF().cool; sfxAt('spirit_wail', SPIRIT, { vol: 0.8, rate: 1.3 }); ui('sprog4'); if (!SS.toldBare) { SS.toldBare = true; note('<small>얼음 조각이 모두 깨졌다!</small>정령이 내려앉은 지금이에요', 2.8); } }
    return hit;
  }
  if (Math.hypot(SPIRIT.x - p.x, SPIRIT.z - p.z) > 4.3) return 0;
  if (SS.bare > 0) {
    SS.hp -= POW(); SS.hurt = 0.3; ui('sprog4'); AU.sfx('hit', { vol: 0.9, rate: 1.15 }); burst(SPIRIT.x, 1.6, SPIRIT.z, ['#ffffff', '#9fc6dc', '#5fd0ff'], 14);
    if (Math.random() < 0.5) sfxAt('spirit_wail', SPIRIT, { vol: 0.5, rate: 1.5 });
    if (SS.hp <= 0) spiritCalms();
  } else {
    AU.sfx('hit', { vol: 0.6, rate: 1.7 }); burst(SPIRIT.x, 1.8, SPIRIT.z, ['#ffffff', '#cfeefa'], 6, 0.7);
    if (G.t > SS.clangT) { SS.clangT = G.t + 5; note('<small>쨍!</small>얼음 조각이 정령을 지키고 있다. 둘레를 도는 조각부터 깨자', 2.6); }
  }
  return 1;
}
function icicleRain(p) {
  const n = SS.hp <= SPIRIT_MAX() / 2 ? 6 : 4;
  for (let k = 0; k < n; k++) {
    const a = Math.random() * 6.283, r = k === 0 ? 0 : 1.8 + Math.random() * 3.4, x = p.x + (k === 0 ? GS.vx * 0.5 : Math.cos(a) * r), z = p.z + (k === 0 ? GS.vz * 0.5 : Math.sin(a) * r);
    const m = icePool.find((s) => !s.visible); if (!m) break;
    m.visible = true; m.position.set(x, 0.05, z); m.scale.setScalar(1.3); SS.rings.push({ m, x, z, t: 0, tel: 1.2 / DF().speed + k * 0.14, ice: null });
  }
  sfxAt('spirit_wail', SPIRIT, { vol: 0.55, rate: 1.2 });
}
function frostVolley(p) {
  const base = Math.atan2(p.x - SPIRIT.x, p.z - SPIRIT.z), n = SS.hp <= SPIRIT_MAX() / 2 ? 5 : 3;
  for (let k = 0; k < n; k++) { const a = base + (k - (n - 1) / 2) * 0.26, m = boltMesh(); m.position.set(SPIRIT.x, 1.6, SPIRIT.z); H.scene.add(m); SS.bolts.push({ m, x: SPIRIT.x, z: SPIRIT.z, vx: Math.sin(a) * 10 * DF().speed, vz: Math.cos(a) * 10 * DF().speed, t: 0 }); }
  sfxAt('icicle_fall', SPIRIT, { vol: 0.7, rate: 1.5 });
}
function spiritStep(t, dt, p, alive) {
  if (!spiritRig) return;
  const R = spiritRig, cam = H.camera.position, d = Math.hypot(p.x - SPIRIT.x, p.z - SPIRIT.z);
  if (G.tale === 'spirit' && alive && SS.mode === 'hidden' && d < 15) spiritAppear();
  if (SS.mode === 'hidden') return;
  SS.t += dt; if (SS.hurt > 0) SS.hurt -= dt;
  R.root.rotation.y = Math.atan2(cam.x - R.root.position.x, cam.z - R.root.position.z);
  if (SS.mode === 'rise') { const k = Math.min(1, SS.t / 1.3), s = k < 0.7 ? (k / 0.7) * 1.08 : 1.08 - 0.08 * Math.sin((k - 0.7) / 0.3 * Math.PI / 2); R.root.scale.setScalar(Math.max(0.001, s)); if (k >= 1) { SS.mode = 'fight'; spiritFaces(); } }
  const low = SS.bare > 0 ? 1 : 0;
  R.body.position.y = 1.1 + 0.9 * (1 - low) + Math.sin(t * 1.7) * 0.18 - (SS.hurt > 0 ? 0.15 : 0);
  R.body.rotation.z = low ? Math.sin(t * 5) * 0.08 : Math.sin(t * 0.9) * 0.04;
  // the shards circle it, a little faster once it is hurt
  SS.ang += dt * (SS.hp <= SPIRIT_MAX() / 2 ? 1.7 : 1.15);
  R.shards.forEach((m, i) => { const a = SS.ang + i * 2.094; m.position.set(Math.cos(a) * 2.7, 1.3 + Math.sin(t * 2 + i) * 0.25, Math.sin(a) * 2.2); m.rotation.set(0, 0, Math.sin(t * 3 + i) * 0.3); });
  if (G.tale === 'spiritFight' && SS.mode === 'fight') {
    if (SS.bare > 0) { SS.bare -= dt; if (SS.bare <= 0) { SS.broken = [false, false, false]; spiritFaces(); sfxAt('crystal_chime', SPIRIT, { vol: 0.8, rate: 0.8 }); burst(SPIRIT.x, 1.4, SPIRIT.z, ['#ffffff', '#cfeefa'], 18, 1.2); ui('sprog4'); } }
    else { SS.cool -= dt; if (SS.cool <= 0 && alive && G.armed && d < 28) { if (SS.n++ % 2 === 0) icicleRain(p); else frostVolley(p); SS.cool = (SS.hp <= SPIRIT_MAX() / 2 ? 2.3 : 3.0) * DF().cool; } }
  }
  for (let i = SS.rings.length - 1; i >= 0; i--) {
    const r = SS.rings[i]; r.t += dt; r.m.material.opacity = 0.25 + 0.25 * (0.5 + 0.5 * Math.sin(r.t * 16));
    const fall = 0.35, k = (r.t - (r.tel - fall)) / fall;
    if (k > 0 && !r.ice) { r.ice = icicleMesh(); r.ice.scale.setScalar(1.3); H.scene.add(r.ice); }
    if (r.ice) { r.ice.position.set(r.x, 9 * (1 - Math.min(1, k)), r.z); r.ice.rotation.set(0, Math.atan2(cam.x - r.x, cam.z - r.z), 0); }
    if (r.t >= r.tel) {
      r.m.visible = false; if (r.ice) H.scene.remove(r.ice); SS.rings.splice(i, 1);
      sfxAt('ice_shatter', r, { vol: 0.75 }); burst(r.x, 0.5, r.z, ['#ffffff', '#cfeefa', '#8fd0e8'], 12, 1);
      if (alive && Math.hypot(p.x - r.x, p.z - r.z) < 1.4) hurtHero({ B: { dmg: 1 } });
    }
  }
  for (let i = SS.bolts.length - 1; i >= 0; i--) {
    const b = SS.bolts[i]; b.t += dt; b.x += b.vx * dt; b.z += b.vz * dt;
    b.m.position.set(b.x, 1.4, b.z); b.m.rotation.set(0, Math.atan2(cam.x - b.x, cam.z - b.z), Math.atan2(b.vx, -b.vz) + b.t * 2);
    if (alive && Math.hypot(p.x - b.x, p.z - b.z) < 1.0) { hurtHero({ B: { dmg: 1 } }); b.t = 9; burst(b.x, 1.4, b.z, ['#ffffff', '#cfeefa'], 8, 0.8); }
    if (b.t > 2.4) { H.scene.remove(b.m); SS.bolts.splice(i, 1); }
  }
}
function resetSpiritFight() {
  if (G.tale !== 'spiritFight') return;
  clearSpiritFx(); SS.hp = SPIRIT_MAX(); SS.broken = [false, false, false]; SS.bare = 0; SS.cool = 2.5; if (SS.mode !== 'rise') SS.mode = 'fight'; spiritFaces();
}
// the legends' stage: chests, the witch, the spirit as the save says (and after the page opens)
function applyLegendStage() {
  for (const c of mineChests) showChest(c, !!G.chests[c.k], false);
  if (witchH) {
    clearWitchFx(); WS.hp = WITCH_MAX(); WS.hits = 0; WS.half = false; WS.cool = 2;
    const y = witchAt().y; witchH.group.position.set(WITCH.x, y, WITCH.z); witchNpc.x = WITCH.x; witchNpc.z = WITCH.z;
    WS.mode = taleAt('witchTalk') ? 'home' : 'hidden'; H.fold(witchH, WS.mode !== 'hidden', 0);
  }
  if (spiritRig) {
    clearSpiritFx(); SS.hp = SPIRIT_MAX(); SS.broken = [false, false, false]; SS.bare = 0;
    SS.mode = taleAt('spiritTalk') ? 'calm' : 'hidden'; spiritRig.root.visible = SS.mode !== 'hidden'; spiritRig.root.scale.setScalar(1); spiritFaces();
  }
  applyWoodStage(); applySnowStage(); applyMarshStage(); applyRockStage(); applySnowmanStage(); applyOakStage();
}
// the witch's and the spirit's lines
const spiderWhere = () => (G.mine !== 'none' ? '거미들은 <b>바우의 수정 광산</b> 깊은 방에 숨어 있을 거야. 돌거미 대장이 지키는 보물 더미를 찾아보렴.'
  : G.giant === 'done' ? '거미들은 동쪽 끝 <b>거인의 동굴</b> 깊은 곳으로 사라졌단다. 동굴의 거인 바우라면 그 길을 알 거야.'
    : '거미들은 동쪽 끝 <b>거인의 골짜기</b> 동굴 깊은 곳으로 사라졌단다. 그곳의 거인과 친구가 된다면 길을 알려 줄 거야.');
const HEAL_LINES = () => ['…잠깐, 그 차가운 빛은! 네 가방 속에 <b>내 겨울 심장</b>이 있구나!', '(겨울 심장을 건네자 정령의 가슴에 푸른 빛이 돌아온다)',
  '고맙다, 정말 고맙다! 이제 서리는 고원 위에만 머물 거야. 안개 늪도 다시 숨을 쉬겠지.', '내 마음의 조각, <b>얼음 부적</b>을 주마. <small>공격을 가끔 막아 줘요</small>'];
const SAY_WITCH = {
  witchTalk: () => ({ lines: ['아이고, 그만, 그만! 항복이다, 항복! 지팡이 맛이 아주 맵구나.', '은여우들을 부려 가방을 턴 건… 내 배를 채우자고 그런 게 아니란다. 이 늪을 살리려고 그랬지.',
    '요즘 북쪽 <b>눈꽃 고원</b>에서 서리가 밀려 내려와 늪이 얼어 죽어 가. 갈대가 시들고, 개구리들은 봄인데도 깨어나질 못해.',
    '서리를 막는 <b>안개 수프</b>를 끓이려면 열매와 달걀이 잔뜩 필요해서, 여우들더러 지나가는 이들 가방을 털어 오라 했던 게야. 미안하구나.',
    '고원의 <b>얼음 정령</b>이 저렇게 성난 건 처음 봐. 무언가 아주 소중한 걸 잃어버린 게 틀림없어.',
    '자, 사과의 뜻으로 내 <b>안개 수프</b> 한 그릇 먹으렴. 몸이 한결 든든해질 거다. <small>최대 마음 +1 · 은여우가 더는 훔치지 않아요</small>',
    '부탁이 있다. 눈꽃 고원 <b>얼어붙은 연못가</b>의 얼음 정령을 달래 주겠니? 서리만 그치면 여우들도 다시 착해질 거야.'],
    then: () => { G.bonusHp++; fitHp(); G.hp = G.maxHp; ui('hearts'); witchHome(); setTale('spirit', false); AU.jingle('quest'); note('<small>마녀의 안개 수프</small>최대 마음 +1 · 은여우가 더는 훔치지 않아요', 4.4); setTimeout(() => note(`<small>늪과 고원의 전설</small>${TQUEST.spirit.title}`, 3.6), 4500); } }),
  spirit: () => ({ lines: ['얼음 정령은 눈꽃 고원의 <b>얼어붙은 연못가</b>에 있단다. 서쪽 길 중간에서 북쪽 눈길을 따라가렴.', '성난 정령 둘레엔 날카로운 <b>얼음 조각</b>이 빙빙 돈단다. 그것부터 깨야 정령에게 지팡이가 닿을 게야.'] }),
  heart: () => ({ lines: ['겨울 심장을 돌거미들이 훔쳐 갔다고? 고약한 녀석들 같으니!', spiderWhere()] }),
  done: () => ({ lines: ['서리가 그쳤구나! 이 수프 냄새 좀 맡아 보렴. 늪이 다시 살아나고 있어.', '은여우들도 이제 얌전하단다. 가끔 네 가방을 기웃거리긴 하겠지만, 낄낄.'] }),
};
SAY_WITCH.spiritFight = SAY_WITCH.spiritTalk = SAY_WITCH.spirit;
const SAY_SPIRIT = {
  spiritTalk: () => {
    const head = ['…따뜻한 손길이구나. 미안하다, 작은 이여. 너무 오래 화가 나 있었어.', '나는 이 고원의 겨울을 지키는 정령. 내 가슴엔 <b>겨울 심장</b>이라는 푸른 수정이 있었지.',
      '그런데 어느 밤, 땅속에서 기어 나온 <b>돌거미</b>들이 그 심장을 훔쳐 갔어. 심장이 없으니 서리를 다스릴 수가 없어, 서리가 늪까지 흘러내렸단다.'];
    return G.heart ? { lines: [...head, ...HEAL_LINES()], then: spiritHealed }
      : { lines: [...head, spiderWhere(), '부디 내 심장을 찾아 주렴. 그때까진 서리를 꾹 참고 있으마.'], then: () => setTale('heart') };
  },
  heart: () => (G.heart ? { lines: HEAL_LINES(), then: spiritHealed } : { lines: ['내 겨울 심장은 아직이니? 서리를 붙잡고 있기가 점점 힘들구나.', spiderWhere()] }),
  done: () => ({ lines: ['고원의 바람이 다시 노래하는구나. 늪의 마녀에게도 안부 전해 주렴.', '얼음 부적이 너를 지켜 줄 거야, 작은 이여.'] }),
};
// ---- the wood's legend (a fifth line in the ledger). Goblins lie in the wood's bushes (two yellow eyes in the leaves;
// step close and one springs out, grabs at her bag and bolts). Beat them all and the rest run to their camp: a ring of
// hollow stumps where their chief pops up out of one stump, then another (a stump shakes first), flinging acorns; she
// can only reach him while he is up. Beaten, he owns up: they took a golden egg from the great eagle's nest on the
// crag, and the eagle has hunted the wood ever since. She takes the egg back; the eagle, smelling its egg on her, dives
// at her (a red ring tracks her, then locks: it stabs into the ground there and is stuck a moment: that is her chance).
const GOB_ORDER = ['none', 'hunt', 'camp', 'gobFight', 'gobTalk', 'egg', 'eagleFight', 'eagleTalk', 'done'];
const gobAt = (s) => GOB_ORDER.indexOf(G.gob) >= GOB_ORDER.indexOf(s);
Object.assign(G, { gob: 'none', egg: false, pouch: false, ride: false, toldGob: false });
const CHIEF2_MAX = () => Math.ceil(14 * DF().beastHp), EAGLE_MAX = () => Math.ceil(16 * DF().beastHp);
const lurkLeft = () => gobLurkers.filter((b) => !b.dead).length;
const campSpot = () => ({ x: gobNpc.x, z: gobNpc.z }), eagleSpot = () => ({ x: eagleNpc.x, z: eagleNpc.z });
const CB = { mode: 'hidden', t: 0, hp: 0, at: 4, popHits: 0, half: false, hurt: 0, flip: 1, tilt: 0, thrown: 0, bonked: false, acorns: [], told: false };
const ES = { mode: 'sky', t: 0, hp: 0, x: 0, y: 11, z: -112, cx: 19, cz: -133, landAt: [21.6, -139.6], ang: 0, flap: 0, cool: 2, lock: { x: 0, z: 0 }, from: null, to: null, hitDone: false, hurt: 0, half: false, n: 0, feathers: [], flip: 1, bank: 0, told: false };
const WQUEST = {
  none: { title: '', prog: () => '', to: () => null },
  hunt: { title: '버섯 숲에 숨은 도깨비 혼내 주기', prog: () => `도깨비 ${gobLurkers.length - lurkLeft()}/${gobLurkers.length} · 수풀 속 노란 눈을 조심해요`, to: () => nearAt(gobLurkers.filter((b) => !b.dead).map(posOf)) },
  camp: { title: '도깨비 소굴 찾아가기', prog: () => '숲 동쪽 · 속 빈 그루터기가 모인 곳', to: () => ({ x: GOB_CAMP.x, z: GOB_CAMP.z + 4 }) },
  gobFight: { title: '도깨비 대장 혼내 주기', prog: () => `대장 기운 ${Math.max(0, CB.hp)}/${CHIEF2_MAX()} · 그루터기에서 튀어나올 때!`, to: campSpot },
  gobTalk: { title: '도깨비 대장의 이야기 듣기', prog: () => '털썩 주저앉은 대장에게 말을 걸어요', to: campSpot },
  egg: { title: '황금 알을 독수리 둥지에 돌려주기', prog: () => '숲 북동쪽 끝 · 높은 매바위', to: () => ({ x: EAGLE_AT.x, z: EAGLE_AT.z }) },
  eagleFight: { title: '성난 큰 독수리 진정시키기', prog: () => (ES.mode === 'stuck' ? `지금이에요! 독수리 기운 ${Math.max(0, ES.hp)}/${EAGLE_MAX()}` : `붉은 표시에서 비켜요 · 독수리 기운 ${Math.max(0, ES.hp)}/${EAGLE_MAX()}`), to: () => ({ x: EAGLE_AT.x, z: EAGLE_AT.z }) },
  eagleTalk: { title: '큰 독수리에게 말 걸기', prog: () => '독수리가 날개를 접었다', to: eagleSpot },
  done: { title: '', prog: () => '', to: () => null },
};
const gobLive = () => G.gob !== 'none' && G.gob !== 'done';
function setGob(id, announce = true) {
  G.gob = id; ui('stitle5'); save.soon();
  if (announce && WQUEST[id].title) { note(`<small>버섯 숲과 매바위의 전설</small>${WQUEST[id].title}`); AU.jingle('quest'); }
}
function checkGob() {
  if (G.gob === 'hunt' && lurkLeft() === 0) {
    G.gob = 'camp'; ui('stitle5'); AU.jingle('quest'); save.now();
    note('<small>남은 도깨비들이 허둥지둥 달아난다</small>숲 동쪽 도깨비 소굴로 따라가 보자', 4.4);
  }
}
// the bush goblins: eyes that blink in the leaves, a rustle as she nears, then out
const leafColors = ['#4f7d36', '#6f9a45', '#8a6a3a'];
function popOut(b) {
  const L = b.lurk; b.dormant = false; b.hp = beastMax(b); b.alert = true; b.wind = -1; b.cool = 0.5; b.flee = 0;
  b.h.group.position.x = b.home[0]; b.h.group.position.z = b.home[1]; H.fold(b.h, true, 0.02); L.wob = 1;
  sfxAt('bush_rustle', L, { vol: 0.9 }); setTimeout(() => sfxAt('goblin_giggle', L, { vol: 0.9, rate: 0.95 + Math.random() * 0.15 }), 140);
  burst(L.x, 1.3, L.z + 0.6, leafColors, 16, 1);
  if (!G.toldGob) { G.toldGob = true; note('<small>낄낄낄! 수풀이 들썩인다</small>숨어 있던 도깨비가 튀어나왔다! 가방을 조심해요', 3.6); }
}
function hideAgain(b) {
  const L = b.lurk; b.dormant = true; b.alert = false; b.flee = 0; H.fold(b.h, false, 0.05);
  b.h.group.position.x = b.home[0]; b.h.group.position.z = b.home[1]; L.wob = 0.6;
}
// the chief and his acorns
const acornShadows = Array.from({ length: 8 }, () => decal(SHADOW_GEO, '#2f3a1a', 0.3));
const acornMesh = fxPool(() => { const [pts, paint] = K.acorn(); return makeCard(pts, { paint, paper: H.paper, thickness: 0.04, edgeWidth: 0.03, pxPerUnit: 70, folds: [], back: 'mirror', seed: 884 }); });
const chiefAt = () => gobH.group.position;
const gobToStump = (i) => { CB.at = i; chiefAt().x = GOB_STUMPS[i][0]; chiefAt().z = GOB_STUMPS[i][1]; };
function gobAppear(p) {
  const far = GOB_STUMPS.map(([x, z], i) => [Math.hypot(x - p.x, z - p.z), i]).sort((a, b) => b[0] - a[0])[1][1];
  CB.mode = 'intro'; CB.t = 0; CB.hp = CHIEF2_MAX(); CB.half = false; CB.thrown = 0; CB.popHits = 0;
  G.gob = 'gobFight'; ui('stitle5'); save.soon();
  gobToStump(far); H.fold(gobH, true, 0.35); gobStumps[far].wob = 1; AU.jingle('wake');
  setTimeout(() => sfxAt('goblin_boss', chiefAt(), { vol: 1 }), 320);
  setTimeout(() => { const q = chiefAt(); burst(q.x, 1.6, q.z + 0.4, leafColors, 26, 1.4); AU.sfx('bush_rustle', { vol: 0.8, rate: 0.8 }); }, 360);
  note('<small>으하하하! 누가 감히 도깨비 소굴에 발을 들였느냐!</small>도깨비 대장이 나타났다! 그루터기에서 튀어나올 때 때려요', 4.8);
  closeShot('boss', bossShot({ x: GOB_STUMPS[far][0], z: GOB_STUMPS[far][1] }, 2.8, 14, 3.8, gobH.group), 2.5);
}
function clearGobFx() { for (const a of CB.acorns) { H.scene.remove(a.m); a.sh.visible = false; } CB.acorns.length = 0; }
function throwAcorns(p) {
  const q = chiefAt(), n = CB.half ? 3 : 1, lx = p.x + GS.vx * 0.55, lz = p.z + GS.vz * 0.55, a = Math.atan2(lx - q.x, lz - q.z);
  for (let k = 0; k < n; k++) {
    const s = k - (n - 1) / 2, tx = lx + Math.cos(a) * 2.6 * s, tz = lz - Math.sin(a) * 2.6 * s;
    const m = acornMesh(), from = new THREE.Vector3(q.x + CB.flip * 1.2, 3.6, q.z); m.position.copy(from); m.scale.setScalar(1.5); H.scene.add(m);
    const sh = acornShadows.find((x) => !x.visible) || acornShadows[0]; sh.visible = true; sh.position.set(tx, 0.05, tz); sh.scale.setScalar(0.3);
    CB.acorns.push({ m, sh, t: 0, dur: 0.95 / DF().speed, from, to: new THREE.Vector3(tx, 0.3, tz), arc: 4.2 });
  }
  sfxAt('goblin_giggle', q, { vol: 0.6, rate: 0.8 });
}
function gobDuck() { CB.mode = 'duck'; CB.t = 0; H.fold(gobH, false, 0.02); sfxAt('bush_rustle', chiefAt(), { vol: 0.6, rate: 1.2 }); }
function gobFalls() {
  CB.mode = 'down'; CB.t = 0; clearGobFx();
  for (const b of gobCrew) if (!b.dead && !b.dormant) { b.dormant = true; H.fold(b.h, false, 0.2); const q = b.h.group.position; burst(q.x, 1.2, q.z, b.B.colors, 14); }
  const q = chiefAt(); H.fold(gobH, true, 0); burst(q.x, 1.8, q.z, ['#6f9a3e', '#e0a33a', '#2e2a22', C.cream], 40, 2);
  sfxAt('goblin_hurt', q, { vol: 1, rate: 0.7 }); gobNpc.x = q.x; gobNpc.z = q.z + 1.2;
  G.gob = 'gobTalk'; ui('stitle5'); AU.jingle('quest'); save.now();
  note('<small>"아이고, 항복! 항복이야!"</small>도깨비 대장에게 말을 걸어 보자', 4.2);
  setTimeout(() => { if (G.gob === 'gobTalk' && !G.talk && !G.dead) startTalk(gobNpc); }, 1600);
}
function strikeChief(p) {
  if (G.gob !== 'gobFight' || CB.mode !== 'up') return 0;
  const q = chiefAt(); if (Math.hypot(p.x - q.x, p.z - q.z) > 3.9) return 0;
  CB.hp -= POW(); CB.hurt = 0.3; CB.popHits++; ui('sprog5'); save.soon();
  burst(q.x, 2.2, q.z, ['#6f9a3e', '#e0a33a', C.cream], 12); AU.sfx('hit', { vol: 0.9 }); sfxAt('goblin_hurt', q, { vol: 0.9, rate: 0.72 });
  if (CB.hp <= 0) { gobFalls(); return 1; }
  if (!CB.half && CB.hp <= CHIEF2_MAX() / 2) {
    CB.half = true; gobCrew.forEach((b, i) => { if (b.dead) return; b.dormant = false; b.hp = beastMax(b); b.alert = true; H.fold(b.h, true, 0.25 + i * 0.2); setTimeout(() => { const o = b.h.group.position; burst(o.x, 1.4, o.z, leafColors, 16, 1.1); }, 300 + i * 200); });
    sfxAt('goblin_giggle', q, { vol: 1, rate: 0.85 }); note('<small>"얘들아, 나와라!"</small>도깨비들이 몰려온다! 도토리도 세 개씩 날아와요', 3.6);
  }
  if (CB.popHits >= 2) CB.t = Math.max(CB.t, 9);   // two knocks and he ducks
  return 1;
}
function gobStep(t, dt, p, alive) {
  if (!gobH) return;
  const cam = H.camera.position, q = chiefAt(), dC = Math.hypot(p.x - GOB_CAMP.x, p.z - GOB_CAMP.z), d = Math.hypot(p.x - q.x, p.z - q.z);
  if (G.gob === 'none' && G.mode === 'play' && G.started && alive && G.region === 'wood' && G.power >= 2 && G.quest !== 'meet') {
    setGob('hunt', false); AU.jingle('quest'); setTimeout(() => sfxAt('goblin_giggle', p, { vol: 0.6 }), 400);
    note('<small>낄낄낄… 수풀 속에서 노란 눈이 반짝인다</small>버섯 숲에 도깨비들이 숨어 있다! 수풀을 조심해요', 4.8);
    checkGob();
  }
  if (G.gob === 'camp' && alive && CB.mode === 'hidden' && dC < 11.5) gobAppear(p);
  // the bushes: eyes blink, leaves rustle as she nears; a goblin springs out at arm's length, hides again once she is gone
  for (const b of gobLurkers) {
    const L = b.lurk;
    if (b.dead) L.eyes.visible = false;
    else if (b.dormant) {
      const dl = Math.hypot(p.x - L.x, p.z - L.z);
      L.blink -= dt; if (L.blink < -0.16) L.blink = 1.4 + Math.random() * 3.2;
      L.eyes.visible = L.blink > 0;
      if (alive && G.armed && t > 2.5 && dl < 4.4 && !saga.staged()) popOut(b);
      else if (dl < 11 && L.wob <= 0 && Math.random() < dt * 0.4) { L.wob = 0.7; if (dl < 9) sfxAt('bush_rustle', L, { vol: 0.35 }); }
    } else {
      L.eyes.visible = false; const o = b.h.group.position;
      if (!b.alert && !(b.flee > 0) && Math.hypot(o.x - b.home[0], o.z - b.home[1]) < 5.5 && Math.hypot(p.x - o.x, p.z - o.z) > 16) hideAgain(b);
    }
    if (L.wob > 0) { L.wob = Math.max(0, L.wob - dt * 1.5); L.bush.group.rotation.z = Math.sin(L.wob * 34) * 0.07 * L.wob; }
    if (L.eyes.visible) L.eyes.rotation.y = Math.atan2(cam.x - L.eyes.position.x, cam.z - L.eyes.position.z);
  }
  for (const s of gobStumps) if (s.wob > 0) { s.wob = Math.max(0, s.wob - dt * 1.4); s.h.group.rotation.z = Math.sin(s.wob * 40) * 0.08 * s.wob; }
  if (campEgg.visible) { campEgg.rotation.y = Math.atan2(cam.x - campEgg.position.x, cam.z - campEgg.position.z); campEgg.position.y = 0.05 + Math.abs(Math.sin(t * 1.3)) * 0.04; }
  // the chief: faces her, ducks and pops
  const want = p.x >= q.x ? 1 : -1; CB.flip += (want - CB.flip) * (1 - Math.exp(-dt * 9)); if (Math.abs(CB.flip) < 0.3) CB.flip = 0.3 * Math.sign(want);
  gobH.pivot.scale.x = CB.flip; CB.t += dt; if (CB.hurt > 0) CB.hurt -= dt;
  let tilt = (CB.hurt > 0 ? -0.2 * CB.flip : 0) + Math.sin(t * 2.4) * 0.03;
  if (G.gob === 'gobFight') {
    if (CB.mode === 'intro') { if (CB.t > 1.5) { CB.mode = 'up'; CB.t = 0.6; CB.thrown = 0; CB.popHits = 0; CB.bonked = true; } }
    else if (CB.mode === 'up') {
      const UP = 2.7 * DF().cool;
      if (!CB.bonked && CB.t > 0.32) { CB.bonked = true; if (alive && d < 2.7) { sfxAt('lunge', q, { vol: 0.8, rate: 0.8 }); hurtHero({ B: { dmg: 1 } }); } }
      if (CB.t < 0.5 && !CB.bonked) tilt += 0.2 * CB.flip;
      if (alive && G.armed && CB.thrown < 1 && CB.t > 0.75) { throwAcorns(p); CB.thrown++; }
      if (alive && G.armed && CB.half && CB.thrown < 2 && CB.t > 1.8) { throwAcorns(p); CB.thrown++; }
      if (CB.t > UP) gobDuck();
    } else if (CB.mode === 'duck') { if (CB.t > 0.45) { CB.mode = 'under'; CB.t = 0; } }
    else if (CB.mode === 'under') {
      if (CB.t > 0.55 * DF().cool) {
        const opts = GOB_STUMPS.map(([x, z], i) => ({ i, d: Math.hypot(x - p.x, z - p.z) })).filter((o) => o.i !== CB.at && o.d > 3.2);
        const pick = opts.length ? opts[Math.floor(Math.random() * opts.length)].i : (CB.at + 1) % GOB_STUMPS.length;
        gobToStump(pick); gobStumps[pick].wob = 1; CB.mode = 'shake'; CB.t = 0; sfxAt('bush_rustle', chiefAt(), { vol: 0.8, rate: 0.85 });
      }
    } else if (CB.mode === 'shake') {
      if (CB.t > 0.8 / DF().speed) {
        CB.mode = 'up'; CB.t = 0; CB.thrown = 0; CB.popHits = 0; CB.bonked = false; H.fold(gobH, true, 0);
        burst(q.x, 1.6, q.z + 0.4, leafColors, 14, 1); sfxAt('goblin_giggle', q, { vol: 0.8, rate: 0.75 });
        if (!CB.told) { CB.told = true; note('<small>뿅!</small>지금이에요! 튀어나온 대장을 때려요', 2.4); }
      }
    }
  } else if (CB.mode === 'down') tilt = 0.1 * Math.sin(t * 3);
  else if (CB.mode === 'home') tilt += Math.sin(t * 1.6) * 0.04;
  CB.tilt += (tilt - CB.tilt) * (1 - Math.exp(-dt * 12));
  gobH.group.rotation.set(0, Math.atan2(cam.x - q.x, cam.z - q.z), CB.tilt);
  // acorns arc over; their shadows grow; a bonk where each lands
  for (let i = CB.acorns.length - 1; i >= 0; i--) {
    const a = CB.acorns[i]; a.t += dt; const u = Math.min(1, a.t / a.dur);
    a.m.position.lerpVectors(a.from, a.to, u); a.m.position.y += Math.sin(u * Math.PI) * a.arc; a.m.rotation.set(0, Math.atan2(cam.x - a.m.position.x, cam.z - a.m.position.z), a.t * 11);
    a.sh.material.opacity = 0.12 + 0.4 * u; a.sh.scale.setScalar(0.35 + 1.05 * u);
    if (u < 1) continue;
    H.scene.remove(a.m); a.sh.visible = false; CB.acorns.splice(i, 1);
    sfxAt('acorn_bonk', a.to, { vol: 0.9 }); burst(a.to.x, 0.5, a.to.z, ['#b8803a', '#6b4329', C.cream], 12, 0.9);
    if (alive && Math.hypot(p.x - a.to.x, p.z - a.to.z) < 1.45) hurtHero({ B: { dmg: 1 } });
  }
}
function resetGobFight() {
  for (const b of gobLurkers) if (!b.dead && !b.dormant) hideAgain(b);
  if (G.gob !== 'gobFight') return;
  clearGobFx(); CB.hp = CHIEF2_MAX(); CB.half = false; CB.mode = 'under'; CB.t = 0; H.fold(gobH, false, 0);
  for (const b of gobCrew) if (!b.dead) { b.dormant = true; H.fold(b.h, false, 0); b.h.group.position.x = b.home[0]; b.h.group.position.z = b.home[1]; }
}
// ---- the great eagle: over the wood in slow circles (its shadow sweeps the moss); on its crag once she has the egg;
// in the fight it wheels over the clearing below the crag, marks her with a red ring, dives, and sticks fast
const eagleShadow = decal(SHADOW_GEO, '#1e2a14', 0.2), eagleMark = decal(new THREE.RingGeometry(0.84, 1, 56), '#8a3020', 0.5);
const featherRings = Array.from({ length: 8 }, () => decal(RING_GEO, '#6b4a2e', 0.45));
const featherMesh = fxPool(() => { const [pts, paint] = K.feather(); return makeCard(pts, { paint, paper: H.paper, thickness: 0.04, edgeWidth: 0.03, pxPerUnit: 70, folds: [], back: 'mirror', seed: 885 }); });
const CRAG_TOP = 9.45, CIRCLE_Y = 6.2;
// the ring it wheels on follows her, held within reach of the clearing under the crag
const wheelAt = (p, dt) => { const dx = p.x - EAGLE_AT.x, dz = p.z - EAGLE_AT.z, d = Math.hypot(dx, dz), k = d > 9 ? 9 / d : 1, a = 1 - Math.exp(-dt * 1.2);
  ES.cx += (EAGLE_AT.x + dx * k - ES.cx) * a; ES.cz += (EAGLE_AT.z + dz * k - 2.5 - ES.cz) * a; };
const eagleNest = () => ({ x: EYRIE.x - 0.1, y: CRAG_TOP, z: EYRIE.z + 0.45 });
function eagleAppear() {
  ES.mode = 'launch'; ES.t = 0; ES.hp = EAGLE_MAX(); ES.half = false; ES.n = 0; ES.cool = 1.2;
  G.gob = 'eagleFight'; ui('stitle5'); save.soon();
  sfxAt('eagle_screech', EYRIE, { vol: 1 }); AU.jingle('wake'); setTimeout(() => sfxAt('eagle_screech', EYRIE, { vol: 0.9, rate: 0.9 }), 1300);
  note('<small>끼이이익! 매바위 꼭대기에서 날카로운 울음소리</small>큰 독수리가 알 냄새를 맡았다! 붉은 표시를 피해요', 4.8);
  closeShot('boss', bossShot({ x: EYRIE.x, z: EYRIE.z }, 8.0, 20, 3.0, eagleRig.root), 2.8);
}
function clearEagleFx() { for (const f of ES.feathers) { f.m.visible = false; if (f.f) H.scene.remove(f.f); } ES.feathers.length = 0; eagleMark.visible = false; }
function featherRain(p) {
  for (let k = 0; k < 5; k++) {
    const a = Math.random() * 6.283, r = k === 0 ? 0 : 1.8 + Math.random() * 3.6, x = p.x + (k === 0 ? GS.vx * 0.5 : Math.cos(a) * r), z = p.z + (k === 0 ? GS.vz * 0.5 : Math.sin(a) * r);
    const m = featherRings.find((s) => !s.visible); if (!m) break;
    m.visible = true; m.position.set(x, 0.05, z); m.scale.setScalar(1.25); ES.feathers.push({ m, x, z, t: 0, tel: 1.1 / DF().speed + k * 0.12, f: null });
  }
  sfxAt('wing_whoosh', ES, { vol: 0.8, rate: 0.8 });
}
function eagleCalms() {
  const p = hero(), dx = ES.x - p.x, dz = ES.z - p.z, dd = Math.hypot(dx, dz) || 1;
  ES.landAt = [p.x + dx / dd * 4.2, p.z + dz / dd * 4.2 - 0.6]; eagleNpc.x = ES.landAt[0]; eagleNpc.z = ES.landAt[1] + 1.6;
  ES.mode = 'land'; ES.t = 0; ES.from = { x: ES.x, y: ES.y, z: ES.z }; clearEagleFx();
  G.gob = 'eagleTalk'; ui('stitle5'); AU.jingle('quest'); save.now();
  sfxAt('eagle_hurt', ES, { vol: 1, rate: 0.8 }); burst(ES.x, 2.4, ES.z, ['#5a3a22', '#c79a4e', C.cream], 36, 1.8);
  note('<small>독수리가 날개를 접고 내려앉는다</small>큰 독수리에게 말을 걸어 보자', 4.2);
  setTimeout(() => { if (G.gob === 'eagleTalk' && !G.talk && !G.dead) startTalk(eagleNpc); }, 2200);
}
function strikeEagle(p) {
  if (G.gob !== 'eagleFight' || ES.mode !== 'stuck') return 0;
  if (Math.hypot(p.x - ES.x, p.z - ES.z) > 4.4) return 0;
  ES.hp -= POW(); ES.hurt = 0.3; ui('sprog5'); save.soon();
  AU.sfx('hit', { vol: 0.9 }); sfxAt('eagle_hurt', ES, { vol: 0.85 }); burst(ES.x, 2.0, ES.z, ['#5a3a22', '#c79a4e', C.cream], 14);
  if (ES.hp <= 0) { eagleCalms(); return 1; }
  if (!ES.half && ES.hp <= EAGLE_MAX() / 2) { ES.half = true; note('<small>끼에에엑!</small>독수리가 깃털을 흩뿌린다! 갈색 고리를 피해요', 3.4); }
  return 1;
}
function eagleStep(t, dt, p, alive) {
  if (!eagleRig) return;
  const R = eagleRig, cam = H.camera.position;
  ES.t += dt; if (ES.hurt > 0) ES.hurt -= dt;
  let fly = true, flapAmp = 0.5, flapRate = 8, bank = 0, lean = 0;
  const toward = (x, y, z, k) => { const a = 1 - Math.exp(-dt * k); ES.x += (x - ES.x) * a; ES.y += (y - ES.y) * a; ES.z += (z - ES.z) * a; };
  if (ES.mode === 'sky') {
    ES.ang += dt * 0.1; ES.x = -4 + Math.cos(ES.ang) * 26; ES.z = -120 + Math.sin(ES.ang) * 18; ES.y = 10.5 + Math.sin(t * 0.4) * 0.8;
    flapAmp = Math.sin(t * 0.33) > 0.55 ? 0.5 : 0.06; flapRate = 6; bank = 0.12;
    if (G.region === 'wood' && Math.random() < dt * 0.035) sfxAt('eagle_screech', ES, { vol: 0.55 });
    if (G.gob === 'egg') ES.mode = 'perch';
  } else if (ES.mode === 'perch' || ES.mode === 'launch') {
    const n = eagleNest();
    if (ES.mode === 'perch' || ES.t < 1.3) { fly = false; ES.x = n.x; ES.y = n.y; ES.z = n.z; lean = ES.mode === 'launch' ? Math.sin(ES.t * 9) * 0.06 : 0; }
    else { flapAmp = 0.7; flapRate = 10; const k = Math.min(1, (ES.t - 1.3) / 1.6); wheelAt(p, dt); ES.ang += dt * 0.62; toward(ES.cx + Math.cos(ES.ang) * 7.5, CIRCLE_Y, ES.cz + Math.sin(ES.ang) * 4.5, 2.2); if (k >= 1) { ES.mode = 'circle'; ES.cool = 1.0; } }
    if (ES.mode === 'perch' && G.gob === 'egg' && alive && Math.hypot(p.x - EAGLE_AT.x, p.z - EAGLE_AT.z) < 13) eagleAppear();
  } else if (ES.mode === 'circle' || ES.mode === 'aim') {
    wheelAt(p, dt); ES.ang += dt * 0.62; toward(ES.cx + Math.cos(ES.ang) * 7.5, CIRCLE_Y + Math.sin(t * 1.3) * 0.4, ES.cz + Math.sin(ES.ang) * 4.5, 3); bank = 0.18;
    if (ES.mode === 'circle') {
      ES.cool -= dt;
      if (ES.cool <= 0 && alive && G.armed) {
        if (ES.half && ES.n++ % 2 === 0) { featherRain(p); ES.cool = 1.7 * DF().cool; }
        else { ES.mode = 'aim'; ES.t = 0; ES.lock.x = p.x; ES.lock.z = p.z; eagleMark.visible = true; sfxAt('eagle_screech', ES, { vol: 0.8, rate: 1.1 }); }
      }
    } else {
      const AIM = 1.35 / DF().speed;
      if (ES.t < AIM) { const a = 1 - Math.exp(-dt * 7); ES.lock.x += (p.x - ES.lock.x) * a; ES.lock.z += (p.z - ES.lock.z) * a; }
      eagleMark.position.set(ES.lock.x, 0.06, ES.lock.z); eagleMark.scale.setScalar(ES.t < AIM ? 1.9 : 1.9 - 0.25 * Math.sin((ES.t - AIM) * 30));
      eagleMark.material.opacity = ES.t < AIM ? 0.35 + 0.15 * Math.sin(ES.t * 10) : 0.75;
      if (ES.t >= AIM + 0.35) {
        const dx = ES.lock.x - ES.x, dz = ES.lock.z - ES.z, dd = Math.hypot(dx, dz) || 1;
        ES.from = { x: ES.x, y: ES.y, z: ES.z }; ES.to = { x: ES.lock.x + dx / dd * 2.2, z: ES.lock.z + dz / dd * 2.2 }; ES.mode = 'dive'; ES.t = 0; ES.hitDone = false;
        sfxAt('wing_whoosh', ES, { vol: 1 });
      }
    }
  } else if (ES.mode === 'dive') {
    const D = 0.6 / DF().speed, k = Math.min(1, ES.t / D), e = k * k; flapAmp = 0.05; lean = 0.5;
    ES.x = ES.from.x + (ES.to.x - ES.from.x) * e; ES.z = ES.from.z + (ES.to.z - ES.from.z) * e; ES.y = ES.from.y + (0.4 - ES.from.y) * Math.sqrt(k);
    if (!ES.hitDone && alive && ES.y < 3.2 && Math.hypot(p.x - ES.x, p.z - ES.z) < 2.1) { ES.hitDone = true; hurtHero({ B: { dmg: ES.half ? 2 : 1 } }); }
    if (k >= 1) {
      ES.mode = 'stuck'; ES.t = 0; eagleMark.visible = false; shake(0.45, 0.22); sfxAt('rock_crash', ES, { vol: 0.7, rate: 1.4 }); burst(ES.x, 0.6, ES.z, ['#8a6a3a', '#a9a293', C.cream], 22, 1.4);
      if (!ES.told) { ES.told = true; note('<small>쿵! 땅에 부딪혀 어질어질</small>지금이에요, 독수리를 때려요', 2.8); }
      ui('sprog5');
    }
  } else if (ES.mode === 'stuck') {
    fly = false; ES.y = 0; lean = -0.32 + Math.sin(ES.t * 7) * 0.2;
    if ((ES.starT = (ES.starT || 0) - dt) <= 0) { ES.starT = 0.45; burst(ES.x + ES.flip * 1.2, 6.4, ES.z, ['#ffe25a', '#fff2b8'], 6, 0.6); }
    if (ES.t > 1.9 * DF().cool + 0.3) { ES.mode = 'rise'; ES.t = 0; sfxAt('wing_whoosh', ES, { vol: 0.8, rate: 1.2 }); ui('sprog5'); }
  } else if (ES.mode === 'rise') {
    flapAmp = 0.75; flapRate = 12; wheelAt(p, dt); ES.ang = Math.atan2((ES.z - ES.cz) / 4.5, (ES.x - ES.cx) / 7.5);
    toward(ES.cx + Math.cos(ES.ang) * 7.5, CIRCLE_Y, ES.cz + Math.sin(ES.ang) * 4.5, 1.8);
    if (ES.t > 1.1) { ES.mode = 'circle'; ES.cool = (ES.half ? 0.9 : 1.3) * DF().cool; }
  } else if (ES.mode === 'land') {
    const k = Math.min(1, ES.t / 1.5), e = ease(k); flapAmp = 0.6; flapRate = 9;
    ES.x = ES.from.x + (ES.landAt[0] - ES.from.x) * e; ES.z = ES.from.z + (ES.landAt[1] - ES.from.z) * e; ES.y = ES.from.y * (1 - e) + Math.sin(k * Math.PI) * 1.5;
    if (k >= 1) { ES.mode = 'home'; ES.y = 0; }
  } else if (ES.mode === 'home') { fly = false; ES.x = ES.landAt[0]; ES.y = 0; ES.z = ES.landAt[1]; lean = Math.sin(t * 1.1) * 0.025; }
  // the rig: the flying cards face the lens, wings beat at the shoulders, a bank on the turn; the standing card faces her
  R.root.position.set(ES.x, ES.y, ES.z);
  R.face.rotation.y = Math.atan2(cam.x - ES.x, cam.z - ES.z);
  R.fly.visible = fly; R.perch.visible = !fly;
  ES.flap += dt * flapRate; const a = 0.12 + Math.sin(ES.flap) * flapAmp;
  R.wings[0].rotation.z = -a; R.wings[1].rotation.z = a;
  const vx = ES.x - (R.lastX ?? ES.x); R.lastX = ES.x;
  ES.bank += ((fly ? Math.max(-1, Math.min(1, vx / (dt * 8 || 1))) * bank : 0) - ES.bank) * (1 - Math.exp(-dt * 4)); R.fly.rotation.z = -ES.bank;
  R.fly.rotation.x = fly ? lean * 0.6 : 0;
  const wantF = p.x >= ES.x ? 1 : -1; ES.flip += (wantF - ES.flip) * (1 - Math.exp(-dt * 6)); if (Math.abs(ES.flip) < 0.3) ES.flip = 0.3 * Math.sign(wantF);
  R.perch.scale.set(2.0 * ES.flip, 2.0, 2.0); R.perch.rotation.z = fly ? 0 : lean * Math.sign(ES.flip) + (ES.hurt > 0 ? 0.15 : 0);
  // its shadow on the ground: soft and wide when high, small and dark when low
  const showSh = fly && ES.mode !== 'perch';
  eagleShadow.visible = showSh;
  if (showSh) { const h = Math.max(0, ES.y); eagleShadow.position.set(ES.x, 0.05, ES.z); eagleShadow.scale.set(2.6 + h * 0.16, 1.2 + h * 0.06, 1); eagleShadow.material.opacity = Math.max(0.08, 0.32 - h * 0.016); }
  if (nestEgg.visible) nestEgg.rotation.y = Math.atan2(cam.x - nestEgg.position.x, cam.z - nestEgg.position.z);
  // the feathers: rings on the moss, then the feathers drop and spin
  for (let i = ES.feathers.length - 1; i >= 0; i--) {
    const f = ES.feathers[i]; f.t += dt; f.m.material.opacity = 0.25 + 0.25 * (0.5 + 0.5 * Math.sin(f.t * 16));
    const fall = 0.4, k = (f.t - (f.tel - fall)) / fall;
    if (k > 0 && !f.f) { f.f = featherMesh(); f.f.scale.setScalar(1.6); H.scene.add(f.f); }
    if (f.f) { f.f.position.set(f.x + Math.sin(f.t * 9) * 0.3, 8 * (1 - Math.min(1, k)), f.z); f.f.rotation.set(0, Math.atan2(cam.x - f.x, cam.z - f.z), Math.sin(f.t * 7) * 0.5); }
    if (f.t >= f.tel) {
      f.m.visible = false; if (f.f) H.scene.remove(f.f); ES.feathers.splice(i, 1);
      burst(f.x, 0.5, f.z, ['#5a3a22', '#c79a4e', C.cream], 10, 0.9); sfxAt('acorn_bonk', f, { vol: 0.5, rate: 0.7 });
      if (alive && Math.hypot(p.x - f.x, p.z - f.z) < 1.35) hurtHero({ B: { dmg: 1 } });
    }
  }
}
// with the egg home it flies back to the crag's foot, where she finds it for rides
function eagleGoHome() { ES.from = { x: ES.x, y: ES.y, z: ES.z }; ES.landAt = [...EAGLE_LAND]; ES.mode = 'land'; ES.t = 0; eagleNpc.x = EAGLE_LAND[0]; eagleNpc.z = EAGLE_LAND[1] + 1.6; sfxAt('wing_whoosh', ES, { vol: 0.7 }); }
function resetEagleFight() {
  if (G.gob !== 'eagleFight') return;
  clearEagleFx(); ES.hp = EAGLE_MAX(); ES.half = false; ES.n = 0; ES.cool = 2; if (ES.mode !== 'launch') { ES.mode = 'circle'; ES.y = CIRCLE_Y; }
}
// the wood's stage as the save says (and after the page opens)
function applyWoodStage() {
  if (!gobH) return;
  clearGobFx(); CB.hp = CHIEF2_MAX(); CB.half = false; CB.t = 0;
  const out = gobAt('gobTalk'); CB.mode = out ? 'home' : 'hidden'; gobToStump(4); gobNpc.x = GOB_STUMPS[4][0]; gobNpc.z = GOB_STUMPS[4][1] + 1.2; H.fold(gobH, out, 0);
  for (const b of gobCrew) if (!b.dead) { b.dormant = true; H.fold(b.h, false, 0); b.h.group.position.x = b.home[0]; b.h.group.position.z = b.home[1]; }
  campEgg.visible = !gobAt('egg'); nestEgg.visible = G.gob === 'done';
  clearEagleFx(); ES.hp = EAGLE_MAX(); ES.half = false; ES.t = 0;
  ES.mode = gobAt('eagleTalk') ? 'home' : G.gob === 'egg' ? 'perch' : 'sky'; ES.landAt = [...EAGLE_LAND]; eagleNpc.x = EAGLE_LAND[0]; eagleNpc.z = EAGLE_LAND[1] + 1.6;
}
// the chief's and the eagle's lines; the eagle's rides
const EAGLE_TRIPS = () => [['과수원 할머니 오두막', HERO_AT], ['안개 늪 마녀의 집', [WITCH.x + 2.5, WITCH.z + 3.5]], ['눈꽃 고원 얼어붙은 연못', [SPIRIT.x, SPIRIT.z + 13.5]], ['거인의 골짜기 산지기 야영지', [RANGER_AT[0] + 2.2, RANGER_AT[1] + 1.6]], ['버섯 숲 도깨비 소굴', [GOB_CAMP.x, GOB_CAMP.z + 7]], ['눈꽃 고원 두루미 둥지', [CRANE_AT[0] + 2.4, CRANE_AT[1] + 4.6]], ['안개 늪 깊은 웅덩이', [TOAD_AT[0] + 2.6, TOAD_AT[1] + 2.4]], ['거인의 골짜기 울림돌', [GOAT_AT[0] - 2.4, GOAT_AT[1] + 2.6]], ['눈꽃 고원 눈토끼 마당', [HARE_AT[0] + 1.5, HARE_AT[1] + 3]], ['버섯 숲 토리의 참나무', [TORI_AT[0] + 2.2, TORI_AT[1] + 3.4]]];
function eagleFly(i) {
  const dest = EAGLE_TRIPS()[i];
  if (!dest) { note('<small>큰 독수리 바람깃</small>언제든 오너라!', 2.2); return; }
  G.busy = true; sfxAt('eagle_screech', ES, { vol: 0.9 });
  showSheet(`<h2>휘이이잉…</h2>큰 독수리 바람깃의 등에 올라 ${dest[0]}${ro(dest[0])} 날아가요`);
  let n = 0; const beat = () => { if (n++ < 3) { AU.sfx('wing_whoosh', { vol: 0.55, rate: 0.9 + n * 0.05 }); setTimeout(beat, 520); } }; setTimeout(beat, 200);
  setTimeout(() => { window.__papercraft.place(dest[1][0], dest[1][1]); if (lazy) stream(true); hideSheet(); G.busy = false; note(`<small>바람깃이 하늘 높이 날아오른다</small>${dest[0]}에 도착!`, 3); save.soon(); }, 2000);
}
const SAY_GOB = {
  gobTalk: () => ({ lines: ['아이고, 아야야! 그만, 그만! 항복이다, 항복! 이 몸은 도깨비 대장 <b>뚝딱이</b>님… 아니, 그냥 뚝딱이라고 불러 줘.',
    '우리가 왜 수풀에 숨어서 가방을 털었냐고? …사실은 무서워서 그랬어.',
    '얼마 전에 숲 북동쪽 <b>매바위</b> 꼭대기 둥지에서 반짝반짝 빛나는 <b>황금 알</b>을 하나 가져왔거든. 진짜 보물인 줄 알았지 뭐야, 헤헤.',
    '그랬더니 <b>아주 커다란 독수리</b>가 날마다 숲 위를 빙빙 돌며 우리를 찾아다니는 거야! 하늘에 큰 그림자만 지나가면 다들 수풀 속으로 쏙 숨지.',
    '숨어만 지내니 배가 고파서… 지나가는 이들 가방을 좀 털었어. 미안해.',
    '이 알, 네가 독수리에게 돌려주고 와 줄래? 우린 무서워서 매바위 근처에도 못 가. <small>황금 알을 받았어요</small>',
    '고마움의 표시로 도깨비 보물 <b>도깨비 주머니</b>를 줄게. "열매 나와라, 뚝딱!" 하면 가끔 하나 더 나오지. <small>열매를 딸 때 가끔 하나 더 · 도깨비들이 더는 훔치지 않아요</small>'],
    then: () => { G.egg = true; G.pouch = true; campEgg.visible = false; CB.mode = 'home'; ui('qstaff'); setGob('egg', false); AU.jingle('quest'); AU.sfx('crystal_chime', { vol: 0.8, rate: 0.9 });
      note('<small>도깨비 대장의 선물</small>도깨비 주머니 · 열매를 딸 때 가끔 하나 더', 4.4); setTimeout(() => note(`<small>버섯 숲과 매바위의 전설</small>${WQUEST.egg.title}`, 3.6), 4500); } }),
  egg: () => ({ lines: ['매바위는 숲 북동쪽 끝에 우뚝 솟은 바위야. 꼭대기에 독수리 둥지가 있어.', '독수리가 하늘에서 너를 노리면 땅에 <b>붉은 고리</b>가 생길 거야. 거기서 얼른 비켜! 부리가 땅에 박히면 그때가 기회야.'] }),
  done: () => ({ lines: ['독수리가 이제 숲을 맴돌지 않아! 우리도 수풀에서 나와 햇볕을 쬔단다. 다 네 덕이야.', '도깨비 주머니는 잘 쓰고 있지? 뚝딱!'] }),
};
SAY_GOB.eagleFight = SAY_GOB.eagleTalk = SAY_GOB.egg;
const SAY_EAGLE = {
  eagleTalk: () => ({ lines: ['…크르르. 그 반짝임… 네 손에 든 그것은 내 <b>황금 알</b>이 아니냐?',
    '(황금 알을 건네자 독수리가 부리로 살며시 받아 들고, 큰 날개를 한 번 펄럭여 매바위 꼭대기 둥지에 내려놓는다)',
    '미안하구나, 작은 이여. 알을 잃고 눈이 뒤집혀서, 알 냄새가 나는 너를 도둑으로 알았다.',
    '도깨비 녀석들이 가져갔다고? 허허… 그 녀석들은 반짝이는 것만 보면 사족을 못 쓰지. 이제 숲 위를 맴돌며 겁주는 일은 그만두마.',
    '나는 이 숲의 하늘을 지키는 <b>바람깃</b>. 고마움의 표시로 내 <b>깃털</b> 하나를 주마. <small>독수리 깃털 · 최대 마음 +1</small>',
    '먼 곳에 가고 싶거든 언제든 이곳으로 오너라. 내 등에 태워 바람처럼 데려다주마!'],
    then: () => { G.egg = false; G.ride = true; G.bonusHp++; fitHp(); G.hp = G.maxHp; ui('hearts'); ui('qstaff'); nestEgg.visible = true; setGob('done', false); eagleGoHome();
      AU.jingle('win'); sfxAt('eagle_screech', ES, { vol: 0.9 }); setTimeout(() => AU.sfx('crystal_chime', { vol: 0.9 }), 500); burst(EYRIE.x, CRAG_TOP + 0.6, EYRIE.z + 0.5, ['#ffd86a', '#fff2b8', C.cream], 30, 1.4); save.now();
      note('<small>큰 독수리 바람깃의 선물</small>독수리 깃털 · 최대 마음 +1 · 매바위에서 하늘길 여행', 4.8); } }),
  done: () => ({ lines: ['어디로 데려다줄까, 작은 이여?'], choices: [...EAGLE_TRIPS().map(([n]) => n), '괜찮아요'], sel: 0, pick: (i) => eagleFly(i) }),
};
// ---- the snow plateau's bird tale (a sixth line in the ledger: '고원'). The mother crane by her reed nest has lost
// her four chicks in a blizzard; each hides in the snow (by the snowman, behind rocks, in a drift) and peeps as she
// nears. Found, a chick toddles after her, one behind the other; a blow to her sends the last one in the line running
// back to its hiding place. Home, they tell of the great white owl who chased them, on her dead pine at the plateau's
// west edge. The owl swoops low along a blue line (a swing as she passes knocks her into the snow, and then she can be
// beaten) and beats up a gust of snow that drives her back. Calmed, she owns that her eyes, dazzled by the endless snow,
// took the chicks for snow hares; she flies to the nest to say sorry, and the crane gives a reed whistle that calls
// her kin: three cranes sweep round and daze the beasts near (Q).
const CRANE_ORDER = ['none', 'meet', 'chicks', 'owl', 'owlFight', 'owlTalk', 'back', 'done'];
const craneAt = (s) => CRANE_ORDER.indexOf(G.crane) >= CRANE_ORDER.indexOf(s);
Object.assign(G, { crane: 'none', chicks: [0, 0, 0, 0], scarf: false, whistle: false, toldChick: false, whistleT: 0 });
const OWL_MAX = () => Math.ceil(18 * DF().beastHp);
const chicksHome = () => G.chicks.filter(Boolean).length, followers = () => chicks.filter((c) => c.state === 'follow');
const craneSpot = () => ({ x: craneNpc.x, z: craneNpc.z }), owlSpot = () => ({ x: owlNpc.x, z: owlNpc.z });
const OS = { mode: 'roost', t: 0, hp: 0, x: 0, y: 0, z: 0, at: 0, flap: 0, cool: 2, n: 0, half: false, hurt: 0, flip: 1, bank: 0, path: null, hitDone: false, hits: 0, again: false, balls: [], dir: [0, 1], told: false, toldGust: false, from: null, to: null, landAt: null };
const CQUEST = {
  none: { title: '', prog: () => '', to: () => null },
  meet: { title: '구슬피 우는 두루미 찾아가기', prog: () => '고원 동쪽 · 갈대 둥지', to: craneSpot },
  chicks: { title: '길 잃은 아기 두루미 데려오기', prog: () => (chicksHome() === 4 ? '모두 돌아왔다! 두루미 어멈에게 말을 걸어요' : `둥지에 ${chicksHome()}/4 · 따라오는 아기 ${followers().length}${followers().length ? ' · 둥지로 데려가요' : ' · 삐약 소리를 따라가요'}`),
    to: () => { const hid = chicks.filter((c) => c.state === 'hide' && !G.chicks[c.i]), f = followers().length; return chicksHome() === 4 || !hid.length || f >= 2 ? craneSpot() : nearAt(hid.map((c) => ({ x: c.spot[0], z: c.spot[1] }))); } },
  owl: { title: '마른 소나무의 하얀 부엉이 찾아가기', prog: () => '고원 서쪽 끝 · 눈 쌓인 마른 소나무', to: () => ({ x: OWL_AT.x, z: OWL_AT.z }) },
  owlFight: { title: '하얀 부엉이 진정시키기', prog: () => (OS.mode === 'tumble' ? `지금이에요! 부엉이 기운 ${Math.max(0, OS.hp)}/${OWL_MAX()}` : `파란 줄 곁에서 기다렸다가 지나갈 때 휘둘러요 · 기운 ${Math.max(0, OS.hp)}/${OWL_MAX()}`), to: () => ({ x: OWL_AT.x, z: OWL_AT.z }) },
  owlTalk: { title: '하얀 부엉이에게 말 걸기', prog: () => '부엉이가 눈밭에 털썩 주저앉았다', to: owlSpot },
  back: { title: '두루미 어멈에게 알리기', prog: () => '부엉이가 먼저 둥지로 날아갔어요', to: craneSpot },
  done: { title: '', prog: () => '', to: () => null },
};
const craneLive = () => G.crane !== 'none' && G.crane !== 'done';
function setCrane(id, announce = true) {
  G.crane = id; ui('stitle6'); save.soon();
  if (announce && CQUEST[id].title) { note(`<small>눈꽃 고원의 두루미</small>${CQUEST[id].title}`); AU.jingle('quest'); }
}
// the chicks: out of sight until the tale asks for them; peeping in their hiding places; a line of them after her
const chickAt = (c) => c.h.group.position;
function showChicks() {
  for (const c of chicks) {
    const q = chickAt(c);
    if (G.chicks[c.i]) { c.state = 'home'; c.home = nestSlot(c.i); q.x = c.home[0]; q.z = c.home[1]; c.h.group.visible = true; }
    else if (G.crane === 'chicks') { if (c.state !== 'follow') { c.state = 'hide'; q.x = c.spot[0]; q.z = c.spot[1]; } c.h.group.visible = true; }
    else { c.state = 'hide'; q.x = c.spot[0]; q.z = c.spot[1]; c.h.group.visible = false; }
  }
}
const nestSlot = (i) => [CRANE_NEST[0] - 2.4 + i * 1.5 + (i > 1 ? 0.8 : 0), CRANE_NEST[1] + 2.2 + (i % 2) * 0.5];
function chickFound(c) {
  c.state = 'follow'; c.hop = 0; const q = chickAt(c);
  sfxAt('chick_peep', q, { vol: 0.9, rate: 1 + Math.random() * 0.15 }); burst(q.x, 0.8, q.z, ['#ffffff', '#e4ecf0', '#c79a6a'], 12, 0.8);
  if (!G.toldChick) { G.toldChick = true; note('<small>삐약! 아기 두루미가 눈 속에서 뛰쳐나왔다</small>졸졸 따라와요 · 다치면 놀라서 다시 숨어 버려요', 4.2); }
  else note(`<small>삐약!</small>아기 두루미를 찾았다 · 따라오는 아기 ${followers().length}`, 2.4);
  ui('sprog6');
}
function chickScared() {   // a blow to her: the last chick in the line runs back to hide
  const f = followers(); if (!f.length) return;
  const c = f[f.length - 1]; c.state = 'run'; sfxAt('chick_peep', chickAt(c), { vol: 1, rate: 1.4 });
  note('<small>삐익!</small>아기 두루미가 놀라서 다시 숨으러 달아났다', 2.6); ui('sprog6');
}
function chicksScatter() { for (const c of chicks) if (c.state === 'follow' || c.state === 'run') { c.state = 'hide'; const q = chickAt(c); q.x = c.spot[0]; q.z = c.spot[1]; } }
function chicksStep(t, dt, p, alive) {
  if (!craneH) return;
  const cam = H.camera.position;
  let lead = { x: p.x, z: p.z };
  for (const c of chicks) {
    if (!c.h.group.visible) continue;
    const q = chickAt(c); let tx = q.x, tz = q.z, sp = 0;
    if (c.state === 'hide') {
      const d = Math.hypot(p.x - q.x, p.z - q.z);
      c.peep -= dt; if (c.peep <= 0) { c.peep = 2.2 + Math.random() * 2.6; if (d < 22) { sfxAt('chick_peep', q, { vol: 0.55 }); c.hop = 0.01; } }
      if (alive && G.armed && G.crane === 'chicks' && d < 3.2) chickFound(c);
    } else if (c.state === 'follow') {
      const dx = lead.x - q.x, dz = lead.z - q.z, d = Math.hypot(dx, dz), gap = 1.5;
      if (d > gap) { sp = Math.min(9, (d - gap) * 5); tx = q.x + dx / d * sp * dt; tz = q.z + dz / d * sp * dt; }
      if (d > 30) { tx = lead.x - dx / d * gap; tz = lead.z - dz / d * gap; }   // a jump (a ride, a wake): it keeps up
      lead = { x: q.x, z: q.z };
      if (Math.hypot(CRANE_AT[0] - q.x, CRANE_AT[1] - q.z) < 5.5) {   // home: to its place by the nest
        c.state = 'homing'; G.chicks[c.i] = 1; c.home = nestSlot(c.i); save.now();
        sfxAt('crane_call', CRANE_AT, { vol: 0.8, rate: 1.1 }); sfxAt('chick_peep', q, { vol: 0.9 }); burst(q.x, 1, q.z, ['#ffffff', '#f3e7cb', '#d23a2e'], 14, 0.9);
        const n = chicksHome(); note(n === 4 ? '<small>네 마리 모두 어멈 품으로!</small>두루미 어멈에게 말을 걸어 보자' : `<small>아기 두루미가 어멈 품으로</small>둥지에 ${n}/4`, n === 4 ? 4 : 2.6);
        if (n === 4) { AU.jingle('quest'); setTimeout(() => { if (G.crane === 'chicks' && !G.talk && !G.dead && Math.hypot(hero().x - CRANE_AT[0], hero().z - CRANE_AT[1]) < 9) startTalk(craneNpc); }, 1500); }
        ui('sprog6');
      }
    } else if (c.state === 'run' || c.state === 'homing') {
      const [hx, hz] = c.state === 'run' ? c.spot : c.home, dx = hx - q.x, dz = hz - q.z, d = Math.hypot(dx, dz);
      if (d < 0.2 || d > 60) { tx = hx; tz = hz; c.state = c.state === 'run' ? 'hide' : 'home'; }
      else { sp = c.state === 'run' ? 8 : 4; tx = q.x + dx / d * Math.min(d, sp * dt); tz = q.z + dz / d * Math.min(d, sp * dt); }
    } else if (c.state === 'home') { c.peep -= dt; if (c.peep <= 0) { c.peep = 3 + Math.random() * 5; c.hop = 0.01; } }
    if (Math.abs(tx - q.x) > 0.01) c.flip = Math.sign(tx - q.x);
    q.x = tx; q.z = tz;
    if (sp > 0.3 || c.hop > 0) { c.hop += dt * 11; if (sp <= 0.3 && c.hop > Math.PI) c.hop = 0; }
    q.y = Math.abs(Math.sin(c.hop)) * 0.22;
    c.h.pivot.scale.x += (c.flip - c.h.pivot.scale.x) * (1 - Math.exp(-dt * 14)); if (Math.abs(c.h.pivot.scale.x) < 0.3) c.h.pivot.scale.x = 0.3 * c.flip;
    c.h.group.rotation.set(0, Math.atan2(cam.x - q.x, cam.z - q.z), c.state === 'hide' ? Math.sin(t * 3 + c.i) * 0.06 : Math.sin(c.hop) * 0.08);
  }
}
// the crane: faces her, dips her head as she talks, calls now and then until her chicks are home
function craneStep(t, dt, p, alive) {
  if (!craneH) return;
  const cam = H.camera.position, q = craneH.group.position;
  if (G.crane === 'none' && G.mode === 'play' && G.started && alive && G.region === 'snow' && G.power >= 2 && G.quest !== 'meet') {
    setCrane('meet', false); AU.jingle('quest'); setTimeout(() => sfxAt('crane_call', CRANE_AT, { vol: 0.9 }), 300);
    note('<small>뚜루루… 어디선가 구슬픈 두루미 울음소리</small>고원 동쪽의 두루미에게 가 보자', 4.6);
  }
  if ((G.crane === 'meet' || G.crane === 'chicks') && chicksHome() < 4 && Math.random() < dt * 0.06 && Math.hypot(p.x - q.x, p.z - q.z) < 40) sfxAt('crane_call', q, { vol: 0.6, rate: 0.95 + Math.random() * 0.1 });
  const want = p.x >= q.x ? 1 : -1; craneH.pivot.scale.x += (want - craneH.pivot.scale.x) * (1 - Math.exp(-dt * 6)); if (Math.abs(craneH.pivot.scale.x) < 0.3) craneH.pivot.scale.x = 0.3 * want;
  const talking = G.talk && talkWho === craneNpc;
  craneH.group.rotation.set(0, Math.atan2(cam.x - q.x, cam.z - q.z), talking ? Math.sin(t * 5) * 0.04 : Math.sin(t * 0.9) * 0.02);
  chicksStep(t, dt, p, alive);
}
// the owl's fight. A blue band on the snow where she will swoop (from her perch down to that band, low along it, up to
// another perch); a swing as she passes knocks her into the snow. From a perch she may beat her wings instead: a pale
// fan on the snow, then a gust along it that drives her back, and snowballs rolling down it.
const owlLine = decal(new THREE.PlaneGeometry(1, 1), '#3a78b8', 0.3);
const owlFan = decal((() => { const s = new THREE.Shape(), a = 0.42, L = 1; s.moveTo(0, 0); for (let i = 0; i <= 16; i++) { const u = -a + 2 * a * i / 16; s.lineTo(Math.cos(u) * L, Math.sin(u) * L); } s.lineTo(0, 0); return new THREE.ShapeGeometry(s); })(), '#e8f2fa', 0.35);
const owlShadow = decal(SHADOW_GEO, '#3a4a5a', 0.2);
const ballMesh = fxPool(() => { const [pts, paint] = K.snowball(); return makeCard(pts, { paint, paper: H.paper, thickness: 0.04, edgeWidth: 0.03, pxPerUnit: 70, folds: [], back: 'mirror', seed: 955 }); });
const groundAng = (dx, dz) => Math.atan2(-dz, dx);   // a flat decal's turn about the up axis, for a direction on the page
const owlPerchAt = (i) => ({ x: OWL_PERCHES[i][0], y: OWL_PERCHES[i][1], z: OWL_PERCHES[i][2] });
function owlAppear() {
  OS.mode = 'wake'; OS.t = 0; OS.hp = OWL_MAX(); OS.half = false; OS.n = 0; OS.cool = 1.2; OS.at = 0;
  G.crane = 'owlFight'; ui('stitle6'); save.soon();
  sfxAt('owl_hoot', OWL_TREE, { vol: 1 }); AU.jingle('wake'); setTimeout(() => sfxAt('owl_hoot', OWL_TREE, { vol: 0.9, rate: 0.9 }), 1500);
  note('<small>부엉… 부엉… 마른 소나무 위에서 커다란 두 눈이 번쩍</small>하얀 부엉이가 날아오른다! 파란 줄을 조심해요', 4.8);
  closeShot('boss', bossShot({ x: OWL_TREE[0], z: OWL_TREE[1] }, 7.0, 19, 3.0, owlRig.root), 2.8);
}
function clearOwlFx() { owlLine.visible = false; owlFan.visible = false; H.heroWind = null; for (const b of OS.balls) H.scene.remove(b.m); OS.balls.length = 0; }
function owlAim(p) {   // the swoop: from where she is down to a band through her, low along it, then up to another perch
  const lx = p.x + GS.vx * 0.35, lz = p.z + GS.vz * 0.35;
  let dx = lx - OS.x, dz = lz - OS.z; const dd = Math.hypot(dx, dz) || 1; dx /= dd; dz /= dd;
  const A = { x: lx - dx * 7, z: lz - dz * 7 }, B = { x: lx + dx * 7, z: lz + dz * 7 };
  OS.path = { A, B, dx, dz }; OS.mode = 'aim'; OS.t = 0;
  owlLine.visible = true; owlLine.position.set(lx, 0.06, lz); owlLine.rotation.z = groundAng(dx, dz); owlLine.scale.set(15, 2.6, 1);
  sfxAt('owl_hoot', OS, { vol: 0.8, rate: 1.15 });
}
function owlGustAim(p) {
  let dx = p.x - OS.x, dz = p.z - OS.z; const dd = Math.hypot(dx, dz) || 1; dx /= dd; dz /= dd; OS.dir = [dx, dz];
  OS.mode = 'gustAim'; OS.t = 0; owlFan.visible = true; owlFan.position.set(OS.x, 0.06, OS.z); owlFan.rotation.z = groundAng(dx, dz); owlFan.scale.setScalar(19);
  sfxAt('wing_whoosh', OS, { vol: 0.6, rate: 0.7 });
  if (!OS.toldGust) { OS.toldGust = true; note('<small>부엉이가 커다란 날개를 활짝 편다</small>하얀 부채꼴 밖으로 비켜요!', 2.8); }
}
function owlCalms() {
  const q = { x: OS.x, z: OS.z }; OS.mode = 'calm'; OS.t = 0; clearOwlFx();
  owlNpc.x = q.x; owlNpc.z = q.z + 1.4;
  G.crane = 'owlTalk'; ui('stitle6'); AU.jingle('quest'); save.now();
  sfxAt('owl_hurt', q, { vol: 1, rate: 0.8 }); burst(q.x, 2.4, q.z, ['#ffffff', '#e4ecf0', '#f2c23a'], 36, 1.8);
  note('<small>부엉이가 눈밭에 털썩 주저앉아 눈을 끔뻑인다</small>하얀 부엉이에게 말을 걸어 보자', 4.2);
  setTimeout(() => { if (G.crane === 'owlTalk' && !G.talk && !G.dead) startTalk(owlNpc); }, 2000);
}
function strikeOwl(p) {
  if (G.crane !== 'owlFight') return 0;
  const d = Math.hypot(p.x - OS.x, p.z - OS.z);
  if (OS.mode === 'swoop' && OS.low && d < 3.9) {   // caught as she passes: down into the snow she goes
    OS.mode = 'tumble'; OS.t = 0; OS.knocks = 0; OS.from = { x: OS.x, y: OS.y, z: OS.z }; owlLine.visible = false;
    shake(0.3, 0.18); sfxAt('owl_hurt', OS, { vol: 1 }); burst(OS.x, OS.y, OS.z, ['#ffffff', '#e4ecf0', '#cfdbe4'], 26, 1.4);
    if (!OS.told) { OS.told = true; note('<small>퍽! 부엉이가 눈밭에 처박혔다</small>지금이에요, 어지러워할 때 때려요', 2.8); }
  } else if (OS.mode !== 'tumble' || d > 4.4) return 0;
  else if (++OS.knocks >= 3) OS.t = Math.max(OS.t, 2.6 * DF().cool);   // the third blow on the ground: she shakes it off and is up
  OS.hp -= POW(); OS.hurt = 0.3; ui('sprog6'); save.soon();
  AU.sfx('hit', { vol: 0.9 }); sfxAt('owl_hurt', OS, { vol: 0.8, rate: 1.1 }); burst(OS.x, 1.6, OS.z, ['#ffffff', '#e4ecf0', '#f2c23a'], 12);
  if (OS.hp <= 0) { owlCalms(); return 1; }
  if (!OS.half && OS.hp <= OWL_MAX() / 2) { OS.half = true; note('<small>부우엉!</small>눈보라가 거세진다! 부엉이가 두 번씩 내리꽂혀요', 3.4); }
  return 1;
}
const nextPerch = (x, z, not) => { let best = 0, bd = -1; OWL_PERCHES.forEach(([px, , pz], i) => { if (i === not) return; const d = -Math.hypot(px - x, pz - z) + Math.random() * 4; if (bd === -1 || d > bd) { bd = d; best = i; } }); return best; };
function owlStep(t, dt, p, alive) {
  if (!owlRig) return;
  const R = owlRig, cam = H.camera.position;
  OS.t += dt; if (OS.hurt > 0) OS.hurt -= dt;
  let fly = true, flapAmp = 0.5, flapRate = 7, bank = 0, lean = 0;
  const sitOn = (i) => { const s = owlPerchAt(i); OS.x = s.x; OS.y = s.y; OS.z = s.z; };
  if (OS.mode === 'roost' || OS.mode === 'wake') {
    fly = false; sitOn(0); lean = OS.mode === 'wake' ? Math.sin(OS.t * 10) * 0.07 : Math.sin(t * 0.7) * 0.02;
    if (OS.mode === 'roost' && G.crane === 'owl' && alive && Math.hypot(p.x - OWL_AT.x, p.z - OWL_AT.z) < 12.5) owlAppear();
    if (OS.mode === 'roost' && G.region === 'snow' && !craneAt('owlTalk') && Math.random() < dt * 0.03) sfxAt('owl_hoot', OS, { vol: 0.45 });
    if (OS.mode === 'wake' && OS.t > 1.6) { OS.mode = 'perch'; OS.t = 0; OS.cool = 0.6; }
  } else if (OS.mode === 'perch') {
    fly = false; sitOn(OS.at); lean = Math.sin(t * 1.4) * 0.03;
    OS.cool -= dt;
    if (OS.cool <= 0 && alive && G.armed && Math.hypot(p.x - OWL_AT.x, p.z - OWL_AT.z) < 30) { if (OS.n++ % 3 === 1) owlGustAim(p); else owlAim(p); }
  } else if (OS.mode === 'aim') {
    if (OS.at >= 0) { fly = false; sitOn(OS.at); lean = 0.22 + Math.sin(OS.t * 18) * 0.04; }
    else { flapAmp = 0.8; flapRate = 11; OS.y += (4.5 - OS.y) * (1 - Math.exp(-dt * 3)); }   // turning in the air for a second pass
    owlLine.material.opacity = 0.22 + 0.16 * (0.5 + 0.5 * Math.sin(OS.t * 12));
    if (OS.t > 1.15 / DF().speed) { OS.mode = 'swoop'; OS.t = 0; OS.from = { x: OS.x, y: OS.y, z: OS.z }; OS.hitDone = false; OS.low = false; sfxAt('wing_whoosh', OS, { vol: 1 }); }
  } else if (OS.mode === 'swoop') {
    const { A, B } = OS.path, D1 = 0.55, D2 = 1.25 / DF().speed;
    if (OS.t < D1) { const k = OS.t / D1, e = k * k; OS.x = OS.from.x + (A.x - OS.from.x) * e; OS.z = OS.from.z + (A.z - OS.from.z) * e; OS.y = OS.from.y + (1.5 - OS.from.y) * Math.sqrt(k); flapAmp = 0.1; lean = 0.4; }
    else {
      const k = Math.min(1, (OS.t - D1) / D2); OS.low = true; flapAmp = 0.25; flapRate = 12; lean = 0.15;
      OS.x = A.x + (B.x - A.x) * k; OS.z = A.z + (B.z - A.z) * k; OS.y = 1.5 + Math.sin(k * Math.PI) * 0.15;
      if (!OS.hitDone && alive && Math.hypot(p.x - OS.x, p.z - OS.z) < 1.5) { OS.hitDone = true; hurtHero({ B: { dmg: OS.half ? 2 : 1 } }); }
      if (k >= 1) {
        OS.low = false; owlLine.visible = false;
        if (OS.half && !OS.again && alive) { OS.again = true; OS.at = -1; owlAim(p); OS.mode = 'aim'; OS.t = 0.5; }   // half beaten: straight round for another pass
        else { OS.again = false; OS.mode = 'climb'; OS.t = 0; OS.from = { x: OS.x, y: OS.y, z: OS.z }; OS.at = nextPerch(OS.x, OS.z, -1); }
      }
    }
  } else if (OS.mode === 'tumble') {
    fly = false; const k = Math.min(1, OS.t / 0.3); OS.y = OS.from.y * (1 - k); lean = -0.5 + Math.sin(OS.t * 7) * 0.18;
    if ((OS.starT = (OS.starT || 0) - dt) <= 0) { OS.starT = 0.45; burst(OS.x, 5.6, OS.z, ['#ffe25a', '#fff2b8'], 6, 0.6); }
    if (OS.t > 2.6 * DF().cool + 0.3) { OS.mode = 'climb'; OS.t = 0; OS.from = { x: OS.x, y: OS.y, z: OS.z }; OS.at = nextPerch(OS.x, OS.z, -1); sfxAt('wing_whoosh', OS, { vol: 0.8, rate: 1.2 }); ui('sprog6'); }
  } else if (OS.mode === 'climb') {
    const s = owlPerchAt(OS.at), k = Math.min(1, OS.t / 1.3), e = ease(k); flapAmp = 0.75; flapRate = 11;
    OS.x = OS.from.x + (s.x - OS.from.x) * e; OS.z = OS.from.z + (s.z - OS.from.z) * e; OS.y = OS.from.y + (s.y - OS.from.y) * e + Math.sin(k * Math.PI) * 2.2;
    if (k >= 1) { OS.mode = 'perch'; OS.t = 0; OS.cool = (OS.half ? 0.9 : 1.4) * DF().cool; }
  } else if (OS.mode === 'gustAim' || OS.mode === 'gust') {
    sitOn(OS.at); flapAmp = 0.9; flapRate = OS.mode === 'gust' ? 15 : 5; fly = OS.mode === 'gust'; if (!fly) lean = -0.12;
    const [dx, dz] = OS.dir;
    owlFan.material.opacity = OS.mode === 'gustAim' ? 0.2 + 0.18 * (0.5 + 0.5 * Math.sin(OS.t * 12)) : 0.42;
    if (OS.mode === 'gustAim' && OS.t > 1.0 / DF().speed) {
      OS.mode = 'gust'; OS.t = 0; OS.spawn = 0; sfxAt('snow_gust', OS, { vol: 1 }); sfxAt('owl_hoot', OS, { vol: 0.7, rate: 1.2 });
    }
    if (OS.mode === 'gust') {
      const LEN = OS.half ? 2.6 : 1.8, rx = p.x - OS.x, rz = p.z - OS.z, rd = Math.hypot(rx, rz) || 1, inFan = rd < 19.5 && (rx * dx + rz * dz) / rd > Math.cos(0.42);
      H.heroWind = alive && inFan ? { x: dx * 7.5, z: dz * 7.5 } : null;
      OS.spawn -= dt;
      if (OS.spawn <= 0) {
        OS.spawn = OS.half ? 0.3 : 0.45; const u = (Math.random() - 0.5) * 0.7, bx = dx * Math.cos(u) - dz * Math.sin(u), bz = dx * Math.sin(u) + dz * Math.cos(u);
        const m = ballMesh(); m.scale.setScalar(1.6); H.scene.add(m); OS.balls.push({ m, x: OS.x + bx * 1.5, z: OS.z + bz * 1.5, vx: bx * 10, vz: bz * 10, t: 0, hit: false });
      }
      for (let i = 0; i < 24 && Math.random() < dt * 30; i++) burst(OS.x + dx * (3 + Math.random() * 14) + (Math.random() - 0.5) * 4, 0.6 + Math.random() * 1.5, OS.z + dz * (3 + Math.random() * 14) + (Math.random() - 0.5) * 4, ['#ffffff', '#e8f2fa'], 2, 0.5);
      if (OS.t > LEN) { OS.mode = 'perch'; OS.t = 0; OS.cool = (OS.half ? 1.0 : 1.5) * DF().cool; owlFan.visible = false; H.heroWind = null; }
    }
  } else if (OS.mode === 'calm') { fly = false; OS.y = Math.max(0, OS.y - dt * 6); lean = Math.sin(t * 1.2) * 0.03; }
  else if (OS.mode === 'toNest') {
    const k = Math.min(1, OS.t / 3.2), e = ease(k); flapAmp = 0.6; flapRate = 8;
    OS.x = OS.from.x + (OWL_NEST[0] - OS.from.x) * e; OS.z = OS.from.z + (OWL_NEST[1] - OS.from.z) * e; OS.y = OS.from.y * (1 - e) + Math.sin(k * Math.PI) * 9;
    if (k >= 1) OS.mode = 'nest';
  } else if (OS.mode === 'nest') { fly = false; OS.x = OWL_NEST[0]; OS.y = 0; OS.z = OWL_NEST[1]; lean = Math.sin(t * 1.0) * 0.025; }
  // snowballs roll down the fan, a hit where one meets her
  for (let i = OS.balls.length - 1; i >= 0; i--) {
    const b = OS.balls[i]; b.t += dt; b.x += b.vx * dt; b.z += b.vz * dt;
    b.m.position.set(b.x, 0.02, b.z); b.m.rotation.set(0, Math.atan2(cam.x - b.x, cam.z - b.z), -b.t * 9 * Math.sign(b.vx || 1));
    if (!b.hit && alive && Math.hypot(p.x - b.x, p.z - b.z) < 1.05) { b.hit = true; hurtHero({ B: { dmg: 1 } }); b.t = 9; }
    if (b.t > 1.9) { H.scene.remove(b.m); OS.balls.splice(i, 1); burst(b.x, 0.5, b.z, ['#ffffff', '#e4ecf0'], 8, 0.7); }
  }
  // the rig: the flying cards face the lens, wings beat at the shoulders, a bank on the turn; the sitting card faces her
  R.root.position.set(OS.x, OS.y, OS.z);
  R.face.rotation.y = Math.atan2(cam.x - OS.x, cam.z - OS.z);
  R.fly.visible = fly; R.perch.visible = !fly;
  OS.flap += dt * flapRate; const a = 0.14 + Math.sin(OS.flap) * flapAmp;
  R.wings[0].rotation.z = -a; R.wings[1].rotation.z = a;
  const vx = OS.x - (R.lastX ?? OS.x); R.lastX = OS.x;
  OS.bank += ((fly ? Math.max(-1, Math.min(1, vx / (dt * 8 || 1))) * 0.18 : 0) - OS.bank) * (1 - Math.exp(-dt * 4)); R.fly.rotation.z = -OS.bank;
  R.fly.rotation.x = fly ? lean * 0.6 : 0;
  const wantF = p.x >= OS.x ? 1 : -1; OS.flip += (wantF - OS.flip) * (1 - Math.exp(-dt * 6)); if (Math.abs(OS.flip) < 0.3) OS.flip = 0.3 * Math.sign(wantF);
  R.perch.scale.set(OWL_SIT * OS.flip, OWL_SIT, OWL_SIT); R.perch.rotation.z = fly ? 0 : lean * Math.sign(OS.flip) + (OS.hurt > 0 ? 0.15 : 0);
  const showSh = fly || OS.y > 0.5;
  owlShadow.visible = showSh;
  if (showSh) { const h = Math.max(0, OS.y); owlShadow.position.set(OS.x, 0.05, OS.z); owlShadow.scale.set(2.4 + h * 0.14, 1.1 + h * 0.05, 1); owlShadow.material.opacity = Math.max(0.08, 0.3 - h * 0.02); }
  // the blizzard over the owl's field while she is fierce: drifting flakes round her
  if (G.crane === 'owlFight' && OS.half && Math.hypot(p.x - OWL_AT.x, p.z - OWL_AT.z) < 30 && Math.random() < dt * 14) burst(p.x + (Math.random() - 0.5) * 18, 4 + Math.random() * 4, p.z + (Math.random() - 0.5) * 12, ['#ffffff', '#e8f2fa'], 3, 0.6);
}
function resetOwlFight() {
  chicksScatter();
  if (G.crane !== 'owlFight') return;
  clearOwlFx(); OS.hp = OWL_MAX(); OS.half = false; OS.n = 0; OS.again = false; OS.mode = 'perch'; OS.at = 0; OS.cool = 2;
}
// the stage as the save says (and after the page opens)
function applySnowStage() {
  if (!craneH) return;
  clearOwlFx(); OS.hp = OWL_MAX(); OS.half = false; OS.t = 0; OS.at = 0; OS.again = false;
  OS.mode = G.crane === 'owlTalk' ? 'calm' : craneAt('back') ? 'nest' : 'roost';
  if (G.crane === 'owlTalk') { OS.x = OWL_AT.x; OS.y = 0; OS.z = OWL_AT.z; owlNpc.x = OS.x; owlNpc.z = OS.z + 1.4; }
  else if (craneAt('back')) { owlNpc.x = OWL_NEST[0]; owlNpc.z = OWL_NEST[1] + 1.4; }
  else { const s = owlPerchAt(0); OS.x = s.x; OS.y = s.y; OS.z = s.z; owlNpc.x = OWL_AT.x; owlNpc.z = OWL_AT.z; }
  for (const c of chicks) if (c.state === 'homing') c.state = 'home';
  showChicks();
}
// the whistle (Q): three cranes sweep in round her and daze the beasts near her for a while
const WHISTLE_COOL = 20;
function blowWhistle() {
  if (!G.whistle || G.dead || G.won || G.talk || G.busy || G.cine) return;
  if (G.whistleT > 0) { note(`<small>두루미 피리</small>숨을 고르는 중… ${Math.ceil(G.whistleT)}초`, 1.4); AU.sfx('click', { vol: 0.4 }); return; }
  const p = hero(); G.whistleT = WHISTLE_COOL; G.calls = 1.6;
  AU.sfx('bird_whistle', { vol: 0.9 }); setTimeout(() => sfxAt('crane_call', p, { vol: 0.85 }), 450);
  callCranes.forEach((c, k) => { c.a = k * 2.094; c.m.visible = true; });
  let n = 0;
  setTimeout(() => {
    const q = hero();
    for (const b of beasts) {
      if (b.dead || b.dormant) continue;
      const o = b.h.group.position; if (Math.hypot(o.x - q.x, o.z - q.z) > 9.5) continue;
      b.daze = b.B.scale > 1.6 ? 2.2 : 4.5; b.wind = -1; b.alert = true; n++;
      burst(o.x, 2.2, o.z, ['#ffffff', '#f7f7f3', '#d23a2e'], 10, 0.9);
    }
    if (n) note(`<small>두루미들이 날개로 휘휘!</small>짐승 ${n}마리가 어질어질`, 2.2);
  }, 650);
}
function whistleStep(t, dt, p) {
  if (G.whistleT > 0) G.whistleT -= dt;
  if (!(G.calls > 0)) { for (const c of callCranes) c.m.visible = false; return; }
  G.calls -= dt; const cam = H.camera.position, k = 1 - Math.max(0, G.calls) / 1.6;
  callCranes.forEach((c, i) => {
    c.a += dt * 4.2; const r = 2.6 + Math.sin(k * Math.PI) * 1.2, y = 1.6 + Math.sin(k * Math.PI) * 1.6 + (k > 0.8 ? (k - 0.8) * 30 : 0);
    const x = p.x + Math.cos(c.a) * r, z = p.z + Math.sin(c.a) * r * 0.7;
    c.m.position.set(x, y, z); c.m.rotation.set(0, Math.atan2(cam.x - x, cam.z - z), 0);
    c.m.scale.set(0.9 * (-Math.sin(c.a) >= 0 ? 1 : -1), 0.9 * (1 + Math.sin(t * 16 + i) * 0.12), 0.9);
  });
}
// the crane's and the owl's lines
const SAY_CRANE = {
  meet: () => ({ lines: ['뚜루루… 낯선 이여, 혹시 오다가 작은 솜털 뭉치들을 보지 못했니?',
    '나는 이 고원에서 겨울을 나는 <b>두루미</b>란다. 며칠 전 눈보라가 몰아치던 밤, <b>하얀 부엉이</b>가 둥지 위로 덮쳐 와서…',
    '놀란 우리 아기들 <b>네 마리</b>가 사방으로 흩어져 버렸어. 눈 속 어딘가에 숨어서 떨고 있을 거야.',
    '아기들은 겁이 많아서 낯선 이가 가까이 가야 겨우 고개를 내민단다. <b>삐약 소리</b>를 잘 들어 보렴. 눈사람 곁, 바위 뒤, 눈 더미 속…',
    '찾으면 너를 졸졸 따라올 거야. 다만 네가 다치면 놀라서 다시 숨어 버리니, 늑대들을 조심하렴.'],
    then: () => { setCrane('chicks'); showChicks(); } }),
  chicks: () => (chicksHome() === 4 ? { lines: ['뚜루루루! 우리 아기들이 모두 돌아왔어! 고맙다, 정말 고마워.',
    '이건 아기들이 깃털을 갈 때 모아 둔 솜털로 짠 <b>솜털 목도리</b>야. 고원의 추위쯤은 거뜬할 거야. <small>솜털 목도리 · 최대 마음 +1</small>',
    '그런데 아기들 말이, 그 <b>하얀 부엉이</b>가 고원 서쪽 끝 <b>마른 소나무</b>에 산대. 밤마다 커다란 눈을 번뜩이며 고원을 날아다닌다는구나.',
    '또 아기들을 노릴까 봐 걱정이야… 미안하지만 그 부엉이를 좀 타일러 줄 수 있겠니?',
    '부엉이는 낮게 휙 내리꽂히며 날아든단다. 눈밭에 <b>파란 줄</b>이 생기면 그 길로 지나갈 거야. 줄 위에 서 있진 말고, 곁에서 기다렸다가 지나갈 때 지팡이를 휘둘러!'],
    then: () => { G.scarf = true; G.bonusHp++; fitHp(); G.hp = G.maxHp; ui('hearts'); ui('qstaff'); setCrane('owl', false); AU.jingle('quest'); sfxAt('crane_call', CRANE_AT, { vol: 0.9 });
      note('<small>두루미 어멈의 선물</small>솜털 목도리 · 최대 마음 +1', 4.2); setTimeout(() => note(`<small>눈꽃 고원의 두루미</small>${CQUEST.owl.title}`, 3.6), 4300); } }
    : { lines: [`아기들은 아직 ${4 - chicksHome()}마리가 눈 속에 있어. <b>삐약 소리</b>를 따라가 보렴.`, '찾은 아기는 너를 따라오니, 둥지 곁까지 데려와 주면 돼.'] }),
  owl: () => ({ lines: ['하얀 부엉이는 고원 서쪽 끝 <b>마른 소나무</b>에 산단다.', '눈밭에 <b>파란 줄</b>이 생기면 그 위에서 비켜! 그리고 곁에서 기다렸다가 지나갈 때 휘두르는 거야.', '커다란 날개를 활짝 펴면 바람이 몰아칠 거야. 하얀 부채꼴 밖으로 피하렴.'] }),
  back: () => ({ lines: ['어머, 하얀 부엉이가 날아와서 우리에게 고개를 숙이지 뭐니. 눈이 부셔서 아기들을 눈토끼로 잘못 봤다고…',
    '사과를 받았으니 이제 됐어. 앞으로는 부엉이가 밤마다 우리 둥지를 지켜 주겠대. 호호.',
    '너에게는 이걸 주고 싶구나. 갈대를 깎아 만든 <b>두루미 피리</b>야. 불면 어디에 있든 우리 일가가 날아갈게. <small>두루미 피리 · Q 키 · 곁의 짐승들을 한동안 어지럽게 해요 (20초마다)</small>'],
    then: () => { G.whistle = true; ui('qstaff'); setCrane('done', false); AU.jingle('win'); AU.sfx('bird_whistle', { vol: 0.9 }); setTimeout(() => sfxAt('crane_call', CRANE_AT, { vol: 0.9 }), 500); save.now();
      burst(CRANE_AT[0], 3.2, CRANE_AT[1], ['#ffffff', '#f3e7cb', '#d23a2e'], 30, 1.4); note('<small>두루미 어멈의 선물</small>두루미 피리 · Q 키를 눌러 불어요', 4.8); } }),
  done: () => ({ lines: ['아기들이 부엉이 아줌마 날개 밑에서 낮잠을 잔단다. 세상에!', '피리를 불면 언제든 날아갈게. 뚜루루!'] }),
};
SAY_CRANE.owlFight = SAY_CRANE.owlTalk = SAY_CRANE.owl;
const SAY_OWL = {
  owlTalk: () => ({ lines: ['부엉… 부엉… 아이고, 눈앞이 빙빙 도는구나. 그만하자, 작은 이여.',
    '나는 이 고원의 밤을 지키는 <b>서리눈</b>이란다. 요 몇 해 서리가 끝도 없이 내리고 눈밭이 하얗게 번쩍여서, 내 눈이 그만 흐려지고 말았지.',
    '눈보라 치던 그 밤, 둥지 곁에서 꼬물거리는 하얀 솜털을 보고… <b>눈토끼</b>인 줄 알았단다. 두루미네 아기들이었다니. 부끄럽구나.',
    '내가 먼저 날아가서 두루미에게 사과하마. 앞으로는 밤마다 그 둥지를 지켜 주겠다고 약속하지.',
    '두루미에게 가 보렴. 분명 너에게도 고맙다고 할 거야.'],
    then: () => { setCrane('back'); OS.from = { x: OS.x, y: OS.y, z: OS.z }; OS.mode = 'toNest'; OS.t = 0; owlNpc.x = OWL_NEST[0]; owlNpc.z = OWL_NEST[1] + 1.4; sfxAt('wing_whoosh', OS, { vol: 0.8 }); sfxAt('owl_hoot', OS, { vol: 0.7 }); } }),
  back: () => ({ lines: ['두루미에게 미안하다고 했단다. 이제 네가 가서 이야기해 보렴.'] }),
  done: () => ({ lines: ['부엉… 밤에는 내가 아기들을 지킨단다. 눈이 흐려도 귀는 밝거든.', '낮엔 졸려서 말이야… 하아암.'] }),
};
// ---- the marsh's firefly tale (a seventh line in the ledger: '늪'). By the marsh's deep pool the old toad who leads the
// frogs' choir sits in the dark: the fireflies that lit the marsh are scattered in the fog and the three stone lanterns
// round his pool are out, so the frogs are too frightened to sing. Three swarms drift about the other ponds; a swing
// gathers one into her jar (they shy from her: corner them), a tap on a dark lantern lets them in. With all three lit
// the pool boils and the great catfish rises: under the water he is only a shadow circling the pool, and his skin is
// too slick for a staff. A tap on a lantern as his shadow slips by it flashes the fireflies in his eyes: he floats up
// belly first, dazed, and can be beaten. Up for air he spits balls of mud. Calmed, he owns that the frogs' songs kept
// him awake so he blew out the lanterns; he gives a pearl from the pool's floor (her hurts slowly mend), and the toad,
// his choir singing again (lullabies now, for the catfish), gives a jar of fireflies that circle her.
const FROG_ORDER = ['none', 'meet', 'lights', 'fish', 'fishFight', 'fishTalk', 'back', 'done'];
const frogAt = (s) => FROG_ORDER.indexOf(G.frog) >= FROG_ORDER.indexOf(s);
Object.assign(G, { frog: 'none', swarms: [0, 0, 0], lit: [0, 0, 0], pearl: false, ffjar: false, toldSwarm: false, pearlT: 0 });
const FISH_MAX = () => Math.ceil(20 * DF().beastHp);
const caughtN = () => G.swarms.filter(Boolean).length, litN = () => G.lit.filter(Boolean).length, inJar = () => caughtN() - litN();
const toadSpot = () => ({ x: toadNpc.x, z: toadNpc.z }), fishSpot = () => ({ x: fishNpc.x, z: fishNpc.z }), poolSide = () => ({ x: POOL.x, z: POOL.z + POOL.rz + 2.6 });
const FS = { mode: 'sleep', t: 0, hp: 0, a: 0, dir: 1, x: POOL.x, z: POOL.z, y: -6, cool: 3, wait: 0, half: false, hurt: 0, flip: 1, knocks: 0, balls: [], splats: [], at: -1, told: false, toldSlip: false, toldMiss: false, deep: 0, from: null, to: null, bub: 0, sh: 0 };
const KQUEST = {
  none: { title: '', prog: () => '', to: () => null },
  meet: { title: '기운 없는 개구리 울음소리 따라가기', prog: () => '늪 동쪽 · 깊은 웅덩이 가', to: toadSpot },
  lights: { title: '반딧불이 모아 돌등 밝히기', prog: () => `돌등 ${litN()}/3 · ${inJar() ? `병 속 반딧불이 ${inJar()}무리 · 꺼진 돌등을 톡 쳐요` : '반짝이는 무리를 찾아 휘둘러 담아요'}`,
    to: () => { if (inJar()) return nearAt(lanterns.filter((l) => !G.lit[l.i])); const left = swarms.filter((s) => !G.swarms[s.i]); return left.length ? nearAt(left) : toadSpot(); } },
  fish: { title: '깊은 웅덩이의 메기 대왕', prog: () => '웅덩이가 부글부글 끓어오른다', to: poolSide },
  fishFight: { title: '메기 대왕 혼내 주기', prog: () => (FS.mode === 'dazed' ? `지금이에요! 메기 기운 ${Math.max(0, FS.hp)}/${FISH_MAX()}` : `그림자가 돌등 곁을 지날 때 돌등을 쳐요 · 기운 ${Math.max(0, FS.hp)}/${FISH_MAX()}`), to: poolSide },
  fishTalk: { title: '메기 대왕에게 말 걸기', prog: () => '메기가 물 위에 둥둥 떴다', to: fishSpot },
  back: { title: '두꺼비 영감에게 알리기', prog: () => '먹보의 사연을 전해요', to: toadSpot },
  done: { title: '', prog: () => '', to: () => null },
};
const frogLive = () => G.frog !== 'none' && G.frog !== 'done';
function setFrog(id, announce = true) {
  G.frog = id; ui('stitle7'); save.soon();
  if (announce && KQUEST[id].title) { note(`<small>안개 늪의 반딧불이</small>${KQUEST[id].title}`); AU.jingle('quest'); }
}
// the swarms: out of sight until the toad asks; each drifts round its pond and shies from her, leashed to its place
const swarmLive = (s) => G.frog === 'lights' && !G.swarms[s.i];
function swarmsStep(t, dt, p, alive) {
  for (const s of swarms) {
    const on = swarmLive(s), d = Math.hypot(p.x - s.x, p.z - s.z);
    s.ff.m.visible = on && d < 70; if (!on) continue;
    s.t += dt;
    let ax = (s.home[0] - s.x) * 0.5 + Math.sin(s.t * 0.7 + s.i) * 0.9, az = (s.home[1] - s.z) * 0.5 + Math.cos(s.t * 0.9 + s.i * 2) * 0.9;
    if (alive && d < 4.6) {
      ax += (s.x - p.x) / (d || 1) * 8; az += (s.z - p.z) / (d || 1) * 8;
      if (!G.toldSwarm && G.armed) { G.toldSwarm = true; note('<small>반딧불이 무리가 스르르 달아난다</small>몰아넣고 가까이에서 지팡이를 휘둘러 담아요', 3.6); }
    }
    s.vx += (ax - s.vx) * (1 - Math.exp(-dt * 3)); s.vz += (az - s.vz) * (1 - Math.exp(-dt * 3));
    const v = Math.hypot(s.vx, s.vz), vmax = 4.2; if (v > vmax) { s.vx *= vmax / v; s.vz *= vmax / v; }
    s.x += s.vx * dt; s.z += s.vz * dt;
    const hd = Math.hypot(s.x - s.home[0], s.z - s.home[1]); if (hd > 5.5) { s.x = s.home[0] + (s.x - s.home[0]) / hd * 5.5; s.z = s.home[1] + (s.z - s.home[1]) / hd * 5.5; }
    flyCloud(s.ff, s.x, 1.6, s.z, 1.15, t + s.i * 3);
    if (d < 22 && Math.random() < dt * 0.35) sfxAt('firefly_twinkle', s, { vol: 0.35, rate: 0.9 + Math.random() * 0.3 });
  }
}
function catchSwarm(s) {
  G.swarms[s.i] = 1; save.now(); ui('sprog7');
  sfxAt('firefly_twinkle', s, { vol: 0.9, rate: 1.1 }); burst(s.x, 1.6, s.z, ['#f4ff9a', '#e8f070', '#ffffff'], 18, 1.0);
  note(`<small>반딧불이를 병에 담았다</small>${caughtN() === 3 ? '세 무리 모두! 돌등을 밝혀요' : `${caughtN()}/3 무리 · 꺼진 돌등을 톡 치면 들어가요`}`, 2.8);
}
function lightLantern(l) {
  G.lit[l.i] = 1; l.flash = 1; save.now(); ui('sprog7');
  sfxAt('lantern_glow', l, { vol: 1 }); burst(l.x, 2.4, l.z, ['#f4ff9a', '#ffe98a', '#ffffff'], 22, 1.2);
  const f = frogs[l.i]; f.h.group.visible = true; f.puff = 1; setTimeout(() => sfxAt('frog_croak', f.h.group.position, { vol: 0.7, rate: 1.1 }), 500);
  if (litN() < 3) { note(`<small>돌등에 불이 들어왔다! 개구리 한 마리가 연잎 위로 폴짝</small>돌등 ${litN()}/3`, 3); return; }
  setFrog('fish', false); FS.wait = 2.2; AU.jingle('quest');
  note('<small>세 돌등이 모두 환하다… 그런데 웅덩이가 부글부글</small>깊은 웅덩이에서 무언가 올라온다!', 3.6);
}
// the lanterns face the lens; a lit one glows and its fireflies circle it; in the fight a tapped one flashes and rests
function lanternsStep(t, dt, p) {
  const cam = H.camera.position, fight = G.frog === 'fishFight';
  for (const l of lanterns) {
    const lit = !!G.lit[l.i]; if (l.cool > 0) l.cool -= dt; l.flash = Math.max(0, l.flash - dt * 1.6);
    const near = fight && l.cool <= 0 && ['swim', 'surface'].includes(FS.mode) && FS.deep <= 0 && angGap(FS.a, LANTERN_A[l.i]) < 0.95;   // his shadow coming: the fireflies stir
    const want = !lit ? 0 : fight && l.cool > 0 ? 0.15 : near ? 3.4 : 2.3;
    l.k += (want - l.k) * (1 - Math.exp(-dt * 5)); const g = l.k + l.flash * 5 + (lit ? Math.sin(t * 5 + l.i) * 0.06 : 0);
    for (const f of l.glow) f(g);
    const q = l.h.group.position; l.h.group.rotation.set(0, Math.atan2(cam.x - q.x, cam.z - q.z), 0);
    const show = lit && !(fight && l.cool > 0) && Math.hypot(p.x - l.x, p.z - l.z) < 70; l.ff.m.visible = show;
    if (show) flyCloud(l.ff, l.x, 2.3, l.z, near ? 1.0 : 0.7, t + l.i * 2, l.ff.n, near ? 2.2 : 1);
  }
}
const angGap = (a, b) => { const d = Math.abs(((a - b) % 6.2832 + 6.2832) % 6.2832); return Math.min(d, 6.2832 - d); };
// the toad and his choir: he faces her and croaks now and then; a frog on a pad for each lantern lit, and all of them
// singing once the tale is done
function toadStep(t, dt, p, alive) {
  if (!toadH) return;
  const cam = H.camera.position, q = toadH.group.position;
  if (G.frog === 'none' && G.mode === 'play' && G.started && alive && G.region === 'marsh' && G.power >= 2 && G.quest !== 'meet' && Math.hypot(p.x - POOL.x, p.z - POOL.z) < 24) {
    setFrog('meet', false); AU.jingle('quest'); setTimeout(() => sfxAt('toad_croak', q, { vol: 0.9 }), 300);
    note('<small>개굴… 개굴… 기운 없는 울음소리</small>깊은 웅덩이 가의 두꺼비에게 가 보자', 4.4);
  }
  if (frogLive() && G.frog !== 'fishFight' && Math.random() < dt * 0.07 && Math.hypot(p.x - q.x, p.z - q.z) < 30) sfxAt('toad_croak', q, { vol: 0.5, rate: 0.9 + Math.random() * 0.15 });
  const want = p.x >= q.x ? 1 : -1; toadH.pivot.scale.x += (want - toadH.pivot.scale.x) * (1 - Math.exp(-dt * 6)); if (Math.abs(toadH.pivot.scale.x) < 0.3) toadH.pivot.scale.x = 0.3 * want;
  const talking = G.talk && talkWho === toadNpc;
  toadH.group.rotation.set(0, Math.atan2(cam.x - q.x, cam.z - q.z), talking ? Math.sin(t * 6) * 0.04 : Math.sin(t * 0.8) * 0.02);
  toadH.pivot.scale.y = 1 + (talking ? Math.abs(Math.sin(t * 9)) * 0.05 : Math.sin(t * 1.6) * 0.015);
  const choir = G.frog === 'done', dp = Math.hypot(p.x - POOL.x, p.z - POOL.z);
  if (choir && dp < 26 && (FS.sing = (FS.sing ?? 4) - dt) <= 0) { FS.sing = 7 + Math.random() * 5; sfxAt('frog_croak', POOL, { vol: 0.8 }); for (const f of frogs) f.puff = 1 + Math.random() * 0.4; }
  for (const f of frogs) {
    if (!f.h.group.visible) continue;
    const fq = f.h.group.position;
    if (!choir && (f.sing -= dt) <= 0) { f.sing = 4 + Math.random() * 6; if (dp < 22) { f.puff = 1; sfxAt('frog_croak', fq, { vol: 0.3, rate: 1.15 + Math.random() * 0.2 }); } }
    f.puff = Math.max(0, f.puff - dt * 1.4);
    f.h.group.rotation.set(0, Math.atan2(cam.x - fq.x, cam.z - fq.z), 0);
    f.h.pivot.scale.y = 1 + Math.abs(Math.sin(f.puff * 18)) * 0.12 * Math.min(1, f.puff);
  }
}
// the catfish's fight. Under the water he is a dark shadow circling the pool (bubbles over it), now and then turning
// back; he comes up for air to spit mud at her (a brown shadow where each lands). A tap on a lantern as his shadow
// passes it flashes the fireflies in his eyes: belly up he floats to that bank, and the staff can reach him.
const fishShadow = decal(SHADOW_GEO, '#1c2a24', 0.38), MUD_GEO = new THREE.CircleGeometry(1, 28);
const mudShadows = Array.from({ length: 6 }, () => decal(SHADOW_GEO, '#4a3a20', 0.3)), mudSplats = Array.from({ length: 8 }, () => decal(MUD_GEO, '#5a4628', 0.5));
const mudMesh = fxPool(() => { const [pts, paint] = K.mudball(); return makeCard(pts, { paint, paper: H.paper, thickness: 0.04, edgeWidth: 0.03, pxPerUnit: 70, folds: [], back: 'mirror', seed: 985 }); });
const FISH_K = 0.6;   // his circle, as a share of the pool's size
function clearFishFx() {
  for (const b of FS.balls) { H.scene.remove(b.m); b.sh.visible = false; } FS.balls.length = 0;
  for (const s of FS.splats) s.m.visible = false; FS.splats.length = 0;
  fishShadow.visible = false;
}
function fishAppear() {
  FS.mode = 'rise'; FS.t = 0; FS.hp = FISH_MAX(); FS.half = false; FS.a = Math.random() * 6.28; FS.dir = 1; FS.cool = 2.4; FS.deep = 0; FS.x = POOL.x; FS.z = POOL.z;
  for (const l of lanterns) l.cool = 0;
  G.frog = 'fishFight'; ui('stitle7'); save.soon();
  sfxAt('bubbles', POOL, { vol: 1 }); AU.jingle('wake'); setTimeout(() => sfxAt('catfish_splash', POOL, { vol: 1 }), 700);
  note('<small>꾸르르륵… 웅덩이 바닥에서 커다란 그림자가</small>메기 대왕 먹보가 솟아오른다!', 4.6);
  closeShot('boss', bossShot({ x: POOL.x, z: POOL.z }, 1.2, 17, 2.8, fishRig.root), 2.6);
}
function spitMud(p) {
  const n = FS.half ? 3 : 1, lx = p.x + GS.vx * 0.5, lz = p.z + GS.vz * 0.5;
  let dx = lx - FS.x, dz = lz - FS.z; const dd = Math.hypot(dx, dz) || 1; dx /= dd; dz /= dd;
  sfxAt('mud_spit', FS, { vol: 1 });
  for (let k = 0; k < n; k++) {
    const off = (k - (n - 1) / 2) * 2.2, tx = lx - dz * off, tz = lz + dx * off;
    const m = mudMesh(); m.scale.setScalar(1.5); H.scene.add(m);
    const sh = mudShadows.find((s) => !s.visible) || mudShadows[0]; sh.visible = true; sh.position.set(tx, 0.05, tz); sh.scale.setScalar(0.3);
    const from = new THREE.Vector3(FS.x + FS.flip * 2.6, 1.0, FS.z);
    FS.balls.push({ m, sh, t: -k * 0.12, dur: 1.05 / DF().speed, from, to: new THREE.Vector3(tx, 0.3, tz), arc: 4.2 });
  }
}
function fishDazed(l) {
  FS.mode = 'dazed'; FS.t = 0; FS.knocks = 0; FS.at = l.i; FS.from = { x: FS.x, z: FS.z };
  const [gx, gz] = poolAt(LANTERN_A[l.i], 0.74); FS.to = { x: gx, z: gz };
  shake(0.25, 0.16); sfxAt('catfish_groan', FS, { vol: 1, rate: 1.2 }); sfxAt('catfish_splash', FS, { vol: 0.7, rate: 1.2 }); burst(FS.x, 0.6, FS.z, ['#dfeee8', '#ffffff', '#8aa09a'], 24, 1.3);
  if (!FS.told) { FS.told = true; note('<small>번쩍! 눈이 부신 메기 대왕이 배를 뒤집고 둥둥</small>지금이에요, 휘둘러요!', 2.8); }
}
function flashLantern(l) {
  if (l.cool > 0) { note(`<small>돌등 속 반딧불이가 숨을 고르는 중</small>다른 돌등을 써요`, 1.6); AU.sfx('click', { vol: 0.4 }); return; }
  l.flash = 1; l.cool = 5.5 * DF().cool; sfxAt('lantern_glow', l, { vol: 0.9, rate: 1.4 }); burst(l.x, 2.4, l.z, ['#f4ff9a', '#ffffff', '#ffe98a'], 26, 1.6);
  if (['swim', 'surface'].includes(FS.mode) && FS.deep <= 0 && angGap(FS.a, LANTERN_A[l.i]) < 0.72) fishDazed(l);
  else if (!FS.toldMiss) { FS.toldMiss = true; note('<small>번쩍! 하지만 메기는 멀리 있었다</small>그림자가 돌등 곁을 지날 때 쳐요', 2.8); }
}
function fishCalms() {
  FS.mode = 'calm'; FS.t = 0; clearFishFx(); FS.from = { x: FS.x, z: FS.z };
  const L = lanterns[FS.at] || lanterns[0]; FS.to = { x: FS.x, z: FS.z }; fishNpc.x = (FS.x + L.x) / 2; fishNpc.z = (FS.z + L.z) / 2;   // he floats where he fell, by her lantern
  G.frog = 'fishTalk'; ui('stitle7'); AU.jingle('quest'); save.now();
  sfxAt('catfish_groan', FS, { vol: 1, rate: 0.8 }); burst(FS.x, 1.2, FS.z, ['#dfeee8', '#ffffff', '#f4ff9a'], 36, 1.8);
  note('<small>꾸르륵… 메기 대왕이 물 위로 둥실 떠올라 눈을 끔뻑인다</small>메기 대왕에게 말을 걸어 보자', 4.2);
  setTimeout(() => { if (G.frog === 'fishTalk' && !G.talk && !G.dead) startTalk(fishNpc); }, 2200);
}
function strikeMarsh(p) {
  let hit = 0;
  if (G.frog === 'lights') {
    for (const s of swarms) if (!G.swarms[s.i] && Math.hypot(p.x - s.x, p.z - s.z) < 3.1) { catchSwarm(s); hit++; }
    const l = lanterns.find((o) => !G.lit[o.i] && Math.hypot(p.x - o.x, p.z - o.z) < 2.8);
    if (l && inJar() > 0) { lightLantern(l); hit++; } else if (l && !hit) { note('<small>톡!</small>꺼진 돌등이다 · 반딧불이를 먼저 담아 와요', 2.2); hit++; }
  }
  if (G.frog !== 'fishFight') return hit;
  if (FS.mode === 'dazed' && Math.hypot(p.x - FS.x, p.z - FS.z) < 4.8) {
    if (++FS.knocks >= 3) FS.t = Math.max(FS.t, 3.0 * DF().cool);   // the third blow: he shakes it off and rolls over
    FS.hp -= POW(); FS.hurt = 0.3; ui('sprog7'); save.soon();
    AU.sfx('hit', { vol: 0.9 }); sfxAt('catfish_groan', FS, { vol: 0.8, rate: 1.3 }); burst(FS.x, 1.0, FS.z, ['#dfeee8', '#ffffff', '#d8cfa6'], 12);
    if (FS.hp <= 0) { fishCalms(); return 1; }
    if (!FS.half && FS.hp <= FISH_MAX() / 2) { FS.half = true; note('<small>꾸르르륵!</small>메기 대왕이 성났다! 더 빨리 헤엄치고, 깊이 숨었다 나타나요', 3.4); }
    return 1;
  }
  const l = lanterns.find((o) => Math.hypot(p.x - o.x, p.z - o.z) < 2.8);
  if (l) { flashLantern(l); return 1; }
  if (FS.mode === 'surface' && Math.hypot(p.x - FS.x, p.z - FS.z) < 4.8) {
    AU.sfx('click', { vol: 0.6, rate: 0.7 }); burst(FS.x, 1, FS.z, ['#dfeee8', '#8aa09a'], 8, 0.7);
    if (!FS.toldSlip) { FS.toldSlip = true; note('<small>미끌! 메기 대왕의 몸은 너무 미끄러워요</small>돌등을 쳐서 반딧불이 빛으로 눈부시게 해요', 3.2); }
    return 1;
  }
  return hit;
}
function fishStep(t, dt, p, alive) {
  if (!fishRig) return;
  const R = fishRig, cam = H.camera.position, F = FS;
  F.t += dt; if (F.hurt > 0) F.hurt -= dt;
  if (G.frog === 'fish' && (F.wait -= dt) <= 0 && alive && !G.talk && !G.cine && Math.hypot(p.x - POOL.x, p.z - POOL.z) < 18) fishAppear();
  const near = alive && Math.hypot(p.x - POOL.x, p.z - POOL.z) < 30;
  let y = -6, lean = 0, dazed = false, bubbles = false;
  const circle = () => { const [x, z] = poolAt(F.a, FISH_K); F.x = x; F.z = z; };
  if (F.mode === 'sleep') { y = -6; }
  else if (F.mode === 'rise') {   // up in the pool's middle for a look at her, then down again
    F.x = POOL.x; F.z = POOL.z; const k = F.t;
    y = k < 0.7 ? -3 + k / 0.7 * 2.3 : k < 2.0 ? -0.7 + Math.sin(k * 3) * 0.08 : -0.7 - (k - 2.0) / 0.5 * 2.3; lean = k < 1.0 ? 0.25 : 0;
    if (F.t > 0.7 && !F.splashed) { F.splashed = true; burst(F.x, 0.8, F.z, ['#dfeee8', '#ffffff', '#8aa09a'], 30, 1.8); shake(0.3, 0.2); }
    if (F.t > 2.5) { F.splashed = false; F.mode = 'swim'; F.t = 0; F.a = Math.atan2((p.z - POOL.z) / POOL.rz, (p.x - POOL.x) / POOL.rx) + Math.PI; circle(); }
  } else if (F.mode === 'swim') {
    const w = (F.half ? 0.78 : 0.55) * DF().speed;
    if (F.deep > 0) { F.deep -= dt; if (F.deep <= 0) { F.a = Math.random() * 6.28; sfxAt('bubbles', F, { vol: 0.6 }); } }
    else { F.a += F.dir * w * dt; if (Math.random() < dt * (F.half ? 0.22 : 0.12)) F.dir *= -1; if (F.half && Math.random() < dt * 0.07) F.deep = 1.4; }
    circle(); bubbles = F.deep <= 0;
    if (near) F.cool -= dt;
    if (F.cool <= 0 && near && F.deep <= 0) { F.mode = 'surface'; F.t = 0; F.spat = false; sfxAt('catfish_splash', F, { vol: 0.6, rate: 1.3 }); }
  } else if (F.mode === 'surface') {   // up for air: a look at her, a ball of mud (three when he is angry), down again
    circle(); const k = F.t;
    y = k < 0.45 ? -3 + k / 0.45 * 2.25 : k < 1.6 ? -0.75 + Math.sin(k * 4) * 0.06 : -0.75 - (k - 1.6) / 0.45 * 2.25; lean = k > 0.55 && k < 0.85 ? 0.3 : 0;
    if (k > 0.7 && !F.spat) { F.spat = true; if (alive) spitMud(p); }
    if (k > 2.05) { F.mode = 'swim'; F.t = 0; F.cool = (F.half ? 2.4 : 3.4) * DF().cool + Math.random() * 1.2; }
  } else if (F.mode === 'dazed') {   // belly up, drifting to the bank of the lantern that dazzled him; stars
    const k = Math.min(1, F.t / 0.5), e = ease(k); F.x = F.from.x + (F.to.x - F.from.x) * e; F.z = F.from.z + (F.to.z - F.from.z) * e;
    y = 0.1 + Math.sin(F.t * 2.4) * 0.07; dazed = true; lean = Math.sin(F.t * 3) * 0.05;
    if ((F.starT = (F.starT || 0) - dt) <= 0) { F.starT = 0.45; burst(F.x, 2.0, F.z, ['#ffe25a', '#fff2b8'], 6, 0.6); }
    if (F.t > 3.0 * DF().cool + 0.4) { F.mode = 'wake'; F.t = 0; sfxAt('catfish_splash', F, { vol: 0.7 }); burst(F.x, 0.6, F.z, ['#dfeee8', '#ffffff'], 16, 1.1); }
  } else if (F.mode === 'wake') {   // he rolls over and dives back to his circle
    y = -0.6 - F.t / 0.5 * 2.4; F.a = Math.atan2((F.z - POOL.z) / POOL.rz, (F.x - POOL.x) / POOL.rx);
    if (F.t > 0.5) { F.mode = 'swim'; F.t = 0; F.cool = F.half ? 0.6 : 1.8; circle(); }
  } else if (F.mode === 'calm' || F.mode === 'doze') {   // calmed: afloat by the toad's bank, bobbing, bubbles now and then
    const k = Math.min(1, F.t / 1.2), e = ease(k); if (F.mode === 'calm' && F.from) { F.x = F.from.x + (F.to.x - F.from.x) * e; F.z = F.from.z + (F.to.z - F.from.z) * e; }
    y = (G.talk && talkWho === fishNpc ? -0.25 : -0.75) + Math.sin(t * 1.3) * 0.06; if (Math.random() < dt * 0.4) burst(F.x + F.flip * 2.4, 0.3, F.z, ['#dfeee8', '#ffffff'], 2, 0.4);
  }
  // bubbles trail his shadow; the shadow under the water while he is down
  if (bubbles && (F.bub -= dt) <= 0) { F.bub = 0.3; burst(F.x + (Math.random() - 0.5) * 2, 0.25, F.z + (Math.random() - 0.5) * 1.2, ['#e4f2ee', '#ffffff'], 3, 0.45); if (Math.random() < 0.12 && near) sfxAt('bubbles', F, { vol: 0.35 }); }
  const down = F.mode === 'swim' || (F.mode === 'surface' && y < -1.5) || F.mode === 'wake';
  const shT = down && F.deep <= 0 ? 0.55 : 0; F.sh += (shT - F.sh) * (1 - Math.exp(-dt * 6));
  fishShadow.visible = F.sh > 0.01; fishShadow.material.opacity = F.sh;
  if (fishShadow.visible) { const tx = -Math.sin(F.a) * POOL.rx * F.dir, tz = Math.cos(F.a) * POOL.rz * F.dir; fishShadow.position.set(F.x, 0.06, F.z); fishShadow.rotation.z = groundAng(tx, tz); fishShadow.scale.set(4.2, 1.4, 1); }
  // the mud balls fly; their shadows darken and grow; a splat stays a little
  for (let i = F.balls.length - 1; i >= 0; i--) {
    const b = F.balls[i]; b.t += dt; if (b.t < 0) { b.m.visible = false; continue; } b.m.visible = true; const u = Math.min(1, b.t / b.dur);
    b.m.position.lerpVectors(b.from, b.to, u); b.m.position.y += Math.sin(u * Math.PI) * b.arc; b.m.rotation.set(0, Math.atan2(cam.x - b.m.position.x, cam.z - b.m.position.z), b.t * 8);
    b.sh.material.opacity = 0.12 + 0.4 * u; b.sh.scale.setScalar(0.4 + 1.1 * u);
    if (u < 1) continue;
    H.scene.remove(b.m); b.sh.visible = false; F.balls.splice(i, 1);
    sfxAt('mud_spit', b.to, { vol: 0.7, rate: 0.8 }); burst(b.to.x, 0.5, b.to.z, ['#5a4628', '#7a6440', '#4f7a3a'], 14, 1.0);
    if (alive && Math.hypot(p.x - b.to.x, p.z - b.to.z) < 1.5) hurtHero({ B: { dmg: F.half ? 2 : 1 } });
    const m = mudSplats.find((s) => !s.visible) || mudSplats[0]; m.visible = true; m.position.set(b.to.x, 0.04, b.to.z); F.splats.push({ m, t: 0, life: 3 });
  }
  for (let i = F.splats.length - 1; i >= 0; i--) {
    const s = F.splats[i]; s.t += dt; const r = 1.3 * Math.min(1, s.t / 0.2); s.m.scale.set(r, r * 0.8, r); s.m.material.opacity = 0.5 * Math.min(1, (s.life - s.t) / 0.8);
    if (s.t >= s.life) { s.m.visible = false; F.splats.splice(i, 1); }
  }
  // the rig: the card faces the lens, sunk below the water's face as far as y says; belly up while dazed
  R.root.visible = y > -2.9; R.root.position.set(F.x, y, F.z);
  R.face.rotation.y = Math.atan2(cam.x - F.x, cam.z - F.z);
  R.body.visible = !dazed; R.dazed.visible = dazed;
  const wantF = F.mode === 'swim' ? (-Math.sin(F.a) * F.dir >= 0 ? 1 : -1) : p.x >= F.x ? 1 : -1;
  F.flip += (wantF - F.flip) * (1 - Math.exp(-dt * 6)); if (Math.abs(F.flip) < 0.3) F.flip = 0.3 * Math.sign(wantF);
  R.face.scale.set(FISH_S * F.flip, FISH_S * (dazed ? 1.35 : 1), FISH_S); R.face.rotation.z = lean * Math.sign(F.flip) + (F.hurt > 0 ? 0.12 : 0);
}
function resetFishFight() {
  if (G.frog !== 'fishFight') return;
  clearFishFx(); FS.mode = 'sleep'; FS.deep = 0; G.frog = 'fish'; FS.wait = 1.5; for (const l of lanterns) l.cool = 0; ui('stitle7');
}
// the stage as the save says (and after the page opens)
function applyMarshStage() {
  if (!toadH) return;
  clearFishFx(); FS.hp = FISH_MAX(); FS.half = false; FS.t = 0; FS.deep = 0; FS.from = null;
  for (const s of swarms) { s.x = s.home[0]; s.z = s.home[1]; s.vx = s.vz = 0; }
  frogs.forEach((f, i) => { f.h.group.visible = i < 3 ? !!G.lit[i] : G.frog === 'done'; });
  for (const l of lanterns) { l.cool = 0; l.flash = 0; }
  if (frogAt('fishTalk')) { const [cx, cz] = poolAt(TOAD_A, 0.6); FS.mode = 'doze'; FS.x = cx; FS.z = cz; fishNpc.x = cx; fishNpc.z = cz + 1.6; }
  else { FS.mode = 'sleep'; FS.x = POOL.x; FS.z = POOL.z; fishNpc.x = POOL.x; fishNpc.z = POOL.z; if (G.frog === 'fish') FS.wait = 1.5; }
}
// the pearl: while nothing is after her, her hurts mend, a heart every 20 seconds
function pearlStep(dt, p) {
  if (!G.pearl || G.dead || G.won || G.hp >= G.maxHp) { G.pearlT = 0; return; }
  const chased = legendBattle() || beasts.some((b) => !b.dead && !b.dormant && Math.hypot(b.h.group.position.x - p.x, b.h.group.position.z - p.z) < 11);
  if (chased) { G.pearlT = Math.min(G.pearlT, 10); return; }
  if ((G.pearlT += dt) < 20) return;
  G.pearlT = 0; G.hp = Math.min(G.maxHp, G.hp + 1); ui('hearts');
  burst(p.x, 2.6, p.z, ['#f4f0e8', '#e8dff0', '#ffffff'], 10, 0.8); AU.sfx('crystal_chime', { vol: 0.45, rate: 1.5 });
}
// the jar's fireflies round her (the swarms she carries, and the toad's gift for good)
function carriedStep(t, p) {
  const n = G.ffjar ? 8 : G.frog === 'lights' ? Math.min(carried.n, inJar() * 6) : 0;
  carried.m.visible = n > 0; if (n) flyCloud(carried, p.x, 2.0, p.z, 1.1, t, n);
}
function marshStep(t, dt, p, alive) { toadStep(t, dt, p, alive); swarmsStep(t, dt, p, alive); lanternsStep(t, dt, p); fishStep(t, dt, p, alive); pearlStep(dt, p); carriedStep(t, p); }
// the toad's and the catfish's lines
const SAY_TOAD = {
  meet: () => ({ lines: ['개굴… 거기 누구냐? 눈이 침침해서 원… 아, 지나가는 길손이로구나.',
    '나는 이 늪에서 백 년을 산 <b>두꺼비</b>란다. 늪 개구리들의 <b>합창단</b>을 이끌고 있지.',
    '그런데 요즘 늪이 캄캄해졌어. 밤마다 늪을 밝히던 <b>반딧불이</b>들이 안개 속으로 흩어져 돌아오질 않는구나. 이 <b>깊은 웅덩이</b> 둘레의 <b>돌등 세 개</b>도 다 꺼져 버렸고.',
    '캄캄하니 개구리들이 무서워서 노래를 못 해. 늪 곳곳의 다른 웅덩이 가에 반딧불이 <b>세 무리</b>가 헤매고 있을 게다.',
    '반딧불이는 겁이 많아 스르르 달아난단다. 몰아넣고 지팡이로 살살 휘저어 병에 담아 오너라. 그리고 꺼진 돌등을 <b>톡</b> 치면 그 안으로 들어갈 거다.'],
    then: () => { setFrog('lights'); } }),
  lights: () => ({ lines: [litN() ? `돌등이 ${litN()}개 밝혀졌구나. 개구리들이 하나둘 연잎 위로 올라오는구먼.` : '반딧불이 무리는 늪의 다른 웅덩이 가에서 반짝이고 있을 게다.',
    inJar() ? '병 속의 반딧불이는 꺼진 돌등을 톡 쳐서 넣어 주렴.' : '스르르 달아나거든 몰아넣고 가까이에서 휘두르려무나.'] }),
  fish: () => ({ lines: ['저 웅덩이 바닥에는 <b>메기 대왕 먹보</b>가 산단다. 웅덩이가 끓는 걸 보니 단단히 성이 났구나…',
    '먹보는 물속에선 그림자만 보이고, 몸이 미끌미끌해서 지팡이가 안 들어. 하지만 반딧불이 빛에는 눈이 부셔 꼼짝을 못 하지.',
    '그림자가 돌등 곁을 지날 때 돌등을 톡 쳐라. 번쩍하면 배를 뒤집고 둥둥 뜰 게다.'] }),
  back: () => ({ lines: ['뭐라고? 먹보 녀석이 시끄러워서 잠을 못 자 돌등을 껐다고? 허허허, 그 녀석은 백 년 전에도 잠투정이 심했지.',
    '그렇다면 오늘부터 우리 합창단은 밤마다 먹보를 위해 <b>자장가</b>를 부르마. 들어 보련? 개굴개굴, 개굴개굴…',
    '고맙다, 길손아. 반딧불이 몇 마리가 너를 따라가고 싶다는구나. 이 <b>반딧불이 병</b>을 가져가거라. <small>반딧불이 병 · 반딧불이가 곁을 맴돌고, 광산 등불이 더 밝아져요</small>'],
    then: () => { G.ffjar = true; ui('qstaff'); setFrog('done', false); AU.jingle('win'); frogs[3].h.group.visible = true; FS.sing = 0.6; FS.mode = 'doze'; save.now();
      burst(TOAD_AT[0], 2.4, TOAD_AT[1], ['#f4ff9a', '#6aa848', '#ffffff'], 30, 1.4); note('<small>두꺼비 영감의 선물</small>반딧불이 병 · 반딧불이가 곁을 맴돌아요', 4.6); } }),
  done: () => ({ lines: ['개굴… 들리니? 우리 합창단이 다시 노래한단다. 먹보도 코를 골며 잘 자고.', '반딧불이들 잘 데리고 다니거라.'] }),
};
SAY_TOAD.fishFight = SAY_TOAD.fishTalk = SAY_TOAD.fish;
const SAY_FISH = {
  fishTalk: () => ({ lines: ['꾸르륵… 아이고 눈부셔. 그만, 그만하게 꼬마 손님.',
    '나는 이 웅덩이 바닥에서 삼백 년째 낮잠을 자는 <b>메기 대왕 먹보</b>일세. 그런데 요즘 밤마다 개구리들이 어찌나 울어 대는지, 한숨도 못 잤다네.',
    '그래서 물방울을 뿜어 돌등을 꺼 버리고, 반딧불이들을 안개 속으로 쫓아 버렸지. 캄캄하면 개구리들도 조용해질 테니까.',
    '…허허, 생각해 보니 내가 심술을 부렸군. 두꺼비 영감과 이야기해 보겠네. 자장가라면 들어 줄 만하지.',
    '이건 미안한 마음일세. 웅덩이 바닥에서 주운 <b>늪 진주</b>야. 지니고 있으면 다친 데가 천천히 아문다네. <small>늪 진주 · 짐승에게 쫓기지 않을 때 마음이 조금씩 차올라요</small>'],
    then: () => { G.pearl = true; ui('qstaff'); setFrog('back'); FS.mode = 'doze'; sfxAt('bubbles', FS, { vol: 0.7 });
      note('<small>메기 대왕의 선물</small>늪 진주 · 쫓기지 않을 때 마음이 조금씩 차올라요', 4.2); setTimeout(() => note(`<small>안개 늪의 반딧불이</small>${KQUEST.back.title}`, 3.4), 4300); } }),
  back: () => ({ lines: ['두꺼비 영감에게 가 보게. 꾸르륵.'] }),
  done: () => ({ lines: ['개구리들 자장가가 제법이야… 하아암… 꾸르륵.', '진주는 잘 지니고 있나? 꾸르르…'] }),
};
// ---- the hollow's stone tale (an eighth line in the ledger: '돌'). On the hollow's west lawn a ring of five singing
// stones stands silent: the old goat who has grazed the hollow for a hundred winters remembers the wind playing them,
// but they have forgotten their song. He hums it a phrase at a time and she taps the stones in his order (three
// phrases, each longer). With the song back the scree shakes and the rock pangolin rolls out, sure someone is after
// his stones: curled up he is a ball no staff can dent, and he bowls at her across the lawn. Stood before a stone she
// can sidestep and let him butt it: the stone rings out, and he lies on his back dazed, his soft belly bare. Calmed, he
// owns that the stones' song was his lullaby: without it he could not sleep and rolled about the hollow grumbling. He
// teaches her his roll (Shift), and the goat gives her his bell (a heart more).
const ROCK_ORDER = ['none', 'meet', 'song', 'roll', 'rollFight', 'rollTalk', 'back', 'done'];
const rockAt = (s) => ROCK_ORDER.indexOf(G.rock) >= ROCK_ORDER.indexOf(s);
Object.assign(G, { rock: 'none', tune: 0, roll: false, bell: false, rollT: 0, rolling: 0, rollDir: [0, 1], toldDull: false });
const PANGO_MAX = () => Math.ceil(20 * DF().beastHp), TUNE_LEN = [3, 4, 5], PANGO_S = 1.4;
const goatSpot = () => ({ x: goatNpc.x, z: goatNpc.z }), ringSpot = () => ({ x: RING.x, z: RING.z + 2.5 }), pangoSpot = () => ({ x: pangoNpc.x, z: pangoNpc.z });
const PS = { mode: 'hide', t: 0, hp: 0, x: PANGO_DEN[0], z: PANGO_DEN[1], dx: 0, dz: 1, go: 0, half: false, hurt: 0, flip: 1, knocks: 0, wait: 0, told: false, toldHard: false, toldMiss: false,
  from: null, to: null, spin: 0, dust: 0, hitHero: false, star: 0, again: false, zz: 0 };
const SONG = { mode: 'idle', t: 0, seq: [], at: 0, wait: 1, idle: 0, queue: null, gap: 0.6, pt: 0, after: null, vol: 0.9, told: false, wind: 8 };
const RQUEST = {
  none: { title: '', prog: () => '', to: () => null },
  meet: { title: '골짜기 서쪽의 산양 울음소리', prog: () => '돌기둥이 둥글게 선 풀밭', to: goatSpot },
  song: { title: '울림돌의 노래 되찾기', prog: () => `가락 ${G.tune}/3 · ${SONG.mode === 'play' ? '들은 차례대로 울림돌을 톡톡 쳐요' : SONG.mode === 'listen' ? '잘 들어 봐요…' : '울림돌 사이로 가요'}`, to: ringSpot },
  roll: { title: '돌무더기가 우르르 흔들린다', prog: () => '울림돌 곁으로 가 봐요', to: ringSpot },
  rollFight: { title: '천산갑 데굴대왕 진정시키기', prog: () => (PS.mode === 'dazed' ? `지금이에요! 배를 쳐요 · 기운 ${Math.max(0, PS.hp)}/${PANGO_MAX()}` : `울림돌 앞에 섰다가 옆으로 비켜요 · 기운 ${Math.max(0, PS.hp)}/${PANGO_MAX()}`), to: ringSpot },
  rollTalk: { title: '데굴대왕에게 말 걸기', prog: () => '눈을 끔뻑이며 앉아 있다', to: pangoSpot },
  back: { title: '산양 할아버지에게 알리기', prog: () => '데굴대왕의 사연을 전해요', to: goatSpot },
  done: { title: '', prog: () => '', to: () => null },
};
const rockLive = () => G.rock !== 'none' && G.rock !== 'done';
function setRock(id, announce = true) {
  G.rock = id; ui('stitle8'); save.soon();
  if (announce && RQUEST[id].title) { note(`<small>골짜기의 울림돌</small>${RQUEST[id].title}`); AU.jingle('quest'); }
}
// the stones: each faces the lens, glows in its own colour as it rings and wobbles when struck; once the tale is done
// they keep a faint glow and the wind plays a phrase on them now and then
function ringStone(s, vol = 0.9, k = 1) {
  s.ring = Math.max(s.ring, k); s.wob = 1;
  sfxAt('stone_chime', s, { vol, rate: STONE_RATE[s.i] });
  burst(s.x, 2.5 * STONE_S[s.i], s.z, [STONE_GLOW[s.i], '#ffffff', '#fff2c8'], 9, 0.8);
}
function dullStone(s) { s.wob = 1; sfxAt('stone_buzz', s, { vol: 0.8 }); burst(s.x, 1.6, s.z, ['#8f897a', '#cfc8b8'], 6, 0.6); }
function stonesStep(t, dt, p) {
  const cam = H.camera.position, sing = rockAt('rollTalk');
  for (const s of ringStones) {
    s.ring = Math.max(0, s.ring - dt * 1.4); s.wob = Math.max(0, s.wob - dt * 2.2);
    const base = sing ? 0.22 + 0.1 * Math.sin(t * 1.3 + s.i * 1.1) : 0;
    s.k += (base + s.ring * 3.4 - s.k) * (1 - Math.exp(-dt * 14)); s.set(Math.max(0, s.k));
    const q = s.h.group.position; s.h.group.rotation.set(0, Math.atan2(cam.x - q.x, cam.z - q.z), Math.sin(s.wob * 22) * 0.06 * s.wob);
  }
  if (sing && G.rock !== 'rollTalk' && !SONG.queue && Math.hypot(p.x - RING.x, p.z - RING.z) < 26 && (SONG.wind -= dt) <= 0) {
    SONG.wind = 13 + Math.random() * 8; playPhrase(newPhrase(4 + Math.floor(Math.random() * 2)), 0.5, null, 0.45);
  }
}
const nearStone = (p, r, fx = 0, fz = 0) => { let best = null, bs = 1e9;   // the nearest in reach, the one she faces first
  for (const s of ringStones) { const dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz); if (d > r) continue; const sc = d - 0.7 * (dx * fx + dz * fz) / (d || 1); if (sc < bs) { bs = sc; best = s; } } return best; };
const newPhrase = (n) => { const q = []; while (q.length < n) { const i = Math.floor(Math.random() * 5); if (i !== q[q.length - 1]) q.push(i); } return q; };
function playPhrase(seq, gap, then, vol = 0.9) { Object.assign(SONG, { queue: seq.slice(), gap, pt: 0.2, after: then, vol }); }
function phraseStep(dt) {
  const S = SONG; if (!S.queue || (S.pt -= dt) > 0) return;
  if (S.queue.length) { ringStone(ringStones[S.queue.shift()], S.vol); S.pt = S.gap; }
  else { const f = S.after; S.queue = null; S.after = null; f?.(); }
}
// the goat's tune: he hums a phrase on the stones, she plays it back; a wrong stone thuds and he hums it again
function listen(again = false) {
  const S = SONG; S.mode = 'listen'; S.at = 0; S.idle = 0; ui('sprog8');
  sfxAt('goat_bleat', goatH.group.position, { vol: 0.55, rate: 1.1 }); goatH.hum = 1.2;
  if (!again) note(`<small>음매에~ 산양 할아버지가 울림돌을 흥얼거린다</small>잘 들어 봐요 · 가락 ${G.tune + 1}/3`, 2.6);
  playPhrase(S.seq, 0.72, () => { S.mode = 'play'; S.idle = 0; ui('sprog8');
    if (!S.told) { S.told = true; note('<small>이제 네 차례다</small>들은 차례대로 울림돌 앞에 서서 톡톡 쳐요', 3.2); } }, 0.95);
}
function tapStone(s) {
  const S = SONG; S.idle = 0;
  if (s.i !== S.seq[S.at]) {
    dullStone(s); S.mode = 'wrong'; S.wait = 1.5; ui('sprog8');
    note('<small>퉁… 음이 틀렸다</small>다시 들려주마, 잘 들어 봐요', 2.2); return;
  }
  ringStone(s, 1); S.at++;
  if (S.at < S.seq.length) return;
  G.tune++; save.now(); ui('sprog8');
  if (G.tune < 3) {
    S.mode = 'clear'; S.wait = 2.4; AU.jingle('quest'); sfxAt('goat_bell', goatH.group.position, { vol: 0.6 });
    note(`<small>울림돌이 맑게 운다!</small>가락 ${G.tune}/3 · 다음 가락은 조금 더 길어요`, 2.6); return;
  }
  S.mode = 'finale'; S.wait = 99; AU.jingle('quest');
  setTimeout(() => playPhrase([0, 2, 4, 3, 1, 2, 3, 4, 2, 0], 0.34, songDone, 1), 900);
}
function songDone() {
  SONG.mode = 'idle'; setRock('roll', false); PS.wait = 2.4;
  sfxAt('ground_rumble', { x: PANGO_DEN[0], z: PANGO_DEN[1] }, { vol: 1 }); shake(0.5, 0.6); sound(0.6, true);
  burst(PANGO_DEN[0], 1.0, PANGO_DEN[1], ['#8f897a', '#a9a293', '#cfc8b8'], 24, 1.6);
  note('<small>다섯 울림돌이 다 함께 노래한다! …그런데 서쪽 돌무더기가 우르르</small>무언가가 깨어났다!', 4.2);
}
function songStep(t, dt, p, alive) {
  phraseStep(dt);
  if (G.rock !== 'song') return;
  const S = SONG, d = Math.hypot(p.x - RING.x, p.z - RING.z), here = alive && d < 12 && !G.talk && !G.cine && !G.busy;
  if (['listen', 'play', 'wrong'].includes(S.mode) && !(alive && d < 17)) { S.mode = 'idle'; S.wait = 1.2; S.queue = null; ui('sprog8'); return; }
  if (S.mode === 'idle') { if (here && (S.wait -= dt) <= 0) { S.seq = newPhrase(TUNE_LEN[G.tune]); listen(); } }
  else if (S.mode === 'wrong' || S.mode === 'clear') {
    if ((S.wait -= dt) <= 0) { if (S.mode === 'clear') S.seq = newPhrase(TUNE_LEN[G.tune]); if (here) listen(S.mode === 'wrong'); else { S.mode = 'idle'; S.wait = 1; } }
  } else if (S.mode === 'play' && (S.idle += dt) > 12) { note('<small>음매~ 잊어버렸느냐?</small>다시 한 번 들려주마', 2.2); listen(true); }
}
// the goat faces her and bleats now and then; he bobs as he hums
function goatStep(t, dt, p, alive) {
  if (!goatH) return;
  const cam = H.camera.position, q = goatH.group.position;
  if (G.rock === 'none' && G.mode === 'play' && G.started && alive && G.power >= 2 && G.quest !== 'meet' && Math.hypot(p.x - RING.x, p.z - RING.z) < 24) {
    setRock('meet', false); AU.jingle('quest'); setTimeout(() => sfxAt('goat_bleat', q, { vol: 0.9 }), 300);
    note('<small>음매에에~ 어디선가 산양 울음소리</small>돌기둥이 둥글게 선 풀밭의 산양에게 가 보자', 4.4);
  }
  if (rockLive() && G.rock !== 'rollFight' && Math.random() < dt * 0.05 && Math.hypot(p.x - q.x, p.z - q.z) < 28) sfxAt('goat_bleat', q, { vol: 0.45, rate: 0.95 + Math.random() * 0.15 });
  const want = p.x >= q.x ? 1 : -1; goatH.pivot.scale.x += (want - goatH.pivot.scale.x) * (1 - Math.exp(-dt * 6)); if (Math.abs(goatH.pivot.scale.x) < 0.3) goatH.pivot.scale.x = 0.3 * want;
  const talking = G.talk && talkWho === goatNpc; goatH.hum = Math.max(0, (goatH.hum || 0) - dt) + (SONG.mode === 'listen' ? dt : 0);
  goatH.group.rotation.set(0, Math.atan2(cam.x - q.x, cam.z - q.z), talking ? Math.sin(t * 6) * 0.04 : goatH.hum > 0 ? Math.sin(t * 7) * 0.05 : Math.sin(t * 0.8) * 0.02);
  goatH.pivot.scale.y = 1 + (talking ? Math.abs(Math.sin(t * 9)) * 0.04 : Math.sin(t * 1.6) * 0.012);
}
// ---- the pangolin's fight. He comes out of his den rolling and takes his stand on the lawn's south side, across from
// her: up on his feet he glares and paws the ground (a dusty track shows the line he means), then curls up and bowls
// along it. A stone in his way rings out and lays him on his back, dazed; a crag or a tree only shakes him; past the
// lawn's edge he skids to a stop. Angry (half his strength gone) he rolls faster, and after a miss bowls again at once.
const rollTrack = decal(new THREE.PlaneGeometry(1, 1), '#4a3418', 0.3);
const inRing = (x, z, k = 1) => ((x - RING.x) / (RING.rx * k)) ** 2 + ((z - RING.z) / (RING.rz * k)) ** 2 < 1;
function standSpot(p) {
  const ah = Math.atan2(p.z - RING.z, p.x - RING.x);
  for (let k = 0; k < 12; k++) {
    let a = (ah + Math.PI) + (Math.random() - 0.5) * (0.8 + k * 0.2); a = ((a % 6.2832) + 6.2832) % 6.2832; if (a > Math.PI) a = Math.random() < 0.5 ? 0.5 : 2.6;
    a = Math.max(0.45, Math.min(2.7, a)); const x = RING.x + Math.cos(a) * RING.rx * 0.78, z = RING.z + Math.sin(a) * RING.rz * 0.78;
    if (walk.surface(x, z) && Math.hypot(p.x - x, p.z - z) > 6) return { x, z };
  }
  return { x: RING.x + (p.x < RING.x ? 6 : -6), z: RING.z + 6.5 };
}
function rollTo(to, mode = 'go') { PS.mode = mode; PS.t = 0; PS.from = { x: PS.x, z: PS.z }; PS.to = to; const d = Math.hypot(to.x - PS.x, to.z - PS.z) || 1; PS.dx = (to.x - PS.x) / d; PS.dz = (to.z - PS.z) / d; PS.go = d; }
function pangoAppear(p) {
  PS.hp = PANGO_MAX(); PS.half = false; PS.x = PANGO_DEN[0]; PS.z = PANGO_DEN[1]; PS.knocks = 0; PS.again = false;
  rollTo(standSpot(p), 'enter');
  G.rock = 'rollFight'; ui('stitle8'); save.soon();
  sfxAt('ground_rumble', PS, { vol: 1 }); AU.jingle('wake'); shake(0.5, 0.4); setTimeout(() => sfxAt('pangolin_roll', PS, { vol: 1 }), 300);
  burst(PS.x, 1.0, PS.z, ['#8f897a', '#a9a293', '#cfc8b8'], 30, 1.8);
  note('<small>우르르르… 돌무더기에서 비늘 덮인 공이 굴러 나온다</small>천산갑 데굴대왕이다!', 4.4);
  closeShot('boss', bossShot({ x: (PANGO_DEN[0] + RING.x) / 2, z: (PANGO_DEN[1] + RING.z) / 2 + 2 }, 1.2, 18, 3.4, pangoRig.root), 2.8);
}
function pangoAim() { PS.mode = 'aim'; PS.t = 0; PS.hitHero = false; sfxAt('pangolin_grunt', PS, { vol: 0.9 }); }
function bonk(s) {
  PS.mode = 'dazed'; PS.t = 0; PS.knocks = 0; PS.x -= PS.dx * 0.6; PS.z -= PS.dz * 0.6; rollTrack.visible = false;
  ringStone(s, 1.1, 1.6); sfxAt('pangolin_bonk', s, { vol: 1 }); shake(0.45, 0.3); sound(0.6, false);
  burst(PS.x, 1.4, PS.z, ['#ffe25a', '#fff2b8', STONE_GLOW[s.i]], 22, 1.4); ui('sprog8');
  if (!PS.told) { PS.told = true; note('<small>꽈당! 울림돌에 머리를 박고 벌러덩</small>지금이에요, 말랑한 배를 쳐요!', 2.8); }
}
function pangoCalms() {
  PS.mode = 'calm'; PS.t = 0; rollTrack.visible = false; PS.from = { x: PS.x, z: PS.z };
  const h = hero(), rest = [PANGO_REST, [PANGO_REST[0] - 4.5, PANGO_REST[1] + 1.4], [PANGO_REST[0] + 4.5, PANGO_REST[1] + 1.4]].find(([x, z]) => Math.hypot(h.x - x, h.z - z) > 3.6) || PANGO_REST;
  PS.to = { x: rest[0], z: rest[1] }; pangoNpc.x = rest[0]; pangoNpc.z = rest[1] + 1.8;
  G.rock = 'rollTalk'; ui('stitle8'); AU.jingle('quest'); save.now();
  sfxAt('pangolin_grunt', PS, { vol: 0.8, rate: 0.8 }); burst(PS.x, 1.2, PS.z, ['#ffe25a', '#ffffff', '#cfc8b8'], 36, 1.8);
  note('<small>데굴대왕이 데굴데굴 굴러가 울림돌 곁에 털썩 앉는다</small>데굴대왕에게 말을 걸어 보자', 4.2);
  setTimeout(() => { if (G.rock === 'rollTalk' && !G.talk && !G.dead) startTalk(pangoNpc); }, 2400);
}
function strikeRock(p) {
  const a = heading(), s = nearStone(p, 2.7, Math.sin(a), Math.cos(a));
  if (G.rock === 'rollFight') {
    if (PS.mode === 'dazed' && Math.hypot(p.x - PS.x, p.z - PS.z) < 4.2) {
      if (++PS.knocks >= 3) PS.t = Math.max(PS.t, 3.2 * DF().cool);   // the third blow: he rolls over and up
      PS.hp -= POW(); PS.hurt = 0.3; ui('sprog8'); save.soon();
      AU.sfx('hit', { vol: 0.9 }); sfxAt('pangolin_grunt', PS, { vol: 0.8, rate: 1.3 }); burst(PS.x, 1.0, PS.z, ['#e8c4b0', '#ffffff', '#8a6440'], 12);
      if (PS.hp <= 0) { pangoCalms(); return 1; }
      if (!PS.half && PS.hp <= PANGO_MAX() / 2) { PS.half = true; note('<small>씩씩! 데굴대왕이 단단히 화가 났다</small>더 빨리 구르고, 놓치면 곧장 다시 굴러와요', 3.4); }
      return 1;
    }
    if (PS.mode !== 'hide' && PS.mode !== 'dazed' && Math.hypot(p.x - PS.x, p.z - PS.z) < 3.2) {
      AU.sfx('click', { vol: 0.8, rate: 0.6 }); burst(PS.x, 1.2, PS.z, ['#8a6440', '#cfc8b8'], 8, 0.7);
      if (!PS.toldHard) { PS.toldHard = true; note('<small>딱! 비늘이 바위처럼 단단해요</small>울림돌에 머리를 박게 해야 해요', 3.0); }
      return 1;
    }
    if (s) { ringStone(s, 0.6); return 1; }
    return 0;
  }
  if (!s) return 0;
  if (G.rock === 'song' && SONG.mode === 'play') { tapStone(s); return 1; }
  if (G.rock === 'song' && SONG.mode === 'listen') { note('<small>쉿</small>먼저 끝까지 들어 봐요', 1.4); AU.sfx('click', { vol: 0.4 }); return 1; }
  if (rockAt('roll')) { ringStone(s, 0.8); return 1; }
  dullStone(s);
  if (!G.toldDull) { G.toldDull = true; note(`<small>퉁…</small>${rockAt('meet') ? '울림돌이 아직 노래를 잊은 채다' : '오래된 돌기둥이 둔한 소리를 낸다'}`, 2.2); }
  return 1;
}
function pangoStep(t, dt, p, alive) {
  if (!pangoRig) return;
  const R = pangoRig, cam = H.camera.position, P = PS, cool = DF().cool;
  P.t += dt; if (P.hurt > 0) P.hurt -= dt;
  if (G.rock === 'roll' && (P.wait -= dt) <= 0 && alive && !G.talk && !G.cine && Math.hypot(p.x - RING.x, p.z - RING.z) < 18) pangoAppear(p);
  if (G.rock === 'rollFight' && P.mode === 'hide') { P.x = PANGO_DEN[0]; P.z = PANGO_DEN[1]; rollTo(standSpot(p), 'enter'); }
  let pose = 'body', spinV = 0, hop = 0, lean = 0;
  const step = (sp) => { const k = Math.min(P.go, sp * dt); P.x += P.dx * k; P.z += P.dz * k; P.go -= k; spinV = sp; return P.go <= 0.01; };
  if (P.mode === 'hide') { R.root.visible = false; rollTrack.visible = false; return; }
  if (P.mode === 'enter' || P.mode === 'go') {   // rolling to his stand (not at her)
    pose = 'ball'; if (step((P.half ? 11 : 9) * DF().speed)) pangoAim();
  } else if (P.mode === 'aim') {   // up on his feet across from her, glaring, pawing; the track he means to take
    let dx = p.x - P.x, dz = p.z - P.z; const d = Math.hypot(dx, dz) || 1; P.dx = dx / d; P.dz = dz / d;
    hop = Math.abs(Math.sin(P.t * 9)) * 0.12; lean = Math.sin(P.t * 18) * 0.04;
    if ((P.dust -= dt) <= 0) { P.dust = 0.25; burst(P.x - P.dx * 1.2, 0.3, P.z - P.dz * 1.2, ['#cdb48a', '#e4d6b0'], 4, 0.6); }
    rollTrack.visible = true; rollTrack.material.opacity = 0.26 + 0.18 * (0.5 + 0.5 * Math.sin(P.t * 12));
    rollTrack.position.set(P.x + P.dx * 9, 0.06, P.z + P.dz * 9); rollTrack.rotation.z = groundAng(P.dx, P.dz); rollTrack.scale.set(18, 2.2, 1);
    if (P.t > (P.half ? 0.85 : 1.35) * cool) { P.mode = 'curl'; P.t = 0; sfxAt('pangolin_grunt', P, { vol: 0.7, rate: 1.4 }); }
  } else if (P.mode === 'curl') {   // tucked into a ball, a hop, a spin in place: the line is set, she can step aside
    pose = 'ball'; spinV = 6 + P.t * 30; hop = Math.sin(Math.min(1, P.t / 0.4) * Math.PI) * 0.5;
    rollTrack.material.opacity = 0.5;
    if (P.t > 0.42) { P.mode = 'roll'; P.t = 0; P.go = 26; sfxAt('pangolin_roll', P, { vol: 1 }); }
  } else if (P.mode === 'roll') {   // bowling along the line: a stone dazes him, a crag shakes him, the lawn's edge stops him
    pose = 'ball'; const sp = (P.half ? 17 : 13) * DF().speed; let end = null;
    for (let k = 0; k < 3 && !end; k++) {
      const st = Math.min(P.go, sp * dt / 3); P.x += P.dx * st; P.z += P.dz * st; P.go -= st;
      const s = ringStones.find((o) => Math.hypot(o.x - P.x, o.z - P.z) < 1.5); if (s) { end = 'stone'; bonk(s); break; }
      if (!walk.surface(P.x + P.dx * 1.1, P.z + P.dz * 1.1)) { end = 'crag'; break; }
      if (!inRing(P.x, P.z) || P.go <= 0) end = 'edge';
    }
    spinV = sp; if ((P.dust -= dt) <= 0) { P.dust = 0.08; burst(P.x - P.dx, 0.3, P.z - P.dz, ['#cdb48a', '#e4d6b0', '#a9a293'], 3, 0.6); }
    if (alive && !P.hitHero && Math.hypot(p.x - P.x, p.z - P.z) < 1.6) { P.hitHero = true; hurtHero({ B: { dmg: P.half ? 2 : 1 } }); shake(0.3, 0.2); }
    if (end === 'crag') { P.mode = 'stagger'; P.t = 0; rollTrack.visible = false; sfxAt('pangolin_bonk', P, { vol: 0.7, rate: 1.3 }); shake(0.25, 0.2); burst(P.x + P.dx, 1.2, P.z + P.dz, ['#8f897a', '#cfc8b8'], 12, 1.0);
      if (!P.toldMiss) { P.toldMiss = true; note('<small>쿵! 바위에 부딪혔지만 끄떡없다</small>울림돌이어야 해요 · 울림돌 앞에 서 있다가 비켜요', 3.2); } }
    else if (end === 'edge') { P.mode = 'skid'; P.t = 0; rollTrack.visible = false; }
  } else if (P.mode === 'skid') {   // past the lawn's edge: he skids, uncurls, turns
    pose = P.t < 0.4 ? 'ball' : 'body'; spinV = Math.max(0, 10 - P.t * 25); const k = Math.max(0, 0.4 - P.t) * 6 * dt; if (inRing(P.x + P.dx * k, P.z + P.dz * k, 1.08)) { P.x += P.dx * k; P.z += P.dz * k; }
    if (P.t > 0.8 * cool) { if (P.half && !P.again && inRing(P.x, P.z, 1.05)) { P.again = true; pangoAim(); } else { P.again = false; rollTo(standSpot(p)); } }
  } else if (P.mode === 'stagger') {   // shaking his head after a crag
    lean = Math.sin(P.t * 20) * 0.12 * Math.max(0, 1 - P.t);
    if ((P.star -= dt) <= 0) { P.star = 0.4; burst(P.x, 2.2, P.z, ['#ffe25a', '#fff2b8'], 4, 0.5); }
    if (P.t > 1.0 * cool) { P.again = false; rollTo(standSpot(p)); }
  } else if (P.mode === 'dazed') {   // on his back by the stone, legs in the air; stars
    pose = 'dazed'; lean = Math.sin(P.t * 3) * 0.04;
    if ((P.star -= dt) <= 0) { P.star = 0.45; burst(P.x, 1.9, P.z, ['#ffe25a', '#fff2b8'], 6, 0.6); }
    if (P.t > 3.2 * cool + 0.4) { P.mode = 'wake'; P.t = 0; sfxAt('pangolin_grunt', P, { vol: 0.8 }); }
  } else if (P.mode === 'wake') {   // he rolls back onto his feet and off to a new stand
    pose = P.t < 0.25 ? 'dazed' : 'body'; hop = Math.sin(Math.min(1, P.t / 0.5) * Math.PI) * 0.4;
    if (P.t > 0.6) { P.again = false; rollTo(standSpot(p)); }
  } else if (P.mode === 'calm') {   // calmed: he rolls slowly to the ring's middle and sits up
    const k = Math.min(1, P.t / 1.4), e = ease(k); P.x = P.from.x + (P.to.x - P.from.x) * e; P.z = P.from.z + (P.to.z - P.from.z) * e;
    pose = k < 1 ? 'ball' : 'body'; spinV = k < 1 ? 4 : 0; if (k >= 1) P.mode = 'sit';
  } else if (P.mode === 'sit') { const talking = G.talk && talkWho === pangoNpc; hop = talking ? Math.abs(Math.sin(t * 8)) * 0.06 : 0; }
  else if (P.mode === 'doze') {   // asleep in a ball by the stones, a puff of breath now and then
    pose = 'ball'; hop = Math.sin(t * 1.6) * 0.03;
    if ((P.zz -= dt) <= 0) { P.zz = 2.2; if (Math.hypot(p.x - P.x, p.z - P.z) < 30) burst(P.x + 0.8, 2.6, P.z, ['#ffffff', '#e8eef4'], 3, 0.4); }
  }
  // the rig: the card faces the lens; the ball spins about its middle as it rolls
  R.root.visible = true; R.root.position.set(P.x, hop, P.z);
  R.face.rotation.y = Math.atan2(cam.x - P.x, cam.z - P.z);
  R.body.visible = pose === 'body'; R.dazed.visible = pose === 'dazed'; R.spin.visible = pose === 'ball';
  const sx = P.mode === 'roll' || P.mode === 'go' || P.mode === 'enter' || P.mode === 'curl' || P.mode === 'skid' ? P.dx : p.x - P.x, wantF = sx >= 0 ? 1 : -1;
  P.flip += (wantF - P.flip) * (1 - Math.exp(-dt * 8)); if (Math.abs(P.flip) < 0.3) P.flip = 0.3 * wantF;
  R.face.scale.set(PANGO_S * P.flip, PANGO_S, PANGO_S); R.face.rotation.z = lean * Math.sign(P.flip) + (P.hurt > 0 ? 0.12 : 0);
  P.spin -= spinV * dt / 1.2; R.spin.rotation.z = P.spin;
}
function resetPangoFight() {
  if (G.rock !== 'rollFight') return;
  rollTrack.visible = false; PS.mode = 'hide'; G.rock = 'roll'; PS.wait = 1.5; PS.x = PANGO_DEN[0]; PS.z = PANGO_DEN[1]; ui('stitle8');
}
// the stage as the save says (and after the page opens)
function applyRockStage() {
  if (!goatH) return;
  rollTrack.visible = false; PS.hp = PANGO_MAX(); PS.half = false; PS.t = 0; PS.again = false;
  Object.assign(SONG, { mode: 'idle', wait: 1.2, queue: null, after: null });
  if (rockAt('rollTalk')) { PS.mode = G.rock === 'rollTalk' ? 'sit' : 'doze'; PS.x = PANGO_REST[0]; PS.z = PANGO_REST[1]; pangoNpc.x = PANGO_REST[0]; pangoNpc.z = PANGO_REST[1] + 1.8; }
  else { PS.mode = 'hide'; PS.x = PANGO_DEN[0]; PS.z = PANGO_DEN[1]; if (G.rock === 'roll') PS.wait = 1.5; }
}
// her roll (the pangolin's gift): Shift tumbles her a few steps forward, out of harm's way while she rolls
const ROLL_TIME = 0.34, ROLL_COOL = 0.9, ROLL_SPEED = 15;
let rollNode0 = null;
const HOP_TIME = 0.2, HOP_COOL = 0.95, HOP_SPEED = 14;   // before that gift Shift is a quick hop aside: half as far, a blink of safety
function heroRoll() {
  if (G.dead || G.won || G.talk || G.busy || G.cine || G.rolling > 0 || G.rollT > 0 || G.mode !== 'play') return;
  const a = heading(); G.rollDir = [Math.sin(a), Math.cos(a)]; G.hopping = !G.roll; const T = G.hopping ? HOP_TIME : ROLL_TIME; G.rolling = T; G.rollT = G.hopping ? HOP_COOL : ROLL_COOL; G.dodge = G.t + T + 0.06; G.invuln = Math.max(G.invuln, T + (G.hopping ? 0.06 : 0.15)); G.atkNext = false;
  AU.sfx('swing', { vol: 0.55, rate: G.hopping ? 0.95 : 0.7 }); const p = hero(); burst(p.x, 0.4, p.z, ['#cdb48a', '#e4d6b0'], 8, 0.7);
}
function heroRollStep(dt) {
  if (G.rollT > 0) G.rollT -= dt;
  const node = H.hero?.pivot.children[0]; if (!node) return;
  rollNode0 ??= node.position.clone();
  if (G.rolling > 0) {
    G.rolling -= dt; const hop = G.hopping, k = Math.min(1, 1 - Math.max(0, G.rolling) / (hop ? HOP_TIME : ROLL_TIME)), th = hop ? 0 : ease(k) * Math.PI * 2, c = 1.5, sp = hop ? HOP_SPEED : ROLL_SPEED;
    { const h = G.stop > 0 ? 0.06 : 1; H.heroWind = { x: G.rollDir[0] * sp * h, z: G.rollDir[1] * sp * h }; }
    node.rotation.x = hop ? 0.22 * Math.sin(k * Math.PI) : th; node.position.set(rollNode0.x, rollNode0.y + c * (1 - Math.cos(th)) + Math.sin(k * Math.PI) * (hop ? 0.8 : 0.35), rollNode0.z - c * Math.sin(th));
    if (G.rolling <= 0) { H.heroWind = null; node.rotation.x = 0; node.position.copy(rollNode0); const p = hero(); burst(p.x, 0.3, p.z, ['#cdb48a', '#e4d6b0'], 6, 0.6); }
  }
}
function rockStep(t, dt, p, alive) { goatStep(t, dt, p, alive); stonesStep(t, dt, p); songStep(t, dt, p, alive); pangoStep(t, dt, p, alive); heroRollStep(dt); }
// the goat's and the pangolin's lines
const SAY_GOAT = {
  meet: () => ({ lines: ['음매에… 이 늙은이 울음소리를 듣고 왔느냐? 허허, 반갑구나, 작은 길손.',
    '나는 이 골짜기에서 백 번의 겨울을 난 <b>산양</b>이란다. 여기 둥글게 선 돌기둥들이 보이느냐? 골짜기의 <b>울림돌</b>이지.',
    '옛날엔 바람이 불 때마다 이 다섯 돌이 노래를 불렀단다. 골짜기 짐승들이 그 노래를 들으며 잠들었지. 그런데 언제부턴가 돌들이 노래를 잊어버렸어.',
    '나는 아직 그 가락을 기억한단다. 내가 울림돌로 한 소절씩 들려줄 테니, 너는 <b>들은 차례대로</b> 울림돌 앞에 서서 톡톡 쳐 다오.',
    '세 소절을 다 맞히면 돌들도 노래를 떠올릴 게다. 자, 울림돌 사이로 가 보렴.'],
    then: () => { setRock('song'); SONG.mode = 'idle'; SONG.wait = 1.4; } }),
  song: () => ({ lines: [G.tune ? `벌써 ${G.tune}소절을 되찾았구나! 돌들이 기억을 되살리고 있어.` : '울림돌 사이에 서면 내가 가락을 들려주마.',
    '잘 듣고, 들은 차례대로 쳐야 한다. 틀리면 다시 들려줄 테니 걱정 말거라.'] }),
  roll: () => ({ lines: ['이 소리는… 서쪽 돌무더기 밑에 사는 <b>천산갑 데굴대왕</b>이 깼구나!',
    '그 녀석 등비늘은 바위보다 단단해서 지팡이가 안 들어. 하지만 머리는 약하지.',
    '<b>울림돌 앞에 서 있다가</b>, 녀석이 공처럼 굴러오면 옆으로 비켜라. 울림돌에 머리를 박으면 벌러덩 나자빠질 게다. 그때 말랑한 <b>배</b>를 치거라!'] }),
  back: () => ({ lines: ['뭐라고? 데굴대왕이 울림돌 노래를 자장가 삼아 자던 녀석이었다고? 허허허, 그래서 그리 성을 내며 굴러다녔구먼.',
    '이제 바람이 불 때마다 울림돌이 노래할 테니 녀석도 푹 자겠지. 이 늙은이도 오랜만에 그 노래를 들으니 젊어지는 것 같구나.',
    '고맙다, 길손아. 이 <b>산양 방울</b>을 받거라. 내가 젊어서 골짜기 꼭대기까지 오를 때 달던 방울이란다. 방울 소리가 기운을 북돋아 줄 게다. <small>산양 방울 · 최대 마음 +1</small>'],
    then: () => { G.bell = true; G.bonusHp++; fitHp(); G.hp = G.maxHp; ui('hearts'); ui('qstaff'); setRock('done', false); AU.jingle('win'); sfxAt('goat_bell', goatH.group.position, { vol: 1 }); PS.mode = 'doze'; SONG.wind = 1.5; save.now();
      burst(GOAT_AT[0], 2.4, GOAT_AT[1], ['#d8a83a', '#ffffff', '#ffe25a'], 30, 1.4); note('<small>산양 할아버지의 선물</small>산양 방울 · 최대 마음 +1', 4.6); } }),
  done: () => ({ lines: ['들리느냐? 바람이 울림돌을 타고 노래한단다.', '데굴대왕은 저기서 코를 골며 자는구나. 허허.'] }),
};
SAY_GOAT.rollFight = SAY_GOAT.roll; SAY_GOAT.rollTalk = () => ({ lines: ['데굴대왕이 얌전해졌구나. 녀석에게 무슨 일인지 물어보렴.'] });
const SAY_PANGO = {
  rollTalk: () => ({ lines: ['아이고 머리야… 띠잉— 아직도 머리가 울리네. 그만, 그만하자, 꼬마야.',
    '나는 저 돌무더기 밑에 사는 <b>천산갑 데굴대왕</b>이다. 이 울림돌 노래는… 사실 내 <b>자장가</b>였어. 바람이 노래를 불러 주면 둥글게 말고 쿨쿨 잤지.',
    '그런데 돌들이 노래를 잊은 뒤로 도무지 잠이 안 오는 거야. 그래서 골짜기를 데굴데굴 굴러다니며 심술을 부렸지.',
    '오늘 갑자기 노래가 들리길래, 누가 내 돌을 훔쳐 가는 줄 알고 달려 나왔단다. …미안하다.',
    '노래를 돌려준 답례로 내 <b>구르기 비법</b>을 알려 주마. 몸을 동그랗게 말고 데굴! 구르는 동안엔 아무것도 너를 다치게 못 해. <small>데굴 구르기 · Shift 키가 폴짝 비켜서기 대신 멀리 구르기로 바뀌어요 (구르는 동안 다치지 않아요)</small>'],
    then: () => { G.roll = true; ui('qstaff'); setRock('back'); sfxAt('pangolin_roll', PS, { vol: 0.6, rate: 1.2 });
      note('<small>데굴대왕의 선물</small>데굴 구르기 · 이제 Shift 키로 훨씬 멀리 굴러요', 4.2); setTimeout(() => note(`<small>골짜기의 울림돌</small>${RQUEST.back.title}`, 3.4), 4300); } }),
  back: () => ({ lines: ['산양 영감에게 가 보거라. 나는 여기서… 하아암… 한숨 자련다.'] }),
  done: () => ({ lines: ['쿨… 쿨… 음냐, 자장가가 좋구나…'] }),
};
// ---- the plateau's snowman tale (a ninth line in the ledger: '눈'). On the plateau's east side a little snow hare
// lives alone in a snow house. Every winter she builds a snowman for company, and every winter something huge knocks
// it flat in the night. She is too small to roll the big balls: she asks for three, a big one, a middling one, a
// small one (a ball grows as it rolls; too big a ball can be smashed on a rock or a tree and begun again). With the
// snowman up the ground shakes: the old woolly mammoth of the ice field comes stamping into the yard. His fur is too
// thick for any staff, but a good snowball kicked into him (or one he charges into) knocks him down, and then she can
// reach his face. Calmed, he owns that he is the last of his kind on the plateau: the snowmen looked like friends
// from afar, and every time he ran up to hug one it fell apart. He teaches her his snowball throw (F) and the hare
// gives her her mittens (a heart more); the two of them keep the snowman together.
const MAM_ORDER = ['none', 'meet', 'build', 'stomp', 'mamFight', 'mamTalk', 'back', 'done'];
const mamAt = (s) => MAM_ORDER.indexOf(G.mam) >= MAM_ORDER.indexOf(s);
Object.assign(G, { mam: 'none', sm: [], snowbag: false, mitts: false, toldBall: false, throwT: 0 });
const MAM_MAX = () => Math.ceil(24 * DF().beastHp), MAM_S = 1.0, BALL_GROW = 0.042, BALL_MAX = 1.5, BALL_KICK = 15;
const SIZE_OK = [(r) => r >= 1.15, (r) => r >= 0.8 && r < 1.15, (r) => r < 0.8], SIZE_NAME = ['큰', '중간', '작은'], SNOWMAN_R = [1.3, 0.96, 0.64];
const ballClass = (r) => (r >= 1.15 ? 0 : r >= 0.8 ? 1 : 2);
const kidSpot = () => ({ x: kidNpc.x, z: kidNpc.z }), siteSpot = () => ({ x: SITE[0], z: SITE[1] + 3 }), mamSpot = () => ({ x: mamNpc.x, z: mamNpc.z });
const MM = { mode: 'hide', t: 0, hp: 0, x: MAM_DEN[0], z: MAM_DEN[1], dx: 0, dz: 1, go: 0, half: false, hurt: 0, flip: 1, knocks: 0, cool: 0, wait: 0, ring: null, hitHero: false,
  star: 0, dust: 0, told: false, toldFur: false, toldSmall: false, from: null, to: null, zz: 0, pick: 0 };
const NQUEST = {
  none: { title: '', prog: () => '', to: () => null },
  meet: { title: '고원 동쪽의 작은 울음소리', prog: () => '눈 덮인 마당의 눈토끼 집', to: kidSpot },
  build: { title: '눈사람 만들기', prog: () => `쌓은 눈덩이 ${SM.n}/3 · ${SIZE_NAME[SM.n] ?? ''} 눈덩이를 굴려 와요${SM.hint ? ' · ' + SM.hint : ''}`, to: siteSpot },
  stomp: { title: '쿵… 쿵… 무언가 다가온다', prog: () => '눈사람 곁으로 가 봐요', to: siteSpot },
  mamFight: { title: '눈보라 매머드 진정시키기', prog: () => (MM.mode === 'down' ? `지금이에요! 지팡이로 쳐요 · 기운 ${Math.max(0, MM.hp)}/${MAM_MAX()}` : `큰 눈덩이를 차서 맞혀요 · 기운 ${Math.max(0, MM.hp)}/${MAM_MAX()}`), to: siteSpot },
  mamTalk: { title: '매머드에게 말 걸기', prog: () => '눈사람 뒤에 털썩 앉아 있다', to: mamSpot },
  back: { title: '눈토끼 꼬마에게 알리기', prog: () => '매머드의 사연을 전해요', to: kidSpot },
  done: { title: '', prog: () => '', to: () => null },
};
const mamLive = () => G.mam !== 'none' && G.mam !== 'done';
function setMam(id, announce = true) {
  G.mam = id; ui('stitle9'); save.soon();
  if (announce && NQUEST[id].title) { note(`<small>눈사람 친구</small>${NQUEST[id].title}`); AU.jingle('quest'); }
}
// ---- the snowballs. She pushes one by walking into it (it rolls ahead of her and grows as it goes); a swing of the
// staff beside one kicks it away. A ball that hits a rock or a tree hard bursts; one rolled far out of the yard
// crumbles; either way a fresh small one is waiting at its spot a moment later.
const ballsOn = () => mamAt('build');
function ballReset(b, r = mamAt('stomp') ? 0.72 : 0.5) {
  b.x = b.home[0]; b.z = b.home[1]; b.r = r; b.vx = b.vz = 0; b.mode = 'free'; b.t = 0; b.roll = 0; b.kick = 0;
}
function ballBurst(b, wait = 1.4) {
  sfxAt('snowball_thud', b, { vol: 0.8 }); burst(b.x, b.r, b.z, ['#ffffff', '#e8eef4', '#cfdbe4'], 14 + Math.round(b.r * 10), 0.8 + b.r * 0.6);
  b.mode = 'gone'; b.t = wait; b.root.visible = false; b.sh.visible = false;
}
// moves a ball, rolling: false where the way is blocked (a rock, a tree, the snowman, the world's edge)
function moveBall(b, dx, dz) {
  const d = Math.hypot(dx, dz); if (d < 1e-5) return true;
  const ux = dx / d, uz = dz / d, nx = b.x + dx, nz = b.z + dz;
  if (!walk.surface(nx + ux * b.r * 0.9, nz + uz * b.r * 0.9) || !walk.surface(nx, nz)) return false;
  b.x = nx; b.z = nz; b.r = Math.min(BALL_MAX, b.r + d * BALL_GROW); b.roll += d;
  const cam = H.camera.position, rx = cam.z - b.z, rz = -(cam.x - b.x), rl = Math.hypot(rx, rz) || 1;   // the lens's right, on the ground
  b.rot -= (dx * rx + dz * rz) / rl / Math.max(0.3, b.r);
  if (b.roll > 1.2) { b.roll = 0; sfxAt('snow_crunch', b, { vol: 0.35 + b.r * 0.2, rate: 1.25 - b.r * 0.3 }); }
  return true;
}
function kickBall(b, fx, fz) {
  b.vx = fx * BALL_KICK; b.vz = fz * BALL_KICK; b.kick = 1.2;
  AU.sfx('swing', { vol: 0.6, rate: 1.2 }); sfxAt('snow_crunch', b, { vol: 0.8, rate: 0.9 }); burst(b.x, b.r * 0.6, b.z, ['#ffffff', '#e8eef4'], 8, 0.7);
}
const ballShadows = () => { for (const b of BALLS) b.sh ??= decal(SHADOW_GEO, '#6a7a90', 0.2); };
function ballsStep(t, dt, p, alive) {
  ballShadows(); const on = ballsOn(), cam = H.camera.position;
  for (const b of BALLS) {
    if (!on || b.mode === 'off') { b.root.visible = false; b.sh.visible = false; if (on && b.mode === 'off') ballReset(b); continue; }
    if (b.mode === 'gone') { if ((b.t -= dt) <= 0) { ballReset(b); burst(b.x, 0.6, b.z, ['#ffffff', '#e8eef4'], 8, 0.6); } continue; }
    if (b.mode === 'stack') {   // rising onto the snowman: the ball the snowman now shows takes its place; this one goes home
      b.t += dt; const k = Math.min(1, b.t / 0.5); b.root.position.y = ease(k) * 2; b.root.scale.setScalar(1 - k * 0.6);
      if (k >= 1) { b.root.scale.setScalar(1); b.root.position.y = 0; b.mode = 'gone'; b.t = 1.2; b.root.visible = false; b.sh.visible = false; }
      continue;
    }
    // she pushes it: it keeps just out of her way, along the line from her to it
    if (alive && !G.talk) {
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz), keep = b.r + 0.5;
      if (d < keep && d > 1e-3) {
        const push = keep - d;
        moveBall(b, dx / d * push, dz / d * push);   // stuck against something, it stays (she walks through the drift)
      }
    }
    // rolling on (a kick, a gust): slows in the snow; a hard knock on a rock bursts it
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > 0.05) {
      const n = Math.ceil(sp * dt / 0.3); let hitWall = false;
      for (let k = 0; k < n && !hitWall; k++) if (!moveBall(b, b.vx * dt / n, b.vz * dt / n)) hitWall = true;
      if (hitWall) { if (sp > 7) { ballBurst(b); if (G.mam === 'build' && !G.toldBall) { G.toldBall = true; note('<small>퍽! 눈덩이가 부서졌다</small>제자리에 작은 눈덩이가 새로 생겨요', 2.6); } continue; } b.vx = b.vz = 0; }
      const f = Math.exp(-dt * 2.2); b.vx *= f; b.vz *= f; if (Math.hypot(b.vx, b.vz) < 0.3) b.vx = b.vz = 0;
    }
    if (b.kick > 0) b.kick -= dt;
    if (Math.hypot(b.x - YARD.x, b.z - YARD.z) > YARD.r + 9) { ballBurst(b, 1.0); continue; }
    if (G.mam === 'build') siteCheck(b);
    if (G.mam === 'mamFight' && b.mode === 'free') ballVsMammoth(b);
    // the rig
    b.root.visible = true; b.root.position.set(b.x, 0, b.z); b.root.rotation.y = Math.atan2(cam.x - b.x, cam.z - b.z);
    b.spin.position.y = b.r; b.spin.scale.setScalar(b.r); b.spin.rotation.z = b.rot;
    b.sh.visible = true; b.sh.position.set(b.x, 0.05, b.z); b.sh.scale.setScalar(b.r * 1.05);
  }
  if (G.mam === 'build') {   // the ledger names the nearest ball's size as she comes up to it
    let best = null, bd = 6; for (const b of BALLS) if (b.mode === 'free') { const d = Math.hypot(b.x - p.x, b.z - p.z) - b.r; if (d < bd) { bd = d; best = b; } }
    const hint = best ? `가까운 눈덩이: ${SIZE_NAME[ballClass(best.r)]} 것${ballClass(best.r) === SM.n ? ' ✔' : ''}` : '';
    if (hint !== SM.hint) { SM.hint = hint; ui('sprog9'); }
  }
}
// a ball rolled up to the snowman's patch: the right size goes up, the wrong one bounces back with a word from her
function siteCheck(b) {
  const d = Math.hypot(b.x - SITE[0], b.z - SITE[1]), reach = SM.n ? SM.r[0] * 0.85 + b.r + 0.45 : 1.5;
  if (d > reach || Math.hypot(b.vx, b.vz) > 8 || SM.n >= 3) return;
  const want = SM.n, cls = ballClass(b.r);
  if (SIZE_OK[want](b.r)) {
    SM.r[want] = b.r; SM.n++; b.mode = 'stack'; b.t = 0; G.sm = SM.r.slice(0, SM.n); save.now(); ui('sprog9');
    sfxAt('snow_crunch', { x: SITE[0], z: SITE[1] }, { vol: 1, rate: 0.8 }); burst(SITE[0], 1.4 + want, SITE[1], ['#ffffff', '#e8eef4', '#bfe0f8'], 18, 1.1); AU.sfx('pick', { vol: 0.6 });
    snowmanShow(); snowman.wob = 1; kidHop(1.2);
    if (SM.n < 3) note(`<small>${['바닥', '몸통'][want]} 완성! 솜이가 깡충 뛴다</small>이번엔 ${SIZE_NAME[SM.n]} 눈덩이를 굴려 와요`, 3);
    else snowmanDone();
    return;
  }
  const away = Math.atan2(b.z - SITE[1], b.x - SITE[0]); b.vx = Math.cos(away) * 6; b.vz = Math.sin(away) * 6;
  kidHop(0.5); sfxAt('hare_squeak', hareH.group.position, { vol: 0.7, rate: 0.9 });
  note(cls < want ? `<small>솜이: 너무 커!</small>${want === 2 ? '머리' : '몸통'}로는 커요 · 바위나 나무에 세게 차서 부수면 작은 것부터 다시 굴릴 수 있어요` : `<small>솜이: 너무 작아!</small>${want === 0 ? '바닥' : '몸통'}이 되려면 더 굴려서 키워 와요`, 3.2);
}
// the snowman as the stack stands: each ball on the one below, a face and arms once all three are up
function snowmanShow() {
  if (!snowman) return;
  let y = 0;
  snowman.parts.forEach((g, i) => { const on = i < SM.n, r = SM.r[i] || 0; g.visible = on; if (!on) return; g.position.y = y; g.scale.setScalar(r); g.userData.r = r; g.userData.y = y; y += 2 * r * 0.84; });
  const done = SM.n >= 3; snowman.face.visible = snowman.arms.visible = done;
  if (done) { const [, rm, rh] = SM.r, ym = snowman.parts[1].userData.y, yh = snowman.parts[2].userData.y;
    snowman.face.position.set(0.05 * rh, yh + rh * 0.9, 0.12); snowman.face.scale.setScalar(rh * 1.1);
    snowman.arms.position.set(0, ym + rm * 0.55, -0.15); snowman.arms.scale.setScalar(rm * 1.05); }
}
function snowmanDone() {
  setMam('stomp', false); AU.jingle('win'); kidHop(2.4); MM.wait = 4.5;
  sfxAt('hare_squeak', hareH.group.position, { vol: 1 }); burst(SITE[0], 4.5, SITE[1], ['#ffffff', '#ff8a7a', '#ffd86a', '#bfe0f8'], 40, 1.6);
  note('<small>눈코입을 붙이고 나뭇가지 팔까지! 눈사람 완성!</small>솜이가 눈사람을 꼭 껴안는다', 4);
  setTimeout(() => { if (G.mam !== 'stomp') return; sfxAt('mammoth_trumpet', { x: MAM_DEN[0], z: MAM_DEN[1] }, { vol: 1 }); shake(0.5, 0.35);
    note('<small>뿌우우— 쿵, 쿵! 북쪽 얼음 들판에서 무언가 다가온다</small>솜이: 또 왔어… 눈사람 부수는 그 녀석이야!', 4.4); }, 2600);
}
function snowmanStep(t, dt) {
  if (!snowman) return;
  const cam = H.camera.position, q = snowman.root.position; snowman.wob = Math.max(0, snowman.wob - dt * 2);
  snowman.root.visible = SM.n > 0;
  snowman.root.rotation.set(0, Math.atan2(cam.x - q.x, cam.z - q.z), Math.sin(snowman.wob * 20) * 0.04 * snowman.wob);
}
// the hare child: faces her, hops for joy, hides in her house while the mammoth is about
function kidHop(s) { if (hareH) hareH.hop = Math.max(hareH.hop || 0, s); }
function kidStep(t, dt, p, alive) {
  if (!hareH) return;
  const cam = H.camera.position, q = hareH.group.position;
  if (G.mam === 'none' && G.mode === 'play' && G.started && alive && G.power >= 2 && G.quest !== 'meet' && Math.hypot(p.x - YARD.x, p.z - YARD.z) < 24 && REGION(p.x, p.z) === 'snow') {
    setMam('meet', false); AU.jingle('quest'); setTimeout(() => sfxAt('hare_squeak', q, { vol: 0.8, rate: 0.8 }), 300);
    note('<small>훌쩍… 훌쩍… 어디선가 작은 울음소리</small>고원 동쪽 눈 덮인 마당에 가 보자', 4.4);
  }
  const hide = G.mam === 'mamFight';
  if (hide !== !hareH.group.visible) { hareH.group.visible = !hide; if (hide) burst(q.x, 1.2, q.z, ['#ffffff', '#e8eef4'], 8, 0.6); }
  hareH.hop = Math.max(0, (hareH.hop || 0) - dt);
  const want = p.x >= q.x ? 1 : -1; hareH.pivot.scale.x += (want - hareH.pivot.scale.x) * (1 - Math.exp(-dt * 6)); if (Math.abs(hareH.pivot.scale.x) < 0.3) hareH.pivot.scale.x = 0.3 * want;
  const talking = G.talk && talkWho === kidNpc;
  q.y = hareH.hop > 0 ? Math.abs(Math.sin(t * 10)) * 0.45 : 0;
  hareH.group.rotation.set(0, Math.atan2(cam.x - q.x, cam.z - q.z), talking ? Math.sin(t * 7) * 0.05 : Math.sin(t * 1.1) * 0.02);
  if (mamLive() && !hide && Math.random() < dt * 0.04 && Math.hypot(p.x - q.x, p.z - q.z) < 22) sfxAt('hare_squeak', q, { vol: 0.35, rate: 1 + Math.random() * 0.2 });
}
// ---- the mammoth's fight. He stamps into the yard from the north and lumbers after her. Close by he rears and
// stamps (a ring of snow runs out along the ground); further off he lowers his tusks and charges along a line he
// scrapes first, or raises his trunk and blows a blizzard that shoves her (and the snowballs) back. A big snowball
// kicked into him, or one he charges into, knocks him down for a while; then the staff reaches his face. Angry (half
// his strength gone) he moves quicker and blows harder.
const mamWave = decal(new THREE.RingGeometry(0.82, 1, 64), '#5a7a9a', 0.55), mamTrack = decal(new THREE.PlaneGeometry(1, 1), '#5a7a9a', 0.3);
const mamFan = decal((() => { const s = new THREE.Shape(), a = 0.5; s.moveTo(0, 0); for (let i = 0; i <= 16; i++) { const u = -a + 2 * a * i / 16; s.lineTo(Math.cos(u), Math.sin(u)); } s.lineTo(0, 0); return new THREE.ShapeGeometry(s); })(), '#e8f2fa', 0.35);
const MAM_R = 2.3, STOMP_R = () => (MM.half ? 10 : 8.5);
const inYard = (x, z, m = 0) => Math.hypot(x - YARD.x, z - YARD.z) < YARD.r + m;
function clearMamFx() { mamWave.visible = mamTrack.visible = mamFan.visible = false; MM.ring = null; if (MM.blowing) { H.heroWind = null; MM.blowing = false; } }
const mamBodies = () => (SM.n ? [[SITE[0], SITE[1], MAM_R + SM.r[0] * 0.75], [HARE_HOUSE[0], HARE_HOUSE[1], MAM_R + 1.3]] : [[HARE_HOUSE[0], HARE_HOUSE[1], MAM_R + 1.3]]);   // his bulk against the snowman and the house
function mamMove(dx, dz, m = 1, slide = false) {   // a step, if the snow there is open and inside the yard: 'ok', 'yard' (the edge) or 'wall'
  const go = (ax, az) => {
    const nx = MM.x + ax, nz = MM.z + az;
    if (!inYard(nx, nz, m)) return 'yard';
    if (!walk.surface(nx + Math.sign(ax) * 0.6, nz + Math.sign(az) * 0.6)) return 'wall';
    for (const [cx, cz, r] of mamBodies()) if (Math.hypot(nx - cx, nz - cz) < r && Math.hypot(nx - cx, nz - cz) < Math.hypot(MM.x - cx, MM.z - cz)) return 'wall';
    MM.x = nx; MM.z = nz; return 'ok';
  };
  const r = go(dx, dz); if (r === 'ok' || !slide) return r;
  if (Math.abs(dx) > 1e-4 && go(dx, 0) === 'ok') return 'ok';   // walking, he slides along whatever stopped him
  if (Math.abs(dz) > 1e-4 && go(0, dz) === 'ok') return 'ok';
  return r;
}
function mamAppear() {
  MM.hp = MAM_MAX(); MM.half = false; MM.x = MAM_DEN[0]; MM.z = MAM_DEN[1]; MM.knocks = 0; MM.cool = 1.2; clearMamFx();
  MM.mode = 'enter'; MM.t = 0; MM.from = { x: MM.x, z: MM.z }; MM.to = { x: YARD.x + 2, z: YARD.z - 7 };
  G.mam = 'mamFight'; ui('stitle9'); save.soon();
  sfxAt('mammoth_trumpet', MM, { vol: 1 }); AU.jingle('wake'); shake(0.6, 0.45);
  note('<small>쿠웅, 쿠웅! 하얀 서리를 뒤집어쓴 털북숭이가 마당으로 들어선다</small>눈보라 매머드 뭉게다!', 4.4);
  closeShot('boss', bossShot({ x: YARD.x + 1, z: YARD.z - 8 }, 2.4, 22, 4.6, mamRig.root), 2.8);
}
function mamPick(p) {   // the next move, by how far off she is
  const d = Math.hypot(p.x - MM.x, p.z - MM.z); MM.t = 0;
  if (d < 6.5) { MM.mode = 'rear'; sfxAt('mammoth_trumpet', MM, { vol: 0.7, rate: 1.15 }); return; }
  const r = Math.random();
  if (d > 8 && r < 0.55) { MM.mode = 'aim'; MM.hitHero = false; return; }
  MM.mode = 'blowAim'; const dx = p.x - MM.x, dz = p.z - MM.z, l = Math.hypot(dx, dz) || 1; MM.dx = dx / l; MM.dz = dz / l;
  mamFan.visible = true; mamFan.position.set(MM.x, 0.06, MM.z); mamFan.rotation.z = groundAng(MM.dx, MM.dz); mamFan.scale.setScalar(16);
  sfxAt('mammoth_trumpet', MM, { vol: 0.6, rate: 1.3 });
}
function mamDown(b) {
  MM.mode = 'down'; MM.t = 0; MM.knocks = 0; clearMamFx(); ui('sprog9');
  sfxAt('snowball_thud', MM, { vol: 1 }); sfxAt('mammoth_groan', MM, { vol: 1 }); shake(0.5, 0.35); sound(0.6, false);
  burst(MM.x, 2.8, MM.z, ['#ffffff', '#e8eef4', '#ffe25a'], 30, 1.6);
  if (b) ballBurst(b, 1.6);
  if (!MM.told) { MM.told = true; note('<small>철퍼덕! 눈덩이에 맞고 털썩 주저앉았다</small>지금이에요, 지팡이로 쳐요!', 2.8); }
}
function ballVsMammoth(b) {
  if (!['enter', 'walk', 'rear', 'stomp', 'aim', 'charge', 'skid', 'blowAim', 'blow', 'stagger'].includes(MM.mode)) return;
  const sp = Math.hypot(b.vx, b.vz), d = Math.hypot(b.x - MM.x, b.z - MM.z), charging = MM.mode === 'charge';
  if (d > MAM_R + b.r || (sp < 5 && !charging)) return;
  if (b.r >= 0.85) { mamDown(b); return; }
  ballBurst(b, 1.2); MM.hurt = 0.3; sfxAt('mammoth_groan', MM, { vol: 0.5, rate: 1.3 });
  if (!MM.toldSmall) { MM.toldSmall = true; note('<small>퍽… 꿈쩍도 안 한다</small>좀 더 큰 눈덩이여야 해요 · 굴려서 키운 뒤에 차요', 3); }
}
function mamCalms() {
  MM.mode = 'calm'; MM.t = 0; clearMamFx(); MM.from = { x: MM.x, z: MM.z }; MM.to = { x: MAM_REST[0], z: MAM_REST[1] };
  mamNpc.x = MAM_REST[0]; mamNpc.z = MAM_REST[1] + 2.6;
  G.mam = 'mamTalk'; ui('stitle9'); AU.jingle('quest'); save.now();
  sfxAt('mammoth_groan', MM, { vol: 0.9, rate: 0.85 }); burst(MM.x, 3, MM.z, ['#ffe25a', '#ffffff', '#bfe0f8'], 40, 1.9);
  note('<small>뭉게가 코를 축 늘어뜨리고 눈사람 뒤로 터벅터벅</small>매머드에게 말을 걸어 보자', 4.2);
  setTimeout(() => { if (G.mam === 'mamTalk' && !G.talk && !G.dead) startTalk(mamNpc); }, 2600);
}
function strikeSnow(p) {
  const a = heading(), fx = Math.sin(a), fz = Math.cos(a);
  let hit = 0;
  if (G.mam === 'mamFight' && MM.mode !== 'hide') {
    const d = Math.hypot(p.x - MM.x, p.z - MM.z);
    if (MM.mode === 'down' && d < MAM_R + 2.4) {
      if (++MM.knocks >= 3) MM.t = Math.max(MM.t, 3.4 * DF().cool);   // the third blow: he heaves himself up
      MM.hp -= POW(); MM.hurt = 0.3; ui('sprog9'); save.soon();
      AU.sfx('hit', { vol: 0.9 }); sfxAt('mammoth_groan', MM, { vol: 0.7, rate: 1.2 }); burst(MM.x + MM.flip * 2, 2.6, MM.z, ['#8a6448', '#ffffff', '#ffe25a'], 12);
      if (MM.hp <= 0) { mamCalms(); return 1; }
      if (!MM.half && MM.hp <= MAM_MAX() / 2) { MM.half = true; note('<small>뿌우우우! 뭉게가 단단히 화가 났다</small>더 빨리 움직이고, 눈보라가 더 세져요', 3.4); }
      return 1;
    }
    if (MM.mode !== 'down' && MM.mode !== 'calm' && d < MAM_R + 1.8) {
      AU.sfx('click', { vol: 0.6, rate: 0.5 }); burst(MM.x, 2.2, MM.z, ['#8a6448', '#ffffff'], 8, 0.7); hit = 1;
      if (!MM.toldFur) { MM.toldFur = true; note('<small>푹신… 털이 너무 두꺼워 지팡이가 안 들어요</small>큰 눈덩이를 차서 맞혀요', 3.0); }
    }
  }
  if (!ballsOn()) return hit;
  let best = null, bs = 1e9;
  for (const b of BALLS) { if (b.mode !== 'free') continue; const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz); if (d > b.r + 1.7) continue; if (d > b.r + 0.4 && (dx * fx + dz * fz) / (d || 1) < 0.2) continue; if (d < bs) { bs = d; best = b; } }
  if (best) { kickBall(best, fx, fz); return 1; }
  return hit;
}
function mamStep(t, dt, p, alive) {
  if (!mamRig) return;
  const R = mamRig, cam = H.camera.position, M = MM, cool = DF().cool, spd = DF().speed * (M.half ? 1.3 : 1);
  M.t += dt; if (M.hurt > 0) M.hurt -= dt;
  const dHero = Math.hypot(p.x - M.x, p.z - M.z), near = alive && Math.hypot(p.x - YARD.x, p.z - YARD.z) < YARD.r + 10;
  if (G.mam === 'stomp' && (M.wait -= dt) <= 0 && alive && !G.talk && !G.cine && Math.hypot(p.x - YARD.x, p.z - YARD.z) < 18) mamAppear();
  if (G.mam === 'mamFight' && M.mode === 'hide') { M.x = MAM_DEN[0]; M.z = MAM_DEN[1]; M.mode = 'enter'; M.t = 0; M.from = { x: M.x, z: M.z }; M.to = { x: YARD.x + 2, z: YARD.z - 7 }; }
  let pose = 'stand', hop = 0, lean = 0, walking = false;
  if (M.mode === 'hide') { R.root.visible = false; return; }
  if (M.mode === 'enter') {   // stamping down from the ice field into the yard
    const k = Math.min(1, M.t / 3.2); M.x = M.from.x + (M.to.x - M.from.x) * k; M.z = M.from.z + (M.to.z - M.from.z) * k; walking = true;
    if (k >= 1) { M.mode = 'walk'; M.t = 0; M.cool = 0.8; }
  } else if (M.mode === 'walk') {   // lumbering after her
    if (near && !G.talk) {
      const dx = p.x - M.x, dz = p.z - M.z, l = Math.hypot(dx, dz) || 1; if (l > 4) { mamMove(dx / l * 2.4 * spd * dt, dz / l * 2.4 * spd * dt, 1, true); walking = true; }
      if ((M.cool -= dt) <= 0) mamPick(p);
    } else { const dx = YARD.x - M.x, dz = YARD.z - 6 - M.z, l = Math.hypot(dx, dz); if (l > 1) { mamMove(dx / l * 2 * dt, dz / l * 2 * dt, 1, true); walking = true; } }
    if ((M.pick -= dt) <= 0 && alive && dHero < MAM_R) { M.pick = 1.2; hurtHero({ B: { dmg: 1 } }); }
  } else if (M.mode === 'rear') {   // up on his hind legs, trunk raised
    pose = 'up'; lean = Math.min(1, M.t / 0.7) * 0.32;
    if (M.t > 0.85 * cool) { M.mode = 'stomp'; M.t = 0; M.ring = { r: 0.5, hit: false }; sfxAt('giant_stomp', M, { vol: 1 }); shake(0.45, 0.4); sound(0.6, true); burst(M.x, 0.4, M.z, ['#ffffff', '#e8eef4'], 26, 1.5); }
  } else if (M.mode === 'stomp') {   // down with a thump: a ring of snow runs out along the ground
    lean = Math.max(0, 0.32 - M.t * 3); const r = M.ring;
    if (r) { r.r += dt * 11; mamWave.visible = true; mamWave.position.set(M.x, 0.05, M.z); mamWave.scale.setScalar(r.r); mamWave.material.opacity = 0.6 * Math.max(0, 1 - r.r / (STOMP_R() + 1));
      if (alive && !r.hit && Math.abs(dHero - r.r) < 0.7) { r.hit = true; hurtHero({ B: { dmg: M.half ? 2 : 1 } }); }
      for (const b of BALLS) if (b.mode === 'free' && Math.abs(Math.hypot(b.x - M.x, b.z - M.z) - r.r) < 0.6 && !b.waved) { b.waved = true; const a = Math.atan2(b.z - M.z, b.x - M.x); b.vx += Math.cos(a) * 5; b.vz += Math.sin(a) * 5; }
      if (r.r > STOMP_R()) { M.ring = null; mamWave.visible = false; for (const b of BALLS) b.waved = false; } }
    if (M.t > 1.1 * cool && !M.ring) { M.mode = 'walk'; M.t = 0; M.cool = 1.4 * cool; }
  } else if (M.mode === 'aim') {   // head low, pawing the snow, the line he means to charge along
    const dx = p.x - M.x, dz = p.z - M.z, l = Math.hypot(dx, dz) || 1; M.dx = dx / l; M.dz = dz / l;
    hop = Math.abs(Math.sin(M.t * 8)) * 0.1; lean = -0.06;
    if ((M.dust -= dt) <= 0) { M.dust = 0.25; burst(M.x - M.dx * 2, 0.3, M.z - M.dz * 2, ['#ffffff', '#e8eef4'], 5, 0.7); }
    mamTrack.visible = true; mamTrack.material.opacity = 0.24 + 0.18 * (0.5 + 0.5 * Math.sin(M.t * 12));
    mamTrack.position.set(M.x + M.dx * 10, 0.06, M.z + M.dz * 10); mamTrack.rotation.z = groundAng(M.dx, M.dz); mamTrack.scale.set(20, 3.4, 1);
    if (M.t > (M.half ? 1.0 : 1.4) * cool) { M.mode = 'charge'; M.t = 0; M.go = 22; mamTrack.material.opacity = 0.5; sfxAt('mammoth_trumpet', M, { vol: 0.9, rate: 1.05 }); }
  } else if (M.mode === 'charge') {   // thundering along the line: a big ball in the way bowls him over, a rock or the snowman stops him
    lean = -0.12; walking = true; const sp = (M.half ? 15 : 12) * DF().speed; let end = null;
    for (let k = 0; k < 3 && !end; k++) {
      const st = Math.min(M.go, sp * dt / 3);
      const mv = mamMove(M.dx * st, M.dz * st, 1.5); if (mv !== 'ok') { end = mv === 'wall' ? 'wall' : 'edge'; break; }
      M.go -= st; if (M.go <= 0) end = 'edge';
      const b = BALLS.find((o) => o.mode === 'free' && Math.hypot(o.x - M.x, o.z - M.z) < MAM_R + o.r);
      if (b) { if (b.r >= 0.85) { mamDown(b); end = 'down'; } else ballBurst(b, 1.2); }
    }
    if ((M.dust -= dt) <= 0) { M.dust = 0.08; burst(M.x - M.dx * 2, 0.3, M.z - M.dz * 2, ['#ffffff', '#e8eef4', '#cfdbe4'], 4, 0.8); }
    if (alive && !M.hitHero && dHero < MAM_R + 0.4) { M.hitHero = true; hurtHero({ B: { dmg: 2 } }); shake(0.3, 0.25); }
    if (end === 'wall') { M.mode = 'stagger'; M.t = 0; mamTrack.visible = false; sfxAt('snowball_thud', M, { vol: 0.8, rate: 0.7 }); shake(0.3, 0.25); if (SM.n && Math.hypot(SITE[0] - M.x, SITE[1] - M.z) < 5) snowman.wob = 1; }
    else if (end === 'edge') { M.mode = 'skid'; M.t = 0; mamTrack.visible = false; }
  } else if (M.mode === 'skid' || M.mode === 'stagger') {   // sliding to a stop; shaking his head
    lean = M.mode === 'stagger' ? Math.sin(M.t * 18) * 0.06 * Math.max(0, 1 - M.t) : 0.05;
    if (M.mode === 'skid' && M.t < 0.4) mamMove(M.dx * (0.4 - M.t) * 8 * dt, M.dz * (0.4 - M.t) * 8 * dt, 1.5);
    if (M.mode === 'stagger' && (M.star -= dt) <= 0) { M.star = 0.4; burst(M.x, 4.4, M.z, ['#ffe25a', '#fff2b8'], 4, 0.5); }
    if (M.t > 0.9 * cool) { M.mode = 'walk'; M.t = 0; M.cool = 1.0 * cool; }
  } else if (M.mode === 'blowAim' || M.mode === 'blow') {   // the trunk up: a gust of snow along the fan
    pose = 'up'; const LEN = M.half ? 2.0 : 1.6;
    mamFan.position.set(M.x, 0.06, M.z); mamFan.material.opacity = M.mode === 'blowAim' ? 0.18 + 0.16 * (0.5 + 0.5 * Math.sin(M.t * 12)) : 0.42;
    if (M.mode === 'blowAim' && M.t > 0.95 * cool) { M.mode = 'blow'; M.t = 0; M.blowing = true; sfxAt('snow_gust', M, { vol: 1 }); sfxAt('mammoth_trumpet', M, { vol: 0.8, rate: 0.9 }); }
    if (M.mode === 'blow') {
      const inFan = (x, z) => { const dx = x - M.x, dz = z - M.z, l = Math.hypot(dx, dz); return l < 16 && l > 0.5 && (dx * M.dx + dz * M.dz) / l > Math.cos(0.5); };
      const push = M.half ? 10 : 8; H.heroWind = alive && inFan(p.x, p.z) && !(G.rolling > 0) ? { x: M.dx * push, z: M.dz * push } : null;
      for (const b of BALLS) if (b.mode === 'free' && inFan(b.x, b.z)) { b.vx += M.dx * 14 * dt; b.vz += M.dz * 14 * dt; }
      if (Math.random() < dt * 30) { const a = (Math.random() - 0.5) * 1.0 + Math.atan2(M.dz, M.dx), r = 2 + Math.random() * 12; burst(M.x + Math.cos(a) * r, 1 + Math.random() * 1.5, M.z + Math.sin(a) * r, ['#ffffff', '#e8eef4'], 2, 0.5); }
      if (M.t > LEN) { M.mode = 'walk'; M.t = 0; M.cool = 1.3 * cool; mamFan.visible = false; H.heroWind = null; M.blowing = false; }
    }
  } else if (M.mode === 'down') {   // sat down hard in the snow, dazed; stars
    pose = 'down'; lean = Math.sin(M.t * 3) * 0.02;
    if ((M.star -= dt) <= 0) { M.star = 0.45; burst(M.x + M.flip * 1.8, 4.0, M.z, ['#ffe25a', '#fff2b8'], 6, 0.6); }
    if (M.t > 3.4 * cool + 0.4) { M.mode = 'wake'; M.t = 0; sfxAt('mammoth_groan', M, { vol: 0.8, rate: 1.1 }); }
  } else if (M.mode === 'wake') { pose = M.t < 0.4 ? 'down' : 'stand'; hop = Math.sin(Math.min(1, M.t / 0.6) * Math.PI) * 0.3; if (M.t > 0.8) { M.mode = 'walk'; M.t = 0; M.cool = 0.8 * cool; } }
  else if (M.mode === 'calm') {   // calmed: he plods round behind the snowman and sits
    const k = Math.min(1, M.t / 2.2), e = ease(k); M.x = M.from.x + (M.to.x - M.from.x) * e; M.z = M.from.z + (M.to.z - M.from.z) * e; walking = k < 1;
    if (k >= 1) M.mode = 'sit';
  } else if (M.mode === 'sit') { pose = 'sit'; const talking = G.talk && talkWho === mamNpc; hop = talking ? Math.abs(Math.sin(t * 6)) * 0.08 : Math.sin(t * 1.2) * 0.03; }
  else if (M.mode === 'doze') { pose = 'sit'; hop = Math.sin(t * 1.0) * 0.04; if ((M.zz -= dt) <= 0) { M.zz = 2.6; if (Math.hypot(p.x - M.x, p.z - M.z) < 30) burst(M.x + 3.4 * M.flip, 4.4, M.z, ['#ffffff', '#e8eef4'], 3, 0.45); } }
  if (walking) { hop = Math.abs(Math.sin(t * 5)) * 0.12; if (Math.random() < dt * 2.2) burst(M.x, 0.25, M.z, ['#ffffff', '#e8eef4'], 3, 0.6); }
  // the rig: faces the lens, turns to face where he goes (or her)
  R.root.visible = true; R.root.position.set(M.x, hop, M.z); R.root.rotation.y = Math.atan2(cam.x - M.x, cam.z - M.z);
  for (const k in R.poses) R.poses[k].visible = k === pose;
  const sx = ['charge', 'skid', 'aim'].includes(M.mode) ? M.dx : M.mode === 'enter' || M.mode === 'calm' ? (M.to.x - M.from.x) || 1 : M.mode === 'sit' || M.mode === 'doze' ? (SITE[0] - M.x) : p.x - M.x, wantF = sx >= 0 ? 1 : -1;
  M.flip += (wantF - M.flip) * (1 - Math.exp(-dt * 6)); if (Math.abs(M.flip) < 0.3) M.flip = 0.3 * wantF;
  R.body.scale.set(MAM_S * M.flip, MAM_S, MAM_S); R.body.rotation.z = lean * Math.sign(M.flip) + (M.hurt > 0 ? 0.05 : 0);
}
function resetMamFight() {
  if (G.mam !== 'mamFight') return;
  clearMamFx(); MM.mode = 'hide'; G.mam = 'stomp'; MM.wait = 4; MM.x = MAM_DEN[0]; MM.z = MAM_DEN[1]; ui('stitle9');
  for (const b of BALLS) if (b.mode !== 'off') ballReset(b);
}
// the stage as the save says (and after the page opens)
function applySnowmanStage() {
  if (!hareH) return;
  ballShadows();
  clearMamFx(); MM.hp = MAM_MAX(); MM.half = false; MM.t = 0;
  const built = mamAt('stomp'); SM.n = built ? 3 : Math.min(2, (G.sm || []).length); SM.r = [0, 1, 2].map((i) => (built ? SNOWMAN_R[i] : G.sm?.[i] || 0)); SM.hint = '';
  if (built) { const k = G.sm?.length === 3 ? G.sm : SNOWMAN_R; SM.r = k.slice(0, 3); }
  snowmanShow();
  for (const b of BALLS) { b.mode = 'off'; b.root.visible = false; b.sh.visible = false; }
  if (mamAt('mamTalk')) { MM.mode = G.mam === 'mamTalk' ? 'sit' : 'doze'; MM.x = MAM_REST[0]; MM.z = MAM_REST[1]; mamNpc.x = MAM_REST[0]; mamNpc.z = MAM_REST[1] + 2.6; MM.from = MM.to = { x: MM.x, z: MM.z }; }
  else { MM.mode = 'hide'; MM.x = MAM_DEN[0]; MM.z = MAM_DEN[1]; if (G.mam === 'stomp') MM.wait = 2; }
  hareH.group.visible = G.mam !== 'mamFight';
}
// her snowball throw (the mammoth's gift): F flings a hard-packed snowball the way she faces; it knocks a beast back
// and hurts it a little
const SHOTS = [], THROW_COOL = 0.6;
function throwSnow() {
  if (!G.snowbag || G.dead || G.won || G.talk || G.busy || G.cine || G.throwT > 0 || G.mode !== 'play') return;
  const p = hero(), a = heading(), fx = Math.sin(a), fz = Math.cos(a), m = ballMesh();
  m.position.set(p.x + fx * 0.8, 1.6, p.z + fz * 0.8); H.scene.add(m);
  SHOTS.push({ m, x: m.position.x, z: m.position.z, y: 1.6, vx: fx * 22, vz: fz * 22, t: 0 }); G.throwT = THROW_COOL;
  AU.sfx('swing', { vol: 0.55, rate: 1.4 });
}
function shotsStep(dt) {
  if (G.throwT > 0) G.throwT -= dt;
  const cam = H.camera.position;
  for (let i = SHOTS.length - 1; i >= 0; i--) {
    const s = SHOTS[i]; s.t += dt; s.x += s.vx * dt; s.z += s.vz * dt; s.y = 1.6 + s.t * 1.2 - s.t * s.t * 4;
    s.m.position.set(s.x, s.y, s.z); s.m.rotation.set(0, Math.atan2(cam.x - s.x, cam.z - s.z), s.t * 12);
    let hit = null;
    for (const b of beasts) { if (b.dead || b.dormant) continue; const q = b.h.group.position; if (Math.hypot(q.x - s.x, q.z - s.z) < 1.1 + (b.B.scale - 1) * 0.8) { hit = b; break; } }
    const gone = hit || s.t > 0.75 || s.y < 0.2 || !walk.surface(s.x, s.z);
    if (hit) {
      const q = hit.h.group.position, d = Math.hypot(s.vx, s.vz) || 1; hit.hp -= Math.max(1, Math.floor(G.power / 2)); hit.hurt = 0.3; hit.wind = -1; hit.cool = Math.max(hit.cool, 0.9);
      hit.kx = s.vx / d * 7; hit.kz = s.vz / d * 7; save.soon();
      const [, ouch, r] = BEAST_VOICE[hit.kind]; sfxAt(ouch, q, { vol: 0.6, rate: r });
      if (hit.hp <= 0) defeat(hit); if (G.quest === 'chief' || G.quest === 'bear') ui();
    }
    if (gone) { H.scene.remove(s.m); SHOTS.splice(i, 1); sfxAt('snowball_thud', s, { vol: hit ? 0.8 : 0.45, rate: 1.3 }); burst(s.x, Math.max(0.4, s.y), s.z, ['#ffffff', '#e8eef4', '#cfdbe4'], 8, 0.6); }
  }
}
function snowTaleStep(t, dt, p, alive) { kidStep(t, dt, p, alive); ballsStep(t, dt, p, alive); snowmanStep(t, dt); mamStep(t, dt, p, alive); shotsStep(dt); }
// the hare child's and the mammoth's lines
const SAY_KID = {
  meet: () => ({ lines: ['훌쩍… 어? 누, 누구야? …사람이다! 우와, 고원에 사람이 오다니!',
    '나는 이 눈 집에 사는 <b>눈토끼 솜이</b>야. 여기서 혼자 살아. 그래서 겨울마다 <b>눈사람 친구</b>를 만들어.',
    '그런데 매년 밤만 되면 누가 와서 눈사람을 쿵! 하고 부숴 버려. 그리고 난 너무 작아서 큰 눈덩이를 못 굴려… 훌쩍.',
    '나 좀 도와줄래? 눈덩이는 <b>굴릴수록 커져</b>. 걸어가서 밀면 굴러가고, 지팡이를 휘두르면 뻥 차져!',
    '저기 표시해 둔 자리에 <b>큰 것</b>, <b>중간 것</b>, <b>작은 것</b> 차례로 쌓아 줘. 너무 커지면 바위나 나무에 세게 차서 부수면 돼!'],
    then: () => { setMam('build'); for (const b of BALLS) ballReset(b); } }),
  build: () => ({ lines: [SM.n ? `벌써 ${SM.n}개나 쌓았어! 다음은 <b>${SIZE_NAME[SM.n]}</b> 눈덩이야.` : '먼저 바닥이 될 <b>제일 큰</b> 눈덩이부터! 마당을 빙빙 굴리면 점점 커져.',
    '눈덩이 곁에 가면 크기를 알려 줄게. 너무 크면 바위에 뻥 차서 부숴 버려!'] }),
  stomp: () => ({ lines: ['저 소리… 눈사람 부수는 그 녀석이야! 북쪽 얼음 들판에 사는 <b>털북숭이 매머드</b>!',
    '그 녀석 털은 엄청 두꺼워서 아무것도 안 들어가. 하지만 <b>커다란 눈덩이</b>에 맞으면 엉덩방아를 찧을지도 몰라.',
    '눈덩이를 굴려 크게 만든 다음 녀석한테 <b>뻥 차</b>! 넘어지면 그때 지팡이로 혼내 줘. 난… 난 집에 숨어 있을게!'] }),
  back: () => ({ lines: ['정말? 그 매머드가… 눈사람이랑 친구가 되고 싶어서 그랬던 거야? 꼭 안아 주려다가 부서진 거고?',
    '…나도 그 마음 알아. 혼자는 정말 심심하거든. 이제부턴 뭉게랑 셋이서 눈사람을 지킬 거야!',
    '고마워! 이건 내가 짠 <b>눈토끼 털장갑</b>이야. 이거 끼면 손이 하나도 안 시려. 기운도 펄펄 날걸? <small>눈토끼 털장갑 · 최대 마음 +1</small>'],
    then: () => { G.mitts = true; G.bonusHp++; fitHp(); G.hp = G.maxHp; ui('hearts'); ui('qstaff'); setMam('done', false); AU.jingle('win'); kidHop(2); MM.mode = 'doze'; save.now();
      sfxAt('hare_squeak', hareH.group.position, { vol: 1 }); burst(HARE_AT[0], 2.4, HARE_AT[1], ['#c8402e', '#ffffff', '#3a6aa8'], 30, 1.4); note('<small>솜이의 선물</small>눈토끼 털장갑 · 최대 마음 +1', 4.6); } }),
  done: () => ({ lines: ['뭉게가 눈사람 옆에서 낮잠 자는 거 봐! 쿨쿨~', '눈덩이 굴리고 싶으면 언제든 와! 마당 눈은 내 거지만 너한텐 빌려줄게.'] }),
};
SAY_KID.mamFight = SAY_KID.stomp; SAY_KID.mamTalk = () => ({ lines: ['매, 매머드가 얌전해졌어… 무슨 일인지 네가 물어봐 줄래?'] });
const SAY_MAM = {
  mamTalk: () => ({ lines: ['뿌우… 아이고, 엉덩이야. 그만, 그만. 이제 안 그럴게, 작은 친구.',
    '나는 이 고원에 남은 마지막 <b>매머드 뭉게</b>란다. 옛날엔 동무들이 많았는데… 다들 따뜻한 남쪽으로 떠나 버렸지.',
    '어느 밤 이 마당에서 하얗고 동그란 녀석을 봤어. 멀리서 보니 꼭 아기 매머드 같더구나. 반가워서 달려가 꼭 껴안았는데… 와르르 무너져 버렸어.',
    '그 뒤로 눈사람만 보면 이번엔 안 무너지겠지 하고 또 껴안았단다. 오늘도 그만… 미안하다고 솜이에게 전해 주겠니?',
    '대신 내 <b>눈뭉치 던지기</b>를 알려 주마. 코로 눈을 꽉꽉 뭉쳐 휙! 이 <b>녹지 않는 눈 주머니</b>도 가져가렴. <small>눈뭉치 던지기 · F 키로 바라보는 쪽에 눈뭉치를 던져요 (짐승을 밀쳐 내요)</small>'],
    then: () => { G.snowbag = true; ui('qstaff'); setMam('back'); sfxAt('mammoth_trumpet', MM, { vol: 0.5, rate: 1.2 });
      note('<small>뭉게의 선물</small>녹지 않는 눈 주머니 · F 키로 눈뭉치를 던져요', 4.2); setTimeout(() => note(`<small>눈사람 친구</small>${NQUEST.back.title}`, 3.4), 4300); } }),
  back: () => ({ lines: ['솜이에게 가 보렴. 나는 여기서 이 눈사람 친구를… 살살, 살살 지켜보고 있으마.'] }),
  done: () => ({ lines: ['뿌우~ 이 눈사람은 아무리 봐도 안 질리는구나.', '안아 주고 싶을 땐 코끝으로 살짝만 톡. 솜이가 그렇게 하랬어.'] }),
};
// ---- the forest's acorn tale (a tenth line in the ledger: '도토리'). On the west bank of the forest's brook stands a
// great hollow oak where a squirrel child, Tori, lives. Winter is near and her store is empty: she asks for twelve
// acorns. A blow of the staff shakes three out of a young oak; they bounce and roll (the springy red toadstools throw
// them back up), she picks them up by walking over them, and a cheeky jay swoops down for the ones left lying (a blow
// makes it drop its catch and one more). With the store full, a stag beetle as big as a cart comes droning down: he
// guards the oak and thinks they are hurting it. No staff gets through his back. He snaps his pincers close by, and
// takes off to drop on her out of the sky; let him drop on a springy toadstool and he is flung onto his back, and
// then she can reach his belly. Calmed, he learns that the young oaks all grew from acorns Tori buried and forgot. He
// gives her a plate of his old shell (heavy blows hurt one heart less) and fells a dead tree over the brook for a
// bridge; Tori gives her an acorn necklace (a heart more).
const OAK_ORDER = ['none', 'meet', 'acorns', 'stash', 'beetleFight', 'beetleTalk', 'back', 'done'];
const oakAt = (s) => OAK_ORDER.indexOf(G.oak) >= OAK_ORDER.indexOf(s);
Object.assign(G, { oak: 'none', acorns: 0, shell: false, necklace: false, toldJay: false, toldFar: false });
const ACORN_NEED = 12, BEETLE_MAX = () => Math.ceil(24 * DF().beastHp), BEETLE_S = 0.92;
const BK = { mode: 'hide', t: 0, hp: 0, x: 0, z: 0, y: 0, dx: 1, dz: 0, half: false, hurt: 0, flip: 1, knocks: 0, cool: 0, wait: 0, dives: 0, ring: null, hit: false, from: null, to: null, told: false, toldShell: false, zz: 0, buzz: 0 };
const toriSpot = () => ({ x: toriNpc.x, z: toriNpc.z }), beetleSpot = () => ({ x: beetleNpc.x, z: beetleNpc.z });
const OQUEST = {
  none: { title: '', prog: () => '', to: () => null },
  meet: { title: '서쪽 개울 너머의 큰 참나무', prog: () => '한숨 쉬는 다람쥐를 만나요', to: toriSpot },
  acorns: { title: '토리의 겨울 도토리', prog: () => (G.acorns >= ACORN_NEED ? '도토리를 다 모았어요! 토리에게 가요' : `도토리 ${G.acorns}/${ACORN_NEED} · 어린 참나무를 지팡이로 쳐요`),
    to: () => { if (G.acorns >= ACORN_NEED) return toriSpot(); const p = hero(), l = ACORNS.find((a) => a.mode === 'ground'); if (l) return { x: l.x, z: l.z };
      const o = OAKS.filter((k) => k.rest <= 0).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; return o ? { x: o.x, z: o.z + 1.6 } : null; } },
  stash: { title: '부우웅… 하늘에서 무언가 내려온다', prog: () => '큰 참나무 앞 빈터로', to: () => ({ x: OAK.x, z: OAK.z }) },
  beetleFight: { title: '뿔대장 집게', prog: () => (BK.mode === 'down' ? '지금이에요! 배를 지팡이로 쳐요' : '빨간 버섯 위로 떨어지게 꾀어요') + ` · 기운 ${Math.max(0, BK.hp)}/${BEETLE_MAX()}`, to: () => ({ x: OAK.x, z: OAK.z }) },
  beetleTalk: { title: '뿔대장과 이야기하기', prog: () => '큰 참나무 옆에 웅크리고 있다', to: beetleSpot },
  back: { title: '토리에게 알리기', prog: () => '어린 참나무들의 비밀을 전해요', to: toriSpot },
  done: { title: '', prog: () => '', to: () => null },
};
const oakLive = () => G.oak !== 'none' && G.oak !== 'done';
function setOak(id, announce = true) {
  G.oak = id; ui('stitle10'); save.soon();
  if (announce && OQUEST[id].title) { note(`<small>도토리와 뿔대장</small>${OQUEST[id].title}`); AU.jingle('quest'); }
}
const brookX = (z) => (z < -104 ? -32 + (z + 104) * 4 / 9 : -32 + (z + 104) * 0.1);   // the brook's middle beside the glade
const inGlade = (x, z, m = 0) => Math.hypot(x - OAK.x, z - OAK.z) < OAK.r + m;
// ---- the acorns: shaken out of an oak they fall, bounce and roll to rest; walked over (or caught) they go in the bag
const ACORNS = [], ACORN_MAX = 9;
const acornShade = []; const shadeFor = (a) => { let s = acornShade.find((x) => !x.used); if (!s) { s = { m: decal(SHADOW_GEO, '#2f3a1a', 0.26), used: false }; acornShade.push(s); } s.used = true; a.sh = s; };
function dropAcorn(x, y, z, vx, vz, vy = 1.5) {
  if (ACORNS.length >= ACORN_MAX) return;
  const m = acornMesh(); m.scale.setScalar(1.25); m.position.set(x, y, z); H.scene.add(m);
  const a = { m, x, y, z, vx, vy, vz, mode: 'air', t: 0, spin: 4 + Math.random() * 5, rot: Math.random() * 6 }; shadeFor(a); ACORNS.push(a);
}
function acornGone(a) { H.scene.remove(a.m); a.sh.m.visible = false; a.sh.used = false; const i = ACORNS.indexOf(a); if (i >= 0) ACORNS.splice(i, 1); }
function clearAcorns() { while (ACORNS.length) acornGone(ACORNS[0]); }
function springBoing(s, vol = 0.8) { s.wob = 1; sfxAt('mushroom_boing', s, { vol, rate: 0.95 + Math.random() * 0.15 }); burst(s.x, 1.8, s.z, ['#d8432e', '#fff4dc'], 5, 0.6); }
function shakeOak(o) {
  o.wob = 1; sfxAt('bush_rustle', o, { vol: 0.9, rate: 0.9 }); burst(o.x, 4.4, o.z, ['#64823a', '#7f9c48', '#94b058'], 14, 1.2);
  if (o.rest > 0) { note('<small>후두둑… 잎사귀만 떨어진다</small>이 나무는 조금 쉬게 해 줘요 · 다른 참나무를 쳐 봐요', 2.4); return; }
  o.rest = 16; const p = hero();
  for (let k = 0; k < 3; k++) {   // out over the glade, spread to either side of her
    const base = Math.atan2(p.z - o.z, p.x - o.x) + (k - 1) * 0.75 + (Math.random() - 0.5) * 0.3, v = 2.6 + Math.random() * 2.2;
    dropAcorn(o.x + Math.cos(base) * 1.0, 3.8 + Math.random() * 0.8, o.z + Math.sin(base) * 1.0, Math.cos(base) * v, Math.sin(base) * v);
  }
}
function takeAcorn(a) {
  acornGone(a); G.acorns++; AU.sfx('pick', { vol: 0.8, rate: 1.05 }); burst(a.x, a.y + 0.4, a.z, ['#c79a4e', '#7a5230', C.cream], 8, 0.6); ui('sprog10'); save.soon();
  if (G.acorns >= ACORN_NEED) { toriHop(1.6); sfxAt('squirrel_chatter', toriH.group.position, { vol: 0.9 }); AU.jingle('quest'); note('<small>도토리 열두 알!</small>토리에게 가져다주자', 3); clearAcorns(); jayAway(); }
}
function acornsStep(t, dt, p, alive) {
  const cam = H.camera.position;
  for (const o of OAKS) {
    if (o.rest > 0) o.rest -= dt;
    if (o.wob > 0) { o.wob = Math.max(0, o.wob - dt * 1.6); o.h.group.rotation.z = Math.sin(o.wob * 30) * 0.05 * o.wob; }
  }
  for (const s of SPRINGS) if (s.wob > 0) { s.wob = Math.max(0, s.wob - dt * 1.7); const q = Math.sin(s.wob * 22) * 0.22 * s.wob; s.h.group.scale.set(1 + q, 1 - q, 1); }
  for (let i = ACORNS.length - 1; i >= 0; i--) {
    const a = ACORNS[i]; a.t += dt;
    if (a.mode === 'air' || a.mode === 'roll') {
      a.vy -= 20 * dt; let nx = a.x + a.vx * dt, nz = a.z + a.vz * dt;
      if (!walk.surface(nx, nz)) { a.vx *= -0.5; a.vz *= -0.5; nx = a.x; nz = a.z; if (!walk.surface(a.x, a.z)) { const d = Math.hypot(OAK.x - a.x, OAK.z - a.z) || 1; nx = a.x + (OAK.x - a.x) / d * 3 * dt; nz = a.z + (OAK.z - a.z) / d * 3 * dt; } }   // off a trunk, out of the water
      a.x = nx; a.z = nz; a.y += a.vy * dt; a.rot += a.spin * dt;
      const s = a.vy < 0 && a.y < 1.9 && a.y > 0.9 && SPRINGS.find((k) => Math.hypot(k.x - a.x, k.z - a.z) < 1.5);
      if (s) { a.vy = 8.5 + Math.random() * 2; const g = Math.random() * 6.28; a.vx = Math.cos(g) * 2.6; a.vz = Math.sin(g) * 2.6; springBoing(s, 0.6); }
      else if (a.y <= 0.02) {
        a.y = 0.02; if (a.vy < -3) { sfxAt('acorn_bonk', a, { vol: 0.4, rate: 1.2 + Math.random() * 0.2 }); a.vy *= -0.42; } else { a.vy = 0; a.mode = 'roll'; }
        a.vx *= 0.72; a.vz *= 0.72;
        if (a.mode === 'roll' && Math.hypot(a.vx, a.vz) < 0.4) { a.mode = 'ground'; a.t = 0; }
      }
    }
    if (a.mode !== 'jay' && alive && a.t > 0.25 && a.y < 2.2 && G.acorns < ACORN_NEED && Math.hypot(a.x - p.x, a.z - p.z) < 1.35) { takeAcorn(a); continue; }
    a.m.position.set(a.x, a.y, a.z); a.m.rotation.set(0, Math.atan2(cam.x - a.x, cam.z - a.z), a.mode === 'ground' ? Math.sin(t * 3 + a.rot) * 0.12 : Math.sin(a.rot) * 0.9);
    a.sh.m.visible = a.mode !== 'jay'; a.sh.m.position.set(a.x, 0.05, a.z); a.sh.m.scale.setScalar(Math.max(0.12, 0.34 - a.y * 0.03));
  }
}
// ---- the jay: wheels over the glade while acorns lie about, swoops for one, and is off over the trees with it
const JAY = { mode: 'away', t: 0, x: 0, y: 12, z: 0, flip: 1, prey: null, from: null, wait: 7, load: false };
let jayShade = null;
function jayAway() { JAY.mode = 'away'; JAY.wait = 8 + Math.random() * 4; JAY.load = false; if (JAY.prey) { if (ACORNS.includes(JAY.prey)) acornGone(JAY.prey); JAY.prey = null; } if (jayRig) jayRig.root.visible = false; if (jayShade) jayShade.visible = false; }
function jayStep(t, dt, p, alive) {
  if (!jayRig) return; jayShade ??= decal(SHADOW_GEO, '#2f3a1a', 0.22);
  const J = JAY; J.t += dt;
  if (G.oak !== 'acorns') { if (J.mode !== 'away') jayAway(); return; }
  if (J.mode === 'away') {
    const lying = ACORNS.filter((a) => a.mode === 'ground' && a.t > 1.0);
    if (alive && lying.length && (J.wait -= dt) <= 0) { J.mode = 'swoop'; J.t = 0; J.prey = lying[Math.floor(Math.random() * lying.length)]; J.from = { x: J.prey.x - 15 * (Math.random() < 0.5 ? 1 : -1), y: 11, z: J.prey.z - 7 };
      sfxAt('jay_squawk', J.prey, { vol: 0.9 }); if (!G.toldJay) { G.toldJay = true; note('<small>깍깍! 도토리 도둑 어치다!</small>내려올 때 지팡이로 치면 훔친 것까지 떨어뜨려요', 3.2); } }
    return;
  }
  const px = J.x;
  if (J.mode === 'swoop') {
    if (!ACORNS.includes(J.prey)) { J.prey = null; J.mode = 'climb'; J.t = 0; J.from = { x: J.x, y: J.y, z: J.z, d: J.flip >= 0 ? 1 : -1 }; }
    else { const k = Math.min(1, J.t / 1.5), e = ease(k); J.x = J.from.x + (J.prey.x - J.from.x) * e; J.z = J.from.z + (J.prey.z - J.from.z) * e; J.y = 11 - 10.4 * Math.sin(k * Math.PI / 2);
      if (k >= 1) { J.prey.mode = 'jay'; J.load = true; J.mode = 'climb'; J.t = 0; J.from = { x: J.x, y: J.y, z: J.z, d: J.flip >= 0 ? 1 : -1 }; sfxAt('wing_whoosh', J, { vol: 0.6, rate: 1.4 }); } }
  } else if (J.mode === 'climb') {
    const k = J.t / 2.4; J.x = J.from.x + J.from.d * k * 17; J.y = J.from.y + k * k * 12; J.z = J.from.z - k * 5;
    if (J.prey) { J.prey.x = J.x; J.prey.y = J.y - 0.1; J.prey.z = J.z; }
    if (k >= 1) { if (J.load) sfxAt('jay_squawk', p, { vol: 0.5, rate: 1.1 }); jayAway(); return; }
  } else if (J.mode === 'hurt') { J.y += dt * (3 + J.t * 6); J.x += J.from.d * dt * 9; J.z -= dt * 3; if (J.t > 1.8) { jayAway(); J.wait = 13; return; } }
  const cam = H.camera.position, want = J.x - px >= 0 ? 1 : -1; if (Math.abs(J.x - px) > 1e-3) J.flip = want;
  jayRig.root.visible = true; jayRig.root.position.set(J.x, J.y, J.z); jayRig.root.rotation.y = Math.atan2(cam.x - J.x, cam.z - J.z);
  jayRig.body.scale.set(1.15 * J.flip, 1.15 * (1 + Math.sin(t * 24) * 0.1), 1.15); jayRig.body.rotation.z = (J.mode === 'swoop' ? -0.35 : 0.3) * J.flip + (J.mode === 'hurt' ? Math.sin(J.t * 30) * 0.3 : 0);
  jayShade.visible = J.y < 12; jayShade.position.set(J.x, 0.05, J.z); jayShade.scale.setScalar(Math.max(0.2, 0.7 - J.y * 0.03));
}
// ---- Tori: hops when glad, hides in the hollow while the beetle is about
function toriHop(s) { if (toriH) toriH.hop = Math.max(toriH.hop || 0, s); }
function toriStep(t, dt, p, alive) {
  if (!toriH) return;
  const cam = H.camera.position, q = toriH.group.position;
  if (G.oak === 'none' && G.mode === 'play' && G.started && alive && G.power >= 2 && G.quest !== 'meet') {
    const d = Math.hypot(p.x - OAK.x, p.z - OAK.z);
    if (d < 21 && p.x < brookX(p.z) && REGION(p.x, p.z) === 'wood') { setOak('meet', false); AU.jingle('quest'); setTimeout(() => sfxAt('squirrel_chatter', q, { vol: 0.8, rate: 0.85 }), 300); note('<small>휴우… 큰 참나무 쪽에서 작은 한숨 소리</small>빈터 안쪽의 속 빈 참나무로 가 보자', 4.4); }
    else if (d < 25 && p.x >= brookX(p.z) && !G.toldFar && noteT <= 0) { G.toldFar = true; save.soon(); note('<small>개울 건너에서 찍찍, 한숨 소리가 들린다</small>과수원 서쪽 다리로 개울을 건너 북쪽으로 올라가 보자', 4.6); }
  }
  const hide = G.oak === 'beetleFight';
  if (hide !== !toriH.group.visible) { toriH.group.visible = !hide; burst(q.x, 1.2, q.z, ['#b5673a', '#64823a'], 8, 0.6); }
  toriH.hop = Math.max(0, (toriH.hop || 0) - dt);
  const want = p.x >= q.x ? 1 : -1; toriH.pivot.scale.x += (want - toriH.pivot.scale.x) * (1 - Math.exp(-dt * 6)); if (Math.abs(toriH.pivot.scale.x) < 0.3) toriH.pivot.scale.x = 0.3 * want;
  const talking = G.talk && talkWho === toriNpc;
  q.y = toriH.hop > 0 ? Math.abs(Math.sin(t * 11)) * 0.5 : 0;
  toriH.group.rotation.set(0, Math.atan2(cam.x - q.x, cam.z - q.z), talking ? Math.sin(t * 8) * 0.05 : Math.sin(t * 1.4) * 0.025);
  if (oakLive() && !hide && Math.random() < dt * 0.04 && Math.hypot(p.x - q.x, p.z - q.z) < 20) sfxAt('squirrel_chatter', q, { vol: 0.35, rate: 1 + Math.random() * 0.15 });
}
// ---- the stag beetle's fight
const beetleRing = decal(new THREE.RingGeometry(0.84, 1, 56), '#b8432e', 0.6), beetleWave = decal(new THREE.RingGeometry(0.84, 1, 64), '#6b4a2a', 0.5), beetleShade = decal(SHADOW_GEO, '#2a2212', 0.35);
const SNAP_R = 4.9, SNAP_A = 0.62, FLIP_R = 2.4, WAVE_R = () => (BK.half ? 7 : 5.4), HOVER_Y = 7.6;
const beetleFan = decal((() => { const s = new THREE.Shape(); s.moveTo(0, 0); for (let i = 0; i <= 14; i++) { const u = -SNAP_A + 2 * SNAP_A * i / 14; s.lineTo(Math.cos(u), Math.sin(u)); } s.lineTo(0, 0); return new THREE.ShapeGeometry(s); })(), '#b8432e', 0.3);
function clearBeetleFx() { beetleRing.visible = beetleWave.visible = beetleShade.visible = beetleFan.visible = false; BK.ring = null; }
function beetleMove(dx, dz) {
  const go = (ax, az) => { const nx = BK.x + ax, nz = BK.z + az; if (!inGlade(nx, nz, 1) || !walk.surface(nx + Math.sign(ax) * 0.8, nz + Math.sign(az) * 0.8)) return false; BK.x = nx; BK.z = nz; return true; };
  return go(dx, dz) || (Math.abs(dx) > 1e-4 && go(dx, 0)) || (Math.abs(dz) > 1e-4 && go(0, dz));
}
function beetleAppear() {
  BK.hp = BEETLE_MAX(); BK.half = false; BK.knocks = 0; BK.dives = 0; clearBeetleFx();
  BK.mode = 'enter'; BK.t = 0; BK.from = { x: OAK.x - 16, z: OAK.z - 14, y: 16 }; BK.to = { x: OAK.x - 2, z: OAK.z - 3.5, y: 0 }; BK.x = BK.from.x; BK.z = BK.from.z; BK.y = BK.from.y;
  G.oak = 'beetleFight'; ui('stitle10'); save.soon(); clearAcorns(); jayAway();
  sfxAt('beetle_buzz', OAK, { vol: 1 }); AU.jingle('wake'); shake(0.5, 0.3);
  note('<small>부우우웅! 수레만 한 그림자가 빈터로 내려앉는다</small>참나무 지킴이, 뿔대장 집게다!', 4.4);
  closeShot('boss', bossShot(BK.to, 2.2, 18, 4.2, beetleRig.root), 2.8);
}
function beetleFlip(s) {   // off the springy cap and onto his back
  springBoing(s, 1); s.wob = 1.4; BK.mode = 'flip'; BK.t = 0; BK.knocks = 0; clearBeetleFx();
  let a = Math.atan2(OAK.z + 1 - s.z, OAK.x - s.x); for (let k = 0; k < 12 && !walk.surface(s.x + Math.cos(a) * 3, s.z + Math.sin(a) * 3); k++) a += 0.55;
  BK.from = { x: BK.x, z: BK.z }; BK.to = { x: s.x + Math.cos(a) * 3, z: s.z + Math.sin(a) * 3 };
}
function beetleCalms() {
  BK.mode = 'calm'; BK.t = 0; clearBeetleFx(); BK.from = { x: BK.x, z: BK.z }; BK.to = { x: BEETLE_REST[0], z: BEETLE_REST[1] };
  beetleNpc.x = BEETLE_REST[0]; beetleNpc.z = BEETLE_REST[1] + 2.4;
  G.oak = 'beetleTalk'; ui('stitle10'); AU.jingle('quest'); save.now();
  sfxAt('beetle_buzz', BK, { vol: 0.6, rate: 0.8 }); burst(BK.x, 2, BK.z, ['#ffe25a', '#e0962a', '#7f9c48'], 36, 1.7);
  note('<small>집게를 내려놓고 큰 참나무 곁으로 날아간다</small>뿔대장에게 말을 걸어 보자', 4.2);
  setTimeout(() => { if (G.oak === 'beetleTalk' && !G.talk && !G.dead) startTalk(beetleNpc); }, 2600);
}
function strikeOak(p) {
  const a = heading(), fx = Math.sin(a), fz = Math.cos(a), M = BK;
  if (G.oak === 'beetleFight' && M.mode !== 'hide') {
    const d = Math.hypot(p.x - M.x, p.z - M.z);
    if (M.mode === 'down' && d < 4.2) {
      if (++M.knocks >= 3) M.t = Math.max(M.t, 3.6 * DF().cool);   // the third blow: he rocks himself over
      M.hp -= POW(); M.hurt = 0.3; ui('sprog10'); save.soon();
      AU.sfx('hit', { vol: 0.9 }); sfxAt('beetle_snap', M, { vol: 0.5, rate: 1.5 }); burst(M.x, 1.8, M.z, ['#7a5236', '#e0962a', '#ffe25a'], 12);
      if (M.hp <= 0) { beetleCalms(); return 1; }
      if (!M.half && M.hp <= BEETLE_MAX() / 2) { M.half = true; note('<small>부우웅! 뿔대장이 단단히 화가 났다</small>연달아 내리꽂고, 땅울림이 더 멀리 퍼져요', 3.4); }
      return 1;
    }
    if (['walk', 'snapAim', 'snap', 'land', 'wake', 'enter'].includes(M.mode) && M.y < 1.5 && d < 4.0) {
      AU.sfx('click', { vol: 0.9, rate: 0.7 }); burst(M.x, 1.8, M.z, ['#8a4a2a', '#ffe9b8'], 7, 0.7);
      if (!M.toldShell) { M.toldShell = true; note('<small>챙! 등딱지가 너무 단단하다</small>날아올랐을 때 빨간 용수철 버섯 곁에 서 있다가 피해요', 3.6); }
      return 1;
    }
  }
  if (G.oak === 'acorns') {
    if (['swoop', 'climb'].includes(JAY.mode) && JAY.y < 3.4 && Math.hypot(JAY.x - p.x, JAY.z - p.z) < 3.3) {
      const J = JAY; sfxAt('jay_squawk', J, { vol: 1, rate: 1.25 }); AU.sfx('hit', { vol: 0.7 }); burst(J.x, J.y + 0.6, J.z, ['#4a80c0', '#c89a80', '#2f3a52'], 14, 1);
      if (J.load && J.prey) { J.prey.mode = 'air'; J.prey.vx = J.prey.vz = 0; J.prey.vy = 1; J.prey.t = 0; }
      dropAcorn(J.x, J.y, J.z, (Math.random() - 0.5) * 3, 2); J.prey = null; J.load = false; J.mode = 'hurt'; J.t = 0; J.from = { d: J.flip >= 0 ? 1 : -1 }; return 1;
    }
    let best = null, bs = 1e9;
    if (G.acorns < ACORN_NEED) for (const o of OAKS) { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz); if (d > 3.2 || (d > 1.6 && (dx * fx + dz * fz) / d < 0.1)) continue; if (d < bs) { bs = d; best = o; } }
    if (best) { AU.sfx('hit', { vol: 0.6, rate: 0.8 }); shakeOak(best); return 1; }
  }
  if (G.oak !== 'none') for (const s of SPRINGS) if (s.wob <= 0 && Math.hypot(s.x - p.x, s.z - p.z) < 2.6 && ((s.x - p.x) * fx + (s.z - p.z) * fz) > 0) { springBoing(s, 0.5); break; }
  return 0;
}
function beetleStep(t, dt, p, alive) {
  if (!beetleRig) return;
  const M = BK, R = beetleRig, cam = H.camera.position, cool = DF().cool, spd = DF().speed * (M.half ? 1.25 : 1);
  M.t += dt; if (M.hurt > 0) M.hurt -= dt;
  const dHero = Math.hypot(p.x - M.x, p.z - M.z), near = alive && inGlade(p.x, p.z, 9);
  if (G.oak === 'stash' && (M.wait -= dt) <= 0 && alive && !G.talk && !G.cine && inGlade(p.x, p.z, 6)) beetleAppear();
  if (G.oak === 'beetleFight' && M.mode === 'hide') { M.x = OAK.x - 2; M.z = OAK.z - 3.5; M.y = 0; M.mode = 'walk'; M.t = 0; M.cool = 1.5; }
  let pose = 'stand', lean = 0, bob = 0, sx = p.x - M.x;
  if (M.mode === 'hide') { R.root.visible = false; return; }
  const buzzing = (vol) => { if ((M.buzz -= dt) <= 0) { M.buzz = 1.5; sfxAt('beetle_buzz', M, { vol }); } };
  const shadeAt = (k) => { beetleShade.visible = true; beetleShade.position.set(M.x, 0.05, M.z); beetleShade.scale.setScalar(k); };
  if (M.mode === 'enter' || M.mode === 'calm') {   // droning down into the glade; off to his place beside the great oak
    const k = Math.min(1, M.t / 2.4), e = ease(k), y0 = M.mode === 'enter' ? M.from.y * (1 - e) : Math.sin(k * Math.PI) * 4;
    M.x = M.from.x + (M.to.x - M.from.x) * e; M.z = M.from.z + (M.to.z - M.from.z) * e; M.y = y0; pose = k < 1 ? 'fly' : 'stand'; sx = M.to.x - M.from.x; shadeAt(1.4);
    if (k >= 1) { M.y = 0; if (M.mode === 'enter') { M.mode = 'walk'; M.cool = 1.2; shake(0.3, 0.25); burst(M.x, 0.4, M.z, ['#8a7a5a', '#c8b88a'], 16, 1.1); } else M.mode = 'sit'; M.t = 0; beetleShade.visible = false; }
  } else if (M.mode === 'walk') {
    if (near && !G.talk) {
      const dx = p.x - M.x, dz = p.z - M.z, l = Math.hypot(dx, dz) || 1; if (l > 3.0) { beetleMove(dx / l * 2.7 * spd * dt, dz / l * 2.7 * spd * dt); bob = Math.abs(Math.sin(t * 14)) * 0.07; }
      if ((M.cool -= dt) <= 0) { M.t = 0; if (l < 4.6 && M.dives < 2 && Math.random() < 0.6) { M.mode = 'snapAim'; M.dives++; M.dx = dx / l; M.dz = dz / l; M.hit = false; } else { M.mode = 'lift'; M.dives = 0; M.buzz = 0; M.chain = M.half ? 1 : 0; } }
    } else { const dx = OAK.x - M.x, dz = OAK.z - 4 - M.z, l = Math.hypot(dx, dz); if (l > 1) beetleMove(dx / l * 2 * dt, dz / l * 2 * dt); }
  } else if (M.mode === 'snapAim') {   // rears his head back, the ground before him marked
    sx = M.dx; lean = Math.min(1, M.t / 0.5) * 0.16; beetleFan.visible = true; beetleFan.position.set(M.x, 0.06, M.z); beetleFan.rotation.z = groundAng(M.dx, M.dz); beetleFan.scale.setScalar(SNAP_R); beetleFan.material.opacity = 0.2 + 0.2 * (0.5 + 0.5 * Math.sin(M.t * 14));
    if (M.t > 0.75 * cool) { M.mode = 'snap'; M.t = 0; sfxAt('beetle_snap', M, { vol: 1 }); burst(M.x + M.dx * 3.4, 1.4, M.z + M.dz * 3.4, ['#ffe9b8', '#8a4a2a'], 10, 0.9); }
  } else if (M.mode === 'snap') {
    sx = M.dx; lean = -0.14 * Math.max(0, 1 - M.t * 2.4); if (M.t < 0.12) beetleMove(M.dx * 9 * dt, M.dz * 9 * dt);
    if (!M.hit && M.t < 0.2 && alive && dHero < SNAP_R && ((p.x - M.x) * M.dx + (p.z - M.z) * M.dz) / (dHero || 1) > Math.cos(SNAP_A)) { M.hit = true; hurtHero({ B: { dmg: M.half ? 2 : 1 } }); }
    if (M.t > 0.2) beetleFan.visible = false; if (M.t > 0.8 * cool) { M.mode = 'walk'; M.t = 0; M.cool = 0.9 * cool; }
  } else if (M.mode === 'lift') {   // wing cases up, and off the ground
    pose = 'fly'; buzzing(0.9); const k = Math.min(1, M.t / 0.9); M.y = ease(k) * HOVER_Y; shadeAt(1.7 - k * 0.5); if (k >= 1) { M.mode = 'hover'; M.t = 0; }
    if (!M.told && M.t > 0.3) { M.told = true; note('<small>날아올랐다! 그림자가 쫓아온다</small>빨간 용수철 버섯 곁에 서 있다가, 고리가 붉어지면 피해요', 3.8); }
  } else if (M.mode === 'hover') {   // his shadow hunts her over the ground
    pose = 'fly'; buzzing(0.7); M.y = HOVER_Y + Math.sin(t * 5) * 0.3; const l = dHero || 1, v = Math.min(l, 6.2 * spd * dt * (M.t > 2.4 ? 1.5 : 1));
    if (near) { M.x += (p.x - M.x) / l * v; M.z += (p.z - M.z) / l * v; const d = Math.hypot(M.x - OAK.x, M.z - OAK.z), lim = OAK.r + 1; if (d > lim) { M.x = OAK.x + (M.x - OAK.x) / d * lim; M.z = OAK.z + (M.z - OAK.z) / d * lim; } }
    shadeAt(1.3); beetleRing.visible = true; beetleRing.position.set(M.x, 0.06, M.z); beetleRing.scale.setScalar(2.4); beetleRing.material.opacity = 0.3;
    if ((M.t > (M.chain ? 1.0 : 1.7) && dHero < 1.1) || M.t > 3.6) { M.mode = 'lock'; M.t = 0; }
  } else if (M.mode === 'lock') {   // fixed on a spot: the ring reddens and closes
    pose = 'fly'; buzzing(0.9); lean = -0.25; shadeAt(1.5); const T = 0.62 * cool, k = Math.min(1, M.t / T); beetleRing.visible = true; beetleRing.scale.setScalar(2.4 - k * 0.6); beetleRing.material.opacity = 0.55 + 0.35 * Math.sin(M.t * 40);
    if (k >= 1) { M.mode = 'dive'; M.t = 0; sfxAt('wing_whoosh', M, { vol: 0.9, rate: 0.8 }); }
  } else if (M.mode === 'dive') {
    pose = 'fly'; lean = -0.5; const k = Math.min(1, M.t / 0.26); M.y = HOVER_Y * (1 - k * k); shadeAt(1.6);
    const s = k > 0.8 && SPRINGS.find((o) => Math.hypot(o.x - M.x, o.z - M.z) < FLIP_R);
    if (s) beetleFlip(s);
    else if (k >= 1) { M.y = 0; M.mode = 'land'; M.t = 0; beetleRing.visible = beetleShade.visible = false; M.ring = { r: 0.6, hit: false }; sfxAt('giant_stomp', M, { vol: 0.9, rate: 1.2 }); shake(0.4, 0.35); burst(M.x, 0.4, M.z, ['#8a7a5a', '#c8b88a', '#64823a'], 24, 1.4);
      if (alive && dHero < 1.9) { M.ring.hit = true; hurtHero({ B: { dmg: 2 } }); } }
  } else if (M.mode === 'land') {   // the ground shakes: a ring runs out from where he struck
    lean = Math.sin(M.t * 20) * 0.04 * Math.max(0, 1 - M.t); const r = M.ring;
    if (r) { r.r += dt * 10; beetleWave.visible = true; beetleWave.position.set(M.x, 0.05, M.z); beetleWave.scale.setScalar(r.r); beetleWave.material.opacity = 0.55 * Math.max(0, 1 - r.r / (WAVE_R() + 1));
      if (alive && !r.hit && Math.abs(dHero - r.r) < 0.6) { r.hit = true; hurtHero({ B: { dmg: 1 } }); }
      if (r.r > WAVE_R()) { M.ring = null; beetleWave.visible = false; } }
    if (M.t > (M.chain ? 0.75 : 1.25) * cool && !M.ring) { if (M.chain) { M.chain--; M.mode = 'lift'; M.buzz = 0; } else { M.mode = 'walk'; M.cool = 0.9 * cool; } M.t = 0; }
  } else if (M.mode === 'flip') {   // flung up off the cap, over he goes
    pose = M.t < 0.35 ? 'fly' : 'down'; const k = Math.min(1, M.t / 0.75); M.x = M.from.x + (M.to.x - M.from.x) * k; M.z = M.from.z + (M.to.z - M.from.z) * k; M.y = 1.6 * (1 - k) + Math.sin(k * Math.PI) * 4; lean = k < 1 ? k * 6.28 : 0; shadeAt(1.3);
    if (k >= 1) { M.y = 0; M.mode = 'down'; M.t = 0; beetleShade.visible = false; ui('sprog10'); shake(0.4, 0.3); sfxAt('giant_stomp', M, { vol: 0.7, rate: 1.5 }); burst(M.x, 0.6, M.z, ['#ffe25a', '#8a7a5a', '#c8b88a'], 22, 1.3); if (!M.flipTold) { M.flipTold = true; note('<small>뿌요옹— 벌러덩! 뒤집어졌다</small>지금이에요, 지팡이로 쳐요!', 2.8); } }
  } else if (M.mode === 'down') {   // on his back, legs waving
    pose = 'down'; lean = Math.sin(t * 9) * 0.05; if ((M.buzz -= dt) <= 0) { M.buzz = 0.5; burst(M.x + M.flip * 1.6, 2.4, M.z, ['#ffe25a', '#fff2b8'], 5, 0.5); }
    if (M.t > 3.6 * cool + 0.5) { M.mode = 'wake'; M.t = 0; ui('sprog10'); }
  } else if (M.mode === 'wake') { pose = M.t < 0.3 ? 'down' : 'stand'; M.y = Math.sin(Math.min(1, M.t / 0.6) * Math.PI) * 0.9; if (M.t > 0.7) { M.y = 0; M.mode = 'walk'; M.t = 0; M.cool = 0.7 * cool; } }
  else { sx = OAK_TREE[0] - M.x; const talking = G.talk && talkWho === beetleNpc; if (talking) sx = p.x - M.x; bob = talking ? Math.abs(Math.sin(t * 6)) * 0.07 : Math.sin(t * 1.2) * 0.025; if (M.mode === 'doze' && (M.zz -= dt) <= 0) { M.zz = 2.8; if (dHero < 30) burst(M.x - 2.4, 2.2, M.z, ['#e0962a', '#ffd98a'], 3, 0.4); } }
  R.root.visible = true; R.root.position.set(M.x, M.y + bob, M.z); R.root.rotation.y = Math.atan2(cam.x - M.x, cam.z - M.z);
  for (const k in R.poses) R.poses[k].visible = k === pose;
  const wantF = sx >= 0 ? 1 : -1; if (Math.abs(sx) > 0.4) M.flip += (wantF - M.flip) * (1 - Math.exp(-dt * 8)); if (Math.abs(M.flip) < 0.3) M.flip = 0.3 * wantF;
  const flap = pose === 'fly' ? 1 + Math.sin(t * 60) * 0.03 : 1; R.body.scale.set(BEETLE_S * M.flip, BEETLE_S * flap, BEETLE_S); R.body.rotation.z = lean * Math.sign(M.flip) + (M.hurt > 0 ? 0.06 : 0);
}
function resetBeetleFight() {
  if (G.oak !== 'beetleFight') return;
  clearBeetleFx(); BK.mode = 'hide'; G.oak = 'stash'; BK.wait = 3; ui('stitle10');
}
// ---- the log bridge: the beetle fells the dead tree; it swings down over the brook and stays
function fellTree() {
  if (LOGB.on || LOGB.fall > 0) return;
  LOGB.fall = 0.001; sfxAt('tree_creak', { x: LOGB.x, z: LOGB.z }, { vol: 1 }); sfxAt('beetle_snap', { x: LOGB.x, z: LOGB.z }, { vol: 0.9 });
  closeShot('boss', bossShot({ x: LOGB.x + 3, z: LOGB.z }, 2.6, 22, 6.5, logTree.group), 3.4);
}
function logStep(dt) {
  if (LOGB.fall > 0 && LOGB.fall < 1) {
    LOGB.fall = Math.min(1, LOGB.fall + dt / 1.7); const k = Math.max(0, (LOGB.fall - 0.25) / 0.75);
    logTree.pivot.rotation.z = -Math.PI / 2 * k * k + (k <= 0 ? Math.sin(LOGB.fall * 90) * 0.02 : 0); logTree.pivot.position.y = 0.45 * k * k;
    if (LOGB.fall >= 1) { showLog(true); shake(0.5, 0.45); sound(0.6, true); for (const x of [LOGB.x + 2, -32, LOGB.x1 - 1]) burst(x, 0.6, LOGB.z, x === -32 ? ['#ffffff', '#9fd0d8', '#cfeefa'] : ['#8a7660', '#c8b88a'], 18, 1.4); save.now(); mapDirty = true;
      note('<small>쿠웅! 마른 나무가 개울 위로 넘어졌다</small>이제 숲에서 여기까지 통나무 다리로 바로 건너요', 4.4); }
  }
}
function showLog(on) {
  LOGB.on = on; LOGB.fall = on ? 1 : 0; if (!logTree) return;
  logTree.pivot.rotation.z = on ? -Math.PI / 2 : 0; logTree.pivot.position.y = on ? 0.45 : 0; logDeck.visible = on;
}
function applyOakStage() {
  if (!toriH) return;
  clearBeetleFx(); clearAcorns(); jayAway(); BK.hp = BEETLE_MAX(); BK.half = false; BK.t = 0; BK.y = 0; showLog(oakAt('back'));
  for (const o of OAKS) o.rest = 0;
  if (oakAt('beetleTalk')) { BK.mode = G.oak === 'beetleTalk' ? 'sit' : 'doze'; BK.x = BEETLE_REST[0]; BK.z = BEETLE_REST[1]; beetleNpc.x = BK.x; beetleNpc.z = BK.z + 2.4; BK.from = BK.to = { x: BK.x, z: BK.z }; }
  else { BK.mode = 'hide'; BK.x = OAK.x; BK.z = OAK.z; if (G.oak === 'stash') BK.wait = 2; }
  toriH.group.visible = G.oak !== 'beetleFight';
}
function oakStep(t, dt, p, alive) { toriStep(t, dt, p, alive); acornsStep(t, dt, p, alive); jayStep(t, dt, p, alive); beetleStep(t, dt, p, alive); logStep(dt); }
const SAY_TORI = {
  meet: () => ({ lines: ['휴우우… 어? 안녕! 나는 이 큰 참나무에 사는 <b>다람쥐 토리</b>야.',
    '곧 겨울인데 내 창고가 텅텅 비었어. 도토리를 묻어 두면 꼭 어디에 묻었는지 까먹거든… 매년 그래. 헤헤.',
    `부탁이야, <b>도토리 ${ACORN_NEED}알</b>만 모아 줄래? 빈터 둘레의 <b>어린 참나무</b>를 지팡이로 톡 치면 후두둑 떨어져!`,
    '빨간 버섯은 용수철처럼 통통해서 도토리가 튕겨 나가. 그리고 <b>어치</b>를 조심해! 바닥에 둔 도토리를 슬쩍 물어 가는 도둑이야.'], then: () => setOak('acorns') }),
  acorns: () => (G.acorns >= ACORN_NEED ? { lines: ['우와아! 하나, 둘, 셋… 열둘! 진짜 열두 알이야!', '얼른 창고에 넣어야지. 데굴, 데굴… 이제 겨울이 와도 걱정 없어!', '…어? 잠깐. 저 소리 들려? 부우웅— 하는 소리…'], then: () => { setOak('stash', false); BK.wait = 1.6; toriHop(1.2); sfxAt('beetle_buzz', { x: OAK.x - 10, z: OAK.z - 14 }, { vol: 0.6 }); } }
    : { lines: [`지금까지 ${G.acorns}알! ${ACORN_NEED - G.acorns}알만 더 있으면 돼.`, '한 나무를 계속 치면 도토리가 안 떨어져. 네 그루를 번갈아 쳐 봐!'] }),
  stash: () => ({ lines: ['저, 저건 <b>뿔대장 집게</b>야! 이 숲에서 제일 큰 사슴벌레!', '등딱지가 돌처럼 단단해서 아무것도 안 통해. 하지만 뒤집어지면 꼼짝 못 해! <b>빨간 용수철 버섯</b> 위로 떨어지게 해 봐!'] }),
  back: () => ({ lines: ['뭐? 저 어린 참나무들이… 전부 내가 묻고 까먹은 도토리였다고? 내가 심은 거야?!',
    '우와… 그럼 내 건망증도 쓸모가 있네! 뿔대장이 고맙다고 했다고? 나를 도둑으로 안 게 아니고?',
    '그럼 올해도 몇 알은 일부러 까먹을래. 그래야 숲이 더 커지지! 이건 내 보물 <b>도토리 목걸이</b>야. 너 줄게! <small>도토리 목걸이 · 최대 마음 +1</small>'],
    then: () => { G.necklace = true; G.bonusHp++; fitHp(); G.hp = G.maxHp; ui('hearts'); ui('qstaff'); setOak('done', false); AU.jingle('win'); toriHop(2); BK.mode = 'doze'; save.now();
      sfxAt('squirrel_chatter', toriH.group.position, { vol: 1 }); burst(TORI_AT[0], 2.4, TORI_AT[1], ['#c79a4e', '#7f9c48', '#b5673a'], 30, 1.4); note('<small>토리의 선물</small>도토리 목걸이 · 최대 마음 +1', 4.6); } }),
  done: () => ({ lines: ['쉿, 방금 도토리 세 알을 묻었어. 어디냐고? …벌써 까먹었어! 헤헤.', '뿔대장이 수액을 한 방울 나눠 줬어. 엄청 달콤해!'] }),
};
SAY_TORI.beetleTalk = () => ({ lines: ['뿔대장이 얌전해졌네… 왜 화가 났는지 네가 물어봐 줄래?'] });
const SAY_BEETLE = {
  beetleTalk: () => ({ lines: ['끄응… 졌다, 졌어. 뒤집힌 사슴벌레는 진 거지. 나는 이 참나무를 지키는 <b>뿔대장 집게</b>다.',
    '이 나무의 달콤한 수액이 숲의 벌레들을 먹여 살린다. 그런데 웬 녀석들이 어린 참나무를 두들겨 패길래… 나무를 해치는 줄 알았다.',
    '뭐, 다람쥐의 겨울 식량이라고? 가만… 저 어린 참나무들, 해마다 아무도 심지 않은 곳에서 돋아났지. 그래, 토리가 <b>묻고 잊어버린 도토리</b>에서 자란 거였구나!',
    '나는 숲을 지킨다고 했지만, 숲을 심은 건 그 꼬마였군. 부끄럽구나. 이 <b>등딱지 방패</b>를 받아라. 내 허물이지만 웬만한 건 막아 줄 거다. <small>등딱지 방패 · 2칸 이상 아픈 공격이 한 칸 덜 아파요</small>',
    '그리고 이 집게로 한 가지 더 해 주지. 개울가의 마른 나무를 잘 봐라!'],
    then: () => { G.shell = true; ui('qstaff'); setOak('back', false); BK.mode = 'doze'; fellTree(); setTimeout(() => note('<small>뿔대장의 선물</small>등딱지 방패 · 큰 공격이 한 칸 덜 아파요', 3.6), 6400); setTimeout(() => { if (G.oak === 'back') note(`<small>도토리와 뿔대장</small>${OQUEST.back.title}`, 3.4); }, 10200); } }),
  back: () => ({ lines: ['토리에게 전해 주렴. 올해 도토리는 마음껏 묻고, 마음껏 잊어버리라고.'] }),
  done: () => ({ lines: ['수액이 잘 익었구나. 한 방울 하겠느냐? 끈적하다만 맛은 최고지.', '저기 새싹이 하나 더 났다. 누가 심었는지는… 말 안 해도 알겠지.'] }),
};
// the music and the light of the legends' fights
const legendBattle = () => {
  const p = hero(), king = spiderKing();
  return (G.tale === 'witchFight' && WS.mode !== 'hidden' && Math.hypot(p.x - witchAt().x, p.z - witchAt().z) < 36) || (G.tale === 'spiritFight' && Math.hypot(p.x - SPIRIT.x, p.z - SPIRIT.z) < 36)
    || (inMine(p) && king && !king.dead && !king.dormant)
    || (G.gob === 'gobFight' && CB.mode !== 'hidden' && Math.hypot(p.x - GOB_CAMP.x, p.z - GOB_CAMP.z) < 34) || (G.gob === 'eagleFight' && Math.hypot(p.x - EAGLE_AT.x, p.z - EAGLE_AT.z) < 40)
    || (G.crane === 'owlFight' && Math.hypot(p.x - OWL_AT.x, p.z - OWL_AT.z) < 36) || (G.frog === 'fishFight' && Math.hypot(p.x - POOL.x, p.z - POOL.z) < 34) || (G.rock === 'rollFight' && PS.mode !== 'hide' && Math.hypot(p.x - RING.x, p.z - RING.z) < 34)
    || (G.mam === 'mamFight' && MM.mode !== 'hide' && Math.hypot(p.x - YARD.x, p.z - YARD.z) < 34) || (G.oak === 'beetleFight' && BK.mode !== 'hide' && Math.hypot(p.x - OAK.x, p.z - OAK.z) < 34);
};
function legendStep(t, dt, p, alive) { mineStep(t, dt, p, alive); witchStep(t, dt, p, alive); spiritStep(t, dt, p, alive); gobStep(t, dt, p, alive); eagleStep(t, dt, p, alive); craneStep(t, dt, p, alive); owlStep(t, dt, p, alive); whistleStep(t, dt, p); marshStep(t, dt, p, alive); rockStep(t, dt, p, alive); snowTaleStep(t, dt, p, alive); oakStep(t, dt, p, alive); }

let talkWho = null;
// a talk of the long story: words with someone, or on their own (Galpi's, the page's)
function talkWith(who, o) { talkWho = who; G.talk = { ...o, i: 0 }; dispatchEvent(new Event('blur')); showTalk(); closeShot('talk', talkShot(who)); sound(0.12, true); if (!typing()) AU.blips(5, VOICE(who)); }
function startTalk(who = nearestNpc()) {
  if (!who || G.mode !== 'play') return;   // a talk due a moment after a fight waits if she has opened the menu: a step closer and the space bar start it
  const sg = saga.talkOf(who); if (sg === 'said') return; if (sg) { talkWith(who, sg); return; }
  const s = who === toriNpc ? (SAY_TORI[G.oak] || SAY_TORI.done)() : who === beetleNpc ? (SAY_BEETLE[G.oak] || SAY_BEETLE.done)() : who === kidNpc ? (SAY_KID[G.mam] || SAY_KID.done)() : who === mamNpc ? (SAY_MAM[G.mam] || SAY_MAM.done)() : who === goatNpc ? (SAY_GOAT[G.rock] || SAY_GOAT.done)() : who === pangoNpc ? (SAY_PANGO[G.rock] || SAY_PANGO.done)() : who === toadNpc ? (SAY_TOAD[G.frog] || SAY_TOAD.done)() : who === fishNpc ? (SAY_FISH[G.frog] || SAY_FISH.done)() : who === craneNpc ? (SAY_CRANE[G.crane] || SAY_CRANE.done)() : who === owlNpc ? (SAY_OWL[G.crane] || SAY_OWL.done)() : who === gobNpc ? (SAY_GOB[G.gob] || SAY_GOB.done)() : who === eagleNpc ? (SAY_EAGLE[G.gob] || SAY_EAGLE.done)() : who === witchNpc ? (SAY_WITCH[G.tale] || SAY_WITCH.done)() : who === spiritNpc ? (SAY_SPIRIT[G.tale] || SAY_SPIRIT.done)() : who === giantNpc ? SAY_BIG[G.giant]?.() : who === ranger ? (SAY_RANGER[G.giant] || RANGER_IDLE)() : who === farmer ? (SAY_FARM[G.farm] || FARM_IDLE)() : who === fisher ? (SAY_FISHER[G.quest] || FISHER_IDLE)() : SAY[G.quest]?.(); if (!s) return;
  talkWho = who; if (who === giantNpc) who.who = GNAME();
  G.talk = { ...s, i: 0 }; dispatchEvent(new Event('blur')); showTalk(); closeShot('talk', talkShot(who)); sound(0.12, true); if (!typing()) AU.blips(5, VOICE(who));
}
const VOICE = (who) => (who?.id === 'galpi' || who?.id === 'galpiC' ? 95 : who?.p ? 76 : who === toriNpc ? 98 : who === beetleNpc ? 38 : who === kidNpc ? 96 : who === mamNpc ? 34 : who === goatNpc ? 60 : who === pangoNpc ? 50 : who === toadNpc ? 46 : who === fishNpc ? 34 : who === craneNpc ? 82 : who === owlNpc ? 54 : who === gobNpc ? 90 : who === eagleNpc ? 62 : who === witchNpc ? 78 : who === spiritNpc ? 86 : who === fisher ? 58 : who === farmer ? 66 : who === giantNpc ? 40 : who === ranger ? 70 : 74);
const choosing = () => G.talk?.choices && G.talk.i === G.talk.lines.length - 1;
// the words come one after another, as if read aloud; Space first finishes the line, then turns it
const TYPE = { n: 0, at: 0, chars: [], talk: null, i: -1, blip: 0 }, TYPE_SPEED = { slow: 22, mid: 42, off: 0 };
const typing = () => TYPE.at < TYPE.chars.length;
const speaker = () => (G.talk ? /^([^|<]{1,60})\|/.exec(G.talk.lines[G.talk.i])?.[1] || talkWho?.who || '과수원 할머니' : null);
const NAME_VOICE = { 갈피: 95, 이야기: 0, 일기: 0, 편지: 0, 색종이: 0, 꼬마: 92, '과수원 할머니': 72, '어부 할아버지': 58, '농부 아저씨': 62, 몽당연필: 64, '꼬마 지우개': 90, '첫째 인형': 86, '막내 인형': 94, '도깨비 뚝딱이': 60, 바우: 38, '다람쥐 토리': 98, '먹물 문어': 52, '녹슨 가위': 50, 왕좀벌레: 44, 빈이: 91, 봄이: 91, 별이: 91, 하루: 91 };
const lineVoice = () => { const w = speaker(), bar = /^[^|<]{1,60}\|/.test(G.talk?.lines[G.talk.i] || ''); return bar ? NAME_VOICE[w] ?? (w === NM() ? 82 : 74) : VOICE(talkWho); };
function showTalk() {
  const ch = choosing() ? `<div class="choices">${G.talk.choices.map((c, i) => `<div class="ch${i === G.talk.sel ? ' on' : ''}">${c}</div>`).join('')}</div>` : '';
  const ln = G.talk.lines[G.talk.i], bar = /^([^|<]{1,60})\|/.exec(ln);   // '이름|말': someone else speaks this line
  talkEl.classList.toggle('told', bar?.[1] === '이야기');
  talkEl.innerHTML = `<div class="who">${bar ? bar[1] : talkWho?.who || '과수원 할머니'}</div><div class="say">${bar ? ln.slice(bar[0].length) : ln}</div>${ch}<div class="more">${choosing() ? '↑↓ 고르기 · 스페이스' : G.talk.i < G.talk.lines.length - 1 ? '스페이스 ▸' : '스페이스 ✕'}</div>`;
  talkEl.classList.add('on');
  const fresh = TYPE.talk !== G.talk || TYPE.i !== G.talk.i; TYPE.talk = G.talk; TYPE.i = G.talk.i;
  if (!fresh || !TYPE_SPEED[S.text]) { TYPE.chars = []; TYPE.at = 0; talkEl.classList.remove('typing'); return; }
  // every letter is laid out from the start, unseen, so the lines never jump as they fill
  const say = talkEl.querySelector('.say'), out = [], walk = document.createTreeWalker(say, NodeFilter.SHOW_TEXT), nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
  for (const nd of nodes) { const f = document.createDocumentFragment(); for (const word of nd.data.split(/(\s+)/)) { if (!word) continue; if (/^\s+$/.test(word)) { f.append(word); continue; } const w = document.createElement('span'); w.className = 'wd'; for (const c of word) { const q = document.createElement('i'); q.textContent = c; w.append(q); out.push(q); } f.append(w); } nd.replaceWith(f); }
  TYPE.chars = out; TYPE.at = 0; TYPE.n = 0; TYPE.blip = 0; talkEl.classList.add('typing');
}
function typeStep(dt) {
  if (!typing()) return; if (!G.talk) { TYPE.at = TYPE.chars.length; return; }
  TYPE.n += dt * TYPE_SPEED[S.text]; const to = Math.min(TYPE.chars.length, Math.floor(TYPE.n));
  while (TYPE.at < to) { const q = TYPE.chars[TYPE.at++]; q.className = 'v'; if (/[.!?…]/.test(q.textContent)) TYPE.n -= 5; else if (q.textContent === ',') TYPE.n -= 2.5; if (++TYPE.blip % 4 === 1) { const v = lineVoice(); if (v) AU.blips(1, v); } if (TYPE.n < TYPE.at) break; }
  if (!typing()) talkEl.classList.remove('typing');
}
function typeAll() { for (const q of TYPE.chars) q.className = 'v'; TYPE.at = TYPE.chars.length; talkEl.classList.remove('typing'); }
function nextTalk() {
  G.talk.i++;
  if (G.talk.i < G.talk.lines.length) { showTalk(); if (!typing()) AU.blips(4, lineVoice() || 60); return; }
  const then = G.talk.then, pick = G.talk.pick, sel = G.talk.sel; G.talk = null; talkEl.classList.remove('on'); then?.(); pick?.(sel);
}
const nearestNpc = () => npcs.find((o) => saga.wants(o) && Math.hypot(hero().x - o.x, hero().z - o.z) < (o.r || 4.6) + 0.6) || npcs.find((o) => (!o.can || o.can()) && Math.hypot(hero().x - o.x, hero().z - o.z) < (o.r || 4.6)) || null;
const nearNpc = () => !!nearestNpc();
// the fisher's reed boots: she walks a fifth quicker
const applyBoots = () => { H.speedMul = G.boots ? 1.2 : 1; };
// the end of the long story: the sheet with the credits; the save stays, and the orchard is hers to wander
function win() {
  G.quest = 'done'; G.ended = true; ui(); save.now(); G.won = true; G.wonT = 0; dispatchEvent(new Event('blur'));
  const secs = Math.round(G.playT), hh = Math.floor(secs / 3600), mm = Math.floor(secs / 60) % 60, nm = saga.S.name || '빈이';
  burst(npc.x, 3, npc.z, [C.apricot, C.plum, C.pear, C.cream], 40, 1.4); sound(0.9, true); AU.jingle('win'); AU.sfx('crowd_cheer', { vol: 0.8 });
  showSheet(`<h2>종이 과수원, 끝</h2>${NM()}${/[가-힣]$/.test(NM()) && (NM().charCodeAt(NM().length - 1) - 0xAC00) % 28 ? '과' : '와'} ${nm}, 그리고 열 친구의 이야기가 한 권의 책이 되었어요.<br>난이도 ${DF().name} · 걸린 시간 <b>${hh ? `${hh}시간 ` : ''}${mm}분</b> · 딴 열매 <b>${G.picked}</b>개 · 다친 횟수 <b>${G.taken}</b><br>“비어 있다는 건, 뭐든 그릴 수 있다는 뜻이니까.”<small>스페이스: 계속 둘러보기 · R: 표지로</small>`);
}
// after the ending she may keep wandering among her friends
function roamOn() {
  G.won = false; G.ended = true; hideSheet(); ui(); save.now();
  note('<small>계속 둘러보기</small>잔치에 온 친구들에게 말을 걸어 보세요', 3.4);
}
ui();

// ---- the map: a cut-paper sheet in the lower right. The printed part (brook, tracks, groves, huts) is drawn once per
// size and per discovery; her arrow, the keepers, the beasts and the errand's mark are drawn ten times a second. M (or a
// click) turns it: small, large, hidden. A region stays hatched until she has set foot in it.
const MAP = { x0: WALK.x0 - 3, x1: WALK.x1 + 3, z0: WALK.z0 - 3, z1: WALK.z1 + 3 }, MAP_K = 8;   // the printed sheet: 8 px a unit
G.seen = { orchard: true, brook: false, ridge: false, farm: false, lake: false, wood: false, snow: false, marsh: false, giant: false };
const mapEl = document.createElement('div'); mapEl.className = 'minimap';
mapEl.innerHTML = '<canvas></canvas><div class="mapkey">M 지도</div>';
if (!Q.has('capture') || Q.has('ledger')) document.body.append(mapEl);
const mapCv = mapEl.querySelector('canvas'), mapBase = document.createElement('canvas');
let mapSize = 0, mapDirty = true, mapT = 0;   // mapSize: 0 small (round her), 1 large (the whole country), 2 hidden
// the map's drawing is made once (mapArt); a newly seen region only redraws the hatching over the parts still unseen,
// from a grid of which region each map cell lies in (asked once), in runs along each row
let mapArt = null, mapCells = null; const mapTrees = new Set();
function drawMapBase() {
  const k = MAP_K, W = Math.round((MAP.x1 - MAP.x0) * k), Hh = Math.round((MAP.z1 - MAP.z0) * k);
  if (!mapArt) drawMapArt(W, Hh);
  mapBase.width = W; mapBase.height = Hh;
  const g = mapBase.getContext('2d'), MX = (x) => (x - MAP.x0) * k, MZ = (z) => (z - MAP.z0) * k;
  { const a = mapArt.getContext('2d');   // fruit trees as they have risen (a round crown with one fruit of its kind), each drawn once
    for (const src of sources) {
      const id = src.x.toFixed(1) + ',' + src.z.toFixed(1);
      if (src.kind === 'berry' || mapTrees.has(id)) continue; mapTrees.add(id);
      const r = 1.3 * k; a.fillStyle = '#7e9a4e'; a.beginPath(); a.arc(MX(src.x), MZ(src.z), r, 0, 7); a.fill();
      a.fillStyle = FRUIT[src.kind].body; a.beginPath(); a.arc(MX(src.x) + r * 0.35, MZ(src.z) - r * 0.2, r * 0.45, 0, 7); a.fill();
    } }
  g.drawImage(mapArt, 0, 0);
  // what she has not seen yet: hatched paper
  const nx = Math.ceil(MAP.x1 - MAP.x0), nz = Math.ceil(MAP.z1 - MAP.z0);
  if (!mapCells) { mapCells = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) mapCells.push(REGION(MAP.x0 + i + 0.5, MAP.z0 + j + 0.5)); }
  const runs = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx;) {
    if (G.seen[mapCells[j * nx + i]]) { i++; continue; }
    let e = i; while (e < nx && !G.seen[mapCells[j * nx + e]]) e++;
    runs.push([i, j, e - i]); i = e;
  }
  g.fillStyle = 'rgb(236,225,198)'; for (const [i, j, n] of runs) g.fillRect(MX(MAP.x0 + i) - 0.5, MZ(MAP.z0 + j) - 0.5, n * k + 1, k + 1);
  g.save(); g.beginPath();
  for (const [i, j, n] of runs) g.rect(MX(MAP.x0 + i), MZ(MAP.z0 + j), n * k, k);
  g.clip(); g.strokeStyle = rgba('#8a6a40', 0.3); g.lineWidth = 1.5;
  for (let d = -Hh; d < W; d += 9) { g.beginPath(); g.moveTo(d, Hh); g.lineTo(d + Hh, 0); g.stroke(); }
  g.restore();
  mapDirty = false;
}
function drawMapArt(W, Hh) {
  const k = MAP_K;
  mapArt = document.createElement('canvas'); mapArt.width = W; mapArt.height = Hh;
  const g = mapArt.getContext('2d'), MX = (x) => (x - MAP.x0) * k, MZ = (z) => (z - MAP.z0) * k;
  const path = (pts) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(MX(x), MZ(z)) : g.moveTo(MX(x), MZ(z)))); };
  // the regions' washes: watercolour pools of the ground's own tints
  const wash = (x, z, rx, rz, col) => { g.save(); g.translate(MX(x), MZ(z)); g.scale(1, rz / rx); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx * k); gr.addColorStop(0, rgba(col, 0.55)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx * k, 0, 7); g.fill(); g.restore(); };
  wash(0, -14, 32, 22, '#a9b57a'); wash(-52, -14, 15, 28, '#8fa66a'); wash(-2, -56, 32, 15, '#b49a6a');
  wash(72, -18, 44, 30, '#c8c57e'); wash(78, -98, 40, 40, '#a7b682'); wash(-16, -112, 50, 40, '#6f8250'); wash(-108, -24, 44, 40, '#8f9a62');
  wash(-108, -108, 50, 48, '#ffffff'); wash(-120, -110, 30, 30, '#ffffff');
  // the lake and the jetty, the marsh's ponds, the frozen pond, the fields
  const poly = (pts, fill) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(MX(x), MZ(z)) : g.moveTo(MX(x), MZ(z)))); g.closePath(); g.fillStyle = fill; g.fill(); };
  const ell = (x, z, rx, rz, fill) => { g.fillStyle = fill; g.beginPath(); g.ellipse(MX(x), MZ(z), rx * k, rz * k, 0, 0, 7); g.fill(); };
  poly(lakeOutline.map(([x, z]) => [LAKE.x + (x - LAKE.x) * 1.08, LAKE.z + (z - LAKE.z) * 1.08]), '#e8e0c8'); poly(lakeOutline, '#8fabae'); ell(LAKE.x, LAKE.z, LAKE.rx * 0.55, LAKE.rz * 0.5, rgba('#5f8590', 0.5));
  g.fillStyle = '#9a6a3a'; g.fillRect(MX(DOCK.x0), MZ(DOCK.z - DOCK.half), (DOCK.x1 - DOCK.x0) * k, DOCK.half * 2 * k);
  for (const [x, z, rx, rz] of PONDS) { ell(x, z, rx + 0.8, rz + 0.8, '#e0dcc4'); ell(x, z, rx, rz, '#8aa09a'); }
  ell(ICE.x, ICE.z, ICE.rx + 0.8, ICE.rz + 0.8, '#ffffff'); ell(ICE.x, ICE.z, ICE.rx, ICE.rz, '#c4dae2');
  g.fillStyle = '#9a6e48'; g.fillRect(MX(CARROTS.x0 - 1.5), MZ(CARROTS.z0 - 1.5), (CARROTS.x1 - CARROTS.x0 + 3) * k, (CARROTS.z1 - CARROTS.z0 + 3) * k);
  g.fillStyle = '#e3762a'; for (let z = CARROTS.z0; z <= CARROTS.z1; z += 3) g.fillRect(MX(CARROTS.x0), MZ(z) - 0.25 * k, (CARROTS.x1 - CARROTS.x0) * k, 0.5 * k);
  g.fillStyle = '#e0c06a'; g.fillRect(MX(WHEAT.x0), MZ(WHEAT.z0), (WHEAT.x1 - WHEAT.x0) * k, (WHEAT.z1 - WHEAT.z0) * k);
  g.strokeStyle = '#8a5f36'; g.lineWidth = 0.4 * k; g.strokeRect(MX(HENYARD.x - HENYARD.w / 2), MZ(HENYARD.z - HENYARD.d / 2), HENYARD.w * k, HENYARD.d * k);
  // the giant's hollow: a grey floor, the cliff across its back with the dark cave mouth, the crags down its sides
  ell(HOLLOW.x, HOLLOW.z, HOLLOW.rx, HOLLOW.rz, '#b5ad9c');
  g.fillStyle = '#8a8478'; g.fillRect(MX(55), MZ(-153.4), 38 * k, 2.6 * k); for (const [x, z, s] of GIANT_CRAGS) ell(x, z, 4.4 * s, 1.5, '#8a8478');
  { const px = MX(HOLLOW.x), pz = MZ(-151), r = 3.2 * k; g.fillStyle = '#2a1d14'; g.beginPath(); g.ellipse(px, pz, r * 1.3, r * 0.8, 0, Math.PI, 0); g.fill(); }
  // the brook and its bridge, the tracks
  g.lineCap = 'round'; g.lineJoin = 'round';
  path(STREAM.pts); g.strokeStyle = '#e8e0c8'; g.lineWidth = 5.6 * k; g.stroke(); g.strokeStyle = '#8fabae'; g.lineWidth = 3.8 * k; g.stroke(); g.strokeStyle = rgba('#5f8590', 0.7); g.lineWidth = 1.2 * k; g.stroke();
  for (const T of TRACKS) { path(T.pts); g.strokeStyle = '#dcc596'; g.lineWidth = 2.3 * k; g.stroke(); g.setLineDash([2.5 * k, 2 * k]); g.strokeStyle = rgba('#9a7a4a', 0.6); g.lineWidth = 0.35 * k; g.stroke(); g.setLineDash([]); }
  g.fillStyle = '#9a6a3a'; g.fillRect(MX(BRIDGE.x - BRIDGE.half), MZ(BRIDGE.z - 1.3), BRIDGE.half * 2 * k, 2.6 * k);
  if (LOGB.on) { g.fillStyle = '#9a7a5a'; g.fillRect(MX(LOGB.x), MZ(LOGB.dz - 1.2), (LOGB.x1 - LOGB.x) * k, 2.4 * k); }
  g.fillStyle = rgba('#3b2717', 0.5); for (let i = 1; i < 6; i++) g.fillRect(MX(BRIDGE.x - BRIDGE.half + i * BRIDGE.half / 3), MZ(BRIDGE.z - 1.3), 0.15 * k, 2.6 * k);
  // pines (little dark triangles), fruit trees (a round crown with one fruit of its kind)
  for (const [x, z] of shrooms) { const r = 1.1 * k; g.fillStyle = '#c0392b'; g.beginPath(); g.arc(MX(x), MZ(z), r, Math.PI, 0); g.fill(); g.fillStyle = '#efe6d0'; g.fillRect(MX(x) - r * 0.25, MZ(z), r * 0.5, r * 0.7); }
  for (const [x, z, snowy] of pines) { const r = 1.3 * k; g.fillStyle = snowy ? '#7d948a' : '#4f6e4a'; g.beginPath(); g.moveTo(MX(x), MZ(z) - r * 1.4); g.lineTo(MX(x) + r, MZ(z) + r * 0.6); g.lineTo(MX(x) - r, MZ(z) + r * 0.6); g.closePath(); g.fill(); }
  // the huts (a gabled house), the cave (a dark arch)
  const house = (x, z, roof) => { const r = 2 * k, px = MX(x), pz = MZ(z); g.fillStyle = '#c49a66'; g.fillRect(px - r, pz - r * 0.4, r * 2, r * 1.2); g.fillStyle = roof; g.beginPath(); g.moveTo(px - r * 1.25, pz - r * 0.35); g.lineTo(px, pz - r * 1.4); g.lineTo(px + r * 1.25, pz - r * 0.35); g.closePath(); g.fill(); g.fillStyle = '#3b2717'; g.fillRect(px - r * 0.2, pz + r * 0.2, r * 0.4, r * 0.6); };
  house(HUT.x, HUT.z, '#c9902e'); house(MILL.x, MILL.z, '#b9863a'); house(FARM.x, FARM.z, '#c9902e'); house(HENHOUSE.x, HENHOUSE.z, '#b05a3a');
  { const px = MX(CAVE_AT[0]), pz = MZ(CAVE_AT[1]), r = 2.8 * k; g.fillStyle = '#9a9384'; g.beginPath(); g.ellipse(px, pz, r * 1.3, r, 0, Math.PI, 0); g.fill(); g.fillStyle = '#2a1d14'; g.beginPath(); g.ellipse(px, pz, r * 0.5, r * 0.55, 0, Math.PI, 0); g.fill(); }
}
const REGION_AT = { orchard: [6, -9], brook: [-52, -24], ridge: [2, -54], farm: [70, -30], lake: [84, -84], wood: [-12, -100], snow: [-106, -96], marsh: [-108, -36], giant: [74, -132] };
function drawMap(t) {
  const big = mapSize === 1, dpr = Math.min(2, devicePixelRatio || 1), cw = mapCv.clientWidth, ch = mapCv.clientHeight;
  if (!cw || !ch) return;
  if (mapCv.width !== Math.round(cw * dpr) || mapCv.height !== Math.round(ch * dpr)) { mapCv.width = Math.round(cw * dpr); mapCv.height = Math.round(ch * dpr); }
  // the view: the whole country (large), or about fifty paces round her (small), kept on the sheet
  const p = hero(); let vw, vh, vx, vz;
  if (big) { vw = MAP.x1 - MAP.x0; vh = MAP.z1 - MAP.z0; const fit = Math.max(vw / cw, vh / ch); vw = cw * fit; vh = ch * fit; vx = (MAP.x0 + MAP.x1 - vw) / 2; vz = (MAP.z0 + MAP.z1 - vh) / 2; }
  else { vw = 54; vh = vw * ch / cw; vx = Math.max(MAP.x0, Math.min(MAP.x1 - vw, p.x - vw / 2)); vz = Math.max(MAP.z0, Math.min(MAP.z1 - vh, p.z - vh * 0.55)); }
  const s = cw / vw, MX = (x) => (x - vx) * s, MZ = (z) => (z - vz) * s;
  const g = mapCv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cw, ch);
  g.drawImage(mapBase, (vx - MAP.x0) * MAP_K, (vz - MAP.z0) * MAP_K, vw * MAP_K, vh * MAP_K, 0, 0, cw, ch);
  // the regions' names (large), a '?' over what she has not seen
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [r, [x, z]] of Object.entries(REGION_AT)) {
    const tx = G.seen[r] ? (big ? REGION_NAME[r] : '') : '?'; if (!tx) continue;
    g.font = `600 ${tx === '?' ? (big ? 34 : 22) : 15}px 'Gowun Batang', Georgia, serif`; g.lineWidth = 3; g.strokeStyle = 'rgba(246,238,216,0.85)'; g.strokeText(tx, MX(x), MZ(z)); g.fillStyle = rgba('#4a2e1a', 0.8); g.fillText(tx, MX(x), MZ(z));
  }
  // the beasts she knows of (in regions she has seen): small dark dots, the errand's quarry in red, a waking boss bigger
  const want = ['boar', 'wolf', 'chief', 'fox', 'badger', 'bear'].includes(G.quest) ? G.quest : G.giant === 'bats' ? 'bat' : G.farm === 'tusker' ? 'tusker' : null;
  for (const b of beasts) {
    if (b.dead || b.dormant) continue;
    const q = b.h.group.position; if (!G.seen[REGION(q.x, q.z)]) continue;
    const r = (b.kind === 'chief' || b.kind === 'bear' ? 5 : 3) * (big ? 1 : 1);
    g.fillStyle = b.kind === want ? '#b8433a' : rgba('#3b2717', 0.75); g.beginPath(); g.arc(MX(q.x), MZ(q.z), r, 0, 7); g.fill();
  }
  // the keepers: a cream dot with a ring
  for (const o of npcs) { if (o.rig || !G.seen[REGION(o.x, o.z)]) continue; g.fillStyle = '#f3e7cb'; g.strokeStyle = '#4a2e1a'; g.lineWidth = 1.5; g.beginPath(); g.arc(MX(o.x), MZ(o.z), big ? 5.5 : 4.2, 0, 7); g.fill(); g.stroke(); }
  // the errand's mark: a pulsing ring (at the sheet's edge, pointing, when it lies outside the small view)
  const to = saga.target();
  if (to) {
    let tx = MX(to.x), tz = MZ(to.z); const out = tx < 8 || tz < 8 || tx > cw - 8 || tz > ch - 8;
    tx = Math.max(8, Math.min(cw - 8, tx)); tz = Math.max(8, Math.min(ch - 8, tz));
    const pr = (out ? 5 : 7) * (1 + 0.22 * Math.sin(t * 5)); g.strokeStyle = '#bf5236'; g.lineWidth = 2; g.beginPath(); g.arc(tx, tz, pr, 0, 7); g.stroke(); g.fillStyle = rgba('#bf5236', out ? 0.75 : 0.3); g.fill();
  }
  // the giant: a big round mark at his cave (dark asleep, red awake and angry, cream once a friend); his tale's ring, violet
  if (G.seen.giant) { const gx = MX(GIANT_HOME[0]), gz = MZ(GIANT_HOME[1]), r = big ? 8 : 6; g.fillStyle = GS.mode === 'sleep' ? '#6c6256' : G.giant === 'fight' ? '#b8433a' : '#f3e7cb'; g.strokeStyle = '#3b2717'; g.lineWidth = 1.5; g.beginPath(); g.arc(gx, gz, r, 0, 7); g.fill(); g.stroke(); }
  const gto = giantLive() ? GQUEST[G.giant].to?.() : null;
  if (gto) {
    let tx = MX(gto.x), tz = MZ(gto.z); const out = tx < 8 || tz < 8 || tx > cw - 8 || tz > ch - 8;
    tx = Math.max(8, Math.min(cw - 8, tx)); tz = Math.max(8, Math.min(ch - 8, tz));
    const pr = (out ? 4.5 : 6) * (1 + 0.2 * Math.sin(t * 4 + 2)); g.strokeStyle = '#6a4a96'; g.lineWidth = 2; g.beginPath(); g.arc(tx, tz, pr, 0, 7); g.stroke(); g.fillStyle = rgba('#8a6ab6', out ? 0.75 : 0.3); g.fill();
  }
  // the farm's errand: a green ring, once the farmer has asked for help
  const fto = G.farm !== 'meet' && G.farm !== 'done' ? FQUEST[G.farm].to?.() : null;
  if (fto) {
    let tx = MX(fto.x), tz = MZ(fto.z); const out = tx < 8 || tz < 8 || tx > cw - 8 || tz > ch - 8;
    tx = Math.max(8, Math.min(cw - 8, tx)); tz = Math.max(8, Math.min(ch - 8, tz));
    const pr = (out ? 4.5 : 6) * (1 + 0.2 * Math.sin(t * 4 + 1)); g.strokeStyle = '#4f7d36'; g.lineWidth = 2; g.beginPath(); g.arc(tx, tz, pr, 0, 7); g.stroke(); g.fillStyle = rgba('#6f9a45', out ? 0.75 : 0.3); g.fill();
  }
  // the mine's errand (teal) and the legend's (plum)
  for (const [to, col, fill] of [[mineLive() && !inMine() ? MQUEST[G.mine].to?.() : null, '#2f6f86', '#5fa0b8'], [taleLive() ? TQUEST[G.tale].to?.() : null, '#8a3a5c', '#b8607e'], [gobLive() && G.gob !== 'hunt' ? WQUEST[G.gob].to?.() : null, '#4f6d2a', '#8ab35a'], [craneLive() ? CQUEST[G.crane].to?.() : null, '#3a6a8a', '#7fb0d0'], [frogLive() ? KQUEST[G.frog].to?.() : null, '#4a6a2a', '#a8c86a'], [rockLive() ? RQUEST[G.rock].to?.() : null, '#7a6040', '#c8a878'], [mamLive() ? NQUEST[G.mam].to?.() : null, '#3a6aa8', '#a8d0f0'], [oakLive() ? OQUEST[G.oak].to?.() : null, '#7a4a1a', '#d0a060']]) {
    if (!to) continue;
    let tx = MX(to.x), tz = MZ(to.z); const out = tx < 8 || tz < 8 || tx > cw - 8 || tz > ch - 8;
    tx = Math.max(8, Math.min(cw - 8, tx)); tz = Math.max(8, Math.min(ch - 8, tz));
    const pr = (out ? 4.5 : 6) * (1 + 0.2 * Math.sin(t * 4 + 3)); g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(tx, tz, pr, 0, 7); g.stroke(); g.fillStyle = rgba(fill, out ? 0.75 : 0.3); g.fill();
  }
  // her: a cut-paper arrow the way she faces, in her hood's colour
  const a = heading(), fx = Math.sin(a), fz = Math.cos(a), r = big ? 11 : 8, px = MX(p.x), pz = MZ(p.z);
  g.fillStyle = look.hood || '#2f6272'; g.strokeStyle = '#f6eed8'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(px + fx * r, pz + fz * r); g.lineTo(px - fx * r * 0.6 + fz * r * 0.6, pz - fz * r * 0.6 - fx * r * 0.6); g.lineTo(px - fx * r * 0.25, pz - fz * r * 0.25); g.lineTo(px - fx * r * 0.6 - fz * r * 0.6, pz - fz * r * 0.6 + fx * r * 0.6); g.closePath(); g.stroke(); g.fill();
  // north is up the page
  { const nx = cw - 12, nz = 14; g.fillStyle = rgba('#4a2e1a', 0.75); g.beginPath(); g.moveTo(nx, nz - 8); g.lineTo(nx + 4, nz + 3); g.lineTo(nx, nz + 1); g.lineTo(nx - 4, nz + 3); g.closePath(); g.fill(); g.font = "600 9px 'Gowun Batang', serif"; g.fillText('북', nx, nz + 11); }
}
function setMapSize(n) { mapSize = n; mapEl.dataset.size = ['small', 'large', 'hidden'][n]; mapT = 0; }
setMapSize(0);
// a size change (small <-> large, a window resize) redraws at once, at the new size, not on the next tick
if (window.ResizeObserver) new ResizeObserver(() => { if (mapSize !== 2 && H.hero) { if (mapDirty) drawMapBase(); drawMap(G.t); } }).observe(mapCv);
mapEl.addEventListener('click', () => { if (G.mode === 'play') setMapSize(mapSize === 1 ? 0 : 1); });
function mapStep(t, dt) {
  if (mapSize === 2 || !H.hero || saga.S.w) return;
  const r = G.region; if (!G.seen[r]) { G.seen[r] = true; mapDirty = true; save.soon(); }
  if (mapDirty) drawMapBase();
  mapT -= dt; if (mapT <= 0) { mapT = 0.08; drawMap(t); }
}

// input: Space talks (beside the keeper), strikes, or picks when nothing is in reach; E eats; R starts over. While she
// lies folded, while the keeper talks and after the end the arrow keys are held back from the harness.
const MOVE = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD']);
const hint = document.getElementById('hint');
document.addEventListener('keydown', (e) => {
  if (e.target?.tagName === 'INPUT' && e.target.type === 'text') { e.stopPropagation(); return; }   // typing a name
  if (G.mode !== 'play') { if (MOVE.has(e.code)) { e.stopPropagation(); e.preventDefault(); menuKey(e); } return; }
  if (MOVE.has(e.code) || e.code === 'Space') { G.armed = true; hint?.classList.add('gone'); }
  if (choosing() && !typing() && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) { const n = G.talk.choices.length; G.talk.sel = (G.talk.sel + (e.code === 'ArrowDown' ? 1 : n - 1)) % n; showTalk(); AU.sfx('click', { vol: 0.5 }); }
  if (MOVE.has(e.code) && (G.dead || G.won || G.talk || G.busy || G.cine)) { e.stopPropagation(); e.preventDefault(); }
}, true);
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !e.repeat) { menuEscape(); return; }
  if (G.mode !== 'play') return;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) space(); }
  else if (e.code === 'KeyE' && !e.repeat) eat();
  else if (e.code === 'KeyM' && !e.repeat) setMapSize((mapSize + 1) % 3);
  else if (e.code === 'KeyQ' && !e.repeat) blowWhistle();
  else if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) heroRoll();
  else if (e.code === 'KeyF' && !e.repeat) throwSnow();
  else if (e.code === 'KeyR' && !e.repeat && G.won) location.href = location.pathname;
});
function space() {
  if (G.talk) { if (typing()) return typeAll(); return nextTalk(); }
  if (G.won && G.wonT > 1.2) return roamOn();
  if (G.dead || G.won || G.busy || G.cine || G.t < 1.6) return;
  if (nearNpc() && !saga.hot() && G.atk < 0 && !beasts.some((b) => !b.dead && !b.dormant && Math.hypot(b.h.group.position.x - hero().x, b.h.group.position.z - hero().z) < 4)) return startTalk();
  if (G.atk < 0 && mineAct()) return;
  if (G.atk < 0 && giantAct()) return;
  if (G.atk < 0 && farmAct()) return;
  act();
}
function act() {
  if (G.dead || G.won || G.talk || G.t < 1.6) return;
  if (G.atk >= 0) { if (G.atk > SWING * 0.3) G.atkNext = true; return; }   // pressed a little early: the next blow follows on its own
  G.combo = G.t - (G.atkEnd ?? -9) < 0.4 ? ((G.combo || 0) + 1) % 3 : 0; G.atk = 0; G.atkHit = false; G.atkNext = false; FEEL.swoosh.at = 0.2;
  AU.sfx('swing', { vol: G.combo === 2 ? 0.95 : 0.7, rate: [1.05, 1.18, 0.82][G.combo] });
}
const SWING = 0.42;
// three blows in a row: the third is a full turn that reaches further, all round her, and lands harder; so does the first
// blow after a dodge at the last moment
const spinning = () => G.combo === 2 && G.atk >= 0, POW = () => G.power + (spinning() ? 1 : 0) + (G.counter > G.t ? 1 : 0);
const FEEL = createFeel({ H, hero: () => hero(), onHeart(q) { if (G.hp < G.maxHp) G.hp++; ui('hearts'); burst(q.x, 1.4, q.z, ['#c8452f', C.cream, '#f0b0a0'], 12, 0.9); AU.sfx('catch', { vol: 0.8 }); AU.jingle('chime', false); save.soon(); } });
// the staff's long end rises above her hand: a wind-up (that end back), then the sweep brings it forward and down
const swingAngle = (u) => u < 0.22 ? -0.5 * Math.sin(u / 0.22 * Math.PI / 2) : u < 0.42 ? -0.5 + 2.0 * ((u - 0.22) / 0.2) ** 1.4 : u < 0.62 ? 1.5 : 1.5 * (1 - ((u - 0.62) / 0.38) ** 0.8);
// one heart left: the page's edge reddens, and now and then a word on how to mend
let weakT = 0;
function weakStep(dt) {
  const weak = G.mode === 'play' && !G.dead && G.hp <= 1 && G.maxHp > 2; if (weak !== weakStep.was) { weakStep.was = weak; document.body.toggleAttribute('data-weak', weak); }
  weakT -= dt; if (weak && weakT <= 0 && !G.talk && !G.cine && G.t - (weakStep.at ??= G.t) > 1.2) { weakT = 75; note(G.bag.berry > 0 ? '<small>마음이 한 칸 남았어요</small>E 키로 산딸기를 먹어요' : '<small>마음이 한 칸 남았어요</small>덤불에서 산딸기를 따 E 키로 먹어요', 3.2); } if (!weak) weakStep.at = undefined;
}
// which tune plays: a fight cuts in at once; the countries' own tunes wait a little, so a walk along a border never flips them
const LAND_TUNE = { orchard: 'field', farm: 'field', brook: 'field', lake: 'field', ridge: 'wood', wood: 'wood', marsh: 'marsh', snow: 'snow', giant: 'hollow' };
const TUNE = { now: null, want: null, t: 0 };
function pickTune(dt, front, fight) {
  const s = saga.S.ready ? saga.cur() : null, mood = s && (typeof s.mood === 'function' ? s.mood() : s.mood);
  const w = front ? 'title' : G.won ? 'end' : !G.dead && saga.battle() ? 'boss' : !G.dead && fight() ? 'battle' : inMine() ? 'cave' : mood === 'winter' ? 'feast' : mood === 'night' || mood === 'sepia' || (s && ['B12', 'B13', 'C1'].includes(s.id)) ? 'night' : saga.S.w ? 'white' : LAND_TUNE[G.region] || 'field';
  if (w !== TUNE.want) { TUNE.want = w; TUNE.t = 0; } else TUNE.t += dt;
  const quick = !TUNE.now || ['title', 'battle', 'boss', 'end', 'cave'].includes(w) || TUNE.now === 'title' || TUNE.now === 'cave'; if (quick || TUNE.t > 3) TUNE.now = w; return TUNE.now;
}
function strike() {
  const p = hero(), a = heading(), fx = Math.sin(a), fz = Math.cos(a);
  let hit = 0;
  for (const b of beasts) {
    if (b.dead || b.dormant) continue;
    const q = b.h.group.position, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), big = (b.B.scale - 1.2) * 1.4, spin = spinning();
    if (d > (spin ? 4.6 : 3.9) + big || (!spin && d > 1.6 + big && (dx * fx + dz * fz) / d < 0.2)) continue;
    hit++; b.hp -= POW(); save.soon(); b.hurt = 0.32; b.wind = -1; b.cool = Math.max(b.cool, 0.6);
    const kb = (b.B.kb ?? (b.kind === 'chief' ? 4 : 9)) * (spin ? 1.5 : 1); FEEL.left(b, () => (b.h.group.visible ? b.h.group.position : null), 1.5 + 1.35 * b.B.scale + (b.B.fly ? 0.6 : 0), b.hp / beastMax(b)); b.kx = dx / (d || 1) * kb; b.kz = dz / (d || 1) * kb;
    burst(q.x, 1.4, q.z, b.B.colors, 10);
    sound(0.3, false); AU.sfx('hit', { vol: 0.9 }); const [, ouch, r] = BEAST_VOICE[b.kind]; sfxAt(ouch, q, { vol: b.hp <= 0 ? 0.9 : 0.7, rate: r });
    if (b.hp <= 0) defeat(b);
  }
  hit += strikeGiant(p) + strikeWitch(p) + strikeSpirit(p) + strikeChief(p) + strikeEagle(p) + strikeOwl(p) + strikeMarsh(p) + strikeRock(p) + strikeSnow(p) + strikeOak(p) + saga.strike(p);
  if (hit) { G.stop = spinning() || G.counter > G.t ? 0.1 : 0.055; if (spinning()) shake(0.16, 0.16); G.counter = 0; }
  if (hit && (G.quest === 'chief' || G.quest === 'bear')) ui();
  if (!hit) pickFrom(p);
}
function defeat(b) {
  b.dead = true; b.hurt = 0;
  b.h.group.rotation.z = 0; b.h.group.position.y = b.y0;
  H.fold(b.h, false, 0.12);
  const boss = b.kind === 'chief' || b.kind === 'bear' || b.kind === 'spiderking', q = b.h.group.position; burst(q.x, 1.2, q.z, b.B.colors, boss ? 40 : 22, boss ? 2 : 1.3);
  setTimeout(() => AU.sfx('defeat', { vol: boss ? 1 : 0.75, rate: boss ? 0.8 : b.kind === 'fox' ? 1.15 : 1 }), 120);
  if (G.hp < G.maxHp && Math.random() < (boss ? 1 : G.hp <= 2 ? 0.45 : 0.16)) FEEL.heart(q.x, q.z, b.y0);
  ui('qprog'); checkQuest(); checkFarm(); checkGiant(); checkMine(); checkGob(); ui(); save.now();
}
function pickFrom(p) {
  let best = null, bd = Infinity;
  for (const s of sources) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < s.reach && d < bd && s.fruits.some((f) => f.mesh.visible)) { best = s; bd = d; } }
  if (!best) return;
  const f = best.fruits.filter((q) => q.mesh.visible).sort((a, b) => a.mesh.position.y - b.mesh.position.y)[0];
  f.mesh.updateWorldMatrix(true, false); f.mesh.matrixWorld.decompose(_w, _q, _s);
  const fly = f.mesh.clone(); fly.position.copy(_w); fly.quaternion.copy(_q); fly.scale.copy(_s); H.scene.add(fly);
  G.flights.push({ m: fly, t: 0, from: _w.clone(), s0: _s.x, q0: _q.clone(), kind: best.kind });
  f.mesh.visible = false; f.regrowAt = G.t + 32;
  sound(0.12, true); AU.sfx('pick', { vol: 0.75, rate: best.kind === 'berry' ? 1.25 : 1 });
}
// E: a berry first (they are hers); otherwise a fruit the errand does not need
function eat() {
  if (G.dead || G.won || G.talk || G.hp >= G.maxHp) return;
  const keep = (k) => Math.max((G.quest === 'fruit' || G.quest === 'meet') && NEED[k] ? NEED[k] : 0, k === 'apple' && G.quest === 'apple' ? NEED_APPLE : 0, k === 'egg' && G.farm === 'hen' ? NEED_EGGS : 0,
    k === 'carrot' && G.farm === 'rabbit' ? 1 : 0, G.giant === 'feast' ? (k === 'carrot' ? NEED_GCARROT : k === 'pear' ? NEED_GPEAR : 0) : 0);
  const k = G.bag.berry > 0 ? 'berry' : ['egg', 'carrot', ...Object.keys(NEED), 'apple'].find((q) => G.bag[q] > keep(q));
  if (!k) { note('<small>먹을 것이 없어요</small>덤불에서 산딸기를 따 보세요', 2.6); return; }
  G.bag[k]--; G.hp = Math.min(G.maxHp, G.hp + (k === 'egg' && ['tusker', 'tuskerBack', 'done'].includes(G.farm) ? 2 : 1)); const p = hero(); burst(p.x, 2.6, p.z, [FRUIT[k]?.body || ITEM_COLOR[k], C.cream], 9, 0.8); AU.sfx('eat', { vol: 0.85 }); ui('n-' + k); ui('hearts');
}
function hurtHero(b) {
  if (G.dodge > G.t && !G.dead && !G.talk && !(G.counter > G.t)) {   // stepped aside at the very last moment: time holds its breath, and the next blow is stronger
    G.counter = G.t + 2.2; G.stop = 0.16; const p = hero(); burst(p.x, 2.2, p.z, ['#ffffff', '#f0c870', C.cream], 14, 1); AU.sfx('crystal_chime', { vol: 0.55, rate: 1.5 }); note('<small>아슬아슬!</small>다음 한 방이 더 세져요', 1.3);
  }
  if (G.invuln > 0 || G.dead || G.talk) return;
  if (G.charm && Math.random() < 0.3) {   // the ice charm turns a blow aside now and then
    G.invuln = 0.8; const p = hero(); burst(p.x, 2.2, p.z, ['#ffffff', '#cfeefa', '#8fd0e8'], 12, 0.9); AU.sfx('crystal_chime', { vol: 0.6, rate: 1.3 }); return;
  }
  const dmg = b.B.dmg || 1; G.hp = Math.max(0, G.hp - (G.shell && dmg > 1 ? dmg - 1 : dmg)); G.taken++;   // the beetle's plate takes the edge off a heavy blow
  G.invuln = 1.1; G.flinch = 0.45;
  const p = hero(); burst(p.x, 2.2, p.z, ['#bf5236', C.cream, '#2f6272'], 10);
  sound(0.3, false); AU.sfx('hurt', { vol: 0.9 }); ui('hearts');
  if (G.hp > 0 && followers().length) chickScared();
  if (b.B.steals && G.hp > 0 && !(b.kind === 'silverfox' && taleAt('spirit')) && !(b.kind === 'goblin' && gobAt('gobTalk'))) steal(b);
  if (G.hp <= 0) faint();
}
// a fox's bite takes one fruit from the bag: a berry first, then what no errand is waiting for, then anything
function steal(b) {
  const want = (k) => (G.quest === 'fruit' && NEED[k]) || (G.quest === 'apple' && k === 'apple') || (G.farm === 'hen' && (k === 'egg' || k === 'grain')) || (G.giant === 'feast' && (k === 'carrot' || k === 'pear'));
  const k = G.bag.berry > 0 ? 'berry' : Object.keys(NAME).find((q) => G.bag[q] > 0 && !want(q)) || Object.keys(NAME).find((q) => G.bag[q] > 0);
  if (!k) return;
  G.bag[k]--; ui('n-' + k); save.soon();
  const q = b.h.group.position; burst(q.x, 1.6, q.z, [FRUIT[k]?.body || ITEM_COLOR[k], C.cream], 8, 0.8);
  b.wind = -1; b.cool = 2.2; b.flee = 1.4;
  note(`<small>앗, 가방이 가벼워졌다</small>${b.kind === 'goblin' ? '도깨비' : '여우'}가 ${NAME[k]}${'을를'[(NAME[k].charCodeAt(NAME[k].length - 1) - 0xac00) % 28 ? 0 : 1]} ${b.kind === 'goblin' ? '낚아채' : '물고'} 달아났다!`, 2.6);
}
function faint() {
  G.dead = true; G.deadT = 0; G.atk = -1; G.rolling = Math.min(G.rolling || 0, 1e-6); dispatchEvent(new Event('blur')); AU.jingle('faint');
  H.fold(H.hero, false, 0.05);
  showSheet(`<h2>털썩…</h2>잠깐 쉬었다가 ${WAKE_AT()[2]} 곁에서 다시 일어나요.<small>짐승들도 기운을 되찾았어요</small>`);
}
// she wakes beside the nearer keeper: the granny's yard, or the fisher's once she has met him
const WAKE_AT = () => { const p = hero(); if (inMine(p)) return [MINE_DOOR[0], MINE_DOOR[1], '광산 입구'];
  const own = saga.wakes(); if (own) return own;
  const spots = [[...HERO_AT, '할머니'], ...(taleAt('spirit') ? [[WITCH.x - 3.2, WITCH.z + 4, '늪 마녀']] : []), ...(gobAt('egg') ? [[GOB_CAMP.x, GOB_CAMP.z + 7, '도깨비 소굴']] : []), ...(craneAt('chicks') ? [[CRANE_AT[0] + 2.4, CRANE_AT[1] + 4.2, '두루미 둥지']] : []), ...(frogAt('lights') ? [[TOAD_AT[0] + 2.6, TOAD_AT[1] + 2.2, '두꺼비 영감']] : []), ...(mamAt('build') ? [[HARE_AT[0] + 1.5, HARE_AT[1] + 3, '눈토끼 집']] : []), ...(oakAt('acorns') ? [[TORI_AT[0] + 2.2, TORI_AT[1] + 3.4, '다람쥐 토리']] : []), ...(rockAt('song') ? [[GOAT_AT[0] - 2.4, GOAT_AT[1] + 2.6, '산양 할아버지']] : []), ...(fisher && !['meet', 'fruit', 'boar', 'boarBack', 'wolf', 'chief', 'home', 'fisher'].includes(G.quest) ? [[FISHER_AT[0] + 2.4, FISHER_AT[1] + 0.8, '어부 할아버지']] : []),
    ...(farmer && G.farm !== 'meet' ? [[FARMER_AT[0] + 2.4, FARMER_AT[1] + 0.8, '농부 아저씨']] : []), ...(ranger && !['none', 'rumor'].includes(G.giant) ? [[RANGER_AT[0] + 2.2, RANGER_AT[1] + 1.6, '산지기 아주머니']] : [])];
  return spots.reduce((a, c) => (Math.hypot(c[0] - p.x, c[1] - p.z) < Math.hypot(a[0] - p.x, a[1] - p.z) ? c : a)); };
function revive() {
  G.dead = false; G.hp = G.maxHp; G.invuln = 1.5; G.calm = 5; hideSheet();
  const at = WAKE_AT(); window.__papercraft.place(at[0], at[1]); if (lazy) stream(true);
  H.fold(H.hero, true, 0);
  for (const b of beasts) if (!b.dead && !b.dormant) { b.h.group.position.x = b.home[0]; b.h.group.position.z = b.home[1]; b.wind = -1; b.cool = 1; b.flee = 0; b.hp = beastMax(b); }
  resetGiantFight(); resetWitchFight(); resetSpiritFight(); resetGobFight(); resetEagleFight(); resetOwlFight(); resetFishFight(); resetPangoFight(); resetMamFight(); resetBeetleFight(); saga.revived();
  ui();
}
const moveBeast = (b, dx, dz) => {
  const q = b.h.group.position, p = { x: q.x, y: 0, z: q.z }, save = [walk._side, walk._free];
  walk.move(p, dx, dz); walk._side = save[0]; walk._free = save[1];
  q.x = p.x; q.z = p.z;
};
// the errand arrow: from her to the goal as the camera sees it, turned in the ledger
const nearer = (a, b) => { if (!a || !b) return a || b; const p = hero(); return Math.hypot(a.x - p.x, a.z - p.z) <= Math.hypot(b.x - p.x, b.z - p.z) ? a : b; };
// where to: a red paper pin over the goal once it is near enough to see, and a slip of an arrow at her feet when it is far
function goalStep(t, dt, alive) {
  const to = G.goal, p = hero(), d = to ? Math.hypot(to.x - p.x, to.z - p.z) : 0, quiet = alive && !inMine() && !saga.battle() && !beasts.some((b) => b.alert && !b.dead && !b.dormant && Math.hypot(b.h.group.position.x - p.x, b.h.group.position.z - p.z) < 9);
  FEEL.goal(t, dt, to, d, quiet);
}
function pointArrow() {
  const gTo = giantLive() ? GQUEST[G.giant].to?.() : null, fTo = G.farm !== 'meet' && G.farm !== 'done' ? FQUEST[G.farm].to?.() : null;
  const mTo = mineLive() ? MQUEST[G.mine].to?.() : null, tTo = taleLive() ? TQUEST[G.tale].to?.() : null, wTo = gobLive() && G.gob !== 'hunt' ? WQUEST[G.gob].to?.() : null, cTo = craneLive() ? CQUEST[G.crane].to?.() : null, kTo = frogLive() ? KQUEST[G.frog].to?.() : null, rTo = rockLive() ? RQUEST[G.rock].to?.() : null, nTo = mamLive() ? NQUEST[G.mam].to?.() : null, oTo = oakLive() ? OQUEST[G.oak].to?.() : null;
  const sTo = saga.target(), own = saga.leads();   // the long story's own errand leads, unless it waits on the tales
  const to = (G.region === 'mine' && mTo) || (own && sTo) || (G.region === 'marsh' && tTo) || (G.region === 'snow' && nearer(nearer(tTo, cTo), nTo)) || (G.region === 'marsh' && kTo) || (G.region === 'wood' && nearer(wTo, oTo)) || (G.region === 'giant' && nearer(gTo, rTo)) || sTo || gTo || tTo || wTo || cTo || kTo || rTo || nTo || oTo || mTo || fTo;
  G.goal = to || null;
  if (!to || !arrowEl) { if (arrowEl) arrowEl.style.opacity = 0; return; }
  const p = hero(); _a.set(p.x, p.y + 1, p.z).project(H.camera); _b.set(to.x, 1, to.z).project(H.camera);
  const ang = Math.atan2((_b.x - _a.x) * H.camera.aspect, _b.y - _a.y), d = Math.hypot(to.x - p.x, to.z - p.z);
  arrowEl.style.transform = `rotate(${(ang * 180 / Math.PI).toFixed(1)}deg)`;
  arrowEl.style.opacity = d < 5 ? 0.35 : 1;
}
H.onStep((t, dt) => {
  G.t = t; typeStep(dt); const dt0 = dt; if (G.stop > 0) { G.stop -= dt; dt *= 0.06; }   // a landed blow: the game holds still for a blink
  if (lazy) { stream(); warmTextures(); }
  if (H.hero) peekStep(dt, G.mode === 'play' && !!H.heroHidden && !G.busy && !CS.on);
  { const front = G.mode !== 'play' && G.mode !== 'pause', out = !front;
    AU.music(pickTune(dt, front, () => (G.quest === 'chief' || G.quest === 'bear') || (G.giant === 'fight' && GS.mode !== 'sleep' && Math.hypot(hero().x - GIANT_HOME[0], hero().z - GIANT_HOME[1]) < 40) || legendBattle() || saga.battle())); AU.duck(G.mode === 'pause' ? 0.45 : 1); AU.setAmbience(out && !G.won && !saga.S.w, inMine() ? 'cave' : 'field'); }
  if (noteT > 0) { noteT -= dt; if (noteT <= 0) noteEl.classList.remove('on'); }
  mapStep(t, dt);
  if (!H.hero) return;
  const p = hero(), cam = H.camera.position, alive = G.mode === 'play' && !G.dead && !G.won && !G.talk && !G.busy && !G.cine;
  if (G.mode === 'play' && !G.won) { G.playT += dt; save.tick(dt); }
  if (G.won) G.wonT = (G.wonT || 0) + dt;
  G.invuln = Math.max(0, G.invuln - dt);
  pointArrow();
  // the keepers: always face the page, turn to her, bob while they talk
  for (const o of npcs) {
    if (o.rig) continue;
    const q = o.h.group.position, want = p.x >= q.x ? 1 : -1, talking = G.talk && talkWho === o;
    o.flipS += (want - o.flipS) * (1 - Math.exp(-dt * 10)); if (Math.abs(o.flipS) < 0.3) o.flipS = 0.3 * Math.sign(want);
    o.h.pivot.scale.x = o.flipS;
    o.bob += dt * (talking ? 9 : 1.6);
    q.y = o.y0 + (talking ? Math.abs(Math.sin(o.bob)) * 0.1 : 0);
    o.h.group.rotation.set(0, Math.atan2(cam.x - q.x, cam.z - q.z), Math.sin(o.bob) * (talking ? 0.04 : 0.02));
  }
  // the region she walks in: its name on the ledger, a banner the first moment she crosses into it
  if (G.mode === 'play') {
    const r = REGION(p.x, p.z);
    if (r !== G.region) { G.regionT += dt; if (G.regionT > 0.6) { G.region = r; G.regionT = 0; ui(); note(`<small>${r === 'orchard' ? '돌아왔다' : '새 지역'}</small>${REGION_NAME[r]}`, 2.8); } }
    else G.regionT = 0;
  }
  // the staff swing and its strike
  if (G.atk >= 0) {
    G.atk += dt; const u = Math.min(1, G.atk / SWING);
    heroDollNode.userData.swing(swingAngle(u)); const by = G.combo === 2 ? -6.283 * Math.min(1, Math.max(0, u - 0.12) / 0.6) : (G.combo ? -1 : 1) * 0.45 * Math.sin(Math.min(1, u * 1.3) * Math.PI * 2); heroDollNode.userData.body.rotation.y = u >= 1 ? 0 : by;
    if (FEEL.swoosh.at && u >= FEEL.swoosh.at) { FEEL.swoosh.at = 0; FEEL.swoosh(G.combo, heading()); }
    if (!G.atkHit && u >= 0.42) { G.atkHit = true; strike(); }
    if (u >= 1) { G.atk = -1; G.atkEnd = G.t; heroDollNode.userData.swing(0); if (G.atkNext && !G.dead) { G.atkNext = false; act(); } }
  }
  if (G.calm > 0) G.calm -= dt;   // just woken: the beasts by her bed let her get her bearings
  if (G.flinch > 0) { G.flinch = Math.max(0, G.flinch - dt); heroDollNode.userData.body.rotation.z = Math.sin(G.flinch * 30) * 0.12 * (G.flinch / 0.45); }
  if (G.dead) { G.deadT += dt; if (G.deadT > 2.6) revive(); }
  // the beasts: roam round the den, chase and lunge when she comes near (once she has set out), flinch, fold
  for (const b of beasts) {
    const q = b.h.group.position;
    if (b.dead || b.dormant) continue;
    const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), homeD = Math.hypot(p.x - b.home[0], p.z - b.home[1]);
    b.cool -= dt;
    let vx = 0, vz = 0, sp = 0;
    if (b.flee > 0) {                                      // a fox with a fruit in its jaws: off home at a run
      b.flee -= dt; const hx = b.home[0] - q.x, hz = b.home[1] - q.z, hd = Math.hypot(hx, hz) || 1, ax = -dx / (d || 1), az = -dz / (d || 1);
      vx = (ax * 0.7 + hx / hd * 0.3) * b.B.speed * 1.1; vz = (az * 0.7 + hz / hd * 0.3) * b.B.speed * 1.1; sp = 1;
    } else if (b.hurt > 0) {
      b.hurt -= dt; moveBeast(b, b.kx * dt, b.kz * dt); b.kx *= Math.exp(-dt * 9); b.kz *= Math.exp(-dt * 9);
      b.tilt = -0.3 * Math.sign(b.kx || 1) * (b.hurt / 0.32);
    } else if (b.daze > 0) {                               // the cranes' wings: it reels a while, stars round its head
      b.daze -= dt; b.wind = -1; b.tilt = Math.sin(t * 7 + b.home[0]) * 0.2;
      if ((b.starT = (b.starT || 0) - dt) <= 0) { b.starT = 0.5; burst(q.x, 2.4 * b.B.scale, q.z, ['#ffe25a', '#fff2b8'], 4, 0.5); }
    } else if (alive && G.armed && t > 2.5 && !(G.calm > 0) && d < b.B.aggro && homeD < b.B.aggro + 10) {
      if (!b.alert) { b.alert = true; const [grr, , r] = BEAST_VOICE[b.kind]; sfxAt(grr, q, { vol: 0.8, rate: r }); }
      if (b.wind >= 0) {                                     // the lunge: a crouch, then a short dash at her
        b.wind += dt;
        if (b.wind < b.B.windup) b.tilt = 0.16 * b.face;
        else { if (!b.lunged) { b.lunged = true; sfxAt('lunge', q, { vol: 0.8, rate: b.kind === 'chief' || b.kind === 'bear' ? 0.75 : b.kind === 'fox' ? 1.2 : 1 }); } const k = (b.wind - b.B.windup) / 0.18; if (d > 1.3) { vx = dx / d * 11; vz = dz / d * 11; } b.tilt = -0.14 * b.face; if (k >= 1) { if (d < b.B.reach + 0.8) hurtHero(b); b.wind = -1; b.cool = b.B.cool * DF().cool; } }
      } else if (d > b.B.reach) { vx = dx / d * b.B.speed * DF().speed; vz = dz / d * b.B.speed * DF().speed; sp = 1; }
      else if (b.cool <= 0) { b.wind = 0; b.lunged = false; FEEL.mark(() => (b.dead || b.wind < 0 ? null : q), 1.7 + 1.35 * b.B.scale, b.B.windup + 0.1); }
    } else {                                                // roam: amble to a spot near the den, pause, again
      b.wind = -1; if (d > b.B.aggro + 4) b.alert = false;
      if (b.pause > 0) b.pause -= dt;
      else {
        if (!b.wander) { const a = Math.random() * 6.283, r = 1 + Math.random() * 4; b.wander = [b.home[0] + Math.cos(a) * r, b.home[1] + Math.sin(a) * r]; }
        const wx = b.wander[0] - q.x, wz = b.wander[1] - q.z, wd = Math.hypot(wx, wz);
        if (wd < 0.4) { b.wander = null; b.pause = 1.5 + Math.random() * 3; } else { const s = homeD > 30 ? 3 : 1.6; vx = wx / wd * s; vz = wz / wd * s; sp = 0.5; }
      }
    }
    if (vx || vz) { moveBeast(b, vx * dt, vz * dt); if (Math.abs(vx) > 0.2) b.face = Math.sign(vx); }
    for (const o of beasts) if (o !== b && !o.dead && !o.dormant) { const ox = q.x - o.h.group.position.x, oz = q.z - o.h.group.position.z, od = Math.hypot(ox, oz); if (od < 2.2 && od > 1e-3) moveBeast(b, ox / od * (2.2 - od) * 0.5, oz / od * (2.2 - od) * 0.5); }
    const keep = b.B.keep ?? (b.kind === 'chief' ? 2.4 : 1.5);
    if (d < keep && d > 1e-3) moveBeast(b, -dx / d * (keep - d), -dz / d * (keep - d));
    // a card that flips to face the way it goes (never edge-on: |scale| jumps across 0.3), hops and rocks a little
    const want = b.face; b.flipS += (want - b.flipS) * (1 - Math.exp(-dt * 14)); if (Math.abs(b.flipS) < 0.3) b.flipS = 0.3 * Math.sign(want);
    b.h.pivot.scale.x = b.flipS;
    const moving = Math.hypot(vx, vz) > 0.1; b.hop += moving ? dt * (6 + 6 * sp) : 0;
    q.y = b.y0 + (b.B.fly ? 1.4 + Math.sin(t * 2.6 + b.home[0]) * 0.35 : moving ? Math.abs(Math.sin(b.hop)) * 0.12 : 0);
    if (b.B.fly) b.h.pivot.scale.y = 1 + Math.sin(t * 17 + b.home[1]) * 0.22;
    if (b.hurt <= 0 && b.wind < 0) b.tilt *= Math.exp(-dt * 8);
    b.h.group.rotation.set(0, Math.atan2(cam.x - q.x, cam.z - q.z), (moving ? Math.sin(b.hop) * 0.05 : 0) + b.tilt);
  }
  critterStep(t, dt, p, alive);
  giantStep(t, dt, p, alive);
  legendStep(t, dt, p, alive);
  saga.step(t, dt, p, alive, MS.k);
  FEEL.step(t, dt, alive); weakStep(dt0); goalStep(t, dt0, alive);
  // fruit in flight: a hop, a flight to just above her head, a spin, shrink away at the end
  for (let i = G.flights.length - 1; i >= 0; i--) {
    const f = G.flights[i]; f.t += dt; const u = Math.min(1, f.t / 0.7);
    const to = _w.set(p.x, p.y + 4.6, p.z);
    if (u < 0.3) { const k = u / 0.3; f.m.position.set(f.from.x, f.from.y + Math.sin(k * Math.PI) * 0.6, f.from.z); }
    else { const k = (u - 0.3) / 0.7, e = k * k * (3 - 2 * k); f.m.position.lerpVectors(f.from, to, e); f.m.position.y += Math.sin(e * Math.PI) * 1.2; }
    f.m.quaternion.copy(f.q0); f.m.rotateY(u * u * 2.5 * Math.PI * 2);
    f.m.scale.setScalar(f.s0 * (u > 0.7 ? Math.max(0.001, 1 - ((u - 0.7) / 0.3) ** 2) : 1));
    if (u >= 1) {
      H.scene.remove(f.m); G.flights.splice(i, 1); const two = G.pouch && Math.random() < 0.22; G.bag[f.kind] += two ? 2 : 1;
      if (two) { burst(p.x, p.y + 4.4, p.z, ['#7fa64a', '#e0a33a', C.cream], 12, 0.9); note(`<small>뚝딱!</small>도깨비 주머니에서 ${NAME[f.kind]} 하나가 더!`, 2.2); }
      AU.sfx('catch', { vol: 0.7 }); AU.jingle('chime', false); G.picked++; ui('n-' + f.kind); save.soon();
      if (G.quest === 'fruit' && haveFruit() && !G.toldFruit) { G.toldFruit = true; AU.jingle('quest'); note('<small>열매를 다 모았다</small>할머니에게 가져가자'); }
      if (FARM_ITEMS.includes(f.kind)) { checkFarm(); ui('sprog'); }
      if (G.giant === 'feast') { checkGiant(); ui('sprog2'); }
      if (G.quest === 'apple' && f.kind === 'apple' && G.bag.apple >= NEED_APPLE && G.bag.apple - (two ? 2 : 1) < NEED_APPLE) { AU.jingle('quest'); note('<small>돌사과를 다 모았다</small>할머니에게 가져가자'); ui('qprog'); }
    }
  }
  // fruit grows back on the crowns after a while: it pops onto the card
  for (const s of sources) for (const f of s.fruits) {
    if (!f.mesh.visible && f.regrowAt && t >= f.regrowAt) { f.mesh.visible = true; f.pop = 0; f.regrowAt = 0; }
    if (f.pop < 1) { f.pop = Math.min(1, f.pop + dt / 0.45); const k = f.pop, s1 = k < 0.6 ? (k / 0.6) * 1.12 : 1.12 - 0.12 * Math.sin((k - 0.6) / 0.4 * Math.PI / 2); f.mesh.scale.setScalar(Math.max(0.001, s1)); }
  }
});
H.onRestart(() => { G.t = 0; for (const b of beasts) { b.h.group.position.x = b.home[0]; b.h.group.position.z = b.home[1]; } });

// ---- 14. the front matter: title, prologue, settings, the dressing room, the pause menu, the save slot -------------
// One save slot in this viewer's browser: the errand, the bag, hearts, the staff, the beaten beasts, where she stands.
const save = (() => {
  let soonT = -1, tickT = 0;
  const snapshot = () => ({ v: 1, quest: G.quest, bag: { ...G.bag }, hp: G.hp, bonusHp: G.bonusHp, power: G.power, boots: G.boots, picked: G.picked, taken: G.taken, playT: G.playT,
    toldFruit: !!G.toldFruit, farm: G.farm, fed: rabbits().map((r) => (r.fed ? 1 : 0)), toldRabbit: !!G.toldRabbit, toldEgg: !!G.toldEgg, ended: !!G.ended, giant: G.giant, toldFeast: !!G.toldFeast, mine: G.mine, tale: G.tale, lantern: G.lantern, charm: G.charm, heart: G.heart, light: G.light, chests: [...G.chests], gob: G.gob, egg: G.egg, pouch: G.pouch, ride: G.ride, toldGob: G.toldGob, crane: G.crane, chicks: [...G.chicks], scarf: G.scarf, whistle: G.whistle, toldChick: G.toldChick, frog: G.frog, swarms: [...G.swarms], lit: [...G.lit], pearl: G.pearl, ffjar: G.ffjar, toldSwarm: G.toldSwarm, rock: G.rock, tune: G.tune, roll: G.roll, bell: G.bell, toldDull: G.toldDull, mam: G.mam, sm: SM.r.slice(0, SM.n), snowbag: G.snowbag, mitts: G.mitts, toldBall: G.toldBall, oak: G.oak, acorns: G.acorns, shell: G.shell, necklace: G.necklace, toldJay: G.toldJay, toldFar: G.toldFar, saga: saga.snapshot(), dead: beasts.map((b) => (b.dead ? 1 : 0)), chiefHp: chief()?.hp ?? 0, bearHp: bear()?.hp ?? 0, seen: { ...G.seen }, pos: [+hero().x.toFixed(2), +hero().z.toFixed(2)], name: G.name, at: Date.now() });
  const now = () => (G.started && !G.won && !G.dead ? store.set(SAVE_KEY, snapshot()) : false);
  return { now, soon() { soonT = 1.2; }, tick(dt) { tickT += dt; if (soonT > 0 && (soonT -= dt) <= 0) now(); if (tickT > 12) { tickT = 0; now(); } } };
})();
const readSave = () => { const d = store.get(SAVE_KEY, null); return d && d.v === 1 && QUEST[d.quest] && (d.quest !== 'done' || d.ended || d.saga) ? d : null; };
function applySave(d) {
  const n0 = (v, hi) => Math.max(0, Math.min(hi, Math.floor(+v) || 0));   // a hand-edited or damaged save: counts stay small whole numbers
  G.quest = d.quest; for (const k of Object.keys(G.bag)) G.bag[k] = n0(d.bag?.[k], 999); G.bonusHp = n0(d.bonusHp, 20); G.power = Math.max(1, n0(d.power, 4)); G.picked = d.picked | 0; G.taken = d.taken | 0;
  FEEL.clear(); G.counter = 0; G.stop = 0; G.atkNext = false;
  G.playT = +d.playT || 0; G.toldFruit = !!d.toldFruit;
  G.giant = GQUEST[d.giant] ? d.giant : 'none'; G.toldFeast = !!d.toldFeast; if (G.giant === 'freed') G.giant = 'feast';
  G.farm = FQUEST[d.farm] ? d.farm : 'meet'; G.toldRabbit = !!d.toldRabbit; G.toldEgg = !!d.toldEgg; G.ended = !!d.ended;
  rabbits().forEach((r, i) => { r.fed = !!d.fed?.[i]; }); if (d.name) G.name = String(d.name).slice(0, 8);
  G.maxHp = 5; G.hp = 5; fitHp(); G.hp = Math.max(1, Math.min(G.maxHp, d.hp | 0));
  beasts.forEach((b, i) => { if (d.dead?.[i]) { b.dead = true; b.dormant = false; H.fold(b.h, false, 0); } });
  const c = chief(); if (c && !c.dead && G.quest === 'chief') { c.dormant = false; H.fold(c.h, true, 0); c.hp = d.chiefHp > 0 ? Math.min(d.chiefHp, beastMax(c)) : beastMax(c); }
  const br = bear(); if (br && !br.dead && G.quest === 'bear') { br.dormant = false; H.fold(br.h, true, 0); br.hp = d.bearHp > 0 ? Math.min(d.bearHp, beastMax(br)) : beastMax(br); }
  G.boots = !!d.boots; applyBoots();
  if (d.seen) Object.assign(G.seen, d.seen); else G.seen = { orchard: true, brook: !!d.boots || ['fox', 'foxBack', 'badger', 'bear', 'apple'].includes(G.quest), ridge: ['bear', 'apple'].includes(G.quest) };
  mapDirty = true;
  if (Array.isArray(d.pos) && Number.isFinite(d.pos[0]) && Number.isFinite(d.pos[1]) && window.__papercraft.place(d.pos[0], d.pos[1]) == null) window.__papercraft.place(HERO_AT[0], HERO_AT[1]);
  if (lazy) stream(true);
  G.mine = MQUEST[d.mine] ? d.mine : 'none'; G.tale = TQUEST[d.tale] ? d.tale : 'none'; if (G.tale === 'witchFight') G.tale = 'witch'; if (G.tale === 'spiritFight') G.tale = 'spirit';
  G.lantern = !!d.lantern || G.mine !== 'none'; G.charm = !!d.charm; G.heart = !!d.heart; G.light = Math.max(1, Math.min(1.5, +d.light || 1)); G.chests = [0, 1, 2, 3].map((i) => (d.chests?.[i] ? 1 : 0));
  G.gob = WQUEST[d.gob] ? d.gob : 'none'; if (G.gob === 'gobFight') G.gob = 'camp'; if (G.gob === 'eagleFight') G.gob = 'egg';
  G.egg = !!d.egg || G.gob === 'egg'; G.pouch = !!d.pouch || gobAt('egg'); G.ride = !!d.ride || G.gob === 'done'; G.toldGob = !!d.toldGob;
  G.crane = CQUEST[d.crane] ? d.crane : 'none'; if (G.crane === 'owlFight') G.crane = 'owl'; G.chicks = [0, 1, 2, 3].map((i) => (d.chicks?.[i] || craneAt('owl') ? 1 : 0));
  G.scarf = !!d.scarf || craneAt('owl'); G.whistle = !!d.whistle || G.crane === 'done'; G.toldChick = !!d.toldChick; G.whistleT = 0;
  G.frog = KQUEST[d.frog] ? d.frog : 'none'; if (G.frog === 'fishFight') G.frog = 'fish'; G.swarms = [0, 1, 2].map((i) => (d.swarms?.[i] || frogAt('fish') ? 1 : 0)); G.lit = [0, 1, 2].map((i) => (d.lit?.[i] || frogAt('fish') ? 1 : 0));
  G.pearl = !!d.pearl || frogAt('back'); G.ffjar = !!d.ffjar || G.frog === 'done'; G.toldSwarm = !!d.toldSwarm; G.pearlT = 0;
  G.rock = RQUEST[d.rock] ? d.rock : 'none'; if (G.rock === 'rollFight') G.rock = 'roll'; G.tune = rockAt('roll') ? 3 : Math.min(2, d.tune | 0); G.roll = !!d.roll || rockAt('back'); G.bell = !!d.bell || G.rock === 'done'; G.toldDull = !!d.toldDull; G.rolling = 0; G.rollT = 0;
  G.mam = NQUEST[d.mam] ? d.mam : 'none'; if (G.mam === 'mamFight') G.mam = 'stomp';
  G.sm = Array.isArray(d.sm) ? d.sm.slice(0, 3).map((r, i) => Math.max([1.15, 0.8, 0.4][i], Math.min([BALL_MAX, 1.14, 0.79][i], +r || SNOWMAN_R[i]))) : [];
  G.snowbag = !!d.snowbag || mamAt('back'); G.mitts = !!d.mitts || G.mam === 'done'; G.toldBall = !!d.toldBall; G.throwT = 0;
  G.oak = OQUEST[d.oak] ? d.oak : 'none'; if (G.oak === 'beetleFight') G.oak = 'stash'; G.acorns = oakAt('stash') ? ACORN_NEED : G.oak === 'acorns' ? Math.max(0, Math.min(ACORN_NEED, d.acorns | 0)) : 0;
  G.shell = !!d.shell || oakAt('back'); G.necklace = !!d.necklace || G.oak === 'done'; G.toldJay = !!d.toldJay; G.toldFar = !!d.toldFar;
  applyGiantStage(); applyLegendStage(); saga.load(d);
  ui();
}

// settings: applied live and kept
let BLUR0 = null;
function applySettings(diffChanged = false) {
  const snd = H.sound; if (snd) { snd.volume = S.volume; snd.setMuted(!S.sound || S.volume <= 0.001); }
  AU.set({ on: S.music, vol: S.volume, muted: !S.sound || S.volume <= 0.001 });
  const P = { low: 27, mid: 34, high: 44 }[S.height] ?? 34; H.view.tpitch = P; H.view.pitchMin = P - 7; H.view.pitchMax = P + 9;
  H.view.dist = { near: 34, mid: 40, far: 47 }[S.dist] ?? 40;
  const post = window.__papercraft?.post; if (post) { BLUR0 ??= post.o.maxBlur; post.o.maxBlur = BLUR0 * ({ strong: 1.35, mid: 1, soft: 0.4 }[S.blur] ?? 1); }
  const pc = window.__papercraft; if (pc?.setQuality && pc.quality.mode !== S.quality) pc.setQuality(['auto', 'high', 'low'].includes(S.quality) ? S.quality : 'auto');
  fitHp();
  if (diffChanged) for (const b of beasts) if (!b.dead) b.hp = beastMax(b);
  ui(); store.set(SET_KEY, S);
}
for (const b of beasts) b.hp = beastMax(b);

// her look and name (kept apart from the save: a new game starts in the clothes she last wore)
const LOOKS = {
  hood: [['#2f6272', '물총새'], ['#6c3a5c', '자두'], ['#4f6b34', '이끼'], ['#b8862a', '겨자'], ['#2e3e66', '밤하늘'], ['#b5576a', '들장미']],
  tunic: [['#bf5236', '꼭두서니'], ['#c9922e', '황토'], ['#4f7fa6', '하늘'], ['#6e8a3e', '잎새'], ['#8a6aa0', '라일락'], ['#d9c6a0', '삼베']],
  trousers: [['#4b3b52', '가지'], ['#3e4a2e', '숲'], ['#5a4030', '흙'], ['#2f3b52', '먹'], ['#7a6a52', '모래']],
  skin: [['#f3dcbf', ''], ['#e8c39e', ''], ['#c99a72', ''], ['#8f6448', ''], ['#5e3f2c', '']],
  hair: [['#8a4a26', '밤색'], ['#2a1a10', '검정'], ['#c9962e', '금빛'], ['#a8452a', '붉은'], ['#d8d0c0', '은빛']],
  satchel: [['#b9873f', '가죽'], ['#7a5a3a', '짙은 가죽'], ['#6f8f45', '풀빛'], ['#a84a3a', '팥']],
};
const BADGES = [['leaf', '잎사귀'], ['flower', '꽃'], ['feather', '깃털'], ['star', '별'], ['none', '없음']];
const SHAPES = {   // the shapes she can wear: each one a different cut of paper, not only a colour
  hat: [['hood', '두건'], ['straw', '밀짚모자'], ['cap', '고깔모자'], ['beret', '베레모'], ['crown', '화관'], ['none', '없음']],
  hairStyle: [['bob', '단발'], ['braids', '땋은 머리'], ['ponytail', '포니테일'], ['short', '짧은 머리'], ['curly', '곱슬']],
  outfit: [['tunic', '튜닉'], ['dress', '원피스'], ['overalls', '멜빵바지'], ['vest', '조끼']],
  back: [['satchel', '가방'], ['basket', '바구니'], ['cape', '망토'], ['none', '없음']],
  tool: [['staff', '지팡이'], ['sword', '목검'], ['crook', '갈고리 지팡이'], ['net', '잠자리채']],
  badge: BADGES,
};
const LOOK_NAMES = { hood: '모자 색', tunic: '옷 색', trousers: '바지 색', skin: '피부', hair: '머리 색', satchel: '등짐 색' };
const DRESS_TABS = [['hat', '모자'], ['hair', '머리'], ['outfit', '옷'], ['kit', '소지품']];
let dressTab = 'hat';
const look = SAVED_LOOK();
G.name = String(store.get(LOOK_KEY, {})?.name || G.name).slice(0, 8);
let rebuildT = 0;
function rebuildHero() {
  const old = heroDollNode, parent = old?.parent; if (!parent) return;
  const fresh = heroDoll(look), i = parent.children.indexOf(old);
  fresh.position.copy(old.position); fresh.rotation.copy(old.rotation); fresh.scale.copy(old.scale);
  parent.remove(old); parent.add(fresh); parent.children.splice(parent.children.indexOf(fresh), 1); parent.children.splice(i, 0, fresh);
  old.traverse((o) => o.geometry?.dispose());
  heroDollNode = fresh; heroDollNode.userData.stride(0, 0);
  store.set(LOOK_KEY, { look, name: G.name });
}

// the camera for the front matter: a slow drift over the hut and the groves; in the dressing room, close on her
const V3 = THREE.Vector3, TITLE_AT = new V3(7, 1.2, -6);
let camCur = null, lastCtx = null, spin = 0, shown = 0, dragSpin = null;
function camGoal(t) {
  if (G.mode === 'dress') {
    const p = hero(), wide = innerWidth / innerHeight > 1.1;
    return wide ? { pos: new V3(p.x - 0.2, p.y + 2.6, p.z + 11.5), look: new V3(p.x + 1.45, p.y + 1.95, p.z), focus: [p.x, p.y + 2, p.z] }
      : { pos: new V3(p.x, p.y + 6.4, p.z + 17), look: new V3(p.x, p.y + 0.1, p.z), focus: [p.x, p.y + 2, p.z] };   // narrow: from higher, she stands above the panel
  }
  const yaw = (Math.sin(t * 0.045) * 14 - 6) * Math.PI / 180, pit = 26 * Math.PI / 180, dist = 46, c = TITLE_AT;
  return { pos: new V3(c.x + Math.sin(yaw) * Math.cos(pit) * dist, c.y + Math.sin(pit) * dist, c.z + Math.cos(yaw) * Math.cos(pit) * dist), look: c.clone(), focus: [c.x + 2, c.y, c.z - 2] };
}
const camCtl = (time, dt, ctx) => {
  lastCtx = ctx;
  const gl = camGoal(time);
  if (!camCur || dt === 0) camCur = { pos: gl.pos.clone(), look: gl.look.clone() };
  else { const a = 1 - Math.exp(-dt * 2.4); camCur.pos.lerp(gl.pos, a); camCur.look.lerp(gl.look, a); }
  ctx.camera.position.copy(camCur.pos); ctx.camera.lookAt(camCur.look);
  ctx.target.copy(camCur.look); ctx.setFocus(...gl.focus);
  if (ctx.shadowAt.distanceTo(camCur.look) > 4) { ctx.shadowAt.copy(camCur.look); ctx.fitShadow(ctx.lights, ctx.shadowAt); }
  if (heroDollNode) {
    if (G.mode === 'dress') { shown += (spin - shown) * (1 - Math.exp(-dt * 10)); heroDollNode.rotation.y = shown - heading(); }   // she turns only when turned (a drag, the turn buttons)
    else heroDollNode.rotation.y = 0;
  }
  if (rebuildT > 0 && (rebuildT -= dt) <= 0) rebuildHero();
  clearDressView(G.mode === 'dress');
};
// in the dressing room nothing may stand between the lens and her: the cards in a wedge from her to the lens are put
// away while it is open (and only those: each one comes back as it was when the room closes)
const dressHidden = new Set();
function clearDressView(on) {
  if (!on) { if (dressHidden.size) { for (const g of dressHidden) g.visible = true; dressHidden.clear(); } return; }
  const p = hero(), c = camCur?.pos;
  if (!c) return;
  const reach = c.z - p.z + 1;
  for (const h of H.hinges) {
    if (h === H.hero) continue;
    const g = h.group, dz = g.position.z - p.z, dx = g.position.x - p.x;
    if (dz < -1.0 || dz > reach) continue;                                    // behind her: the backdrop stays
    if (dz < 0.9 ? Math.abs(dx - 0.4) > 3.7 : Math.abs(dx - 0.6) > 2.4 + dz * 0.95) continue;   // beside her, or in the wedge to the lens
    if (g.visible) { g.visible = false; dressHidden.add(g); }
  }
}
function holdCamera() { camCur = null; H.setCameraController(camCtl); }
function releaseCamera() {
  clearDressView(false); H.setCameraController(null); camCur = null; if (heroDollNode) heroDollNode.rotation.y = 0;
  const p = hero(); window.__papercraft.place(p.x, p.z);
}

// close shots: a talk seen low and near (the two of them face to face on the page), a boss's first moments from below.
// The walking lens eases into the shot and back out of it; the walk's own camera keeps following underneath, so the
// way back lands exactly where it would have been.
const CS = { on: false, k: 0, want: 0, kind: null, who: null, t: 0, hold: 0, push: 0, anchor: new V3(), goal: { pos: new V3(), look: new V3() }, cur: { pos: new V3(), look: new V3() }, fresh: true };
const _wp = new V3(), _wl = new V3(), _pp = new V3(), _pl = new V3(), _cb = new THREE.Box3(), _cr = new THREE.Raycaster();
const DEG = Math.PI / 180;
const npcBody = (o) => (o?.sagaBody ? o.sagaBody : o === toriNpc ? toriH?.group : o === beetleNpc ? beetleRig?.root : o === kidNpc ? hareH?.group : o === mamNpc ? mamRig?.root : o === goatNpc ? goatH?.group : o === pangoNpc ? pangoRig?.root : o === toadNpc ? toadH?.group : o === fishNpc ? fishRig?.root : o === craneNpc ? craneH?.group : o === owlNpc ? owlRig?.root : o === gobNpc ? gobH?.group : o === eagleNpc ? eagleRig?.root : o === giantNpc ? rig?.root : o === witchNpc ? witchH?.group : o === spiritNpc ? spiritRig?.root : o?.h?.group);
function lensAt(out, look, yawD, pitD, dist) { const a = yawD * DEG, b = pitD * DEG; return out.set(look.x + Math.sin(a) * Math.cos(b) * dist, look.y + Math.sin(b) * dist, look.z + Math.cos(a) * Math.cos(b) * dist); }
function shotCards(look, r, skip) {   // the standing cards near enough to the shot to get in its way
  return H.hinges.filter((h) => !skip.includes(h.group) && h.group.visible && Math.hypot(h.group.position.x - look.x, h.group.position.z - look.z) < r).map((h) => h.group);
}
function shotBlocked(cam, pts, hs) {   // how many sight lines (subject points to the lens) a standing card cuts
  let n = 0;
  for (const q of pts) { _wl.subVectors(cam, q); const l = _wl.length(); _cr.set(q, _wl.divideScalar(l)); _cr.far = l - 5; if (_cr.intersectObjects(hs, true).some((x) => x.point.y > 0.3)) n++; }
  return n;
}
const _fw = new V3(), _rt = new V3(), _up = new V3(), _dr = new V3();
function shotClutter(cam, look, hs) {   // how much of the frame a card close to the lens would fill (15 rays across it)
  _fw.subVectors(look, cam); const far = _fw.length() * 0.55; _fw.normalize(); _rt.crossVectors(_fw, _up.set(0, 1, 0)).normalize(); _up.crossVectors(_rt, _fw);
  const ty = Math.tan(H.camera.fov * DEG / 2), tx = ty * H.camera.aspect; let n = 0;
  for (const u of [-0.8, -0.4, 0, 0.4, 0.8]) for (const v of [-0.6, -0.05, 0.5]) {
    _dr.copy(_fw).addScaledVector(_rt, u * tx).addScaledVector(_up, v * ty).normalize(); _cr.set(cam, _dr); _cr.near = 5; _cr.far = far;
    if (_cr.intersectObjects(hs, true).some((x) => x.point.y > 0.3)) n++;
  }
  _cr.near = 0; return n;
}
function talkShot(who) {
  const body = npcBody(who); if (!body) return null;
  const p = hero(); _cb.setFromObject(body); const top = Math.max(H.heroHeight, _cb.max.y), q = { x: who.x, z: who.z };
  _cb.getCenter(_pp); if (who.rig) { q.x = _pp.x; q.z = _pp.z; }
  const big = top > 7, sep = Math.hypot(p.x - q.x, p.z - q.z);
  const look = new V3((p.x + q.x) / 2, big ? top * 0.42 : top * 0.4, (p.z + q.z) / 2);
  const dist = Math.max(big ? top * 2.6 : top * 3.3, (sep * 1.5 + 4) / 0.8, 13), pitch = big ? 4 : 9;
  // from her side of the pair, a little round it: the yaw that keeps both in clear sight, side by side on the frame
  const head = [new V3(p.x, p.y + H.heroHeight * 0.8, p.z), new V3(q.x, Math.min(top * 0.75, top - 0.5), q.z)];
  const best = pickYaw(look, dist, pitch, head, [H.hero.group, body], [18, -18, 10, -10, 28, -28, 0, 38, -38, 48, -48, 56, -56], (a) => {
    const mine = (p.x - look.x) * Math.sin(a) + (p.z - look.z) * Math.cos(a), side = Math.abs((p.x - q.x) * Math.cos(a) - (p.z - q.z) * Math.sin(a));
    return -Math.sign(mine) * 2 + Math.max(0, 2.6 - side) * 6;   // she nearer the lens; the two not one behind the other
  });
  return { pos: best.cam, look, focus: look.clone() };
}
function pickYaw(look, dist, pitch, pts, skip, offs, extra) {
  const hs = shotCards(look, dist + 6, skip); let best = null;
  for (const off of offs) {
    const yaw = H.view.yaw + off, cam = lensAt(new V3(), look, yaw, pitch, dist); cam.y = Math.max(1.2, cam.y);
    const score = shotBlocked(cam, pts, hs) * 10 + shotClutter(cam, look, hs) * 1.5 + extra(yaw * DEG) + Math.abs(off) * 0.02;
    if (!best || score < best.score) best = { score, cam, yaw };
  }
  return best;
}
function bossShot(at, y, dist, camY, body) {   // camY: the lens's height, a little over her hat (the drifts and stones stay below it)
  const p = hero(), look = new V3(at.x, y, at.z), d = Math.hypot(p.x - at.x, p.z - at.z);
  dist = Math.max(dist, d + 8);   // the lens behind her, never on top of her (nearer than 5 is cut away)
  const pitch = Math.asin(THREE.MathUtils.clamp((camY - y) / dist, -0.5, 0.5)) / DEG;
  const pts = [new V3(at.x, y, at.z), new V3(p.x, p.y + H.heroHeight * 0.8, p.z)];
  const best = pickYaw(look, dist, pitch, pts, [H.hero.group, body].filter(Boolean), [0, 12, -12, 22, -22, 32, -32], (a) => {
    const mine = (p.x - look.x) * Math.sin(a) + (p.z - look.z) * Math.cos(a), side = Math.abs((p.x - at.x) * Math.cos(a) - (p.z - at.z) * Math.sin(a));
    return -Math.sign(mine) * 2 + Math.max(0, 2.2 - side) * 2;
  });
  return { pos: best.cam, look, focus: look.clone(), dist, yaw: best.yaw, pitch };
}
function closeShot(kind, shot, hold = 0) {
  if (!shot || G.mode !== 'play') return;
  CS.kind = kind; CS.goal.pos.copy(shot.pos); CS.goal.look.copy(shot.look); CS.shot = shot; CS.want = 1; CS.t = 0; CS.hold = hold; CS.anchor.copy(hero());
  if (!CS.on) { CS.on = true; CS.k = 0; CS.fresh = true; H.setCameraController(csCtl); }
  if (kind === 'boss') { G.cine = hold; dispatchEvent(new Event('blur')); }
}
function closeShotOff(now = false) {
  CS.want = 0; if (CS.kind === 'boss') G.cine = 0;
  if (now && CS.on) { CS.on = false; CS.k = 0; if (H.cameraController === csCtl) H.setCameraController(null); }
}
const csCtl = (time, dt, ctx) => {
  const p = hero();
  if (G.mode !== 'play' || G.dead || p.distanceTo(CS.anchor) > 6) { closeShotOff(true); return; }   // a trip, a fall, the menu: back at once
  CS.t += dt;
  if (CS.kind === 'talk' && !G.talk) CS.want = 0;
  if (CS.kind === 'boss') { G.cine = Math.max(0, G.cine - dt); if (G.cine <= 0) CS.want = 0; else if (CS.shot.dist) { const s = CS.shot; lensAt(CS.goal.pos, CS.goal.look, s.yaw, s.pitch, s.dist * (1 - 0.1 * Math.min(1, CS.t / CS.hold))); CS.goal.pos.y = Math.max(1.2, CS.goal.pos.y); } }
  const rate = CS.want ? 1 / 1.0 : 1 / 0.85;
  CS.k = THREE.MathUtils.clamp(CS.k + (CS.want ? 1 : -1) * rate * dt, 0, 1);
  if (CS.fresh) { CS.cur.pos.copy(CS.goal.pos); CS.cur.look.copy(CS.goal.look); CS.fresh = false; }
  else { const a = 1 - Math.exp(-dt * 3.5); CS.cur.pos.lerp(CS.goal.pos, a); CS.cur.look.lerp(CS.goal.look, a); }
  // the walk's lens, as the harness would place it now
  const v = H.view, t = ctx.target; lensAt(_wp, t, v.yaw, v.pitch, v.dist);
  const e = ease(CS.k); _pp.lerpVectors(_wp, CS.cur.pos, e); _pl.lerpVectors(t, CS.cur.look, e);
  ctx.camera.position.copy(_pp); ctx.camera.lookAt(_pl);
  const kd = v.dist / 66; _wl.set(p.x - 3 * kd, 1.8 + p.y, p.z - 4 * kd); ctx.setFocus(..._wl.lerp(CS.cur.look, e).toArray());
  if (ctx.shadowAt.distanceTo(_pl) > 3) { ctx.shadowAt.copy(_pl); ctx.fitShadow(ctx.lights, ctx.shadowAt); }
  if (CS.k <= 0 && !CS.want) { CS.on = false; if (H.cameraController === csCtl) H.setCameraController(null); }
};

// the panels: paper sheets laid over the page
const front = document.createElement('div'); front.className = 'front';
const swatchRow = (key) => `<div class="row"><span>${LOOK_NAMES[key]}</span><div class="swatches" data-key="${key}">${LOOKS[key].map(([c, n]) => `<button type="button" class="sw" data-v="${c}" style="--c:${c}" title="${n}" aria-label="${LOOK_NAMES[key]} ${n}"></button>`).join('')}</div></div>`;
const seg = (key, opts) => `<div class="seg" data-key="${key}">${opts.map(([v, n]) => `<button type="button" data-v="${v}">${n}</button>`).join('')}</div>`;
front.innerHTML = `
  <section class="panel title-card" id="p-title">
    <div class="kicker">팝업북 RPG</div>
    <h1>종이 과수원</h1>
    <p class="sub">짐승들이 내려온 늦여름 과수원.<br>할머니의 부탁을 들어주세요.</p>
    <nav class="menu">
      <button type="button" class="opt" data-act="new">새로 하기</button>
      <button type="button" class="opt" data-act="continue">이어 하기<small id="saveinfo"></small></button>
      <button type="button" class="opt" data-act="settings">환경 설정</button>
    </nav>
    <div class="keys">↑ ↓ 고르기 · Enter 확인</div>
  </section>
  <section class="panel story-card" id="p-story">
    <div class="kicker">첫 장</div>
    <p>늦여름, 산기슭의 작은 과수원.</p>
    <p>올해는 산에서 내려온 멧돼지와 늑대들이 나무를 헤집고, 익은 열매를 떨어뜨리고 다녔어요.</p>
    <p>혼자 과수원을 지키던 할머니에게, 개암나무 지팡이를 든 작은 채집꾼이 찾아옵니다.</p>
    <nav class="menu row-menu"><button type="button" class="opt" data-act="story-next">채집꾼 꾸미기 ▸</button></nav>
  </section>
  <section class="panel confirm-card" id="p-confirm">
    <p>저장된 기록을 지우고<br>처음부터 시작할까요?</p>
    <nav class="menu row-menu"><button type="button" class="opt" data-act="new-yes">새로 하기</button><button type="button" class="opt" data-act="back">돌아가기</button></nav>
  </section>
  <section class="panel sheet-card" id="p-settings">
    <h2>환경 설정</h2>
    <div class="row"><span>소리</span>${seg('sound', [['true', '켜기'], ['false', '끄기']])}</div>
    <div class="row"><span>배경 음악</span>${seg('music', [['true', '켜기'], ['false', '끄기']])}</div>
    <div class="row"><span>소리 크기</span><input type="range" id="vol" min="0" max="100" step="5" aria-label="소리 크기"></div>
    <div class="row"><span>카메라 높이</span>${seg('height', [['low', '낮게'], ['mid', '보통'], ['high', '높게']])}</div>
    <div class="row"><span>카메라 거리</span>${seg('dist', [['near', '가깝게'], ['mid', '보통'], ['far', '멀리']])}</div>
    <div class="row"><span>렌즈 흐림</span>${seg('blur', [['strong', '강하게'], ['mid', '보통'], ['soft', '약하게']])}</div>
    <div class="row"><span>화질</span>${seg('quality', [['auto', '자동'], ['high', '선명하게'], ['low', '가볍게']])}</div>
    <div class="row"><span>대화 글자</span>${seg('text', [['slow', '천천히'], ['mid', '보통'], ['off', '한 번에']])}</div>
    <div class="row"><span>난이도</span>${seg('diff', [['easy', '쉬움'], ['normal', '보통'], ['hard', '어려움']])}</div>
    <details class="help"><summary>조작법</summary><ul>
      <li><b>방향키</b> 걷기</li><li><b>M</b> 지도 크게 · 작게 · 숨기기 (지도를 눌러도 커져요)</li><li><b>스페이스</b> 말 걸기 · 지팡이 휘두르기 · 열매 따기</li>
      <li><b>E</b> 산딸기 먹기 (마음 1칸)</li><li><b>Q</b> 두루미 피리 불기 (받은 뒤)</li><li><b>Shift</b> 폴짝 비켜서기 (배우면 데굴 구르기)</li><li><b>F</b> 눈뭉치 던지기 (배운 뒤)</li><li><b>Esc</b> 잠깐 쉬기 메뉴</li><li><b>드래그</b> 둘러보기</li></ul></details>
    <nav class="menu row-menu"><button type="button" class="opt" data-act="back">돌아가기</button></nav>
  </section>
  <section class="panel dress-card" id="p-dress">
    <h2>채집꾼 꾸미기</h2>
    <div class="row"><span>이름</span><input type="text" id="nm" maxlength="8" autocomplete="off" spellcheck="false" aria-label="이름"></div>
    ${seg('tab', DRESS_TABS).replace('class="seg"', 'class="seg tabs" role="tablist"')}
    <div class="tabpane" data-tab="hat">
      <div class="row"><span>모양</span>${seg('hat', SHAPES.hat)}</div>${swatchRow('hood')}
      <div class="row"><span>장식</span>${seg('badge', BADGES)}</div></div>
    <div class="tabpane" data-tab="hair">
      <div class="row"><span>모양</span>${seg('hairStyle', SHAPES.hairStyle)}</div>${swatchRow('hair')}${swatchRow('skin')}</div>
    <div class="tabpane" data-tab="outfit">
      <div class="row"><span>모양</span>${seg('outfit', SHAPES.outfit)}</div>${swatchRow('tunic')}${swatchRow('trousers')}</div>
    <div class="tabpane" data-tab="kit">
      <div class="row"><span>등</span>${seg('back', SHAPES.back)}</div>${swatchRow('satchel')}
      <div class="row"><span>손</span>${seg('tool', SHAPES.tool)}</div></div>
    <nav class="menu row-menu"><button type="button" class="opt small" data-act="random">무작위</button><button type="button" class="opt" data-act="dress-done" id="dressgo">이대로 출발 ▸</button></nav>
    <div class="turnrow"><button type="button" class="opt small" data-act="rot-l" aria-label="왼쪽으로 돌리기">◀</button><span>드래그하거나 버튼으로 돌려 보세요</span><button type="button" class="opt small" data-act="rot-r" aria-label="오른쪽으로 돌리기">▶</button></div>
  </section>
  <section class="panel pause-card" id="p-pause">
    <h2>잠깐 쉬기</h2>
    <nav class="menu">
      <button type="button" class="opt" data-act="resume">계속하기</button>
      <button type="button" class="opt" data-act="book">이야기 책</button>
      <button type="button" class="opt" data-act="dress">꾸미기</button>
      <button type="button" class="opt" data-act="settings">환경 설정</button>
      <button type="button" class="opt" data-act="to-title">저장하고 표지로</button>
    </nav>
    <div class="keys" id="saved"></div>
  </section>
  <section class="panel sheet-card book-card" id="p-book">
    <h2>이야기 책</h2><div class="bookin" tabindex="-1"></div>
    <nav class="menu row-menu"><button type="button" class="opt" data-act="back">돌아가기</button></nav>
  </section>
  <button type="button" class="pausebtn" data-act="pause" aria-label="잠깐 쉬기 메뉴">≡</button>
  <div class="curtain"></div>`;
const capture = Q.has('capture') && !Q.has('front');
if (!capture) document.body.append(front);
const panel = (id) => front.querySelector('#p-' + id);
const curtain = front.querySelector('.curtain');
let back = 'title', dressFrom = 'new';
function show(id) {
  front.querySelectorAll('.panel').forEach((p) => p.classList.toggle('on', p.id === 'p-' + id));
  const first = id && panel(id)?.querySelector('button.opt:not([disabled]), input');
  if (first) setTimeout(() => first.focus({ preventScroll: true }), 60);
}
function setMode(m, pane = null) {
  G.mode = m; document.body.dataset.mode = m;
  if (m === 'play') { show(null); dispatchEvent(new Event('blur')); }
  else show(pane || m);
}
function turn(fn) {   // a page turns: the paper curtain covers the change
  curtain.classList.add('on'); AU.sfx('page', { vol: 0.6 });
  setTimeout(() => { fn(); setTimeout(() => curtain.classList.remove('on'), 160); }, 420);
}
function syncPanels() {
  const d = readSave(), c = front.querySelector('[data-act=continue]');
  c.disabled = !d && !G.started;
  const info = G.started ? saga.ledger().title : d ? `${saga.titleOf(d.saga?.id) || QUEST[d.quest].title} · ${Math.floor((d.playT || 0) / 60)}분` : '기록 없음';
  front.querySelector('#saveinfo').textContent = info;
  front.querySelectorAll('.seg').forEach((sg) => { const k = sg.dataset.key, v = k === 'tab' ? dressTab : k in look ? look[k] : String(S[k]); sg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v)); });
  front.querySelectorAll('.swatches').forEach((sw) => sw.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === look[sw.dataset.key])));
  front.querySelectorAll('.tabpane').forEach((p) => { p.hidden = p.dataset.tab !== dressTab; });
  front.querySelectorAll('.swatches[data-key=trousers]').forEach((sw) => sw.closest('.row').classList.toggle('dim', look.outfit === 'overalls'));
  front.querySelectorAll('.swatches[data-key=satchel]').forEach((sw) => sw.closest('.row').classList.toggle('dim', look.back === 'none'));
  front.querySelectorAll('.seg[data-key=badge]').forEach((sg) => sg.closest('.row').classList.toggle('dim', look.hat === 'crown'));
  front.querySelector('#vol').value = Math.round(S.volume * 100);
  front.querySelector('#nm').value = G.name;
  front.querySelector('#dressgo').textContent = dressFrom === 'pause' ? '다 됐어요' : '이대로 출발 ▸';
}
function begin() {   // from the dressing room into the orchard, a new game
  turn(() => {
    releaseCamera(); G.started = true; setMode('play'); hint?.classList.remove('gone');
    ui(); save.now();
    setTimeout(() => { if (G.mode === 'play' && !G.talk) note('<small>할 일</small>오두막 할머니에게 말을 걸어 보세요', 4.2); }, 900);
  });
}
function act2(a) {
  sound(0.12, true);
  if (a === 'new') { if (readSave() || G.started) { back = 'title'; show('confirm'); } else startNew(); }
  else if (a === 'new-yes') startNew();
  else if (a === 'continue') {
    if (G.started) turn(() => { releaseCamera(); setMode('play'); });
    else { const d = readSave(); if (d) turn(() => { G.started = true; releaseCamera(); applySave(d); setMode('play'); note(`<small>이어 하기</small>${saga.ledger().title}`, 3.4); }); }
  }
  else if (a === 'settings') { back = G.mode === 'pause' ? 'pause' : 'title'; syncPanels(); show('settings'); }
  else if (a === 'book') { back = 'pause'; const bk = panel('book').querySelector('.bookin'); bk.innerHTML = bookPage({ saga, G, TALES, owned, played: G.playT }); show('book'); const now = bk.querySelector('.now'); bk.scrollTop = now ? now.offsetTop - bk.clientHeight / 2 : 1e5; }
  else if (a === 'back') { syncPanels(); show(back); }
  else if (a === 'story-next') { dressFrom = 'new'; spin = shown = 0; syncPanels(); setMode('dress'); }
  else if (a === 'dress') { dressFrom = 'pause'; spin = shown = 0; syncPanels(); turn(() => { holdCamera(); setMode('dress'); }); }
  else if (a === 'dress-done') { G.name = (front.querySelector('#nm').value.trim() || '채집꾼').slice(0, 8); store.set(LOOK_KEY, { look, name: G.name }); if (rebuildT > 0) { rebuildT = 0; rebuildHero(); } if (dressFrom === 'pause') turn(() => { releaseCamera(); setMode('play'); save.now(); }); else begin(); }
  else if (a === 'rot-l' || a === 'rot-r') spin += (a === 'rot-l' ? -1 : 1) * Math.PI / 4;
  else if (a === 'random') { for (const k of Object.keys(LOOKS)) look[k] = LOOKS[k][Math.floor(Math.random() * LOOKS[k].length)][0]; for (const k of Object.keys(SHAPES)) look[k] = SHAPES[k][Math.floor(Math.random() * SHAPES[k].length)][0]; syncPanels(); rebuildT = 0.05; }
  else if (a === 'pause') { if (G.mode === 'play') pause(); }
  else if (a === 'resume') setMode('play');
  else if (a === 'to-title') { save.now(); turn(() => { holdCamera(); syncPanels(); setMode('title'); }); }
}
function startNew() {
  store.del(SAVE_KEY);
  if (G.started) { try { sessionStorage.setItem('paper-orchard/new', '1'); } catch { /* no storage: the title shows again */ } location.reload(); return; }
  turn(() => setMode('story'));
}
function pause() { if (G.won || G.dead) return; const ok = save.now(); front.querySelector('#saved').innerHTML = `${saga.chapterOf()}<br>${ok ? '여기까지 저장했어요' : '이 브라우저에서는 저장할 수 없어요'}`; syncPanels(); setMode('pause'); }
function menuEscape() {
  if (G.mode === 'play') pause();
  else if (G.mode === 'pause') setMode('play');
  else if (panel('settings').classList.contains('on') || panel('confirm').classList.contains('on')) act2('back');
  else if (G.mode === 'dress' && dressFrom === 'pause') act2('dress-done');
}
// arrow keys in the menus: up/down walk the panel's controls, left/right pick within a row of choices
function menuKey(e) {
  const pane = front.querySelector('.panel.on'); if (!pane) return;
  const items = [...pane.querySelectorAll('button.opt:not([disabled]), .seg, .swatches, input')].filter((el) => el.offsetParent !== null);
  const at = items.findIndex((el) => el === document.activeElement || el.contains(document.activeElement));
  const up = e.code === 'ArrowUp' || e.code === 'KeyW', down = e.code === 'ArrowDown' || e.code === 'KeyS';
  if ((up || down) && pane.id === 'p-book') { pane.querySelector('.bookin').scrollBy({ top: down ? 90 : -90, behavior: 'smooth' }); return; }
  if (up || down) { const n = items[(at + (down ? 1 : -1) + items.length) % items.length] || items[0]; (n.matches('.seg, .swatches') ? n.querySelector('[aria-pressed=true]') || n.querySelector('button') : n).focus(); return; }
  const row = items[at];
  if (row?.type === 'range') { row.value = +row.value + (e.code === 'ArrowRight' || e.code === 'KeyD' ? 5 : -5); row.dispatchEvent(new Event('input')); return; }
  if (!row || !row.matches('.seg, .swatches')) { if (row?.matches('.row-menu .opt')) { const sib = [...row.parentElement.querySelectorAll('.opt:not([disabled])')], i = sib.indexOf(row); sib[(i + (e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : -1) + sib.length) % sib.length].focus(); } return; }
  const bs = [...row.querySelectorAll('button')], i = Math.max(0, bs.indexOf(document.activeElement)), j = (i + (e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : -1) + bs.length) % bs.length;
  bs[j].focus(); bs[j].click();
}
front.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.act) return act2(b.dataset.act);
  const sg = b.closest('.seg, .swatches'); if (!sg) return;
  const k = sg.dataset.key, v = b.dataset.v;
  if (k === 'tab') { dressTab = v; sound(0.1, true); }
  else if (k in look) { look[k] = v; rebuildT = 0.12; sound(0.1, true); }
  else { const was = S[k]; S[k] = k === 'sound' || k === 'music' ? v === 'true' : v; applySettings(k === 'diff' && was !== S[k]); sound(0.1, true); }
  syncPanels();
});
front.querySelector('#vol').addEventListener('input', (e) => { S.volume = e.target.value / 100; applySettings(); });
front.querySelector('#nm').addEventListener('input', (e) => { G.name = e.target.value.slice(0, 8); });
// keys typed into the name field stay there (the hero and the menus never see them)
front.querySelector('#nm').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') act2('dress-done'); });
// in the dressing room a drag turns her
H.renderer.domElement.addEventListener('pointerdown', (e) => { if (G.mode === 'dress') dragSpin = { x: e.clientX }; });
addEventListener('pointermove', (e) => { if (dragSpin) { spin += (e.clientX - dragSpin.x) * 0.012; dragSpin.x = e.clientX; } });
addEventListener('pointerup', () => { dragSpin = null; });

// start: the world rises behind the title; ?play (or a capture) goes straight into the orchard
// the ten tales of the far lands, each with its coloured paper and the letter on its back
const orAt = (live, to, x, z) => () => (live() ? to() : { x, z });
const TALES = [
  { id: 'oak', char: '나', colName: '빨강', name: '도토리와 뿔대장', done: () => G.oak === 'done', live: oakLive, can: () => G.power >= 2, to: orAt(oakLive, () => OQUEST[G.oak].to?.(), TORI_AT[0], TORI_AT[1] + 3) },
  { id: 'farm', char: '도', colName: '주황', name: '당근밭의 하루', done: () => G.farm === 'done', live: () => !['meet', 'done'].includes(G.farm), can: () => true, to: () => FQUEST[G.farm].to?.() },
  { id: 'frog', char: '색', colName: '노랑', name: '반딧불이와 메기 대왕', done: () => G.frog === 'done', live: frogLive, can: () => G.power >= 2, to: orAt(frogLive, () => KQUEST[G.frog].to?.(), TOAD_AT[0], TOAD_AT[1] + 3) },
  { id: 'gob', char: '칠', colName: '초록', name: '도깨비 소굴과 큰 독수리', done: () => G.gob === 'done', live: gobLive, can: () => G.power >= 2, to: orAt(gobLive, () => WQUEST[G.gob].to?.(), -12, -84) },
  { id: 'tale', char: '해', colName: '파랑', name: '도둑맞은 겨울 심장', done: () => G.tale === 'done', live: taleLive, can: () => G.power >= 2, to: orAt(taleLive, () => TQUEST[G.tale].to?.(), -100, -24) },
  { id: 'rock', char: '줘', colName: '남색', name: '노래하는 돌', done: () => G.rock === 'done', live: rockLive, can: () => G.power >= 2, to: orAt(rockLive, () => RQUEST[G.rock].to?.(), GOAT_AT[0], GOAT_AT[1] + 3) },
  { id: 'mine', char: '여', colName: '보라', name: '바우의 수정 광산', done: () => G.mine === 'done', live: mineLive, can: () => G.giant === 'done', to: orAt(mineLive, () => MQUEST[G.mine].to?.(), GIANT_HOME[0], GIANT_HOME[1] + 5) },
  { id: 'crane', char: '기', colName: '분홍', name: '길 잃은 아기 두루미', done: () => G.crane === 'done', live: craneLive, can: () => G.power >= 2, to: orAt(craneLive, () => CQUEST[G.crane].to?.(), CRANE_AT[0], CRANE_AT[1] + 3) },
  { id: 'giant', char: '있', colName: '갈색', name: '잠 못 드는 거인', done: () => G.giant === 'done', live: giantLive, can: () => true, to: orAt(giantLive, () => GQUEST[G.giant].to?.() || rangerSpot(), RANGER_AT[0], RANGER_AT[1] + 2) },
  { id: 'mam', char: '어', colName: '은빛', name: '솜이와 눈보라 매머드', done: () => G.mam === 'done', live: mamLive, can: () => G.power >= 2, to: orAt(mamLive, () => NQUEST[G.mam].to?.(), HARE_AT[0], HARE_AT[1] + 3) },
].map((t) => ({ ...t, col: PAPER_COL[t.id] }));
const QORD = Object.keys(QUEST);
saga.bind({
  G, H, AU, QUEST, NAME, TALES, NM, DF, spinning, FEEL, speaker, note, burst, sfxAt, shake, sound, ui, save, hero, heading, beastMax, talkWith, fruitTo, legendBattle, decal, SHADOW_GEO, hurtHero, closeShot, bossShot, win, look, makeDoll: heroDoll,
  stream: (all) => { if (lazy) stream(all); }, questAt: (id) => QORD.indexOf(G.quest) >= QORD.indexOf(id), granny: () => npc, partner: () => talkWho, hideAgain, curtain,
  mk: ([pts, paint], seed, ppu = 40) => { const m = makeCard(pts, { paint, paper: H.paper, thickness: 0.08, edgeWidth: 0.05, pxPerUnit: ppu, folds: [], back: 'mirror', seed }); m.castShadow = true; return m; },
  pieces: { fTori: squirrelPiece, fFarmer: farmerPiece, fToad: toadPiece, fGob: gobChiefPiece, fSpirit: () => spiritPiece('calm', true), fGiant: () => giantHead('kind'), fCrane: cranePiece, fGoat: goatPiece, fRanger: rangerPiece, fHare: hareKidPiece, fWitch: witchPiece },
});
ui();
H.start();
H.cue(0.2, () => { opened = true; H.setOpen(true); for (const c of beasts) if (c.dormant) H.fold(c.h, false, 0); applyLegendStage(); });
applySettings();
let goNew = false; try { goNew = sessionStorage.getItem('paper-orchard/new') === '1'; sessionStorage.removeItem('paper-orchard/new'); } catch { /* none */ }
if (capture || Q.has('play') || flags.TEST) {
  G.mode = 'play'; document.body.dataset.mode = 'play'; G.started = true;
  H.cue(2.4, () => { if (npc && !G.talk) note('<small>할 일</small>오두막 할머니에게 말을 걸어 보세요', 4.2); });
} else {
  holdCamera(); syncPanels();
  if (goNew) setMode('story'); else setMode('title');
}
window.__game = { saga, TALES, H, AU, turnTo: (a) => { spin = shown = a; },  G, S, beasts, sources, npc: () => npc, fisher: () => fisher, farmer: () => farmer, npcs, farmAct, critters, sprouts, eggs: () => eggs, FQUEST, roamOn, win, GS, GQUEST, setGiant, giantAct, rig: () => rig, ranger: () => ranger, giantNpc: () => giantNpc, tremor, applyGiantStage, thornSpot, REGION, act, space, strike, eat, ui, setQuest, startTalk, nextTalk, hurtHero, QUEST, act2, look, rebuildHero, save, applySave, readSave,
  OS, CQUEST, setCrane, chicks, applySnowStage, blowWhistle, craneNpc: () => craneNpc, owlNpc: () => owlNpc, owlRig: () => owlRig, craneH: () => craneH, chicksHome, followers, FS, KQUEST, setFrog, swarms, lanterns, frogs, applyMarshStage, strikeMarsh, BK, JAY, ACORNS, OAKS, SPRINGS, LOGB, OAK, OQUEST, setOak, applyOakStage, strikeOak, shakeOak, fellTree, toriNpc: () => toriNpc, beetleNpc: () => beetleNpc, beetleRig: () => beetleRig, MM, SM, BALLS, SHOTS, NQUEST, setMam, applySnowmanStage, strikeSnow, throwSnow, kickBall, YARD, SITE, kidNpc: () => kidNpc, mamNpc: () => mamNpc, mamRig: () => mamRig, hareH: () => hareH, snowman: () => snowman, PS, SONG, RQUEST, setRock, ringStones, applyRockStage, strikeRock, tapStone, heroRoll, RING, STONES, goatNpc: () => goatNpc, pangoNpc: () => pangoNpc, pangoRig: () => pangoRig, goatH: () => goatH, toadNpc: () => toadNpc, fishNpc: () => fishNpc, fishRig: () => fishRig, POOL, LANTERN_A, poolAt,
  CB, ES, WQUEST, setGob, checkGob, applyWoodStage, WAKE_AT, saveNow: () => save.now(), eagleFly, gobLurkers, gobCrew, gobStumps, gobNpc: () => gobNpc, eagleNpc: () => eagleNpc, gobH: () => gobH, eagleRig: () => eagleRig, campEgg: () => campEgg, nestEgg: () => nestEgg,
  FEEL, hurt: hurtHero, showLine: (o) => { G.talk = o; showTalk(); }, MINE, MAZE, mineChests: () => mineChests, mineAct, setMine, MQUEST, WS, SS, setTale, TQUEST, witchNpc: () => witchNpc, spiritNpc: () => spiritNpc, witchH: () => witchH, spiritRig: () => spiritRig, applyLegendStage, travel, legendBattle, MS, heroAt: () => ({ x: hero().x, z: hero().z }) };

