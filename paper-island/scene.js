// Paper Island: the pop-up diorama under a text-choice survival game. This file builds the world (ground, pieces,
// the castaway, the builds that rise as the player makes them) and hands the game a small API (window.ISLAND).
//
// PAPER SPEC
// BRIEF    a castaway on a small tropical island, days 1-10; morning -> day -> dusk -> night light; lonely but warm,
//          storybook; text choices on a journal sheet; must not: HUD bars, glossy chrome, a horizon
// SUBJECT  one island diorama the camera glides across as the player chooses; what he builds (shelter, fire, signal
//          pyre, raft) lies flat on the page and folds up when it is made; first look: the wreck on the beach
// STOCK    cardstock, quiet fibre; the sea and sand printed into the page as torn paper
// PALETTE  sand #e4d4ae (ground light) / floor #c4bf93 (ground dark), palm greens #3f7a58 #5f8d45 (lead), hibiscus
//          #d4503a and mango #e9973a (accents), sea #46a3a0 / deep #2c7b83, driftwood #a7794e, hull #7b4a2e,
//          canvas #eee0c2, basalt #8b7c72, ink #3a2516; shadow leak #a0602c (warm sand)
// LIGHT    day key warm from the upper left (az ~-55, el ~48), fill ~0.27; morning golden, dusk violet, night navy;
//          the campfire and the pyre are the practical lights
// LENS     fov 26, pitch 46 (overview 52), dist 40-46 at a place, 80 over the island; sharp band ~0.3; blur 18
// FORMAT   a live page, any window; the sheet takes the right 40 % (bottom half on a phone) and the view shifts
// GROUND   sand ring, jungle floor inland, trampled trails from the camp to each place, a spring, the sea round it
// LAYOUT   trails from the camp (centre) to the wreck (SW), the grove (W), the spring (N) and the lookout (E)
// MOTION   hinge rises in flat-stack order on start; builds rise one by one; gentle camera glides (~2 s)
// LIFE     gulls crossing, butterflies at the hibiscus by day, fireflies at the spring by night, crabs that peck,
//          cloud shadows, smoke from the campfire
// TYPES    crosses (palms, jungle trees, pyre), layered cards (bushes, ferns), facing cards (rocks, props, critters),
//          half cross (hull), box fold (shelter), stacks of sails (jungle banks)
// SOUND    the kit's paper flaps and footsteps; a page flap per journal page
// BANNED   look.md 12; HUD bars; a sky; saturated green; glossy buttons
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { layeredCard, clusterLayout, boxFold, makeCard } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { createHarness, MOODS } from './harness.js';

// ---- 1. palette -------------------------------------------------------------------------------------------------------
const C = {
  sand: '#e4d4ae', wetSand: '#d2bf93', floor: '#c4bf93', moss: '#aeb07c', trail: '#efe3c3',
  sea: '#46a3a0', deep: '#2c7b83', shallow: '#7cc2b4', foam: '#f4ead3',
  palm: '#3f7a58', palmB: '#5f8d45', palmC: '#2f6a55', leafPale: '#a9c07a', trunk: '#8a6038', trunkB: '#6d4a2c',
  hibiscus: '#d4503a', mango: '#e9973a', sun: '#efc24e', cream: '#f3e6c8',
  drift: '#a7794e', driftPale: '#c9a77a', hull: '#7b4a2e', hullB: '#5f3822', canvas: '#eee0c2', rope: '#c9a165', keel: '#b2452f',
  rock: '#8b7c72', rockB: '#6f625c', lichen: '#c9a84a', ink: '#3a2516', crab: '#d2603a', bank: '#5d8a5a',
};

// ---- 2. the island's shape: a lobed ellipse; everything outside it is sea ----------------------------------------------
const ISL = { cx: -2, cz: -20, rx: 48, rz: 37 };
const coastR = (a) => 1 + 0.05 * Math.sin(3 * a + 1) + 0.03 * Math.sin(7 * a + 2) + 0.015 * Math.sin(13 * a + 0.4);
const coastPts = (inset = 0, n = 220) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2, r = coastR(a);
  return [ISL.cx + Math.cos(a) * (ISL.rx * r - inset), ISL.cz + Math.sin(a) * (ISL.rz * r - inset)];
});
// how far inside the coast a point is (world units, approx.; negative = in the sea)
const inland = (x, z) => {
  const dx = (x - ISL.cx) / ISL.rx, dz = (z - ISL.cz) / ISL.rz, a = Math.atan2(dz, dx), q = Math.hypot(dx, dz);
  return (coastR(a) - q) * Math.min(ISL.rx, ISL.rz) * 1.1;
};

// the places and the trails that join them (every trail starts at the camp)
const SPOT = {
  camp: { x: 1, z: -3, name: '야영지' },
  wreck: { x: -16, z: 7.5, name: '난파선 해변' },
  grove: { x: -25, z: -13, name: '야자 숲' },
  spring: { x: 14, z: -20, name: '숲속의 샘' },
  lookout: { x: 27, z: 3, name: '동쪽 절벽' },
};
const TRAIL_CTRL = {
  wreck: [[1, -3], [-3, 0.5], [-8.5, 1.5], [-12, 5], [-16, 7.5]],
  grove: [[1, -3], [-5, -5.5], [-11, -6], [-17, -10], [-25, -13]],
  spring: [[1, -3], [4, -8.5], [9, -11], [10.5, -16], [14, -20]],
  lookout: [[1, -3], [8, -1.5], [14, -2.5], [20, 1.5], [27, 3]],
};
const TRAILS = Object.fromEntries(Object.entries(TRAIL_CTRL).map(([k, c]) => [k, P2.pathLine(c, { step: 0.5 })]));
const trailDist = (x, z) => Math.min(...Object.values(TRAILS).map((t) => t.dist(x, z)));
const POOL = { x: 17.5, z: -23.5, rx: 4.6, rz: 2.7 };
const poolPts = (k = 1) => Array.from({ length: 44 }, (_, i) => { const a = i / 44 * Math.PI * 2, w = 1 + 0.08 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5); return [POOL.x + Math.cos(a) * POOL.rx * k * w, POOL.z + Math.sin(a) * POOL.rz * k * w]; });
const inPool = (x, z, k = 1) => ((x - POOL.x) / (POOL.rx * k)) ** 2 + ((z - POOL.z) / (POOL.rz * k)) ** 2 < 1;
// where the builds stand (they lie flat on the page until made)
const BUILD_AT = {
  shelter: [-3.4, -7.4, 0.25], fire: [3.2, -1.4], pyre: [30.5, 0.2], raft: [-10.5, 13.6, 0.12], ship: [47, 1.5, -0.35],
};

// ---- 3. moods: this world's own haze and night colours ----------------------------------------------------------------
const moods = {
  ...MOODS,
  morning: { ...MOODS.golden, key: '#ffd2a0', ki: 3.2, post: { ...MOODS.golden.post, haze: '#e9cf9c' } },
  dusk: { ...MOODS.dusk, post: { ...MOODS.dusk.post, haze: '#b98a90' } },
  night: { ...MOODS.night, post: { ...MOODS.night.post, haze: '#0c2840' } },
};

const H = createHarness({
  ground: C.sea, bounds: { x0: -72, x1: 72, z0: -70, z1: 46 }, autoOpen: false, roam: true, crossTurn: 30, play: true, moods,
  view: { pitch: 50, dist: 80, target: [-2, 1.5, -8] }, subject: [SPOT.wreck.x + 1, SPOT.wreck.z + 1.6], flapVoicing: null,
});
const { THREE, walk } = H;
const popup = (pts, paint, o = {}) => H.popup(pts, paint, o);

