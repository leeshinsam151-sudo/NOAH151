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
// LENS     fov 26, pitch 47, dist 56; sharp band ~0.3 + ramp (template), blur to 18 px; big blurred crowns and bushes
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
import { createHarness } from './harness.js';

const { shade, mix, rgba } = P2;
const D = P2.draw2;

// ---- 1. palette: this world's only -----------------------------------------------------------------------------------
const C = {
  ground: '#d6d0a2', wash: '#c4c391', washWarm: '#dccf9e', clover: '#a9b57a', track: '#ecdcb4', trackDark: '#cdb48a',
  leaf: '#7e9a4e', leafLight: '#aab966', leafDeep: '#58743a', leafGold: '#cdb35a', poplar: '#6d8a5a',
  plum: '#7a3a6c', apricot: '#e3883a', pear: '#cdbb45', berry: '#b02f3c', poppy: '#c8432f', cornflower: '#5b78b0', cream: '#f3e7cb',
  trunk: '#6b4329', wood: '#a8774a', woodLight: '#c49a66', straw: '#d3ad5c', stone: '#a9a293', moss: '#8a9a52',
  ink: '#3b2717', leak: '#8f6a30', haze: '#cfc49a',
  boar: '#6a4635', boarDark: '#4a2e22', wolf: '#7d8593', wolfDark: '#565d6c',
};

// ---- 2. the world's frame: the hero starts by her hut on the track, lower right ------------------------------------
const TRACK = P2.pathLine([[20, 22], [13, 8], [9, 1], [3, -5], [-5, -7], [-11, -13], [-9, -21], [-16, -28], [-26, -33], [-40, -42]]);
const HERO_AT = [10.4, 1.2];
const HUT = { x: 18.5, z: -3.5, yaw: -0.32 };
const WALK = { x0: -30, x1: 28, z0: -36, z1: 9 };
const H = createHarness({
  ground: C.ground, stock: '#f7f1e0', play: true, autoOpen: false,
  bounds: { x0: -78, x1: 66, z0: -70, z1: 32 },
  view: { pitch: 47, dist: 56, target: [4.5, 1.5, -6] },
  walkArea: WALK, subject: HERO_AT,
  light: { leak: C.leak }, lens: { haze: C.haze },
});
const { walk, flags } = H;