// ---- 4. the printed ground --------------------------------------------------------------------------------------------
H.printGround(({ g, ppu, X, Z, rnd, washes, torn, bandOf, drifts, water, W, H: SH }) => {
  // the sea: two tones of torn paper, then light-ink ripple slivers in staggered rows
  washes([C.sea, C.sea, C.deep, '#3b9298'], { scales: [[60, 200, 520, 0.35], [160, 60, 160, 0.2]] });
  torn(coastPts(-7.5), P2.rgba(C.shallow, 0.55), 'rgba(244,234,211,0.35)');
  torn(coastPts(-3.2), P2.rgba(C.shallow, 0.8), 'rgba(244,234,211,0.5)');
  g.lineCap = 'round';
  for (let k = 0; k < 4200; k++) {
    const B = H.bounds, x = B.x0 + rnd() * (B.x1 - B.x0), z = B.z0 + rnd() * (B.z1 - B.z0);
    if (inland(x, z) > -1.5) continue;
    const l = (0.6 + rnd() * 1.4) * ppu, near = inland(x, z) > -9;
    g.strokeStyle = rnd() < 0.7 ? P2.rgba(C.foam, near ? 0.75 : 0.5) : P2.rgba(C.deep, 0.6);
    g.lineWidth = (0.09 + rnd() * 0.06) * ppu;
    g.beginPath(); g.moveTo(X(x) - l / 2, Z(z)); g.quadraticCurveTo(X(x), Z(z) - 0.14 * ppu, X(x) + l / 2, Z(z)); g.stroke();
  }
  // the shore: wet sand, a broken foam line, the dry sand
  torn(coastPts(-1.3), C.wetSand, 'rgba(250,242,222,0.9)');
  g.strokeStyle = P2.rgba(C.foam, 0.9); g.lineWidth = 0.2 * ppu; g.setLineDash([1.2 * ppu, 0.7 * ppu]);
  g.beginPath(); coastPts(-0.6).forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.closePath(); g.stroke(); g.setLineDash([]);
  torn(coastPts(0), C.sand);
  // the jungle floor inland: torn moss sheets
  torn(coastPts(8.5), C.floor, 'rgba(240,232,200,0.55)');
  torn(coastPts(13), P2.rgba(C.moss, 0.55), 'rgba(0,0,0,0)');
  // the trails: trampled pale sand with a worn centre and a darker fringe, grit inside
  for (const t of Object.values(TRAILS)) {
    torn(bandOf(t.pts, (u) => 1.25 + Math.sin(u * 9) * 0.12), P2.rgba(P2.shade(C.floor, -0.12), 0.35), 'rgba(0,0,0,0)');
    torn(bandOf(t.pts, (u) => 1.0 + Math.sin(u * 7 + 1) * 0.12), C.trail);
    for (let k = 0; k < t.pts.length * 3; k++) {
      const [x, z] = t.pts[Math.floor(rnd() * t.pts.length)], r = (0.05 + rnd() * 0.06) * ppu;
      g.fillStyle = rnd() < 0.6 ? P2.rgba(P2.shade(C.trail, -0.3), 0.5) : P2.rgba('#fff6e2', 0.7);
      g.beginPath(); g.ellipse(X(x + (rnd() - 0.5) * 1.6), Z(z + (rnd() - 0.5) * 1.6), r * 1.3, r, rnd() * 3, 0, 7); g.fill();
    }
  }
  // the camp clearing: a trodden round patch with a ring of cleared earth
  torn(Array.from({ length: 30 }, (_, i) => { const a = i / 30 * 6.283; return [SPOT.camp.x + Math.cos(a) * 5.4 * (1 + 0.06 * Math.sin(a * 4)), SPOT.camp.z - 1.4 + Math.sin(a) * 4.0]; }), P2.rgba(C.trail, 0.85));
  // the spring: a torn pale bank, the water, a deeper middle, ripples
  water(poolPts(1), { colors: ['#5fb3ab', '#2f8a8a'], rim: '#e9dfc2', marks: 'ripples', markColor: 'rgba(246,238,216,0.8)', flow: 0.2 });
  // marks gathered in drifts: shells and starfish on the sand, leaf litter and grass ticks inland
  drifts((px, py) => {
    const x = px / ppu + H.bounds.x0, z = py / ppu + H.bounds.z0, d = inland(x, z);   // sheet px back to world
    if (d < 0.5) return;
    if (d < 7) {
      if (rnd() < 0.55) { g.fillStyle = rnd() < 0.5 ? '#f3e2cc' : '#e7b9a0'; g.beginPath(); g.ellipse(px, py, 2.4, 1.8, rnd() * 3, 0, 7); g.fill(); g.strokeStyle = 'rgba(120,80,50,0.5)'; g.lineWidth = 0.6; g.stroke(); }
      else if (rnd() < 0.3) { g.fillStyle = '#e48a52'; g.beginPath(); for (let q = 0; q < 10; q++) { const a = q / 10 * 6.283, r = q % 2 ? 1.4 : 4; g.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); } g.closePath(); g.fill(); }
      else { g.strokeStyle = 'rgba(150,120,80,0.45)'; g.lineWidth = 1; g.beginPath(); g.moveTo(px - 3, py); g.quadraticCurveTo(px, py - 1.5, px + 3, py); g.stroke(); }
    } else if (rnd() < 0.7) { g.strokeStyle = P2.rgba(rnd() < 0.5 ? '#6f8048' : '#8f9a58', 0.7); g.lineWidth = 1.5; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (rnd() - 0.5) * 3, py - 4 - rnd() * 5); g.stroke(); }
    else { g.fillStyle = P2.rgba(rnd() < 0.5 ? '#9a7a3e' : '#7f8a48', 0.6); g.beginPath(); g.ellipse(px, py, 3, 1.4, rnd() * 3, 0, 7); g.fill(); }
  }, { n: 26000 });
});
walk.block((x, z) => inland(x, z) < 0.8 || inPool(x, z, 1.02));

// ---- 5. the pieces ------------------------------------------------------------------------------------------------------
let rnd = P2.rng(311);
const D = P2.draw2, between = (a, b) => a + rnd() * (b - a), pick = (a) => a[Math.floor(rnd() * a.length)];
const mound = (w, h, lobes = 7, depth = 0.18) => P2.shape.mound(rnd, { w, h, lobes, depth });
const peak = (w, h, lean = 0.15) => { const p = [[w / 2, 0]]; for (let i = 1; i < 28; i++) { const t = i / 28, x = w / 2 - t * w, k = Math.min(1, Math.abs(x / (w / 2) - lean)); p.push([x, h * (1 - Math.pow(k, 1.7)) * (0.95 + 0.05 * Math.sin(t * 11))]); } p.push([-w / 2, 0]); return p; };

// a palm: a ringed, gently curved trunk under a crown of fat drooping fronds, coconuts at the heart
function palmPiece() {
  const h = between(8.5, 10.5), lean = between(-0.9, 0.9), leaf = pick([C.palm, C.palmB, C.palmC]);
  const top = h * 0.78, w = 2 * (4.3 + Math.abs(lean));
  return P2.drawnPiece((gg, ink) => {
    const segs = 9;
    for (let i = 0; i < segs; i++) {                     // trunk rings, bottom up, overlapping (one cut)
      const t0 = i / segs, t1 = (i + 1.25) / segs, x0 = lean * t0 * t0, x1 = lean * t1 * t1, w0 = 0.5 - t0 * 0.16;
      gg.fillStyle = ink(i % 2 ? C.trunk : C.trunkB);
      D.poly(gg, [[x0 - w0, t0 * top], [x0 + w0, t0 * top], [x1 + w0 * 0.92, t1 * top], [x1 - w0 * 0.92, t1 * top]]);
    }
    const cx = lean, cy = top;
    const fronds = [[-2.6, 0.55], [-1.9, 0.15], [-0.7, -0.35], [0.7, -0.35], [1.9, 0.15], [2.6, 0.55], [0, 0.2]];
    for (const [k, [ang, droop]] of fronds.entries()) {   // fronds: long fat almonds hanging from the crown
      const a = Math.PI / 2 + ang * 0.62, L = 3.4 + (k === 6 ? -0.6 : 0.3 * Math.cos(k)), ex = cx + Math.cos(a) * L, ey = cy + Math.sin(a) * L - droop * 1.2;
      gg.fillStyle = ink(k % 2 ? leaf : P2.shade(leaf, 0.14));
      gg.beginPath(); gg.moveTo(cx, cy);
      gg.quadraticCurveTo((cx + ex) / 2 - Math.sin(a) * 0.9, (cy + ey) / 2 + 1.1, ex, ey);
      gg.quadraticCurveTo((cx + ex) / 2 + Math.sin(a) * 0.5, (cy + ey) / 2 + 0.2, cx, cy - 0.15); gg.fill();
      gg.fillStyle = ink(C.leafPale, 'print');            // a pale midrib printed along each frond
      gg.beginPath(); gg.moveTo(cx, cy); gg.quadraticCurveTo((cx + ex) / 2 - Math.sin(a) * 0.5, (cy + ey) / 2 + 0.7, ex, ey);
      gg.quadraticCurveTo((cx + ex) / 2 - Math.sin(a) * 0.4, (cy + ey) / 2 + 0.55, cx, cy + 0.08); gg.fill();
    }
    gg.fillStyle = ink('#6b4424'); for (const [dx, dy] of [[-0.35, -0.25], [0.3, -0.3], [0, -0.55]]) D.ell(gg, cx + dx, cy + dy, 0.36, 0.34);
    gg.fillStyle = ink('#8fa64a'); D.ell(gg, cx + 0.05, cy - 0.05, 0.3, 0.28);
  }, { w, h: top + 4.6, name: 'palm' });
}
// a jungle tree: a fat crown sheet, a branch tree, big leaves in two contrasting tones, mangoes
function jungleTreePiece() {
  const h = between(7.5, 9.5), w = h * between(0.78, 0.9), col = pick([C.palm, C.palmC, C.bank]);
  const crown = P2.shape.radial(rnd, { cx: 0, cy: h * 0.6, rx: w / 2, ry: h * 0.38, lobes: 8, depth: 0.16, stalk: { w: w * 0.15, base: 0 } });
  const pts = P2.roughen(crown, rnd);
  const paint = (P) => {
    const { box } = P;
    P.gradient(P2.shade(col, 0.12), P2.shade(col, -0.1), 0.5); P.felt(0.5);
    P.layer((g) => { g.fillStyle = C.trunk; g.fillRect(-w * 0.075, 0, w * 0.15, h * 0.32); for (const s of [-1, 1]) P2.fillLimb(g, 0, h * 0.3, s * w * 0.12, h * 0.48, s * w * 0.3, h * 0.66, w * 0.06, w * 0.025); }, C.trunk, { lip: 0.8 });
    const tones = [P2.shade(col, 0.32), C.leafPale, P2.shade(col, -0.18)];
    for (const [ti, tone] of tones.entries()) P.layer((g) => {
      const rr = P2.rng(17 + ti * 5);
      for (let i = 0; i < 9; i++) { const a = rr() * 6.283, r = Math.sqrt(rr()) * 0.85; P2.fillLeaf(g, Math.cos(a) * w * 0.42 * r, h * 0.6 + Math.sin(a) * h * 0.34 * r, w * 0.16, a + rr() - 0.5); }
    }, tone, { lip: 0.8 });
    P.layer((g) => { const rr = P2.rng(91); for (let i = 0; i < 5; i++) { const a = rr() * 6.283, r = 0.3 + rr() * 0.5; g.beginPath(); g.ellipse(Math.cos(a) * w * 0.36 * r, h * 0.58 + Math.sin(a) * h * 0.3 * r, w * 0.05, w * 0.065, 0.3, 0, 7); g.fill(); } }, C.mango, { lip: 1 });
    P.innerShade(P2.shade(col, -0.55), { alpha: 0.35, blurPx: 9 });
    void box;
  };
  return [pts, paint];
}
// a fern: a fan of fat fronds rising from the foot
function fernPiece(col = C.palmB) {
  const w = between(3.6, 4.8), h = w * 0.62;
  return P2.drawnPiece((gg, ink) => {
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.12 + i * 0.76 / 6), L = h * (0.75 + 0.25 * Math.sin(i * 1.3 + 0.5)) / Math.max(0.6, Math.sin(a)) * 0.9;
      const ex = Math.max(-w * 0.7, Math.min(w * 0.7, Math.cos(a) * L * 1.1)), ey = Math.min(h, Math.sin(a) * L);
      gg.fillStyle = ink(i % 2 ? col : P2.shade(col, 0.16));
      gg.beginPath(); gg.moveTo(-0.25, 0); gg.quadraticCurveTo(ex * 0.4 - 0.5, ey * 0.7, ex, ey); gg.quadraticCurveTo(ex * 0.45 + 0.5, ey * 0.45, 0.25, 0); gg.fill();
    }
    gg.fillStyle = ink(P2.shade(col, -0.2)); D.ell(gg, 0, 0.34, w * 0.2, 0.32);
  }, { w: w * 1.6, h: h * 1.25, name: 'fern' });
}
// a hibiscus bush: a dark scalloped body and a lighter inner card with red flowers and cream centres
function hibiscusBush(x, z, { scale = 1, sway = 0.5 } = {}) {
  const w = between(4.6, 6), col = pick([C.palmC, C.bank]);
  const body = (P) => { P.gradient(P2.shade(col, 0.06), P2.shade(col, -0.12), 0.5); P.felt(0.5); P.marks('leaf', { color: P2.shade(col, 0.28), alpha: 0.75, size: 0.16, density: 0.5, angle: 0.6 }); P.innerShade(P2.shade(col, -0.55), { alpha: 0.35, blurPx: 8 }); };
  const inner = (P) => {
    const { box } = P, ic = P2.mix(col, '#d8d08a', 0.4);
    P.gradient(P2.shade(ic, 0.1), P2.shade(ic, -0.08), 0.4); P.felt(0.4);
    P.layer((g) => { const rr = P2.rng(5); for (let i = 0; i < 12; i++) P2.fillLeaf(g, box.x0 + rr() * box.w, box.y0 + rr() * box.h * 0.85, box.w * 0.16, rr() * 6); }, P2.shade(col, 0.24), { lip: 0.8 });
    P.layer((g) => { const rr = P2.rng(9); for (let i = 0; i < 6; i++) { const fx = box.x0 + (0.12 + rr() * 0.76) * box.w, fy = box.y0 + (0.3 + rr() * 0.55) * box.h, r = box.w * 0.06; for (let q = 0; q < 5; q++) { const a = q / 5 * 6.283 + rr(); g.beginPath(); g.ellipse(fx + Math.cos(a) * r * 0.7, fy + Math.sin(a) * r * 0.7, r * 0.62, r * 0.45, a, 0, 7); g.fill(); } } }, C.hibiscus, { lip: 1 });
    P.layer((g) => { const rr = P2.rng(9); for (let i = 0; i < 6; i++) { const fx = box.x0 + (0.12 + rr() * 0.76) * box.w, fy = box.y0 + (0.3 + rr() * 0.55) * box.h; for (let q = 0; q < 5; q++) rr(); g.beginPath(); g.arc(fx, fy, box.w * 0.022, 0, 7); g.fill(); } }, C.sun, { lip: 0.6, shadow: 0.5 });
    P.innerShade(P2.shade(col, -0.5), { alpha: 0.3, blurPx: 7 });
  };
  const node = layeredCard([
    { pts: P2.roughen(mound(w, w * 0.48, 6, 0.2), rnd), paint: body },
    { pts: P2.roughen(mound(w * 0.76, w * 0.34, 5, 0.14), rnd), paint: inner, z: 0.4 },
  ], H.cardOpts(x, z, scale));
  return popup(null, null, { node, height: w * 0.48, x, z, scale, sway });
}
const tuftPiece = (col = '#a6a45c') => { const w = between(2.6, 3.4); return [P2.shape.mound(rnd, { w, h: w * 0.7, lobes: 9, depth: 0.45 }), (P) => { P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.16), 0.2); P.marks('tick', { color: P2.shade(col, -0.4), alpha: 0.45, size: 0.12 }); P.marks('tick', { color: '#f1e6c0', alpha: 0.5, size: 0.08, angle: -0.3 }); P.innerShade(P2.shade(col, -0.55), { alpha: 0.3, blurPx: 6 }); }]; };
const rockPaint = (col) => (P) => {
  const { box } = P;
  P.gradient(P2.shade(col, 0.12), P2.shade(col, -0.1), 0.5); P.felt(0.5);
  P.layer((g) => { g.beginPath(); g.moveTo(box.x0 + box.w * 0.55, box.y0 - 0.1); g.lineTo(box.x1 + 0.1, box.y0 - 0.1); g.lineTo(box.x1 + 0.1, box.y0 + box.h * 0.7); g.lineTo(box.x0 + box.w * 0.62, box.y1 + 0.1); g.closePath(); g.fill(); }, P2.shade(col, -0.2), { lip: 0.7 });
  P.layer((g) => { g.beginPath(); g.ellipse(box.x0 + box.w * 0.3, box.y0 + box.h * 0.62, box.w * 0.18, box.h * 0.14, -0.3, 0, 7); g.fill(); }, P2.shade(col, 0.22), { lip: 0.8, shadow: 0.6 });
  P.marks('dot', { color: P2.shade(col, -0.45), alpha: 0.35, size: 0.04, density: 0.5 });
  P.layer((g) => { const rr = P2.rng(3); for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(box.x0 + box.w * (0.15 + rr() * 0.4), box.y0 + box.h * (0.55 + rr() * 0.35), box.w * 0.05, box.w * 0.035, rr() * 3, 0, 7); g.fill(); } }, C.lichen, { lip: 0.6, shadow: 0.5 });
};
const rockPiece = (col = C.rock) => { const w = between(2.8, 4.4); return [P2.roughen(mound(w, w * 0.6, 4, 0.12), rnd), rockPaint(col)]; };
const driftPiece = () => {
  const L = between(4.2, 5.6);
  return P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(C.drift); D.rect(gg, -L / 2, 0, L, 0.72, 0.34);
    gg.fillStyle = ink(C.driftPale); D.ell(gg, L / 2 - 0.25, 0.36, 0.28, 0.36);
    gg.fillStyle = ink(P2.shade(C.drift, -0.25)); D.rect(gg, -L / 2 + 0.6, 0.6, 0.18, 0.55, 0.06); D.ell(gg, -L / 2 + 0.69, 1.14, 0.22, 0.12);
    gg.fillStyle = ink('#7d5634', 'print'); for (const y of [0.22, 0.44]) D.rect(gg, -L / 2 + 0.4, y, L - 1.2, 0.05);
    gg.fillStyle = ink('#5a3a22', 'print'); D.ell(gg, -0.3, 0.4, 0.12, 0.09); D.ell(gg, L / 2 - 0.25, 0.36, 0.12, 0.16);
  }, { w: L + 0.2, h: 1.5, name: 'driftwood' });
};
const cratePiece = () => P2.drawnPiece((gg, ink) => {
  gg.fillStyle = ink('#b08350'); D.rect(gg, -1, 0, 2, 1.8, 0.06);
  gg.fillStyle = ink('#8d633a'); D.rect(gg, -1, 0.05, 2, 0.28); D.rect(gg, -1, 1.47, 2, 0.28); D.poly(gg, [[-0.92, 0.33], [-0.68, 0.33], [0.92, 1.42], [0.68, 1.47]]);
  gg.fillStyle = ink('#6b4a2a', 'print'); for (const x of [-0.5, 0, 0.5]) D.rect(gg, x - 0.02, 0.33, 0.04, 1.14);
  gg.fillStyle = ink(C.keel, 'print'); D.rect(gg, 0.12, 0.42, 0.62, 0.36, 0.04);
  gg.fillStyle = ink(C.rope); D.rect(gg, -1.02, 0.95, 2.04, 0.12);
}, { w: 2.2, h: 1.9, name: 'crate' });
const barrelPiece = () => P2.drawnPiece((gg, ink) => {
  gg.fillStyle = ink('#9a5d34'); gg.beginPath(); gg.moveTo(-0.7, 0); gg.quadraticCurveTo(-1.02, 1.05, -0.7, 2.1); gg.lineTo(0.7, 2.1); gg.quadraticCurveTo(1.02, 1.05, 0.7, 0); gg.closePath(); gg.fill();
  gg.fillStyle = ink('#7a4426', 'print'); for (const x of [-0.45, -0.15, 0.15, 0.45]) D.rect(gg, x - 0.02, 0.1, 0.04, 1.9);
  gg.fillStyle = ink('#4f4038'); for (const y of [0.32, 1.66]) D.rect(gg, -0.88, y, 1.76, 0.15, 0.05);
  gg.fillStyle = ink(C.cream, 'print'); D.ell(gg, -0.35, 1.2, 0.12, 0.12);
}, { w: 2.2, h: 2.2, name: 'barrel' });
const coconutsPiece = () => P2.drawnPiece((gg, ink) => {
  gg.fillStyle = ink('#6b4424'); D.ell(gg, -0.45, 0.4, 0.45, 0.4); D.ell(gg, 0.42, 0.38, 0.42, 0.38);
  gg.fillStyle = ink('#7d9a44'); D.ell(gg, 0, 0.75, 0.48, 0.44);
  gg.fillStyle = ink('#3e2812', 'print'); for (const [x, y] of [[-0.55, 0.5], [-0.4, 0.55], [0.5, 0.45]]) D.ell(gg, x, y, 0.06, 0.06);
  gg.fillStyle = ink('#b5c46a', 'print'); D.ell(gg, -0.12, 0.92, 0.14, 0.08, -0.4);
}, { w: 2, h: 1.4, name: 'coconuts' });
const crabPiece = () => P2.drawnPiece((gg, ink) => {
  gg.fillStyle = ink(P2.shade(C.crab, -0.15)); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) D.poly(gg, [[s * 0.3, 0.3 + i * 0.08], [s * (0.75 + i * 0.05), 0.02 + i * 0.02], [s * (0.82 + i * 0.05), 0.08 + i * 0.02], [s * 0.35, 0.4 + i * 0.08]]); }
  gg.fillStyle = ink(C.crab); D.ell(gg, 0, 0.42, 0.55, 0.32);
  for (const s of [-1, 1]) { D.poly(gg, [[s * 0.38, 0.55], [s * 0.62, 0.86], [s * 0.7, 0.8], [s * 0.5, 0.5]]); D.ell(gg, s * 0.7, 0.95, 0.2, 0.16, s * 0.5); }
  gg.fillStyle = ink(C.cream); D.ell(gg, -0.14, 0.76, 0.08, 0.1); D.ell(gg, 0.14, 0.76, 0.08, 0.1);
  gg.fillStyle = ink('#2a1608', 'print'); D.ell(gg, -0.14, 0.77, 0.04, 0.05); D.ell(gg, 0.14, 0.77, 0.04, 0.05);
  gg.fillStyle = ink('#f0a070', 'print'); D.ell(gg, 0, 0.5, 0.25, 0.08);
}, { w: 2, h: 1.3, name: 'crab' });
const gullPiece = () => P2.drawnPiece((gg, ink) => {
  gg.fillStyle = ink('#e9a23a'); D.rect(gg, -0.12, 0, 0.06, 0.32); D.rect(gg, 0.06, 0, 0.06, 0.32);
  gg.fillStyle = ink('#f1ebde'); D.ell(gg, 0, 0.62, 0.48, 0.32); D.ell(gg, 0.4, 0.95, 0.22, 0.2);
  gg.fillStyle = ink('#8f9aa2'); D.poly(gg, [[-0.55, 0.78], [0.28, 0.78], [0.1, 0.5], [-0.7, 0.55]]);
  gg.fillStyle = ink('#3a3a40'); D.poly(gg, [[-0.7, 0.55], [-0.95, 0.66], [-0.55, 0.72]]);
  gg.fillStyle = ink('#e9a23a'); D.poly(gg, [[0.58, 0.96], [0.84, 0.92], [0.58, 0.88]]);
  gg.fillStyle = ink('#2a1608', 'print'); D.ell(gg, 0.46, 1.0, 0.035, 0.035);
}, { w: 2, h: 1.3, name: 'gull' });
// the wreck: a broken hull lying on its side, planked, a red keel stripe, ribs at the broken end
const hullPiece = () => P2.drawnPiece((gg, ink) => {
  gg.fillStyle = ink(C.hullB);
  gg.beginPath(); gg.moveTo(-6, 0.4); gg.quadraticCurveTo(-6.4, 2.6, -4.6, 4.2); gg.lineTo(3.4, 4.6); gg.lineTo(3.9, 3.8); gg.lineTo(3.3, 3.2); gg.lineTo(4.1, 2.4); gg.lineTo(3.5, 1.5); gg.lineTo(4.2, 0.6); gg.lineTo(3.6, 0); gg.lineTo(-5.4, 0); gg.closePath(); gg.fill();
  gg.fillStyle = ink(C.hull);
  for (let i = 0; i < 6; i++) { const y = 0.25 + i * 0.68; D.rect(gg, -5.6 + i * 0.12 + (i > 3 ? 0.4 : 0), y, 8.6 - i * 0.25 + (i % 2) * 0.3, 0.54, 0.12); }
  gg.fillStyle = ink(C.keel); D.rect(gg, -5.2, 0.12, 8.4, 0.3, 0.1);
  gg.fillStyle = ink('#d8c49a'); D.rect(gg, 3.0, 0.2, 2.4, 0.45, 0.1); for (const x of [3.6, 4.4, 5.1]) D.rect(gg, x - 0.12, 0.3, 0.24, 3.3 - (x - 3.6) * 0.8, 0.1);
  gg.fillStyle = ink('#3a2516', 'print'); for (const [x, y] of [[-3.6, 2.6], [-1.4, 2.7], [0.8, 2.8]]) D.ell(gg, x, y, 0.32, 0.32);
  gg.fillStyle = ink('#c9a165', 'print'); for (const [x, y] of [[-3.6, 2.6], [-1.4, 2.7], [0.8, 2.8]]) D.ell(gg, x - 0.08, y + 0.08, 0.14, 0.14);
}, { w: 13, h: 5, name: 'hull' });
const mastPiece = () => P2.drawnPiece((gg, ink) => {
  gg.fillStyle = ink('#8a5a32'); D.poly(gg, [[-0.2, 0], [0.2, 0], [1.4, 7.4], [1.05, 7.5]]);
  gg.fillStyle = ink(C.canvas); D.poly(gg, [[0.35, 2.2], [1.15, 6.6], [3.1, 5.6], [2.6, 4.9], [3.0, 4.2], [2.2, 3.6], [2.5, 2.9]]);
  gg.fillStyle = ink('#d8c7a2'); D.poly(gg, [[0.6, 3.2], [2.3, 3.7], [2.6, 3.0], [0.5, 2.6]]);
  gg.fillStyle = ink(C.keel, 'print'); D.poly(gg, [[0.8, 5.2], [2.6, 4.9], [2.7, 4.6], [0.75, 4.85]]);
  gg.fillStyle = ink(C.rope); D.rect(gg, 0.55, 6.9, 1.2, 0.14, 0.05);
}, { w: 7, h: 7.7, name: 'mast' });