// ---- 3. the printed ground ---------------------------------------------------------------------------------------------
const PLUM_GROVE = [-15, -9], APRICOT_GROVE = [5, -21], PEAR_GROVE = [-20, -26];
H.printGround(({ g, ppu, X, Z, rnd, washes, torn, bandOf, line, drifts }) => {
  washes([C.ground, C.wash, C.ground, C.washWarm, C.wash]);
  // clover patches: torn greener paper, and under each grove a darker, trodden ochre earth
  const blob = (cx, cz, rx, rz, n = 22) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, w = 1 + 0.18 * Math.sin(a * 3 + cx) + 0.1 * Math.sin(a * 5 + cz); return [cx + Math.cos(a) * rx * w, cz + Math.sin(a) * rz * w]; });
  for (let k = 0; k < 26; k++) {
    const cx = -70 + rnd() * 130, cz = -64 + rnd() * 90;
    torn(blob(cx, cz, 4 + rnd() * 6, 3 + rnd() * 4), rgba(C.clover, 0.55));
  }
  for (const [cx, cz] of [PLUM_GROVE, APRICOT_GROVE, PEAR_GROVE]) torn(blob(cx, cz, 9, 6.5, 28), rgba('#c9b27a', 0.5), 'rgba(250,242,222,0.55)');
  // the track: a darker worn fringe, the pale trodden strip, a worn centre, grit and pebbles
  line(TRACK.pts, 3.5, rgba(shade(C.clover, -0.2), 0.22));
  torn(bandOf(TRACK.pts, 1.4), C.track);
  line(TRACK.pts, 0.9, rgba('#f7ecd2', 0.5));
  for (let k = 0; k < 2400; k++) {
    const p = TRACK.pts[Math.floor(rnd() * TRACK.pts.length)], x = p[0] + (rnd() - 0.5) * 2.5, z = p[1] + (rnd() - 0.5) * 2.5, r = (0.05 + rnd() * 0.07) * ppu;
    g.fillStyle = rnd() < 0.6 ? rgba(C.trackDark, 0.6) : rgba('#fbf3df', 0.7);
    g.beginPath(); g.ellipse(X(x), Z(z), r * 1.3, r, rnd() * 3, 0, 7); g.fill();
  }
  // a beaten earth yard before the hut
  torn(blob(HUT.x - 4, HUT.z + 3.5, 5.5, 3.2), rgba(C.track, 0.85));
  // meadow marks gathered in drifts: dry grass ticks, clover trefoils, chamomile
  drifts((x, y) => {
    const k = rnd();
    if (k < 0.62) { g.strokeStyle = rgba(rnd() < 0.5 ? '#8a9258' : '#a59a5a', 0.7); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y - 5 - rnd() * 5); g.stroke(); }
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
  mushrooms: () => [P2.fromDrawing((g) => { D.rect(g, -0.55, 0, 0.26, 0.6, 0.08); D.ell(g, -0.42, 0.62, 0.42, 0.26); D.rect(g, 0.15, 0, 0.22, 0.42, 0.07); D.ell(g, 0.26, 0.44, 0.34, 0.2); D.rect(g, -0.9, 0, 1.6, 0.12, 0.05); }, { w: 2.0, h: 1.0, name: 'mushrooms' }).map(([x, y]) => [x * 2, y * 2]), (P) => {
    const { box } = P; P.fill('#efe1c2'); P.felt(0.5);
    P.layer((g) => { g.beginPath(); g.ellipse(-0.84, 1.24, 0.86, 0.5, 0, Math.PI * 0.02, Math.PI * 0.98); g.fill(); g.beginPath(); g.ellipse(0.52, 0.88, 0.7, 0.4, 0, Math.PI * 0.02, Math.PI * 0.98); g.fill(); }, '#a8542e', { lip: 0.8 });
    P.layer((g) => { g.fillStyle = C.cream; for (const [x, y] of [[-1.1, 1.45], [-0.6, 1.55], [-0.85, 1.3], [0.4, 1.05], [0.75, 1.0]]) { g.beginPath(); g.arc(x, y, 0.08, 0, 7); g.fill(); } }, C.cream, { lip: 0.4 });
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

// ---- stamps: one print, many cards (a grove of thirty trees from a dozen prints) -------------------------------------
const stamps = new Map();
function stamp(key, n, make, opts = {}) {
  if (!stamps.has(key)) { const save = rnd; rnd = P2.rng(key.length * 977 + n * 31 + key.charCodeAt(0)); const list = []; for (let i = 0; i < n; i++) { const [pts, paint] = make(i); list.push({ pts, mat: H.printed(pts, paint, opts) }); } stamps.set(key, list); rnd = save; }
  const list = stamps.get(key); return list[Math.floor(rnd() * list.length)];
}
const popup = (pts, paint, o) => H.popup(pts, paint, o);
const card = (key, n, make, x, z, o = {}) => { const s = stamp(key, n, make); return popup(s.pts, null, { materials: s.mat, x, z, ...o }); };

// ---- 5. fruit: small printed cards that hang on the crown plane and pluck off ------------------------------------------
const FRUIT = {
  plum: { body: C.plum, cheek: '#a2588a', size: 0.82, form: 'oval' },
  apricot: { body: C.apricot, cheek: '#f3b45c', blush: '#c8542f', size: 0.86, form: 'round' },
  pear: { body: C.pear, cheek: '#e4d67c', blush: '#b8873a', size: 0.95, form: 'pear' },
  berry: { body: C.berry, cheek: '#d8606a', size: 0.7, form: 'cluster' },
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
  if (!fruitMesh[kind]) { const [pts, paint] = fruitPiece(kind); fruitMesh[kind] = makeCard(pts, { paint, paper: H.paper, thickness: 0.05, edgeWidth: 0.035, pxPerUnit: 72, folds: [], back: 'mirror', seed: 900 + kind.length }); }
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
  wild: { leaf: '#6f8c4c', tones: ['#9fb062', '#4f6a36', C.leafGold], flowers: 6 },
};
function fruitTree(kind, x, z, { scale = 1, fruit = true } = {}) {
  const s = stamp('tree-' + kind, 4, () => { const h = between(7.4, 8.6), w = h * between(0.78, 0.88); return [crownTree(rnd, { w, h, lobes: 7 + Math.floor(rnd() * 3) }), paintCrown({ ...CROWN[kind], leaves: 27 })]; }, { cross: true });
  const h = popup(s.pts, null, { materials: s.mat, x, z, cross: true, sway: 0.7, scale, solid: 0.75, sight: true });
  if (fruit && FRUIT[kind]) sources.push({ kind, x, z, reach: 3.4 * scale, fruits: hangFruit(h.pivot.children[0], s.pts, kind, 4 + Math.floor(rnd() * 3)) });
  return h;
}
function poplar(x, z, scale = 1) {
  const s = stamp('poplar', 3, () => { const h = between(9.5, 11.5); return [poplarTree(rnd, { w: h * 0.36, h }), paintPoplar]; }, { cross: true });
  return popup(s.pts, null, { materials: s.mat, x, z, cross: true, sway: 0.5, scale, solid: 0.55, sight: true });
}
// two stacked cards on one hinge: the darker body behind, the lighter inner card ~0.4 nearer
function bush(x, z, { scale = 1, berries = false, yaw = null } = {}) {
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
const rock = (x, z, scale = 1) => card('rock', 4, ROCK, x, z, { cross: 'half', scale, solid: 1.2 });
// a hillock: 4 sails, the back one tallest and darkest, each nearer one lower and lighter; never walked on
const sail = (w, h, lean) => { const p = [[w / 2, 0]]; for (let i = 1; i < 28; i++) { const t = i / 28, x = w / 2 - t * w, k = Math.min(1, Math.abs(x / (w / 2) - lean)); p.push([x, h * (1 - Math.pow(k, 1.8)) * (0.95 + 0.05 * Math.sin(t * 11))]); } p.push([-w / 2, 0]); return p; };
const paintSail = (col) => (P) => {
  const { box, r } = P;
  P.gradient(shade(col, 0.08), shade(col, -0.1), 0.5); P.felt(0.8);
  P.layer((g) => { g.beginPath(); P.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.save(); g.clip(); g.fillRect(box.x0, box.y1 - box.h * 0.22, box.w, box.h); g.restore(); }, shade(col, 0.16), { lip: 0.8 });
  P.layer((g) => { for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(box.x0 + box.w * (0.15 + r() * 0.7), box.y0 + box.h * (0.12 + r() * 0.3), box.w * 0.05, box.h * 0.06, 0, 0, 7); g.fill(); } }, C.cream, { lip: 0.5 });
  P.layer((g) => { g.fillRect(box.x0, box.y0, box.w, box.h * 0.1); }, shade(col, -0.2), { lip: 0.4 });
};
function hillock(x, z, { w = 9, h = 5, col = '#8fa26a' } = {}) {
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

// ---- 8. the hero: a forager in a teal hood with a hazel staff, a 3D doll of T-cards ---------------------------------
// Every part is a frontal card with a profile card right behind it; overlapping cards sit in their own layers (the hood
// face in front of the tunic, the legs behind it); limbs hang beside the body; the staff hangs beside the hand, outside
// the arm, as its own T; the satchel stands behind the torso's profile. Faces +z; the harness yaws her.
const heroDoll = () => {
  const THREE = H.THREE, g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const PROFILE = -Math.PI / 2, T = 0.05, GAP = 0.03, SIDE = 0.01;
  const card = ([pts, paint], seed, { x = 0, y = 0, z = 0, ry = 0, parent = body, back = 'mirror', name = '', cut = null } = {}) => {
    const m = makeCard(pts, { paint, paper: H.paper, thickness: T, edgeWidth: 0.04, pxPerUnit: 64, seed, back, folds: [], geomPts: cut });
    m.position.set(x, y, z); m.rotation.y = ry; m.name = name; parent.add(m); return m;
  };
  const ext = ([pts]) => pts.reduce((e, [x, y]) => ({ x0: Math.min(e.x0, x), x1: Math.max(e.x1, x), y0: Math.min(e.y0, y), y1: Math.max(e.y1, y) }), { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity });
  const behind = (piece, z0) => z0 - T / 2 - GAP - ext(piece).x1;
  const band = (pts, lo, hi, k = 1) => [[lo, 1], [hi, -1]].reduce((poly, [v, s]) => {
    const out = [], ok = (p) => s * (p[k] - v) >= 0;
    poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; if (ok(a)) out.push(a); if (ok(a) !== ok(b)) { const t = (v - a[k]) / (b[k] - a[k]); out.push(k ? [a[0] + (b[0] - a[0]) * t, v] : [v, a[1] + (b[1] - a[1]) * t]); } });
    return out;
  }, pts);
  const plain = (c) => (P) => { P.gradient(shade(c, 0.08), shade(c, -0.1), 0.5); P.felt(); P.innerShade(shade(c, -0.5), { alpha: 0.25, blurPx: 8 }); };
  const tunic = '#bf5236', tunicSide = '#a94631', trim = '#efdcb4', belt = '#5a3a22', hood = '#2f6272', hoodSide = '#29586a', skin = '#f3dcbf', trousers = '#4b3b52', boot = '#4a2c1a', satchel = '#b9873f';
  const Z = { face: 0.08, tunic: 0, legs: -0.16 };
  // the tunic: a scalloped cream hem, a leather belt with a brass buckle, a V collar, a little leaf brooch
  const tunicFront = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(tunic); D.rect(gg, -0.38, 0, 0.76, 1.28, 0.2);
    gg.fillStyle = ink(trim); D.rect(gg, -0.38, 0, 0.76, 0.14, 0.06);
    gg.fillStyle = ink(trim); D.poly(gg, [[-0.24, 1.28], [0.24, 1.28], [0.05, 1.02], [-0.05, 1.02]]);
    gg.fillStyle = ink(belt); D.rect(gg, -0.38, 0.5, 0.76, 0.14, 0.03);
    gg.fillStyle = ink('#d9a640', 'print'); D.rect(gg, -0.07, 0.51, 0.14, 0.12, 0.02);
    gg.fillStyle = ink('#6f8f45', 'print'); D.ell(gg, 0.2, 0.96, 0.07, 0.04, 0.6);
  }, { w: 0.85, h: 1.3, name: 'tunic' });
  const tunicY = 0.78, tx = ext(tunicFront), tunicTop = tunicY + tx.y1;
  card(tunicFront, 401, { y: tunicY, z: Z.tunic, back: plain(shade(tunic, -0.06)), name: 'tunic' });
  const tunicSidePiece = P2.drawnPiece((gg, ink) => { gg.fillStyle = ink(tunicSide); D.rect(gg, -0.24, 0, 0.48, 1.24, 0.18); gg.fillStyle = ink(belt); D.rect(gg, -0.24, 0.5, 0.48, 0.13, 0.03); gg.fillStyle = ink(trim); D.rect(gg, -0.24, 0, 0.48, 0.13, 0.05); }, { w: 0.55, h: 1.3, name: 'tunic side' });
  const TORSO = 0.32, tunicSideZ = behind(tunicSidePiece, Z.tunic), tunicBack = Z.tunic - T / 2 - GAP - TORSO;
  card(tunicSidePiece, 402, { y: 0.8, z: tunicSideZ, ry: PROFILE, name: 'tunic side', cut: band(tunicSidePiece[0], tunicBack - tunicSideZ, 9, 0) });
  // legs: dark trousers, laced boots
  const legFront = (i) => P2.drawnPiece((gg, ink) => { gg.fillStyle = ink(trousers); D.rect(gg, -0.1, 0.2, 0.2, 0.78, 0.05); gg.fillStyle = ink(boot); D.rect(gg, -0.12, 0, 0.24, 0.3, 0.07); gg.fillStyle = ink(trim, 'print'); D.rect(gg, -0.12, 0.25, 0.24, 0.04); }, { w: 0.3, h: 1.0, name: `leg ${i}` });
  const legSide = (i) => P2.drawnPiece((gg, ink) => { gg.fillStyle = ink(shade(trousers, -0.08)); D.rect(gg, -0.1, 0.2, 0.2, 0.78, 0.05); gg.fillStyle = ink(boot); D.rect(gg, -0.1, 0, 0.3, 0.3, 0.08); }, { w: 0.45, h: 1.0, name: `leg ${i} side` });
  const hipX = ext(legFront(0)).x1 + T / 2 + SIDE;
  const legs = [-hipX, hipX].map((x, i) => {
    const hip = new THREE.Group(); hip.position.set(x, 0.95, Z.legs); body.add(hip);
    const side = legSide(i);
    card(legFront(i), 410 + i, { y: -0.97, parent: hip, name: `leg ${i}` });
    card(side, 420 + i, { y: -0.97, z: behind(side, 0), ry: PROFILE, parent: hip, name: `leg ${i} side` });
    return hip;
  });
  // the hooded head: the hood framing a pale face, rosy cheeks, dark eyes; the hood's back printed behind
  const face = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(hood); D.ell(gg, 0, 0.42, 0.42, 0.42); D.poly(gg, [[-0.2, 0.7], [0.2, 0.7], [0.02, 0.98], [-0.04, 0.98]]);
    gg.fillStyle = ink(skin); D.ell(gg, 0, 0.36, 0.28, 0.3);
    gg.fillStyle = ink('#8a4a26', 'print'); D.rect(gg, -0.26, 0.5, 0.52, 0.12, 0.06);
    gg.fillStyle = ink('#2a1608', 'print'); D.ell(gg, -0.11, 0.35, 0.04, 0.055); D.ell(gg, 0.11, 0.35, 0.04, 0.055);
    gg.fillStyle = ink('#e59a84', 'print'); D.ell(gg, -0.18, 0.25, 0.05, 0.035); D.ell(gg, 0.18, 0.25, 0.05, 0.035);
    gg.fillStyle = ink('#8a3a22', 'print'); D.rect(gg, -0.06, 0.18, 0.12, 0.03, 0.015);
    gg.fillStyle = ink(trim, 'print'); D.rect(gg, -0.36, 0.03, 0.72, 0.07, 0.03);
  }, { w: 0.9, h: 1.0, name: 'face' });
  const headY = 1.86;
  card(face, 404, { y: headY, z: Z.face, back: plain(hood), name: 'face' });
  const headSide = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(hoodSide); D.ell(gg, -0.04, 0.42, 0.38, 0.4);
    gg.fillStyle = ink(skin); D.ell(gg, 0.16, 0.36, 0.16, 0.26);
    gg.fillStyle = ink('#2a1608', 'print'); D.ell(gg, 0.22, 0.36, 0.03, 0.045);
    gg.fillStyle = ink(shade(hoodSide, -0.2), 'print'); D.rect(gg, -0.3, 0.3, 0.3, 0.03);
  }, { w: 0.85, h: 0.85, name: 'head side' });
  const headSideZ = behind(headSide, Z.face), headBack = headSideZ + ext(headSide).x0;
  card(headSide, 405, { y: headY, z: headSideZ, ry: PROFILE, name: 'head side', cut: band(headSide[0], tunicTop + GAP - headY, 0.78) });
  // arms: red sleeves, cream cuffs, hands; the right hand holds the hazel staff (its own T, outside the arm)
  const armArt = (c, name) => P2.drawnPiece((gg, ink) => { gg.fillStyle = ink(c); D.rect(gg, -0.1, 0.14, 0.2, 0.66, 0.09); gg.fillStyle = ink(trim); D.rect(gg, -0.1, 0.12, 0.2, 0.1, 0.04); gg.fillStyle = ink(skin); D.ell(gg, 0, 0.08, 0.09, 0.08); }, { w: 0.3, h: 0.85, name });
  const shoulderX = tx.x1 + ext(armArt(tunic, 'arm')).x1 + SIDE;
  const arms = [-shoulderX, shoulderX].map((x, i) => {
    const sh = new THREE.Group(); sh.position.set(x, 1.98, Z.tunic); body.add(sh);
    const side = armArt(tunicSide, `arm ${i} side`);
    card(armArt(tunic, `arm ${i}`), 430 + i, { y: -0.8, parent: sh, name: `arm ${i}` });
    card(side, 440 + i, { y: -0.8, z: behind(side, 0), ry: PROFILE, parent: sh, name: `arm ${i} side` });
    return sh;
  });
  // the hazel staff: a slotted cross (two printed planes, the way the kit builds a post), hung beside the hand
  const staffArt = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink('#9a6a3e'); D.rect(gg, -0.07, 0, 0.14, 2.5, 0.06);
    gg.fillStyle = ink('#b07c4a'); D.ell(gg, 0, 2.5, 0.12, 0.12);
    gg.fillStyle = ink('#6f8f45', 'print'); D.ell(gg, 0.02, 2.2, 0.06, 0.1, 0.4);
    gg.fillStyle = ink('#5e3c20', 'print'); for (const y of [0.5, 1.15, 1.9]) D.rect(gg, -0.07, y, 0.14, 0.05);
  }, { w: 0.3, h: 2.65, name: 'staff' });
  const staff = crossCard(staffArt[0], { paint: staffArt[1], paper: H.paper, thickness: 0.04, edgeWidth: 0.03, pxPerUnit: 64, seed: 450, folds: [] });
  staff.position.set(0.23, -0.8 - 1.0, 0); staff.traverse((o) => { if (o.isMesh) o.name = 'staff'; }); arms[1].add(staff);
  // the satchel on her back: its side card right behind the torso's, its own card behind both
  const bag = (side) => P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(side ? shade(satchel, -0.08) : satchel); D.rect(gg, side ? -0.18 : -0.3, 0, side ? 0.36 : 0.6, 0.62, 0.1);
    gg.fillStyle = ink(shade(satchel, -0.22)); D.rect(gg, side ? -0.18 : -0.3, 0.36, side ? 0.36 : 0.6, 0.26, 0.08);
    gg.fillStyle = ink('#d9a640', 'print'); D.ell(gg, 0, 0.4, 0.04, 0.04);
    if (!side) { gg.fillStyle = ink(C.apricot); D.ell(gg, -0.12, 0.68, 0.11, 0.1); gg.fillStyle = ink(C.plum); D.ell(gg, 0.1, 0.7, 0.1, 0.11); }
  }, { w: 0.65, h: 0.85, name: 'satchel' });
  const bagSide = bag(true), bs = ext(bagSide), bagY = 1.0, DEPTH = 0.2;
  const bagSideZ = tunicBack - GAP - bs.x1, bagZ = bagSideZ + bs.x1 - DEPTH - GAP - T / 2;
  card(bagSide, 461, { x: T + SIDE, y: bagY, z: bagSideZ, ry: PROFILE, name: 'satchel side', cut: band(bagSide[0], bs.x1 - DEPTH, 9, 0) });
  card(bag(false), 460, { y: bagY, z: Math.min(bagZ, headBack - T / 2 - GAP), name: 'satchel' });
  // the stride: legs linear in distance in the stance, eased in the swing; arms opposite; the staff arm less
  const legLen = 0.97 * 1.25, stepLen = 1.2, R = stepLen / (2 * legLen);
  const leg = (ph, gait) => { const u = (ph / Math.PI) % 2, A = gait * R; if (u >= 1) return A * (3 - 2 * u); const e = u * u * (3 - 2 * u); return A * (2 * e - 1); };
  let staffBase = 0;
  g.userData.stride = (walked, gait) => {
    const ph = walked / stepLen * Math.PI, l0 = leg(ph, gait), l1 = leg(ph + Math.PI, gait);
    legs[0].rotation.x = -l0; legs[1].rotation.x = -l1;
    arms[0].rotation.x = l0 * 0.7; staffBase = l1 * 0.7 * 0.35; arms[1].rotation.x = staffBase;
    body.position.y = Math.abs(Math.sin(ph)) * 0.05 * gait;
  };
  g.userData.swing = (a) => { arms[1].rotation.x = staffBase + a; };   // the strike: rotation about the shoulder only
  g.userData.body = body;
  return g;
};