// ---- 6. the builds: they lie flat until the player makes them ---------------------------------------------------------
const thatch = (P) => {
  const { box } = P;
  P.gradient('#c9b26a', '#a8904f', 0.3); P.felt(0.5);
  P.layer((g) => { const rows = 6; for (let r = 0; r < rows; r++) { const y = box.y0 + box.h * (r / rows); for (let x = box.x0 - 0.3; x < box.x1 + 0.3; x += 0.5) { g.beginPath(); g.moveTo(x, y + box.h / rows * 1.25); g.quadraticCurveTo(x + 0.25, y - 0.05, x + 0.55, y + box.h / rows * 1.25); g.fill(); } } }, '#7f9a4c', { lip: 0.9, rim: 0.4 });
  P.marks('hatch', { color: '#6a5a2a', alpha: 0.35, size: 0.06, angle: 1.2 });
  P.layer((g) => { g.fillRect(box.x0 - 1, box.y1 - box.h * 0.1, box.w + 2, box.h * 0.12); }, '#5f7a40', { lip: 1 });
};
const matWall = (P) => {
  const { box } = P;
  P.gradient('#d9c08a', '#bba06a', 0.2); P.felt(0.4);
  P.marks('brick', { color: '#8f7442', alpha: 0.45, size: 0.09 });
  P.layer((g) => { g.fillRect(box.x0 + box.w * 0.36, box.y0, box.w * 0.28, box.h * 0.92); }, '#4a3018', { lip: 0.5, shadow: 1 });
  P.layer((g) => { g.fillRect(box.x0 + box.w * 0.34, box.y0 + box.h * 0.6, box.w * 0.18, box.h * 0.35); }, C.canvas, { lip: 1 });
};
function buildShelter() {
  const [x, z, yaw] = BUILD_AT.shelter;
  const node = boxFold({ w: 5.2, d: 3.6, wallH: 1.3, roofH: 2.6, overhang: 0.4, paper: H.paper, seed: 211, paints: { front: matWall, gable: matWall, roof: thatch }, print: H.cardOpts(x, z) });
  return popup(null, null, { node, height: 3.9, x, z, yaw, solid: 2.4 });
}
const ringPiece = () => P2.drawnPiece((gg, ink) => {
  gg.fillStyle = ink('#6d4a2c'); D.poly(gg, [[-1.1, 0.25], [1.2, 0.95], [1.1, 1.15], [-1.15, 0.45]]); D.poly(gg, [[-1.1, 0.95], [1.1, 0.3], [1.15, 0.5], [-1.05, 1.15]]);
  for (let i = 0; i < 7; i++) { gg.fillStyle = ink(i % 2 ? C.rock : C.rockB); D.ell(gg, -1.5 + i * 0.5, 0.28 + (i % 2) * 0.05, 0.32, 0.28); }
  gg.fillStyle = ink('#3e2812', 'print'); D.ell(gg, -0.6, 0.98, 0.1, 0.1); D.ell(gg, 0.7, 0.96, 0.1, 0.1);
}, { w: 3.6, h: 1.4, name: 'fire ring' });
// a flame: three tongues, cut and printed; it glows (P.glow) so it reads lit by day and night
const flamePiece = (big = 1) => {
  const shapeF = (gg) => { gg.beginPath(); gg.moveTo(-0.7 * big, 0); gg.quadraticCurveTo(-0.95 * big, 0.9 * big, -0.3 * big, 1.5 * big); gg.quadraticCurveTo(-0.2 * big, 1.0 * big, 0, 2.1 * big); gg.quadraticCurveTo(0.3 * big, 1.2 * big, 0.45 * big, 1.6 * big); gg.quadraticCurveTo(0.95 * big, 0.8 * big, 0.7 * big, 0); gg.closePath(); gg.fill(); };
  const pts = P2.fromDrawing(shapeF, { w: 2.2 * big, h: 2.3 * big, name: 'flame' });
  const paint = (P) => {
    P.fill('#e8823a');
    P.layer((g) => { g.save(); g.scale(0.7, 0.75); shapeF(g); g.restore(); }, '#f3b54a', { lip: 0.8 });
    P.layer((g) => { g.save(); g.scale(0.38, 0.45); shapeF(g); g.restore(); }, '#fbe7a6', { lip: 0.4, shadow: 0.4 });
    P.glow((g) => { g.globalAlpha = 0.85; shapeF(g); });
  };
  return [pts, paint];
};
const pyrePiece = () => P2.drawnPiece((gg, ink) => {
  for (let i = 0; i < 7; i++) { const x = -1.6 + i * 0.53, lean = (x) * -0.28; gg.fillStyle = ink(i % 2 ? '#8a5a32' : '#a7794e'); D.poly(gg, [[x - 0.17, 0], [x + 0.17, 0], [lean * 0.2 + 0.12, 4.1], [lean * 0.2 - 0.12, 4.1]]); }
  gg.fillStyle = ink('#cdb065'); D.poly(gg, [[-1.9, 0], [1.9, 0], [1.4, 1.1], [0.4, 0.75], [-0.3, 1.15], [-1.4, 0.8]]);
  gg.fillStyle = ink(C.rope); D.rect(gg, -0.55, 2.7, 1.1, 0.16, 0.05);
  gg.fillStyle = ink(C.keel); D.poly(gg, [[0.05, 4.0], [0.05, 4.9], [1.0, 4.6], [0.1, 4.35]]);
  gg.fillStyle = ink('#8f7a3a', 'print'); for (let i = 0; i < 6; i++) D.rect(gg, -1.5 + i * 0.55, 0.15, 0.05, 0.6);
}, { w: 4.2, h: 5.2, name: 'pyre' });
const raftPiece = () => P2.drawnPiece((gg, ink) => {
  gg.fillStyle = ink('#8a5a32'); D.rect(gg, -0.08, 0.5, 0.16, 4.2);
  gg.fillStyle = ink(C.canvas); D.poly(gg, [[-0.02, 1.3], [-0.02, 4.5], [2.2, 1.6]]);
  gg.fillStyle = ink(C.keel, 'print'); D.poly(gg, [[0.05, 2.6], [1.3, 2.3], [1.5, 2.05], [0.05, 2.35]]);
  for (let i = 0; i < 7; i++) { gg.fillStyle = ink(i % 2 ? C.drift : C.driftPale); D.rect(gg, -2.6 + i * 0.74, 0, 0.78, 0.62, 0.3); }
  gg.fillStyle = ink(C.rope); D.rect(gg, -2.6, 0.24, 5.2, 0.12);
}, { w: 5.6, h: 4.8, name: 'raft' });
const shipPiece = () => P2.drawnPiece((gg, ink) => {
  gg.fillStyle = ink('#7a4a2e'); for (const x of [-1.6, 1.3]) D.rect(gg, x - 0.1, 1.3, 0.2, 6.2);
  gg.fillStyle = ink('#3c4a5a'); gg.beginPath(); gg.moveTo(-4.6, 1.9); gg.lineTo(4.8, 1.9); gg.quadraticCurveTo(4.2, 0.2, 3.2, 0); gg.lineTo(-3.4, 0); gg.quadraticCurveTo(-4.2, 0.5, -4.6, 1.9); gg.fill();
  gg.fillStyle = ink(C.keel); D.rect(gg, -4.4, 1.45, 9.1, 0.32);
  gg.fillStyle = ink(C.canvas); for (const [x, s] of [[-1.6, 1], [1.3, 1.1]]) { D.poly(gg, [[x - 1.5 * s, 2.4], [x + 1.5 * s, 2.4], [x + 1.25 * s, 4.4], [x - 1.25 * s, 4.4]]); D.poly(gg, [[x - 1.1 * s, 4.6], [x + 1.1 * s, 4.6], [x + 0.9 * s, 6.3], [x - 0.9 * s, 6.3]]); }
  gg.fillStyle = ink(C.keel); D.poly(gg, [[1.3, 7.4], [2.4, 7.15], [1.3, 6.9]]);
  gg.fillStyle = ink(C.cream, 'print'); for (const x of [-3, -1.8, -0.6, 0.6, 1.8, 3]) D.ell(gg, x, 0.85, 0.16, 0.16);
}, { w: 10, h: 7.8, name: 'ship' });

// ---- 7. the castaway: a small 3D paper model (frontal + profile cards per part, limbs on pivots) -------------------
// red bandana, a cream sailor shirt with blue stripes and a torn hem, rolled navy trousers, bare feet, a canvas satchel
const castaway = () => {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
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
  const plain = (c) => (P) => { P.gradient(P2.shade(c, 0.08), P2.shade(c, -0.1), 0.5); P.felt(); P.innerShade(P2.shade(c, -0.5), { alpha: 0.25, blurPx: 8 }); };
  const shirt = '#efe4c8', shirtSide = '#e2d4b2', stripe = '#3f6f9a', band0 = '#c8452d', trousers = '#2f4a6a', skin = '#e8bf94', hair = '#4a2c18';
  const Z = { hat: 0.16, face: 0.08, jacket: 0, legs: -0.16 };
  const shirtFront = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(shirt); gg.beginPath(); gg.moveTo(-0.4, 0.16); gg.lineTo(-0.28, 0); gg.lineTo(-0.12, 0.12); gg.lineTo(0.04, 0); gg.lineTo(0.2, 0.1); gg.lineTo(0.4, 0.02); gg.lineTo(0.4, 1.1); gg.quadraticCurveTo(0.4, 1.28, 0.2, 1.28); gg.lineTo(-0.2, 1.28); gg.quadraticCurveTo(-0.4, 1.28, -0.4, 1.1); gg.closePath(); gg.fill();
    gg.fillStyle = ink(stripe, 'print'); for (const y of [0.3, 0.52, 0.74, 0.96]) D.rect(gg, -0.38, y, 0.76, 0.07);
    gg.fillStyle = ink(skin); D.poly(gg, [[-0.16, 1.28], [0.16, 1.28], [0, 1.02]]);
    gg.fillStyle = ink('#7a5a3a'); D.rect(gg, -0.4, 0.28, 0.8, 0.1);
    gg.fillStyle = ink(C.rope, 'print'); D.rect(gg, -0.06, 0.27, 0.12, 0.12, 0.02);
  }, { w: 0.85, h: 1.3, name: 'shirt' });
  const jacketY = 0.78, jx = ext(shirtFront), jacketTop = jacketY + jx.y1;
  card(shirtFront, 401, { y: jacketY, z: Z.jacket, back: plain(P2.shade(shirt, -0.06)), name: 'shirt' });
  const shirtSidePiece = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(shirtSide); D.rect(gg, -0.24, 0.04, 0.48, 1.2, 0.18);
    gg.fillStyle = ink(stripe, 'print'); for (const y of [0.3, 0.52, 0.74, 0.96]) D.rect(gg, -0.22, y, 0.44, 0.06);
  }, { w: 0.55, h: 1.3, name: 'shirt side' });
  const TORSO = 0.3, jacketSideZ = behind(shirtSidePiece, Z.jacket), jacketBack = Z.jacket - T / 2 - GAP - TORSO;
  card(shirtSidePiece, 402, { y: 0.8, z: jacketSideZ, ry: PROFILE, name: 'shirt side', cut: band(shirtSidePiece[0], jacketBack - jacketSideZ, 9, 0) });
  const legFront = (i) => P2.drawnPiece((gg, ink) => { gg.fillStyle = ink(trousers); D.rect(gg, -0.1, 0.3, 0.2, 0.68, 0.05); gg.fillStyle = ink('#46648a'); D.rect(gg, -0.11, 0.3, 0.22, 0.12, 0.03); gg.fillStyle = ink(skin); D.rect(gg, -0.08, 0.04, 0.16, 0.28, 0.04); D.ell(gg, 0, 0.06, 0.12, 0.07); }, { w: 0.3, h: 1.0, name: `leg ${i}` });
  const legSide = (i) => P2.drawnPiece((gg, ink) => { gg.fillStyle = ink(P2.shade(trousers, -0.08)); D.rect(gg, -0.1, 0.3, 0.2, 0.68, 0.05); gg.fillStyle = ink('#46648a'); D.rect(gg, -0.11, 0.3, 0.22, 0.12, 0.03); gg.fillStyle = ink(P2.shade(skin, -0.05)); D.rect(gg, -0.08, 0.04, 0.16, 0.28, 0.04); D.ell(gg, 0.08, 0.06, 0.18, 0.07); }, { w: 0.6, h: 1.0, name: `leg ${i} side` });
  const hipX = ext(legFront(0)).x1 + T / 2 + SIDE;
  const legs = [-hipX, hipX].map((x, i) => {
    const hip = new THREE.Group(); hip.position.set(x, 0.95, Z.legs); body.add(hip);
    const side = legSide(i);
    card(legFront(i), 410 + i, { y: -0.97, parent: hip, name: `leg ${i}` });
    card(side, 420 + i, { y: -0.97, z: behind(side, 0), ry: PROFILE, parent: hip, name: `leg ${i} side` });
    return hip;
  });
  const face = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(skin); D.ell(gg, 0, 0.38, 0.36, 0.38);
    gg.fillStyle = ink(hair, 'print'); D.rect(gg, -0.24, 0.1, 0.48, 0.1, 0.05); D.ell(gg, 0, 0.08, 0.2, 0.08);
    gg.fillStyle = ink('#2a1608', 'print'); D.ell(gg, -0.12, 0.38, 0.04, 0.05); D.ell(gg, 0.12, 0.38, 0.04, 0.05);
    gg.fillStyle = ink('#c9845a', 'print'); for (const fx of [-0.2, -0.16, 0.16, 0.2]) D.ell(gg, fx, 0.28, 0.015, 0.015);
    gg.fillStyle = ink('#8a3a22', 'print'); D.rect(gg, -0.07, 0.22, 0.14, 0.03, 0.015);
  }, { w: 0.8, h: 0.8, name: 'face' });
  card(face, 404, { y: 1.88, z: Z.face, back: plain(hair), name: 'face' });
  const hatY = 2.4, headY = 1.86;   // the bandana's base; the head's profile card stops a gap below it
  const headSide = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(P2.shade(skin, -0.04)); D.ell(gg, 0, 0.38, 0.34, 0.38);
    gg.fillStyle = ink(hair); D.ell(gg, -0.12, 0.44, 0.24, 0.32);
    gg.fillStyle = ink('#d8a880', 'print'); D.ell(gg, 0.02, 0.36, 0.06, 0.08);
    gg.fillStyle = ink('#2a1608', 'print'); D.ell(gg, 0.22, 0.38, 0.03, 0.045);
  }, { w: 0.75, h: 0.8, name: 'head side' });
  const headSideZ = behind(headSide, Z.face), headBack = headSideZ + ext(headSide).x0;
  card(headSide, 405, { y: headY, z: headSideZ, ry: PROFILE, name: 'head side', cut: band(headSide[0], jacketTop + GAP - headY, hatY - GAP - headY) });
  // the bandana: a red wrap across the crown with cream dots, a knot and two tails at the side
  const bandana = (c, side) => P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(c); D.rect(gg, -0.36, 0.2, 0.72, 0.3, 0.14);
    if (side) { gg.fillStyle = ink(P2.shade(c, -0.15)); D.poly(gg, [[-0.3, 0.3], [-0.5, 0.06], [-0.4, 0.02], [-0.24, 0.22]]); D.ell(gg, -0.3, 0.32, 0.08, 0.08); }
    gg.fillStyle = ink(C.cream, 'print'); for (const [x, y] of [[-0.2, 0.35], [0.02, 0.4], [0.22, 0.32], [-0.06, 0.27]]) D.ell(gg, x, y, 0.035, 0.035);
  }, { w: 1.1, h: 0.62, name: 'bandana' });   // drawn 0.2 up: its knot tails hang below the wrap
  card(bandana(band0, true), 406, { y: hatY - 0.2, z: Z.hat, name: 'bandana' });   // the knot and its tails on the front card
  const bSide = bandana(P2.shade(band0, -0.06), false);
  card(bSide, 407, { y: hatY - 0.2, z: behind(bSide, Z.face), ry: PROFILE, name: 'bandana side', cut: band(bSide[0], 0.2, 9) });
  const armArt = (c, name) => P2.drawnPiece((gg, ink) => { gg.fillStyle = ink(c); D.rect(gg, -0.1, 0.44, 0.2, 0.36, 0.08); gg.fillStyle = ink(stripe, 'print'); D.rect(gg, -0.1, 0.55, 0.2, 0.05); gg.fillStyle = ink(skin); D.rect(gg, -0.08, 0.1, 0.16, 0.38, 0.06); D.ell(gg, 0, 0.08, 0.09, 0.08); }, { w: 0.3, h: 0.85, name });
  const shoulderX = jx.x1 + ext(armArt(shirt, 'arm')).x1 + SIDE;
  const arms = [-shoulderX, shoulderX].map((x, i) => {
    const sh = new THREE.Group(); sh.position.set(x, 1.98, Z.jacket); body.add(sh);
    const side = armArt(shirtSide, `arm ${i} side`);
    card(armArt(shirt, `arm ${i}`), 430 + i, { y: -0.8, parent: sh, name: `arm ${i}` });
    card(side, 440 + i, { y: -0.8, z: behind(side, 0), ry: PROFILE, parent: sh, name: `arm ${i} side` });
    return sh;
  });
  // the satchel on the back (its side card trimmed to its depth, its card behind both)
  const satchel = (side) => P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(side ? '#c4ad80' : '#d2bb8c'); D.rect(gg, side ? -0.18 : -0.3, 0, side ? 0.36 : 0.6, 0.62, 0.1);
    gg.fillStyle = ink('#a88f60'); D.rect(gg, side ? -0.18 : -0.3, 0.38, side ? 0.36 : 0.6, 0.24, 0.08);
    gg.fillStyle = ink(C.keel, 'print'); D.ell(gg, 0, 0.42, 0.05, 0.05);
  }, { w: 0.7, h: 0.7, name: 'satchel' });
  const sSide = satchel(true), ss = ext(sSide), sY = 1.0, DEPTH = 0.2;
  const sSideZ = jacketBack - GAP - ss.x1, sZ = sSideZ + ss.x1 - DEPTH - GAP - T / 2;
  card(sSide, 461, { x: T + SIDE, y: sY, z: sSideZ, ry: PROFILE, name: 'satchel side', cut: band(sSide[0], ss.x1 - DEPTH, 9, 0) });
  card(satchel(false), 460, { y: sY, z: Math.min(sZ, headBack - T / 2 - GAP), name: 'satchel' });
  const legLen = 0.97 * 1.25, stepLen = 1.2, R = stepLen / (2 * legLen);
  const leg = (ph, gait) => { const u = (ph / Math.PI) % 2, A = gait * R; if (u >= 1) return A * (3 - 2 * u); const e = u * u * (3 - 2 * u); return A * (2 * e - 1); };
  g.userData.stride = (walked, gait) => {
    const ph = walked / stepLen * Math.PI, l0 = leg(ph, gait), l1 = leg(ph + Math.PI, gait);
    legs[0].rotation.x = -l0; legs[1].rotation.x = -l1;
    arms[0].rotation.x = l0 * 0.7; arms[1].rotation.x = l1 * 0.7;
    body.position.y = Math.abs(Math.sin(ph)) * 0.05 * gait;
  };
  return g;
};