// ---- 9. the beasts: flat cards that flip to face the way they go ------------------------------------------------------
const boarPiece = () => P2.drawnPiece((g, ink) => {
  // a chunky thorn-backed boar facing right: a high round body on sturdy legs, a big wedge head, cream tusks
  g.fillStyle = ink(C.boarDark); D.poly(g, [[-1.2, 1.7], [-1.62, 1.95], [-1.72, 1.78], [-1.25, 1.5]]);
  for (const [x, dark] of [[-0.9, 1], [-0.55, 0], [0.42, 1], [0.78, 0]]) { g.fillStyle = ink(dark ? C.boarDark : shade(C.boarDark, 0.14)); D.rect(g, x - 0.15, 0, 0.3, 1.1, 0.08); }
  g.fillStyle = ink(C.boar); D.ell(g, -0.25, 1.5, 1.22, 0.78);
  g.fillStyle = ink(C.boarDark); for (let i = 0; i < 6; i++) D.ell(g, -1.05 + i * 0.3, 2.18 - Math.abs(i - 2.5) * 0.06, 0.22, 0.2);
  g.fillStyle = ink(shade(C.boar, 0.08)); D.ell(g, 0.9, 1.42, 0.66, 0.6); D.rect(g, 1.15, 0.92, 0.72, 0.58, 0.18);
  g.fillStyle = ink(C.boarDark); D.poly(g, [[0.55, 1.86], [0.72, 2.42], [1.05, 1.9]]);
  g.fillStyle = ink('#b88a6e'); D.ell(g, -0.3, 1.0, 0.9, 0.3);
  g.fillStyle = ink('#c98b7a'); D.rect(g, 1.72, 0.94, 0.24, 0.5, 0.1);
  g.fillStyle = ink(C.cream); D.poly(g, [[1.3, 1.0], [1.46, 0.96], [1.7, 1.52], [1.56, 1.56]]);
  g.fillStyle = ink('#2a1608', 'print'); D.ell(g, 1.08, 1.62, 0.09, 0.09); D.ell(g, 1.86, 1.2, 0.04, 0.06);
  g.fillStyle = ink('#f3e7cb', 'print'); D.ell(g, 1.06, 1.65, 0.03, 0.03);
  g.fillStyle = ink(shade(C.boarDark, -0.2), 'print'); for (let i = 0; i < 9; i++) D.rect(g, -1.15 + i * 0.22, 1.7 + (i % 2) * 0.12, 0.05, 0.2, 0.02);
  g.fillStyle = ink('#2a1608', 'print'); for (const x of [-0.9, -0.55, 0.42, 0.78]) D.rect(g, x - 0.15, 0, 0.3, 0.16, 0.05);
}, { w: 4.0, h: 2.6, name: 'boar' });
const wolfPiece = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(C.wolfDark); D.poly(g, [[-0.8, 1.62], [-1.5, 1.82], [-2.0, 1.6], [-1.75, 1.28], [-0.8, 1.3]]);
  g.fillStyle = ink('#e9dfc8'); D.ell(g, -1.88, 1.56, 0.2, 0.15);
  for (const x of [-0.85, -0.55, 0.5, 0.8]) { g.fillStyle = ink(x === -0.55 || x === 0.8 ? C.wolfDark : shade(C.wolfDark, 0.1)); D.rect(g, x - 0.12, 0, 0.24, 1.2, 0.08); }
  g.fillStyle = ink(C.wolf); D.ell(g, -0.15, 1.38, 1.2, 0.5);
  g.fillStyle = ink(C.wolfDark); D.ell(g, -0.3, 1.66, 0.85, 0.24);
  g.fillStyle = ink(C.wolf); D.ell(g, 0.95, 1.86, 0.42, 0.38); D.rect(g, 1.2, 1.6, 0.56, 0.3, 0.12);
  g.fillStyle = ink(C.wolfDark); D.poly(g, [[0.74, 2.1], [0.82, 2.62], [1.02, 2.14]]); D.poly(g, [[1.0, 2.16], [1.14, 2.66], [1.26, 2.12]]);
  g.fillStyle = ink('#e9dfc8'); D.ell(g, 0.7, 1.32, 0.34, 0.4); D.rect(g, 1.3, 1.58, 0.46, 0.17, 0.08);
  g.fillStyle = ink('#e0a03a', 'print'); D.ell(g, 1.08, 1.98, 0.07, 0.06);
  g.fillStyle = ink('#2a1608', 'print'); D.ell(g, 1.1, 1.98, 0.035, 0.04); D.ell(g, 1.74, 1.82, 0.06, 0.05);
  g.fillStyle = ink(shade(C.wolfDark, -0.2), 'print'); for (let i = 0; i < 5; i++) D.rect(g, -0.9 + i * 0.3, 1.78, 0.06, 0.16, 0.02);
}, { w: 4.2, h: 2.8, name: 'wolf' });
const BEAST = {
  boar: { piece: boarPiece, hp: 4, speed: 4.4, aggro: 12, reach: 2.6, windup: 0.42, cool: 1.4, scale: 1.2, colors: [C.boar, C.boarDark, C.cream] },
  wolf: { piece: wolfPiece, hp: 3, speed: 5.3, aggro: 14, reach: 2.8, windup: 0.32, cool: 1.15, scale: 1.15, colors: [C.wolf, C.wolfDark, '#e9dfc8'] },
};
const beastMat = {};
const beasts = [];
function beast(kind, x, z) {
  const B = BEAST[kind];
  if (!beastMat[kind]) { const [pts, paint] = B.piece(); beastMat[kind] = { pts, mat: H.printed(pts, paint) }; }
  const { pts, mat } = beastMat[kind];
  const h = popup(pts, null, { materials: mat, x, z, scale: B.scale, yaw: 0 });
  h.group.children[0].children[0].name = kind;
  beasts.push({ kind, B, h, home: [x, z], hp: B.hp, dead: false, face: 1, flipS: 1, hop: 0, vx: 0, vz: 0, kx: 0, kz: 0, hurt: 0, wind: -1, cool: 0, wander: null, pause: rnd() * 2, y0: h.group.position.y, tilt: 0 });
  return h;
}