// ---- 8. the world: landmarks by hand, then the fill -------------------------------------------------------------------
const keepOut = [], mark = (x, z, r) => keepOut.push([x, z, r]);
for (const s of Object.values(SPOT)) { mark(s.x, s.z, 3.2); mark(s.x + 1, s.z + 6, 5.2); }   // a clearing on the camera's side of each place
for (const [k, [x, z]] of Object.entries(BUILD_AT)) if (k !== 'ship') mark(x, z, k === 'shelter' ? 4.2 : k === 'pyre' ? 4.2 : 2.6);
const free = (x, z, m = 0) => inland(x, z) > 1.2 + m && trailDist(x, z) > 1.9 + m && !inPool(x, z, 1.35 + m * 0.2) && keepOut.every(([hx, hz, r]) => Math.hypot(x - hx, z - hz) > r + m);
const LIFE = { flowers: [], crabs: [], perched: [], fire: null };
const builds = {};

// stamped variants: a few prints per kind, shared by many cards (one print, many cards)
const pool = (make, n, opts = {}) => Array.from({ length: n }, () => { const [pts, paint] = make(); return { pts, mat: H.printed(pts, paint, opts) }; });
let POOLS;
function stamp(kind, x, z, o = {}) {
  const v = pick(POOLS[kind]);
  return popup(v.pts, null, { x, z, materials: v.mat, cross: kind === 'palm' || kind === 'tree', ...o });
}

function buildWorld() {
  POOLS = {
    palm: pool(palmPiece, 5, { cross: true }), tree: pool(jungleTreePiece, 4, { cross: true }),
    fern: pool(() => fernPiece(C.palmB), 3), fernB: pool(() => fernPiece('#4f7f52'), 3), tuft: pool(() => tuftPiece(), 3), tuftG: pool(() => tuftPiece('#7f9a52'), 3),
    rock: pool(() => rockPiece(), 4), drift: pool(driftPiece, 3), coconuts: pool(coconutsPiece, 2),
  };
  // the wreck on the beach: the hull on its side, the broken mast, spilled cargo, a gull on the hull, crabs
  { const x = -20.5, z = 10.8; popup(...hullPiece(), { x, z, yaw: 0.18, cross: 'half', solid: 5 }); mark(x, z, 6.5); }
  popup(...mastPiece(), { x: -25.8, z: 9.6, yaw: 0.3, sway: 0.25, solid: 1 });
  popup(...cratePiece(), { x: -13.2, z: 11.4, yaw: -0.25, solid: 1 }); popup(...barrelPiece(), { x: -11.6, z: 12.6, yaw: 0.2, scale: 0.9, solid: 0.8 });
  popup(...cratePiece(), { x: -27.5, z: 12.4, yaw: 0.35, scale: 0.85, solid: 1 });
  stamp('drift', -9, 12.4, { yaw: -0.15 }); stamp('drift', -30.5, 6.5, { yaw: 0.25 });
  LIFE.perched.push(popup(...gullPiece(), { x: -18, z: 9.6, scale: 1.1 }));
  for (const [x, z] of [[-14.5, 13], [-7.5, 14.2], [-23, 14.2]]) LIFE.crabs.push(popup(...crabPiece(), { x, z, scale: 0.95 }));
  // the camp clearing: a log seat, a coconut pile, a crate the player dragged up
  stamp('drift', -1.6, 0.6, { yaw: 0.1 }); stamp('coconuts', 5.6, -5.2); popup(...barrelPiece(), { x: 6.2, z: -1.0, scale: 0.8, solid: 0.7 });
  // the spring: rocks round the pool, ferns and reeds at its bank, a jungle tree over it
  for (const [a, r] of [[0.4, 1.25], [2.2, 1.3], [3.3, 1.22], [5.2, 1.28]]) stamp('rock', POOL.x + Math.cos(a) * POOL.rx * r, POOL.z + Math.sin(a) * POOL.rz * r, { solid: 1 });
  for (const [a, r] of [[1.2, 1.35], [4.2, 1.38], [5.8, 1.4]]) stamp('fernB', POOL.x + Math.cos(a) * POOL.rx * r, POOL.z + Math.sin(a) * POOL.rz * r, { sway: 0.6 });
  mark(POOL.x, POOL.z, 6);
  // the lookout: basalt spires along the cliff edge, a gull perched, a lone palm
  const spire = (col) => (P) => { const { box } = P; P.gradient(P2.shade(col, 0.16), P2.shade(col, -0.08), 0.5); P.felt(0.5); P.layer((g2) => { g2.beginPath(); g2.moveTo(box.x0 + box.w * 0.52, box.y1); g2.lineTo(box.x1 + 0.1, box.y0 - 0.1); g2.lineTo(box.x0 + box.w * 0.42, box.y0 - 0.1); g2.closePath(); g2.fill(); }, P2.shade(col, -0.24), { lip: 0.7 }); P.marks('tick', { color: P2.shade(col, -0.4), alpha: 0.35, size: 0.05, angle: 0.9 }); P.layer((g2) => { g2.beginPath(); g2.ellipse(box.x0 + box.w * 0.35, box.y1 - box.h * 0.08, box.w * 0.3, box.h * 0.06, 0, 0, 7); g2.fill(); }, '#8a9a5a', { lip: 0.6 }); };
  const outcrop = (x, z, n, s = 1) => { for (let k = 0; k < n; k++) { const h = (3 + rnd() * 2.4) * s * (k === 1 ? 1.25 : 1), w = h * (0.42 + rnd() * 0.12); popup(peak(w, h, 0.32 + rnd() * 0.2), spire(P2.shade(C.rock, (rnd() - 0.5) * 0.12)), { x: x + (k - (n - 1) / 2) * w * 0.55, z: z + (k % 2) * 0.6 - k * 0.15, yaw: (rnd() - 0.5) * 0.5, solid: w * 0.45 }); } mark(x, z, n * 1.3); };
  outcrop(33.5, -3.5, 4, 1.1); outcrop(21, 8.5, 3, 0.9); outcrop(-34, -2, 3, 1.0); outcrop(4, -27, 4, 1.15);
  LIFE.perched.push(popup(...gullPiece(), { x: 25.2, z: 6.4, scale: 1.05 }));
  // nested jungle banks inland: stacked sails stepped lighter toward the front
  const bankPaint = (col) => (P) => { const { box } = P; P.gradient(P2.shade(col, 0.08), P2.shade(col, -0.12), 0.3); P.felt(0.5); P.layer((g2) => { g2.fillRect(box.x0 - 1, box.y1 - box.h * 0.22, box.w + 2, box.h * 0.3); }, P2.shade(col, 0.2), { lip: 0.9 }); P.marks('leaf', { color: P2.shade(col, 0.3), alpha: 0.6, size: 0.06, density: 0.4, angle: 0.4 }); P.marks('dot', { color: C.hibiscus, alpha: 0.7, size: 0.05, density: 0.08 }); };
  const banks = (x, z, w, h) => { if (!free(x, z, 1)) return; H.stack(x, z, [0, 1, 2].map((k) => ({ pts: P2.roughen(peak(w * (1 - k * 0.12), h * (1 - k * 0.2), 0.15 + k * 0.06), rnd), paint: bankPaint(P2.shade(C.bank, -0.16 + k * 0.13)), d: k * 0.7, dx: (k - 1) * w * 0.1 })), { solid: w * 0.35 }); mark(x, z, w * 0.7); };
  for (const [x, z, w, h] of [[-12, -30, 9, 6.5], [22, -32, 10, 7], [-36, -24, 8, 5.5], [34, -18, 8, 6], [-4, -38, 11, 7.5], [-22, -36, 9, 6]]) banks(x, z, w, h);
  // fill: groups of 4-7 different pieces, denser inland; palms along the shore
  rnd = P2.rng(733);
  const inner = ['tree', 'palm', 'hibiscus', 'fern', 'fernB', 'rock', 'tuftG', 'coconuts'];
  const shore = ['palm', 'tuft', 'rock', 'drift', 'fern', 'coconuts'];
  const RANK = ['tree', 'palm', 'hibiscus', 'fern', 'fernB', 'rock', 'drift', 'tuft', 'tuftG', 'coconuts'];
  function group(x, z, kinds, size = 1) {
    kinds = kinds.slice().sort((a, b) => RANK.indexOf(a) - RANK.indexOf(b));
    clusterLayout(x, z, { n: kinds.length, size: size * 6, seed: Math.round(x * 13 + z * 7) & 1023 }).forEach((c, i) => {
      if (!free(c.x, c.z, 0.2)) return;
      const k = kinds[i];
      if (k === 'hibiscus') { hibiscusBush(c.x, c.z, { scale: c.scale * size }); LIFE.flowers.push([c.x, c.z]); return; }
      const cross = k === 'palm' || k === 'tree';
      stamp(k, c.x, c.z, { scale: c.scale * size * (cross ? between(0.9, 1.1) : 1), sway: cross ? 0.5 : ['fern', 'fernB', 'tuft', 'tuftG'].includes(k) ? 0.6 : 0, solid: cross ? 0.8 : k === 'rock' ? 1 : 0 });
    });
  }
  for (let z = -46; z <= 16; z += 6.4) for (let x = -52; x <= 46; x += 7) {
    const jx = x + (rnd() - 0.5) * 4.5, jz = z + (rnd() - 0.5) * 3.6, d = inland(jx, jz);
    if (d < 1.5 || !free(jx, jz, 0.5)) continue;
    const far = jz < -34 ? 0.45 : 0;                                   // the far rows: fewer, they sit in the blur
    if (rnd() < far) continue;
    const pool0 = d < 7 ? shore : inner, n = 4 + Math.floor(rnd() * 3), kinds = [];
    const used = new Set(); while (kinds.length < n) { const k = pick(pool0); if (!used.has(k) || kinds.length > pool0.length - 1) { kinds.push(k); used.add(k); } }
    group(jx, jz, kinds, d < 7 ? 0.9 : between(0.95, 1.15));
  }
  // single palms leaning over the beach
  for (const [x, z] of [[-6, 10.5], [10, 9.5], [16.5, 11], [-33, 9], [-40, 2], [38, -10]]) if (free(x, z, -0.6)) stamp('palm', x, z, { sway: 0.5, solid: 0.8 });

  // the builds, flat on the page until made
  builds.shelter = buildShelter();
  { const [x, z] = BUILD_AT.fire; builds.fireRing = popup(...ringPiece(), { x, z, yaw: 0.05, scale: 1.1 }); builds.fire = popup(...flamePiece(1), { x, z: z + 0.25, yaw: 0.05, sway: 0.8, scale: 0.9 }); H.lamp(x, 2.2, z + 0.6, 1.4, 14); }
  { const [x, z] = BUILD_AT.pyre; builds.pyre = popup(...pyrePiece(), { x, z, cross: true, solid: 1.4 }); builds.pyreFire = popup(...flamePiece(1.9), { x, z: z + 0.9, yaw: 0, sway: 0.8 }); H.lamp(x, 4, z + 1.2, 2.2, 22); }
  { const [x, z, yaw] = BUILD_AT.raft; builds.raft = popup(...raftPiece(), { x, z, yaw, sway: 0.3 }); }
  { const [x, z, yaw] = BUILD_AT.ship; builds.ship = popup(...shipPiece(), { x, z, yaw, sway: 0.4, scale: 1.25 }); builds.ship.group.visible = false; }
  LIFE.fire = builds.fire;
  builds.fire.group.visible = builds.pyreFire.group.visible = false;   // a flame lying flat on the page reads as a real fire: hidden until lit
}
buildWorld();

// the castaway stands at the wreck, where he woke
const doll = castaway();
const hero = popup(null, null, { node: doll, height: 3.1, x: SPOT.wreck.x + 1, z: SPOT.wreck.z + 1.6, sway: 0.2, scale: 1.2 });
H.setHero(hero, { stride: doll.userData.stride, surface: () => 'path' });