// ---- 10. ?test: the material on a few cards under the final light and lens ------------------------------------------
const flowerSpots = [], skeps = [];
let heroDollNode = null;
const keepOut = [], mark = (x, z, r) => keepOut.push([x, z, r]);
const free = (x, z, m = 0) => TRACK.dist(x, z) > 2.4 + m && keepOut.every(([hx, hz, r]) => Math.hypot(x - hx, z - hz) > r + m);
function placeHero(x, z) {
  heroDollNode = heroDoll();
  H.setHero(popup(null, null, { node: heroDollNode, height: 3.1, x, z, sway: 0.15, scale: 1.25 }), { stride: heroDollNode.userData.stride });
}
if (flags.TEST) {
  placeHero(2, -4);
  fruitTree('apricot', -3, -8); bush(6.5, -6, { berries: true }); rock(-1, -2.5);
  beast('boar', 7.5, -1.5); beast('wolf', -4.5, -1.5);
  card('flowers', 3, K.flowers, 2.5, -9.5);
} else buildWorld();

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
  const groves = [[PLUM_GROVE, 'plum'], [APRICOT_GROVE, 'apricot'], [PEAR_GROVE, 'pear'], [[17, -15], 'apricot'], [[-2, 0], 'plum']];
  const DENS = [[[-23, -3], ['boar']], [[-3, -14], ['wolf']], [[14, -26], ['boar', 'boar']], [[-27, -18], ['wolf', 'wolf']], [[-6, -31], ['boar']], [[21, -8], ['wolf']]];
  for (const [[x, z]] of DENS) mark(x, z, 3.6);
  mark(HERO_AT[0], HERO_AT[1], 2.5);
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
  for (const [x, z, o] of [[-30, -10, { col: '#8fa26a' }], [26, -20, { col: '#9aa86e', w: 8 }], [-12, -38, { col: '#879c66', w: 10, h: 5.5 }], [12, -40, { col: '#93a46c' }]]) if (free(x, z, 2)) { hillock(x, z, o); mark(x, z, 6); }
  for (const [x, z] of [[-17, -3], [-4, -25], [24, -30], [-28, -27]]) if (free(x, z, 1)) { const n = 3; for (let k = 0; k < n; k++) rock(x + (k - 1) * 1.9, z + (k % 2) * 0.8, between(0.8, 1.1)); mark(x, z, 3.6); }
  // the hero by the track, near the hut
  placeHero(HERO_AT[0], HERO_AT[1]);
  // the beasts at their dens
  for (const [[x, z], kinds] of DENS) kinds.forEach((k, i) => beast(k, x + i * 2.6 - (kinds.length - 1) * 1.3, z + i * 0.8));

  // the fill: a slow noise decides wild trees (high), groups (middle) and clearings (low), only where the walking
  // camera can show it. Every cell draws from its own seed, so the same pieces stand at the same places.
  const cellSeed = (gx, gz, salt) => (Math.imul(Math.round(gx * 10), 73856093) ^ Math.imul(Math.round(gz * 10), 19349663) ^ Math.imul(salt, 83492791)) >>> 0;
  rnd = P2.rng(202);
  const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  const lush = (x, z) => 0.5 + 0.26 * Math.sin(x * 0.11 + ph[0]) * Math.sin(z * 0.13 + ph[1]) + 0.18 * Math.sin(x * 0.19 + z * 0.14 + ph[2]);
  const placed = [], trees = [];
  const DRESS = ['bush', 'bush', 'rock', 'tuft', 'tuft', 'flowers', 'flowers', 'mushrooms', 'stump', 'logs', 'berry'];
  const kindsFor = (n) => { const out = []; for (let guard = 0; out.length < n && guard < 60; guard++) { const k = DRESS[Math.floor(rnd() * DRESS.length)]; if (!out.includes(k)) out.push(k); } return out; };
  const ORDER = ['bush', 'berry', 'rock', 'logs', 'stump', 'flowers', 'tuft', 'mushrooms'];
  const group = (x, z, kinds, size = 1) => {
    kinds = kinds.slice().sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    kinds.forEach((k, i) => {
      const a = i * 2.4 + rnd() * 0.8, r = i === 0 ? 0 : 1.4 + i * 0.5, px = x + Math.cos(a) * r * size, pz = z + Math.sin(a) * r * size * 0.7 + i * 0.35;
      if (!free(px, pz, 0.2)) return;
      if (k === 'bush' || k === 'berry') bush(px, pz, { berries: k === 'berry', scale: size * between(0.8, 1.0) });
      else if (k === 'rock') rock(px, pz, size * between(0.75, 1));
      else { card(k, k === 'tuft' || k === 'flowers' ? 4 : 2, K[k], px, pz, { scale: size * between(0.85, 1.1), sway: k === 'tuft' || k === 'flowers' ? 0.6 : 0, solid: k === 'logs' || k === 'stump' ? 0.5 : 0 }); if (k === 'flowers') flowerSpots.push([px, pz]); }
    });
  };
  const fill = (see, cell, res) => {
    for (let gz = -66; gz <= 24; gz += cell) for (let gx = -70; gx <= 60; gx += cell) {
      rnd = P2.rng(cellSeed(gx, gz, 19));
      const x = gx + (rnd() - 0.5) * cell * 0.8, z = gz + (rnd() - 0.5) * cell * 0.8, l = lush(x, z);
      if (!see(x, z) || l < 0.3 || placed.some(([px, pz]) => Math.hypot(x - px, z - pz) < cell * 0.95)) continue;
      placed.push([x, z]);
      if (l > 0.56 && free(x, z, 1.4) && trees.every(([tx, tz]) => Math.hypot(x - tx, z - tz) > 5)) {
        trees.push([x, z]);
        if (rnd() < 0.45) poplar(x, z, between(0.9, 1.1)); else fruitTree('wild', x, z, { fruit: false, scale: between(0.9, 1.1) });
      } else if (free(x, z, 0.8)) group(x, z, kindsFor(3 + Math.floor(rnd() * 3)), 1.05);
    }
  };
  fill((x, z) => H.inFrame(x, z, 0.12, 3) || H.inReach(x, z, 0.02, 3), 4.2);
  // small fillers between the groups: tufts and flowers, never in the clearings
  for (let gz = -60; gz <= 18; gz += 3.4) for (let gx = -62; gx <= 52; gx += 3.4) {
    rnd = P2.rng(cellSeed(gx, gz, 69));
    const x = gx + (rnd() - 0.5) * 2.4, z = gz + (rnd() - 0.5) * 2.4;
    if (!H.inReach(x, z, 0.02, 1) || lush(x, z) < 0.33 || !free(x, z, 0.3) || placed.some(([px, pz]) => Math.hypot(x - px, z - pz) < 2.4)) continue;
    placed.push([x, z]);
    const k = ['tuft', 'flowers', 'tuft', 'mushrooms'][Math.floor(rnd() * 4)];
    card(k, k === 'mushrooms' ? 2 : 4, K[k], x, z, { scale: 0.6 + rnd() * 0.25, sway: k === 'mushrooms' ? 0 : 0.6 });
    if (k === 'flowers') flowerSpots.push([x, z]);
  }
  // big, blurred pieces across the overview's bottom edge sell the miniature scale
  rnd = P2.rng(303);
  for (const [sx, dz, s, kind] of [[-1.0, 5.0, 1.9, 'tree'], [-0.35, 6.4, 1.7, 'bush'], [0.95, 6.8, 2.0, 'tree'], [0.35, 7.6, 1.5, 'bush']]) {
    const p = H.groundAt(sx, -1); if (!p) continue;
    if (kind === 'bush') bush(p.x, p.z + dz, { scale: s }); else fruitTree('wild', p.x, p.z + dz, { fruit: false, scale: s });
  }
}