// ---- 9. a living world: gulls, butterflies at the hibiscus, fireflies at the spring, crabs, cloud shadows, smoke -------
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: H.heroHeight, seed: 41, wind: [0.9, 0.42] });
life.flock({ size: 4, height: 3.6, colors: ['#f4efe4', '#e6e0d4'] });
life.flyers({ count: 8, colors: ['#f2a541', '#f6d66a', '#e9e3d0'], anchors: LIFE.flowers.slice(0, 10), roam: 1.4 });
life.flyers({ count: 12, glow: true, colors: ['#ffe48a'], anchors: [[POOL.x, POOL.z], [POOL.x - 3, POOL.z + 1.5], [POOL.x + 2, POOL.z - 1]], roam: 1.2, day: 0, night: 1 });
life.cloudShadows({ count: 4 });
life.puffs({ at: [{ object: builds.fire.pivot, offset: [0, 2.2, 0] }], perEmitter: 3, life: 4.5, rise: 0.45, size: [0.2, 0.42], colors: ['#ece4d4', '#dcd2c0'], night: 1 });
for (const h of LIFE.crabs) life.critter(h.group, { behaviour: 'peck', hero: H.hero.group.position, walk, roam: 1.4 });
for (const h of LIFE.perched) life.critter(h.group, { behaviour: 'perch' });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));

// ---- 10. the camera: glides between the places; the sheet's side of the frame is kept clear ----------------------------
const cam = { x: -2, z: -8, dist: 80, pitch: 52, gx: -2, gz: -8, gdist: 80, gpitch: 52, followHero: false, shift: [0, 0] };
const _tgt = new THREE.Vector3(), _last = new THREE.Vector3(1e9, 0, 0);
H.setCameraController((time, dt, ctx) => {
  const k = 1 - Math.exp(-dt * 1.6);
  let gx = cam.gx, gz = cam.gz;
  if (cam.followHero) { const p = H.hero.group.position; gx = p.x * 0.75 + cam.gx * 0.25; gz = p.z * 0.75 + cam.gz * 0.25; }
  cam.x += (gx - cam.x) * k; cam.z += (gz - cam.z) * k; cam.dist += (cam.gdist - cam.dist) * k; cam.pitch += (cam.gpitch - cam.pitch) * k;
  const yaw = THREE.MathUtils.degToRad(Math.sin(time * 0.11) * 2.2), pit = THREE.MathUtils.degToRad(cam.pitch + Math.sin(time * 0.17) * 0.5);
  _tgt.set(cam.x, 1.5, cam.z);
  ctx.target.copy(_tgt);
  ctx.camera.position.set(_tgt.x + Math.sin(yaw) * Math.cos(pit) * cam.dist, _tgt.y + Math.sin(pit) * cam.dist, _tgt.z + Math.cos(yaw) * Math.cos(pit) * cam.dist);
  ctx.camera.lookAt(_tgt);
  ctx.setFocus(cam.followHero ? H.hero.group.position.x : _tgt.x, 1.6, cam.followHero ? H.hero.group.position.z : _tgt.z);
  if (_tgt.distanceTo(_last) > 2) { _last.copy(_tgt); ctx.fitShadow(ctx.lights, _tgt); }
});
// the journal sheet covers one side of the window: shift the image so the place sits in the open part
function setInset(px, py) { cam.shift = [px, py]; applyInset(); }
function applyInset() {
  const c = H.camera, el = H.renderer.domElement, w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight;
  if (!cam.shift[0] && !cam.shift[1]) { c.clearViewOffset(); return; }
  c.setViewOffset(w, h, cam.shift[0] / 2, cam.shift[1] / 2, w, h);
}
addEventListener('resize', () => requestAnimationFrame(applyInset));

// ---- 11. walking the trails ----------------------------------------------------------------------------------------------
// the castaway walks from where he is to the camp and on to the next place along the printed trails
let route = [], here = 'wreck', walkTimer = 0;
const PC = () => window.__papercraft;
const trailTo = (name, back = false) => { const p = TRAIL_CTRL[name].map(([x, z]) => [x, z]); return back ? p.reverse() : p; };
function travel(to) {
  if (to === here && !route.length) return 0;
  const from = here; here = to;
  let pts = [];
  if (from !== 'camp') pts = pts.concat(trailTo(from, true).slice(1));
  if (to !== 'camp') pts = pts.concat(trailTo(to).slice(1));
  const p = H.hero.group.position;
  const s = SPOT[to]; pts.push([s.x + 1, s.z + 1.6]);
  route = pts; walkTimer = 0; cam.followHero = true;
  let L = 0, prev = [p.x, p.z]; for (const q of pts) { L += Math.hypot(q[0] - prev[0], q[1] - prev[1]); prev = q; }
  return L / (1.9 * H.heroHeight);
}
H.onStep((t, dt) => {
  if (!route.length) return;
  const p = H.hero.group.position, [tx, tz] = route[0], dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
  walkTimer += dt;
  const arrived = d < (route.length > 1 ? 1.2 : 0.35);
  if (arrived || walkTimer > 8) {
    if (!arrived) PC().place(tx, tz);                  // stuck on something: set him down there, as a paper figure can be
    route.shift(); walkTimer = 0;
    if (!route.length) { PC().steer(null); cam.followHero = false; return; }   // the goal look() set stays
  }
  const [nx, nz] = route[0]; PC().steer(nx - p.x, nz - p.z);
});
// the harness walks the hero on WASD / arrows when play is on: here only the trails move him
addEventListener('keydown', (e) => { if (/^(Key[WASD]|Arrow)/.test(e.code)) e.stopImmediatePropagation(); }, true);

// ---- 12. the light over a day ---------------------------------------------------------------------------------------------
const light = { from: 'day', to: 'day', k: 1 }, lit = { fire: false, pyre: false };
let nightK = 0;
const LAMP_K = [1.4, 2.2];
function applyLight(e) {
  const before = H.lampLights.length;
  H.mixMood(light.from, light.to, e);
  if (H.lampLights.length !== before) {                 // the lamps were just made: give each its own state, mix again
    H.lampLights.forEach((P, i) => { P.userData.k = [lit.fire, lit.pyre][i] ? LAMP_K[i] : 0; });
    H.mixMood(light.from, light.to, e);
  }
  const n = (m) => ({ night: 1, dusk: 0.55 }[m] ?? 0);
  nightK = n(light.from) + (n(light.to) - n(light.from)) * e; life.setNight(nightK);
}
H.onStep((t, dt) => {
  if (light.k < 1) { light.k = Math.min(1, light.k + dt / 2.6); applyLight(light.k * light.k * (3 - 2 * light.k)); }
  // the flames glow (paper lit from within) only once they are made: brighter at night, with a slow flicker
  const fl = 0.85 + 0.15 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1);
  for (const [k, h] of [['fire', builds.fire], ['pyre', builds.pyreFire]]) {
    const v = lit[k] ? (0.55 + nightK * 0.9) * fl : 0;
    h.group.traverse((o) => o.userData.setGlow?.(v));
  }
});
function setMood(m) { if (m === light.to) return; light.from = light.to; light.to = m; light.k = 0; }
function setLit(k, on) {
  lit[k] = on;
  H.lampLights.forEach((P, i) => { P.userData.k = [lit.fire, lit.pyre][i] ? LAMP_K[i] : 0; });
  if (H.lampLights.length) applyLight(light.k >= 1 ? 1 : light.k * light.k * (3 - 2 * light.k));
}

// ---- 13. the API the game uses ---------------------------------------------------------------------------------------------
const HIDDEN = new Set(Object.values(builds).map((h) => h.id));
const made = new Set();
function reveal() {
  const shown = H.hinges.filter((h) => !HIDDEN.has(h.id));
  const maxOrder = Math.max(...shown.map((h) => h.order));
  for (const h of shown) H.fold(h, true, 0.1 + (h.order / maxOrder) * 2.2 + h.jit);
}
function build(name, on = true) {
  const list = { shelter: ['shelter'], fire: ['fireRing', 'fire'], pyre: ['pyre'], pyreFire: ['pyreFire'], raft: ['raft'], ship: ['ship'] }[name] || [];
  const hideFlat = ['ship', 'fire', 'pyreFire', 'raft'];   // the raft too: once it has sailed, nothing is left on the sand
  list.forEach((k, i) => {
    if (on === made.has(k)) return;
    const h = builds[k];
    if (hideFlat.includes(k)) { clearTimeout(h.hideT); if (on) h.group.visible = true; else h.hideT = setTimeout(() => { if (!made.has(k)) h.group.visible = false; }, 1600); }
    H.fold(h, on, 0.25 + i * 0.35); on ? made.add(k) : made.delete(k);
  });
  if (name === 'fire') setLit('fire', on);
  if (name === 'pyreFire') setLit('pyre', on);
}
function look(name, { dist = 42, pitch = 47 } = {}) {
  if (name === 'overview') { cam.gx = -2; cam.gz = -8; cam.gdist = 80; cam.gpitch = 52; cam.followHero = false; return; }
  if (name === 'raft') { cam.gx = BUILD_AT.raft[0] + 2; cam.gz = BUILD_AT.raft[1] + 4; cam.gdist = 48; cam.gpitch = 44; cam.followHero = false; return; }   // the shore the raft left from
  if (name === 'sea') { cam.gx = 40; cam.gz = 1; cam.gdist = 52; cam.gpitch = 46; cam.followHero = false; return; }   // the sail and the lookout together
  const s = SPOT[name]; cam.gx = s.x; cam.gz = s.z; cam.gdist = dist; cam.gpitch = pitch;
}
H.start();
window.ISLAND = { H, SPOT, reveal, build, travel, look, setMood, setInset, get here() { return here; }, flap: (o = {}) => H.recordFlap({ size: 0.25, up: true, pan: 0.3, distance: 0, key: 'page', ...o }) };
window.dispatchEvent(new Event('island-ready'));