// ---- 12. a living world: butterflies at the wildflowers, bees at the skeps, a flock, leaves, cloud shadows ----------
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: H.heroHeight, seed: 23, wind: [0.9, 0.42] });
if (!flags.TEST) {
  life.fallers({ count: 26, cut: 'leaf', colors: ['#a8b964', C.leafGold, '#8a9a4c', '#c58a3a'], size: [0.18, 0.26], land: 8 });
  life.flyers({ count: 10, colors: ['#e8b84a', '#d97a3a', '#6f8fc4'], anchors: flowerSpots.slice(0, 12), roam: 1.4 });
  life.flyers({ count: 8, colors: ['#e0b43a', '#c9962a'], size: 0.11, anchors: skeps, roam: 0.7, height: [0.4, 0.9], flap: 18 });
  life.flock({ size: 5, height: 3.6, colors: ['#f2eadb', '#e4dccb'] });
  life.cloudShadows({ count: 4, color: '#3a2c10' });
}
const sparks = life.bursts({ capacity: 160, cut: 'confetti', colors: [C.cream, C.leafGold], size: [0.12, 0.2] });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));

// ---- 13. the game ------------------------------------------------------------------------------------------------------
const MAX_HP = 5;
const G = { hp: MAX_HP, fruit: 0, picked: 0, defeated: 0, invuln: 0, atk: -1, atkHit: false, dead: false, deadT: 0, won: false, armed: false, flights: [], flinch: 0, t: 0 };
const hero = () => H.hero.group.position;
const heading = () => H.hero.group.rotation.y;
const THREE = H.THREE;
const _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const burst = (x, y, z, colors, count = 12, scale = 1) => sparks.spawn([x, y, z], { count, colors, speed: [0.9, 1.8], upBoost: 1.1, scale, life: [0.7, 1.2] });
const sound = (size, up, obj) => H.recordFlap({ size, up });

// the ledger: a torn sheet with cut-paper icons (hearts, a fruit, a boar's head) and inked counts
const fibre = (() => { const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'); const r = P2.rng(5); for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '120,90,50' : '255,250,235'},${0.05 + r() * 0.08})`; g.lineWidth = 0.6 + r(); g.beginPath(); const x = r() * 160, y = r() * 160, a = r() * 6.28, l = 2 + r() * 7; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } return `url(${c.toDataURL()})`; })();
const tornClip = (n, amp, seed) => { const r = P2.rng(seed), p = []; for (let i = 0; i <= n; i++) p.push(`${(i / n * 100).toFixed(1)}% ${(r() * amp).toFixed(2)}%`); for (let i = 0; i <= n; i++) p.push(`${(100 - r() * amp * 0.6).toFixed(2)}% ${(i / n * 100).toFixed(1)}%`); for (let i = n; i >= 0; i--) p.push(`${(i / n * 100).toFixed(1)}% ${(100 - r() * amp).toFixed(2)}%`); for (let i = n; i >= 0; i--) p.push(`${(r() * amp * 0.6).toFixed(2)}% ${(i / n * 100).toFixed(1)}%`); return `polygon(${p.join(',')})`; };
document.documentElement.style.setProperty('--fibre', fibre);
document.documentElement.style.setProperty('--torn', tornClip(18, 4, 11));
document.documentElement.style.setProperty('--torn2', tornClip(28, 2.2, 12));
const heartSVG = `<svg viewBox="0 0 22 20"><path d="M11 18.6C5.2 14.3 1.6 10.9 1.6 6.7 1.6 3.8 3.8 1.6 6.5 1.6c1.9 0 3.5 1 4.5 2.6 1-1.6 2.6-2.6 4.5-2.6 2.7 0 4.9 2.2 4.9 5.1 0 4.2-3.6 7.6-9.4 11.9z" fill="#b8433a" stroke="#4a2414" stroke-width="1.1"/><path d="M6.6 4.2c-1.6 0-2.8 1.2-2.8 2.9 0 .6.1 1.1.4 1.6" fill="none" stroke="#f3cfa8" stroke-width="1.3" stroke-linecap="round" opacity=".85"/><path d="M12.6 9.6c.9 2.1-.1 4.4-1.6 6" fill="none" stroke="#7a221c" stroke-width="1" opacity=".5"/></svg>`;
const fruitSVG = `<svg viewBox="0 0 22 22" width="22" height="22"><path d="M11 6.2 11.4 2" stroke="#6b4329" stroke-width="1.6" stroke-linecap="round"/><path d="M11.6 3.4c2.2-1.6 4.6-1.3 5.6-.2-1.4 1.4-3.6 1.6-5.6.2z" fill="#58743a" stroke="#2f3a1a" stroke-width=".7"/><circle cx="11" cy="13" r="7.4" fill="#e3883a" stroke="#4a2414" stroke-width="1.1"/><path d="M6.6 11.4c.4-2 1.8-3.3 3.6-3.6" fill="none" stroke="#f9d79a" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="14" cy="15.4" rx="2.4" ry="1.8" fill="#c8542f" opacity=".7"/></svg>`;
const boarSVG = `<svg viewBox="0 0 26 20" width="26" height="20"><path d="M3 14c0-5 4-9 9.5-9 3.2 0 5.4 1.4 6.9 3.5l3.6 1.2c1.2.4 1.6 1.6 1.3 2.8l-.6 2.2c-.3 1-1.2 1.5-2.2 1.4L18 16c-1.4 1.6-3.4 2.4-6 2.4C6.3 18.4 3 16.8 3 14z" fill="#6a4635" stroke="#3a2014" stroke-width="1.1"/><path d="M6 6.4 5 2.6l3.4 2.6z" fill="#4a2e22" stroke="#3a2014" stroke-width=".8"/><path d="M18.2 14.2c1 .6 1.8 1.8 1.9 3.2" stroke="#f3e7cb" stroke-width="1.6" stroke-linecap="round" fill="none"/><circle cx="16.4" cy="9.6" r="1.1" fill="#2a1608"/><path d="M5.4 12c.6-2.4 2.4-4 4.8-4.6" fill="none" stroke="#a88068" stroke-width="1.2" stroke-linecap="round"/></svg>`;
const ledger = document.createElement('div'); ledger.className = 'ledger';
ledger.innerHTML = `<div class="title">들판 일지</div><div class="hearts" id="hearts">${heartSVG.repeat(MAX_HP)}</div><div class="rule"></div>
  <div class="row">${fruitSVG}<span class="num" id="nfruit">0</span><span style="opacity:.6">딴 열매 <b id="npicked">0</b></span></div>
  <div class="row">${boarSVG}<span class="num" id="nbeast">0 / 0</span><span style="opacity:.6">물리친 짐승</span></div>`;
const sheet = document.createElement('div'); sheet.className = 'sheet';
if (!new URLSearchParams(location.search).has('capture') || new URLSearchParams(location.search).has('ledger')) document.body.append(ledger, sheet);
const $ = (id) => ledger.querySelector('#' + id);
function ui(bump = null) {
  ledger.querySelectorAll('.hearts svg').forEach((s, i) => s.classList.toggle('lost', i >= G.hp));
  $('nfruit').textContent = G.fruit; $('npicked').textContent = G.picked; $('nbeast').textContent = `${G.defeated} / ${beasts.length}`;
  if (bump) { const el = $(bump)?.parentElement; if (el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } }
}
function showSheet(html) { sheet.innerHTML = `<div class="neat">${html}</div>`; sheet.classList.add('on'); }
function hideSheet() { sheet.classList.remove('on'); }
ui();

// input: Space strikes (or picks when nothing is in reach), E eats a fruit, R starts over. While she lies folded the
// arrow keys are held back from the harness.
const MOVE = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD']);
const hint = document.getElementById('hint');
document.addEventListener('keydown', (e) => {
  if (MOVE.has(e.code) || e.code === 'Space') { G.armed = true; hint?.classList.add('gone'); }
  if (MOVE.has(e.code) && (G.dead || G.won)) { e.stopPropagation(); e.preventDefault(); }
}, true);
addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) act(); }
  else if (e.code === 'KeyE' && !e.repeat) eat();
  else if (e.code === 'KeyR' && !e.repeat && G.won) location.reload();
});

function act() {
  if (G.dead || G.won || G.atk >= 0 || G.t < 1.6) return;
  G.atk = 0; G.atkHit = false;
}
const SWING = 0.42;
// the staff's long end rises above her hand: a wind-up (that end back), then the sweep brings it forward and down
const swingAngle = (u) => u < 0.22 ? -0.5 * Math.sin(u / 0.22 * Math.PI / 2) : u < 0.42 ? -0.5 + 2.0 * ((u - 0.22) / 0.2) ** 1.4 : u < 0.62 ? 1.5 : 1.5 * (1 - ((u - 0.62) / 0.38) ** 0.8);
function strike() {
  const p = hero(), a = heading(), fx = Math.sin(a), fz = Math.cos(a);
  let hit = 0;
  for (const b of beasts) {
    if (b.dead) continue;
    const q = b.h.group.position, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
    if (d > 3.9 || (d > 1.6 && (dx * fx + dz * fz) / d < 0.2)) continue;
    hit++; b.hp--; b.hurt = 0.32; b.wind = -1; b.cool = Math.max(b.cool, 0.6);
    b.kx = dx / (d || 1) * 9; b.kz = dz / (d || 1) * 9;
    burst(q.x, 1.4, q.z, b.B.colors, 10);
    sound(0.45, false);
    if (b.hp <= 0) defeat(b);
  }
  if (!hit) pickFrom(p);
}
function defeat(b) {
  b.dead = true; b.hurt = 0; G.defeated++;
  b.h.group.rotation.z = 0; b.h.group.position.y = b.y0;
  H.fold(b.h, false, 0.12);
  const q = b.h.group.position; burst(q.x, 1.2, q.z, b.B.colors, 22, 1.3);
  ui('nbeast');
  if (G.defeated === beasts.length) setTimeout(() => { G.won = true; dispatchEvent(new Event('blur')); showSheet(`<h2>과수원에 평화가</h2>짐승 ${beasts.length}마리를 모두 물리쳤어요.<br>딴 열매 <b>${G.picked}</b>개 · 남은 마음 <b>${G.hp}</b>개<small>R 키를 누르면 처음부터</small>`); }, 1400);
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
  sound(0.16, true);
}
function eat() {
  if (G.dead || G.won || G.fruit <= 0 || G.hp >= MAX_HP) return;
  G.fruit--; G.hp++; const p = hero(); burst(p.x, 2.6, p.z, [C.apricot, C.plum, C.cream], 9, 0.8); sound(0.2, true); ui('nfruit');
}
function hurtHero(b) {
  if (G.invuln > 0 || G.dead) return;
  G.hp--; G.invuln = 1.1; G.flinch = 0.45;
  const p = hero(); burst(p.x, 2.2, p.z, ['#bf5236', C.cream, '#2f6272'], 10);
  sound(0.5, false); ui();
  if (G.hp <= 0) faint();
}
function faint() {
  G.dead = true; G.deadT = 0; G.atk = -1; dispatchEvent(new Event('blur'));
  H.fold(H.hero, false, 0.05);
  showSheet('<h2>털썩…</h2>잠깐 쉬었다가 오두막에서 다시 일어나요.');
}
function revive() {
  G.dead = false; G.hp = MAX_HP; G.invuln = 1.5; hideSheet();
  window.__papercraft.place(HERO_AT[0], HERO_AT[1]);
  H.fold(H.hero, true, 0);
  for (const b of beasts) if (!b.dead) { b.h.group.position.x = b.home[0]; b.h.group.position.z = b.home[1]; b.wind = -1; b.cool = 1; b.hp = b.B.hp; }
  ui();
}
const moveBeast = (b, dx, dz) => {
  const q = b.h.group.position, p = { x: q.x, y: 0, z: q.z }, save = [walk._side, walk._free];
  walk.move(p, dx, dz); walk._side = save[0]; walk._free = save[1];
  q.x = p.x; q.z = p.z;
};
H.onStep((t, dt) => {
  G.t = t;
  if (!H.hero) return;
  const p = hero(), cam = H.camera.position, alive = !G.dead && !G.won;
  G.invuln = Math.max(0, G.invuln - dt);
  // the staff swing and its strike
  if (G.atk >= 0) {
    G.atk += dt; const u = Math.min(1, G.atk / SWING);
    heroDollNode.userData.swing(swingAngle(u));
    if (!G.atkHit && u >= 0.42) { G.atkHit = true; strike(); sound(0.2, true); }
    if (u >= 1) { G.atk = -1; heroDollNode.userData.swing(0); }
  }
  if (G.flinch > 0) { G.flinch = Math.max(0, G.flinch - dt); heroDollNode.userData.body.rotation.z = Math.sin(G.flinch * 30) * 0.12 * (G.flinch / 0.45); }
  if (G.dead) { G.deadT += dt; if (G.deadT > 2.6) revive(); }
  // the beasts: roam round the den, chase and lunge when she comes near (once she has set out), flinch, fold
  for (const b of beasts) {
    const q = b.h.group.position;
    if (b.dead) continue;
    const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), homeD = Math.hypot(p.x - b.home[0], p.z - b.home[1]);
    b.cool -= dt;
    let vx = 0, vz = 0, sp = 0;
    if (b.hurt > 0) {
      b.hurt -= dt; moveBeast(b, b.kx * dt, b.kz * dt); b.kx *= Math.exp(-dt * 9); b.kz *= Math.exp(-dt * 9);
      b.tilt = -0.3 * Math.sign(b.kx || 1) * (b.hurt / 0.32);
    } else if (alive && G.armed && t > 2.5 && d < b.B.aggro && homeD < b.B.aggro + 10) {
      if (b.wind >= 0) {                                     // the lunge: a crouch, then a short dash at her
        b.wind += dt;
        if (b.wind < b.B.windup) b.tilt = 0.16 * b.face;
        else { const k = (b.wind - b.B.windup) / 0.18; if (d > 1.3) { vx = dx / d * 11; vz = dz / d * 11; } b.tilt = -0.14 * b.face; if (k >= 1) { if (d < b.B.reach + 0.8) hurtHero(b); b.wind = -1; b.cool = b.B.cool; } }
      } else if (d > b.B.reach) { vx = dx / d * b.B.speed; vz = dz / d * b.B.speed; sp = 1; }
      else if (b.cool <= 0) b.wind = 0;
    } else {                                                // roam: amble to a spot near the den, pause, again
      b.wind = -1;
      if (b.pause > 0) b.pause -= dt;
      else {
        if (!b.wander) { const a = Math.random() * 6.283, r = 1 + Math.random() * 4; b.wander = [b.home[0] + Math.cos(a) * r, b.home[1] + Math.sin(a) * r]; }
        const wx = b.wander[0] - q.x, wz = b.wander[1] - q.z, wd = Math.hypot(wx, wz);
        if (wd < 0.4) { b.wander = null; b.pause = 1.5 + Math.random() * 3; } else { const s = homeD > 30 ? 3 : 1.6; vx = wx / wd * s; vz = wz / wd * s; sp = 0.5; }
      }
    }
    if (vx || vz) { moveBeast(b, vx * dt, vz * dt); if (Math.abs(vx) > 0.2) b.face = Math.sign(vx); }
    for (const o of beasts) if (o !== b && !o.dead) { const ox = q.x - o.h.group.position.x, oz = q.z - o.h.group.position.z, od = Math.hypot(ox, oz); if (od < 2.2 && od > 1e-3) moveBeast(b, ox / od * (2.2 - od) * 0.5, oz / od * (2.2 - od) * 0.5); }
    if (d < 1.5 && d > 1e-3) moveBeast(b, -dx / d * (1.5 - d), -dz / d * (1.5 - d));
    // a card that flips to face the way it goes (never edge-on: |scale| jumps across 0.3), hops and rocks a little
    const want = b.face; b.flipS += (want - b.flipS) * (1 - Math.exp(-dt * 14)); if (Math.abs(b.flipS) < 0.3) b.flipS = 0.3 * Math.sign(want);
    b.h.pivot.scale.x = b.flipS;
    const moving = Math.hypot(vx, vz) > 0.1; b.hop += moving ? dt * (6 + 6 * sp) : 0;
    q.y = b.y0 + (moving ? Math.abs(Math.sin(b.hop)) * 0.12 : 0);
    if (b.hurt <= 0 && b.wind < 0) b.tilt *= Math.exp(-dt * 8);
    b.h.group.rotation.set(0, Math.atan2(cam.x - q.x, cam.z - q.z), (moving ? Math.sin(b.hop) * 0.05 : 0) + b.tilt);
  }
  // fruit in flight: a hop, a flight to just above her head, a spin, shrink away at the end
  for (let i = G.flights.length - 1; i >= 0; i--) {
    const f = G.flights[i]; f.t += dt; const u = Math.min(1, f.t / 0.7);
    const to = _w.set(p.x, p.y + 4.6, p.z);
    if (u < 0.3) { const k = u / 0.3; f.m.position.set(f.from.x, f.from.y + Math.sin(k * Math.PI) * 0.6, f.from.z); }
    else { const k = (u - 0.3) / 0.7, e = k * k * (3 - 2 * k); f.m.position.lerpVectors(f.from, to, e); f.m.position.y += Math.sin(e * Math.PI) * 1.2; }
    f.m.quaternion.copy(f.q0); f.m.rotateY(u * u * 2.5 * Math.PI * 2);
    f.m.scale.setScalar(f.s0 * (u > 0.7 ? Math.max(0.001, 1 - ((u - 0.7) / 0.3) ** 2) : 1));
    if (u >= 1) { H.scene.remove(f.m); G.flights.splice(i, 1); G.fruit++; G.picked++; ui('nfruit'); }
  }
  // fruit grows back on the crowns after a while: it pops onto the card
  for (const s of sources) for (const f of s.fruits) {
    if (!f.mesh.visible && f.regrowAt && t >= f.regrowAt) { f.mesh.visible = true; f.pop = 0; f.regrowAt = 0; }
    if (f.pop < 1) { f.pop = Math.min(1, f.pop + dt / 0.45); const k = f.pop, s1 = k < 0.6 ? (k / 0.6) * 1.12 : 1.12 - 0.12 * Math.sin((k - 0.6) / 0.4 * Math.PI / 2); f.mesh.scale.setScalar(Math.max(0.001, s1)); }
  }
});
H.onRestart(() => { G.t = 0; for (const b of beasts) { b.h.group.position.x = b.home[0]; b.h.group.position.z = b.home[1]; } });

H.start();
H.cue(0.2, () => H.setOpen(true));
window.__game = { G, beasts, sources, act, strike, eat, ui };
