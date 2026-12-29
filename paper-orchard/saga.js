// Paper Orchard's long story: one line from the first errand to the winter feast, in four acts. This file is the engine:
// where the story stands, the kinds of errands (talk, gather, hunt, defend, smash, paint, trail, race, escort, carry,
// stealth, chase), the cast that comes and goes, the blank patches on the page, the light of each chapter, Galpi the
// bookmark swallow, and the white land inside the blank page. The chapters themselves are saga-story.js, the bosses
// saga-boss.js. The old errands of the orchard (QUEST) are steps of the same line that wait on their own state.
import { story } from './saga-story.js';
import { bosses } from './saga-boss.js';

export const WHITE = { x0: 168, x1: 226, z0: -46, z1: 6, at: [176, 0] };
export const inWhiteBox = (x, z) => x > WHITE.x0 && x < WHITE.x1 && z > WHITE.z0 && z < WHITE.z1;
export const SAGA_BEASTS = {
  worm: { hp: 4, speed: 4.7, aggro: 16, reach: 2.4, windup: 0.3, cool: 1.1, scale: 0.95, colors: ['#d9d2c0', '#a89f8c', '#f6f1e4'] },
  moth: { hp: 3, speed: 6.0, aggro: 16, reach: 2.4, windup: 0.24, cool: 1.1, scale: 0.95, fly: true, colors: ['#eee8da', '#c2b9a6', '#8a5a5a'] },
  inkblob: { hp: 6, speed: 4.3, aggro: 15, reach: 2.5, windup: 0.42, cool: 1.3, scale: 1.15, colors: ['#2c3350', '#54608a', '#1b2038'] },
  eraserling: { hp: 8, speed: 3.9, aggro: 15, reach: 2.6, windup: 0.5, cool: 1.3, scale: 0.95, colors: ['#e8a7a0', '#5f86a8', '#c97f7a'] },
};
export const SAGA_VOICE = { worm: ['worm_squeak', 'worm_squeak', 1], moth: ['bat_screech', 'bat_hurt', 1.35], inkblob: ['ink_gurgle', 'ink_splat', 1.3], eraserling: ['eraser_rub', 'eraser_groan', 1.35] };
const POOL = { worm: 9, moth: 9, inkblob: 6, eraserling: 7 };

// the ground of the blank page: white torn paper, a pencil grid, a child's doodles (printed with the world's ground)
export function printWhite({ torn, line, X: GX, Z: GZ, g, ppu, rnd, vis, rgba }) {
  torn([[WHITE.x0 - 26, -50], [WHITE.x1 + 26, -50], [WHITE.x1 + 26, 33], [WHITE.x0 - 26, 33]], '#eee9dc', 'rgba(255,255,255,0.6)');
  for (let x = WHITE.x0 - 24; x < WHITE.x1 + 14; x += 3) line([[x, -49], [x, 32]], 0.045, rgba('#9db4c4', 0.4));
  for (let z = -48; z < 32; z += 3) line([[WHITE.x0 - 25, z], [WHITE.x1 + 13, z]], 0.045, rgba('#9db4c4', 0.4));
  for (let k = 0; k < 90; k++) {                                       // a child's doodles: stars, spirals, faces
    const x = WHITE.x0 + rnd() * (WHITE.x1 - WHITE.x0), z = WHITE.z0 + rnd() * 52, r = 0.4 + rnd() * 0.7, t = rnd(); if (!vis(x, z, 2)) continue;
    const pts = t < 0.4 ? Array.from({ length: 11 }, (_, i) => { const a = i / 10 * 6.283 - 1.57, q = i % 2 ? r * 0.45 : r; return [x + Math.cos(a) * q, z + Math.sin(a) * q]; }) : t < 0.7 ? Array.from({ length: 26 }, (_, i) => [x + Math.cos(i * 0.6) * r * i / 26, z + Math.sin(i * 0.6) * r * i / 26]) : Array.from({ length: 13 }, (_, i) => [x + Math.cos(i / 12 * 6.283) * r, z + Math.sin(i / 12 * 6.283) * r]);
    line(pts, 0.07, rgba('#6f6a66', 0.5));
    if (t >= 0.7) { g.fillStyle = rgba('#6f6a66', 0.6); for (const s of [-1, 1]) { g.beginPath(); g.arc(GX(x + s * r * 0.35), GZ(z - r * 0.15), 0.09 * ppu, 0, 7); g.fill(); } line([[x - r * 0.35, z + r * 0.3], [x, z + r * 0.5], [x + r * 0.35, z + r * 0.3]], 0.06, rgba('#6f6a66', 0.6)); }
  }
}

export function createSaga(E) {
  const { H, P2, K, walk, card, later, mark, beast, beasts, npcs, THREE } = E;
  let X = null, SEQ = [], IDX = {}, CAST = [], PATCHES = [], CH = {}, BOSS = {};
  const S = { i: 0, n: 0, st: {}, mood: { name: 'pale', k: 0, was: -1 }, seen: [], ready: false, wait: 0, tough: 1 };
  const cur = () => SEQ[S.i] || SEQ[SEQ.length - 1];
  const at = (id) => S.i >= IDX[id];                                   // the story has come to this step, or past it

  // ---- the world's part: called while the page is built (its beasts come last in the list, a save keeps the order) ----
  function buildWorld() {
    for (const [x, z, r] of [[4, -8, 6.5], [84, -74, 9], [13, -77, 9], [-10, -32, 5], [79, -118, 4]]) mark(x, z, r);          // the arenas on the old pages
    for (const [kind, n] of Object.entries(POOL)) for (let i = 0; i < n; i++) { beast(kind, 176 + i * 4, 2); const b = beasts[beasts.length - 1]; b.dormant = true; b.saga = true; }
    // the white land: pencil trees, houses, crumpled balls, crayons that have lost their colour, a far line of hills
    const r = P2.rng(5150), clear = [[176, 0, 6], [184, -11, 5], [200, -5, 5], [214, -33, 10.5], [179, -33, 9.5], [197, -24, 10.5], [197, -41, 6], [190, -2, 3], [206, -14, 3]];
    const open = (x, z, m) => clear.every(([a, b, q]) => Math.hypot(x - a, z - b) > q + m);
    const put = (x, z, fn) => later(x, z, fn), spots = [];
    for (let k = 0; k < 900 && spots.length < 84; k++) {
      const x = WHITE.x0 + 1.5 + r() * (WHITE.x1 - WHITE.x0 - 3), z = WHITE.z0 + 1.5 + r() * (WHITE.z1 - WHITE.z0 - 3), big = r() < 0.4;
      if (!open(x, z, big ? 1.2 : 0.2) || spots.some(([a, b, q]) => Math.hypot(x - a, z - b) < (big && q ? 5.2 : 3.4))) continue;
      spots.push([x, z, big]);
      const s = 0.8 + r() * 0.4, i = Math.floor(r() * 3), q = r();
      if (big) put(x, z, () => card('pTree', 3, K.pTree, x, z, { scale: s, solid: 0.55, sway: 0.1 }));
      else if (q < 0.4) put(x, z, () => card('pBush', 1, K.pBush, x, z, { scale: s * 0.9, solid: 0.8 }));
      else if (q < 0.6) put(x, z, () => card('pBall', 1, K.pBall, x, z, { scale: s * 0.7, solid: 0.7 }));
      else if (q < 0.7) put(x, z, () => card('crayon0', 1, K.crayon0, x, z, { scale: s * 0.7, solid: 0.5 }));
      else put(x, z, () => card('crumb', 1, K.crumb, x, z, { scale: 1 + i * 0.3 }));
    }
    for (const [x, z, s] of [[181, -14.6, 1.0], [187.6, -15.4, 0.9], [190.4, -11.4, 0.8]]) put(x, z, () => card('pHouse', 1, K.pHouse, x, z, { scale: s, solid: 1.9 * s }));
    for (let x = WHITE.x0 - 14; x <= WHITE.x1 + 16; x += 11) { const X0 = x + (r() - 0.5) * 3, Z0 = WHITE.z0 - 4 - r() * 3; put(X0, Math.max(-47.9, Z0), () => card('pMount', 2, K.pMount, X0, Z0, { scale: 0.95 + r() * 0.3 })); }
    for (let k = 0; k < 9; k++) { const x = WHITE.x0 + 3 + k * 6.4, z = WHITE.z0 + 0.6 + (k % 3) * 0.4; put(x, z, () => card('pBush', 1, K.pBush, x, z, { scale: 1.2 })); }
    put(197, -44, () => card('desk', 1, K.desk, 197, -44, { scale: 1.25 }));
  }

  // ---- small helpers ---------------------------------------------------------------------------------------------------
  const okSpot = (x, z) => { const s = walk.surface(x, z); return !!s && walk._feet(x, z, s.y); };
  function sp(x, z) {                                                     // the nearest place she can stand
    if (okSpot(x, z)) return [x, z];
    for (let r = 0.8; r < 12; r += 0.8) for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283 + r, q = [x + Math.cos(a) * r, z + Math.sin(a) * r]; if (okSpot(...q)) return q; }
    return [x, z];
  }
  const circle = (x, z, r, n, a0 = 0.4, sq = 0.8) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * 6.283, q = r * (0.75 + 0.25 * Math.sin(i * 2.7 + 1)); return [x + Math.cos(a) * q, z + Math.sin(a) * q * sq]; });
  const val = (v) => (typeof v === 'function' ? v() : v);
  const dist = (p, o) => Math.hypot((o.x ?? o[0]) - p.x, (o.z ?? o[1]) - p.z);
  const props = new Set();
  function prop(piece, x, z, o = {}) {                                     // a card for one errand; kill() takes it off the page
    const n = piece === 'pTree' ? 3 : piece === 'pMount' ? 2 : 1, h = card(piece, n, K[piece] || X.pieces[piece], x, z, { yaw: 0, ...o });
    h.set(1, 0.02); const q = { h, x, z, y0: h.group.position.y, piece, t: Math.random() * 6 }; props.add(q); return q;
  }
  function kill(q) {
    if (!q || !props.delete(q)) return;
    const i = H.hinges.indexOf(q.h); if (i >= 0) H.hinges.splice(i, 1); q.h.group.parent?.remove(q.h.group);
    q.h.group.traverse((o) => { if (o.isMesh && !o.geometry.userData.shared) o.geometry.dispose(); });
  }
  const moveTo = (q, x, z) => { q.x = x; q.z = z; q.h.group.position.x = x; q.h.group.position.z = z; };
  const rings = []; let RG = null;
  function ringAt(x, z, r, col, a = 0.6, fill = false) {                    // a pulsing ring on the ground (taken anew each frame)
    let m = rings.find((q) => !q.used && q.fill === fill);
    if (!m) { RG ??= new THREE.RingGeometry(0.86, 1, 48); m = { m: X.decal(fill ? X.SHADOW_GEO : RG, '#fff', 0.5), fill }; rings.push(m); }
    m.used = true; m.m.visible = true; m.m.position.set(x, 0.06, z); m.m.scale.setScalar(r); m.m.material.color.set(col); m.m.material.opacity = a; return m.m;
  }
  const inSwing = (p, o, r = 3.7) => { const a = X.heading(), dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz); return d < 1.8 || (d < r && (dx * Math.sin(a) + dz * Math.cos(a)) / d > 0.1); };
  const face = (h, x, z) => { const c = H.camera.position; h.group.rotation.y = Math.atan2(c.x - x, c.z - z); };

  // the story's beasts: taken from the pool, set where the errand wants them, folded away again afterwards
  function spawn(kind, x, z, k = 1) {
    const b = beasts.find((q) => q.saga && q.kind === kind && (q.dead || q.dormant) && !q.out); if (!b) return null;
    const [sx, sz] = sp(x, z); Object.assign(b, { dead: false, dormant: false, out: true, home: [sx, sz], wander: null, pause: 1, wind: -1, cool: 0.8, hurt: 0, flee: 0, daze: 0, alert: false, tilt: 0 });
    b.hp = Math.ceil(X.beastMax(b) * S.tough * k); b.h.group.position.x = sx; b.h.group.position.z = sz; H.fold(b.h, true, 0);
    X.burst(sx, 1.2, sz, ['#f6f1e4', '#d9d2c0', ...b.B.colors], 10, 0.9); return b;
  }
  function recall() { for (const b of beasts) if (b.saga) { b.out = false; if (!b.dead && !b.dormant) H.fold(b.h, false, 0); b.dead = false; b.dormant = true; } }
  const loose = () => beasts.filter((b) => b.saga && b.out && !b.dead);

  // ---- the kinds of errands: { start, step, prog, to, strike, reset } ------------------------------------------------------------
  const add = (k = 1) => { S.n += k; X.ui('qprog'); X.save.soon(); };
  const lay = (s) => (s.pts ? val(s.pts) : circle(...s.ring)).map(([x, z]) => sp(x, z));
  const settle = (o, p) => { if (!o.set && dist(p, o) < 24) { o.set = true; if (!okSpot(o.x, o.z)) { const q = sp(o.x, o.z); o.x = q[0]; o.z = q[1]; if (o.p) moveTo(o.p, ...q); } } };
  const nearestOf = (list) => { const p = X.hero(); let b = null, d = 1e9; for (const o of list) { const q = dist(p, o); if (q < d) { d = q; b = o; } } return b; };
  // each try that ran out of time (or lost what she kept) makes the next a little kinder
  const kind = () => 1 + 0.15 * Math.min(S.tries || 0, 5), secsOf = (s) => (s.secs ? s.secs * kind() : s.secs);
  const KIND = {
    // words: beside someone (npc), or by themselves once she stands at a place, or anywhere (auto)
    talk: {
      start(s, st) { st.t = s.at ? 0 : 0.9; },
      step(s, st, t, dt, p, alive) { if (s.npc || !alive || X.G.atk >= 0) return; if (s.at && dist(p, val(s.at)) > (s.r || 5)) return; if ((st.t -= dt) <= 0) { st.t = 1.5; say(s); } },
      prog: (s) => s.hint || (s.npc ? '곁에서 스페이스' : s.at ? '그곳으로 가 보자' : ''), to: (s) => (s.at ? pt(val(s.at)) : s.npc ? whoAt(s.npc) : null),
    },
    go: { step(s, st, t, dt, p, alive) { const o = pt(val(s.at)); ringAt(o.x, o.z, 1.6 + Math.sin(t * 3) * 0.15, '#c8632f'); if (alive && dist(p, o) < (s.r || 4)) done(); }, prog: (s) => s.hint || '표시된 곳으로', to: (s) => pt(val(s.at)) },
    // pick things up by walking over them; fly: they flutter off from her and tire
    gather: {
      start(s, st) { st.list = lay(s).map(([x, z], i) => ({ x, z, i, got: i < S.n, run: 0, rest: 0 })); for (const o of st.list) if (!o.got) o.p = prop(s.item, o.x, o.z, { scale: s.scale || 1.1 }); st.left = secsOf(s); },
      step(s, st, t, dt, p, alive) {
        if (s.secs && alive) { timer(st.left -= dt); if (st.left <= 0) { fail(s, s.late || '시간이 다 됐다! 처음부터 다시'); return; } }
        for (const o of st.list) {
          if (o.got) continue; settle(o, p); const d = dist(p, o);
          if (s.fly && alive) { if (o.rest > 0) o.rest -= dt; else if (d < 5.4) { o.run += dt; const a = Math.atan2(o.z - p.z, o.x - p.x) + Math.sin(t * 2 + o.i) * 0.7, v = 7.6 * dt, x = o.x + Math.cos(a) * v, z = o.z + Math.sin(a) * v; if (walk.surface(x, z)) moveTo(o.p, o.x = x, o.z = z); else o.run = 9; if (o.run > 1.3) { o.run = 0; o.rest = 1.5; } } }
          o.p.h.group.position.y = o.p.y0 + 0.25 + Math.sin(t * (s.fly && !(o.rest > 0) ? 9 : 2.6) + o.i) * 0.18; face(o.p.h, o.x, o.z);
          if (d < 26) ringAt(o.x, o.z, 0.9 + Math.sin(t * 3 + o.i) * 0.08, s.col || '#e0a93a', 0.55);
          if (alive && d < 1.9) { o.got = true; X.burst(o.x, 1.6, o.z, [s.col || '#e0a93a', '#f3e7cb'], 10, 0.8); X.AU.sfx('catch', { vol: 0.7 }); X.AU.jingle('chime', false); kill(o.p); o.p = null; add(); s.each?.(S.n); if (st.list.every((q) => q.got)) return done(); }
        }
      },
      prog: (s, st) => `${s.name} ${Math.min(S.n, st.list?.length || 0)}/${st.list?.length || '?'}`, to: (s, st) => nearestOf(st.list?.filter((o) => !o.got) || []),
    },
    // drive off the pages' pests, wave after wave
    hunt: {
      start(s, st) { st.w = S.n; st.total = s.waves.length; this.wave(s, st); },
      wave(s, st) { st.list = []; st.gone = false; const [cx, cz] = val(s.at); let k = 0; const all = s.waves[Math.min(st.w, st.total - 1)]; const n = all.reduce((a, [, m]) => a + m, 0); for (const [kind, m] of all) for (let i = 0; i < m; i++) { const a = k++ / n * 6.283 + st.w, r = s.r || 6, b = spawn(kind, cx + Math.cos(a) * r, cz + Math.sin(a) * r * 0.8, s.stout || 1); if (b) st.list.push(b); } },
      step(s, st, t, dt, p, alive) { if (st.gone) { if (alive && (st.wt -= dt) <= 0) this.wave(s, st); return; } if (st.list.every((b) => b.dead)) { for (const b of st.list) b.out = false; st.w++; S.n = st.w; X.ui('qprog'); if (st.w >= st.total) return done(); st.gone = true; st.wt = 1.6; X.note(`<small>${st.w + 1}번째 무리</small>${s.more || '또 몰려온다!'}`, 2.2); } },
      prog: (s, st) => `${s.name} ${st.list ? st.list.filter((b) => b.dead).length : 0}/${st.list?.length || 0}${st.total > 1 ? ` · 무리 ${Math.min(st.w + 1, st.total)}/${st.total}` : ''}`,
      to: (s, st) => { const l = st.list?.filter((b) => !b.dead).map((b) => ({ x: b.h.group.position.x, z: b.h.group.position.z })); return l?.length ? nearestOf(l) : pt(val(s.at)); },
      reset(s, st) { for (const b of st.list) if (!b.dead) b.out = true; },
    },
    // keep the pests off something: they come from all round and nibble; a blow sends each one off
    defend: {
      start(s, st) { const [x, z] = val(s.at); st.o = { x, z }; if (s.item) st.p = prop(s.item, x, z, { scale: s.scale || 1.2 }); st.hp = st.max = Math.round((s.hp || 10) * kind()); st.left = s.total; st.beat = 0; st.list = []; st.t = 1.5; st.go = false; },
      step(s, st, t, dt, p, alive) {
        ringAt(st.o.x, st.o.z, 2.6, st.hp < st.max * 0.4 ? '#b8433a' : '#6f9a45', 0.6);
        if (!st.go) { if (alive && dist(p, st.o) < 11) { st.go = true; X.note(`<small>지키자!</small>${s.warn || '지팡이로 쳐서 쫓아내자'}`, 2.6); } return; }
        if (alive && st.left > 0 && (st.t -= dt) <= 0) { st.t = (s.every || 1.7) * X.DF().cool * kind(); st.left--; const a = Math.random() * 6.283, x = st.o.x + Math.cos(a) * 13, z = st.o.z + Math.sin(a) * 11; st.list.push({ p: prop(s.pest || 'moth', x, z, { scale: 0.85 }), x, z, hp: 1, bite: 0, fly: (s.pest || 'moth') === 'moth' }); }
        for (const o of [...st.list]) {
          const dx = st.o.x - o.x, dz = st.o.z - o.z, d = Math.hypot(dx, dz) || 1, v = (o.fly ? 3.7 : 3.0) * X.DF().speed * (s.fast || 1);
          if (alive) { if (d > 1.7) moveTo(o.p, o.x += dx / d * v * dt, o.z += dz / d * v * dt); else if ((o.bite += dt) > 1.1) { o.bite = 0; st.hp--; X.ui('qprog'); X.sfxAt('worm_gnaw', o, { vol: 0.6 }); X.burst(st.o.x, 1.4, st.o.z, ['#f6f1e4', '#d9d2c0'], 6, 0.6); if (st.hp <= 0) { fail(s, s.lost || '다 갉아 먹혔다… 다시 해 보자'); return; } } }
          o.p.h.group.position.y = o.p.y0 + (o.fly ? 1.2 + Math.sin(t * 5 + o.p.t) * 0.4 : Math.abs(Math.sin(t * 9 + o.p.t)) * 0.14); o.p.h.pivot.scale.x = dx > 0 ? 1 : -1; face(o.p.h, o.x, o.z);
        }
        if (!st.left && !st.list.length) done();
      },
      strike(s, st, p) { let n = 0; for (const o of [...st.list]) if (inSwing(p, o, 4)) { n++; st.beat++; st.list.splice(st.list.indexOf(o), 1); X.burst(o.x, 1.4, o.z, ['#eee8da', '#c2b9a6'], 9, 0.9); X.sfxAt(o.fly ? 'bat_hurt' : 'worm_squeak', o, { vol: 0.6, rate: 1.3 }); kill(o.p); } if (n) { X.AU.sfx('hit', { vol: 0.8 }); X.ui('qprog'); } return n; },
      prog: (s, st) => `${s.name} ${'●'.repeat(Math.max(0, Math.ceil(st.hp / st.max * 5)))}${'○'.repeat(5 - Math.max(0, Math.ceil(st.hp / st.max * 5)))} · 쫓아낸 수 ${st.beat || 0}/${s.total}`, to: (s, st) => st.o,
      reset(s, st) { restart(); },
    },
    // strike things: all of them, or in the right order, or find the one that hides something
    smash: {
      start(s, st) { st.list = lay(s).map(([x, z], i) => ({ x, z, i, hp: s.hp || 1, down: s.one == null && s.order == null && i < S.n, p: null })); st.k = 0; st.one = s.one == null ? -1 : Math.floor(Math.random() * st.list.length); for (const o of st.list) this.put(s, o, o.down); st.left = secsOf(s); },
      put(s, o, down) { kill(o.p); o.p = null; const it = down ? s.after : Array.isArray(s.item) ? s.item[o.i % s.item.length] : s.item; if (it) o.p = prop(it, o.x, o.z, { scale: s.scale || 1.2 }); },
      step(s, st, t, dt, p, alive) { if (s.secs && alive) { timer(st.left -= dt); if (st.left <= 0) { fail(s, s.late || '시간이 다 됐다! 다시'); return; } } for (const o of st.list) { settle(o, p); if (!o.down && s.order == null && dist(p, o) < 24) ringAt(o.x, o.z, 1.3 + Math.sin(t * 3 + o.i) * 0.1, s.col || '#c8632f', 0.5); if (o.wob > 0 && o.p) { o.wob = Math.max(0, o.wob - dt * 2.4); o.p.h.group.rotation.z = Math.sin(o.wob * 18) * 0.16 * o.wob; } } },
      strike(s, st, p) {
        const o = nearestOf(st.list.filter((q) => !q.down && inSwing(p, q, 3.6))); if (!o) return 0;
        o.wob = 1; X.AU.sfx(s.snd || 'hit', { vol: 0.8, rate: s.tune ? s.tune[o.i] : 1 }); X.burst(o.x, 1.5, o.z, [s.col || '#c8632f', '#f3e7cb'], 9, 0.8); if (--o.hp > 0) return 1;
        if (s.order) {
          if (s.order[st.k] !== o.i) { st.k = 0; S.n = 0; for (const q of st.list) if (q.down) { q.down = false; q.hp = 1; this.put(s, q, false); } o.hp = 1; X.note(`<small>아니야!</small>${s.bad || '처음부터 다시 해 보자'}`, 2.4); X.AU.sfx('stone_buzz', { vol: 0.5 }); X.ui('qprog'); return 1; }
          st.k++;
        }
        if (st.one >= 0 && o.i !== st.one) { o.down = true; this.put(s, o, true); X.note(`<small>${s.empty || '여기가 아니다'}</small>${s.cold ? (dist(o, st.list[st.one]) < s.cold ? '아주 가까운 것 같다!' : '여기서는 먼 것 같다') : '다른 곳을 찾아보자'}`, 2.2); add(); return 1; }
        o.down = true; this.put(s, o, true); add(); s.each?.(S.n, o); if (st.one >= 0 || st.list.every((q) => q.down)) done(); return 1;
      },
      prog: (s, st) => (st.one >= 0 ? `${s.name} · 찾아본 곳 ${S.n}` : `${s.name} ${Math.min(S.n, st.list?.length || 0)}/${st.list?.length || 0}`), to: (s, st) => (s.order ? pt(val(s.at) || st.list?.[0]) : nearestOf(st.list?.filter((o) => !o.down) || [])),
    },
    // stand in a circle while the colour spreads; step out and it fades a little
    paint: {
      start(s, st) { st.list = lay(s).map(([x, z], i) => ({ x, z, i, k: i < S.n ? 1 : 0, ok: i < S.n })); st.foe = 0; },
      step(s, st, t, dt, p, alive) {
        for (const o of st.list) {
          settle(o, p); const R = s.r || 2.6, col = s.cols ? s.cols[o.i % s.cols.length] : s.col || '#e3883a';
          if (dist(p, o) < 30) { ringAt(o.x, o.z, R, col, o.ok ? 0.25 : 0.7); if (o.k > 0.02) ringAt(o.x, o.z, R * 0.95 * Math.sqrt(o.k), col, 0.34, true); }
          if (o.ok) continue; const on = alive && dist(p, o) < R;
          if (on) { o.k += dt / (s.secs || 4); if (!o.snd || t - o.snd > 1.1) { o.snd = t; X.AU.sfx(s.snd || 'pencil_scribble', { vol: 0.5 }); } if (s.foe && !o.foe) { o.foe = true; for (const [k, m] of s.foe) for (let i = 0; i < m; i++) spawn(k, o.x + Math.cos(i * 2.4 + 1) * 8, o.z + Math.sin(i * 2.4 + 1) * 6); } }
          else if (o.k > 0) o.k = Math.max(0, o.k - dt * 0.05);
          if (o.k >= 1) { o.k = 1; o.ok = true; X.burst(o.x, 1, o.z, [col, '#f3e7cb'], 26, 1.3); X.AU.jingle('chime', false); add(); s.each?.(S.n, o); if (st.list.every((q) => q.ok)) return done(); }
        }
      },
      prog: (s, st) => { const on = st.list?.find((o) => !o.ok && o.k > 0.02); return `${s.name} ${Math.min(S.n, st.list?.length || 0)}/${st.list?.length || 0}${on ? ` · ${Math.floor(on.k * 100)}%` : ' · 동그라미 안에 서 있자'}`; }, live: true, to: (s, st) => nearestOf(st.list?.filter((o) => !o.ok) || []),
    },
    // marks that show one after another
    trail: {
      start(s, st) { st.list = val(s.pts).map(([x, z]) => sp(x, z)); st.k = Math.min(S.n, st.list.length - 1); st.old = []; this.put(s, st); },
      put(s, st) { const [x, z] = st.list[st.k]; st.o = { x, z }; st.p = prop(s.item, x, z, { scale: s.scale || 1.1 }); },
      step(s, st, t, dt, p, alive) { settle(Object.assign(st.o, { p: st.p }), p); face(st.p.h, st.o.x, st.o.z); st.p.h.group.position.y = st.p.y0 + 0.2 + Math.sin(t * 4) * 0.15; ringAt(st.o.x, st.o.z, 1.2 + Math.sin(t * 4) * 0.12, s.col || '#c8432f'); if (alive && dist(p, st.o) < 2.3) { X.burst(st.o.x, 1.4, st.o.z, [s.col || '#c8432f', '#f3e7cb'], 9, 0.8); X.AU.sfx(s.snd || 'pick', { vol: 0.7, rate: 1 + st.k * 0.04 }); kill(st.p); st.k++; add(); if (st.k >= st.list.length) return done(); this.put(s, st); } },
      prog: (s, st) => `${s.name} ${Math.min(S.n, st.list?.length || 0)}/${st.list?.length || 0}`, to: (s, st) => st.o,
    },
    // through the flags in time
    race: {
      start(s, st) { st.list = val(s.pts).map(([x, z]) => sp(x, z)); st.k = 0; st.left = secsOf(s); st.run = false; S.n = 0; this.put(s, st); },
      put(s, st) { kill(st.p); const [x, z] = st.list[st.k]; st.o = { x, z }; st.p = prop('flagGoal', x, z, { scale: 1.1 }); },
      step(s, st, t, dt, p, alive) { settle(Object.assign(st.o, { p: st.p }), p); ringAt(st.o.x, st.o.z, 2.2 + Math.sin(t * 5) * 0.15, '#c8432f'); if (st.run && alive) { st.left -= dt * (0.5 + 0.5 * X.DF().speed); timer(st.left); if (st.left <= 0) return fail(s, s.late || '늦었다! 첫 깃발부터 다시'); } if (alive && dist(p, st.o) < 2.7) { if (!st.run) { st.run = true; st.left = secsOf(s); X.note(`<small>출발!</small>${Math.ceil(secsOf(s))}초 안에 깃발을 모두 지나자`, 2.2); } X.burst(st.o.x, 1.6, st.o.z, ['#c8432f', '#f3e7cb'], 10, 0.9); X.AU.sfx('catch', { vol: 0.8, rate: 1 + st.k * 0.05 }); st.k++; S.n = st.k; X.ui('qprog'); if (st.k >= st.list.length) return done(); this.put(s, st); } },
      prog: (s, st) => (st.run ? `깃발 ${st.k}/${st.list.length}` : '첫 깃발에 닿으면 시작'), to: (s, st) => st.o, reset(s, st) { restart(); },
    },
    // walk someone home: they follow the path while she stays close
    escort: {
      start(s, st) { st.path = val(s.pts).map(([x, z]) => sp(x, z)); st.k = Math.min(S.n, st.path.length - 1); const [x, z] = st.path[Math.max(0, st.k - 1)]; st.o = { x, z }; st.p = prop(s.who, x, z, { scale: s.scale || 1.1 }); st.k = Math.max(1, st.k); st.foe = 0; st.hop = 0; },
      step(s, st, t, dt, p, alive) {
        const o = st.o, near = dist(p, o) < 7.5; ringAt(o.x, o.z, 1.3, near ? '#6f9a45' : '#c8632f', 0.55); face(st.p.h, o.x, o.z);
        const foes = loose().some((b) => dist(o, b.h.group.position) < 7);
        if (alive && near && !foes) { const [tx, tz] = st.path[st.k], dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz) || 1, v = (s.speed || 4.4) * dt; st.hop += dt * 9; if (d < 0.6) { st.k++; S.n = st.k; X.ui('qprog'); if (s.foe && st.foe < s.foe.length && st.k >= s.foe[st.foe][0]) { const [, kind, m] = s.foe[st.foe++]; for (let i = 0; i < m; i++) spawn(kind, o.x + Math.cos(i * 2.2) * 8, o.z + Math.sin(i * 2.2) * 6); X.note('<small>조심해!</small>길을 막는 녀석들이 있다', 2.2); } if (st.k >= st.path.length) return done(); } else { o.x += dx / d * v; o.z += dz / d * v; moveTo(st.p, o.x, o.z); st.p.h.pivot.scale.x = dx >= 0 ? 1 : -1; } }
        st.p.h.group.position.y = st.p.y0 + Math.abs(Math.sin(st.hop)) * 0.22;
        if (!near && (st.call = (st.call || 0) - dt) <= 0) { st.call = 7; if (alive && dist(p, o) > 11) X.note(`<small>${s.name}</small>${s.wait || '같이 가! 너무 빨라!'}`, 2.2); }
      },
      prog: (s, st) => `${s.name} 데려가기 · ${Math.round((st.k - 1) / Math.max(1, (st.path?.length || 2) - 1) * 100)}%`, to: (s, st) => st.o,
    },
    // carry something to its place; a blow knocks it out of her hands
    carry: {
      start(s, st) { const [x, z] = sp(...val(s.from)); st.o = { x, z }; st.p = prop(s.item, x, z, { scale: s.scale || 1.2 }); st.has = false; st.hits = X.G.taken; st.t = 6; if (S.n) { st.has = true; } },
      step(s, st, t, dt, p, alive) {
        const g = pt(val(s.dest));
        if (!st.has) { ringAt(st.o.x, st.o.z, 1.3 + Math.sin(t * 4) * 0.1, '#e0a93a'); face(st.p.h, st.o.x, st.o.z); if (alive && dist(p, st.o) < 2.1) { st.has = true; S.n = 1; st.hits = X.G.taken; X.AU.sfx('pick', { vol: 0.8 }); X.ui('qprog'); X.note(`<small>${s.name}</small>${s.go || '떨어뜨리지 않게 조심히 옮기자'}`, 2.8); } return; }
        moveTo(st.p, p.x, p.z + 0.1); st.p.h.group.position.y = st.p.y0 + 3.9 + Math.sin(t * 7) * 0.05; face(st.p.h, p.x, p.z); ringAt(g.x, g.z, 2.4 + Math.sin(t * 3) * 0.15, '#c8632f');
        if (X.G.taken > st.hits) { st.hits = X.G.taken; st.has = false; S.n = 0; const q = sp(p.x + 1.5, p.z + 1); st.o = { x: q[0], z: q[1] }; moveTo(st.p, ...q); st.p.h.group.position.y = st.p.y0; X.note(`<small>앗!</small>${s.name}, 떨어뜨렸다! 다시 줍자`, 2.6); X.ui('qprog'); return; }
        if (alive && s.foe && (st.t -= dt) <= 0) { st.t = s.every || 9; if (loose().length < 3) for (let i = 0; i < s.foe[1]; i++) { const a = Math.random() * 6.283; spawn(s.foe[0], p.x + Math.cos(a) * 11, p.z + Math.sin(a) * 9, 0.7); } }
        if (alive && dist(p, g) < (s.r || 3.4)) done();
      },
      prog: (s, st) => (st.has ? s.toName || '목적지로 가져가기' : `${s.name} 집어 들기`), to: (s, st) => (st.has ? pt(val(s.dest)) : st.o),
      reset(s, st) { if (st.has) { st.has = false; S.n = 0; const [x, z] = sp(...val(s.from)); st.o = { x, z }; moveTo(st.p, x, z); st.p.h.group.position.y = st.p.y0; } },
    },
    // slip past the watchers' cones
    stealth: {
      start(s, st) { st.eyes = val(s.eyes).map(([x, z, a, w, R]) => { const [ex, ez] = sp(x, z); return { x: ex, z: ez, a, w, R: R || 8, p: prop(s.item || 'eyeball', ex, ez, { scale: s.scale || 1.1 }) }; }); st.s = sp(...val(s.start)); st.g = pt(sp(...val(s.goal))); if (!st.fans) st.fans = st.eyes.map((e) => { const m = X.decal(new THREE.CircleGeometry(e.R, 20, -0.42, 0.84), '#d8452a', 0.2); m.rotation.order = 'YXZ'; return m; }); st.w = 1.5; },
      step(s, st, t, dt, p, alive) {
        ringAt(st.g.x, st.g.z, 2.2 + Math.sin(t * 3) * 0.15, '#6f9a45'); st.w = Math.max(0, st.w - dt);
        st.eyes.forEach((e, i) => {
          const a = e.a + Math.sin(t * e.w + i * 1.7) * 1.25, m = st.fans[i]; m.visible = dist(p, e) < 30; m.position.set(e.x, 0.055, e.z); m.rotation.y = -a; m.rotation.x = -Math.PI / 2; m.material.opacity = 0.18 + 0.05 * Math.sin(t * 5); face(e.p.h, e.x, e.z);
          if (!alive || st.w > 0) return; const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz); let q = Math.atan2(dz, dx) - a; q = Math.atan2(Math.sin(q), Math.cos(q));
          if (d < e.R && d > 0.4 && Math.abs(q) < 0.42) { st.w = 2; X.AU.sfx('stone_buzz', { vol: 0.8 }); X.note(`<small>들켰다!</small>${s.seen || '처음 자리로 되돌아왔다'}`, 2.4); X.burst(p.x, 2, p.z, ['#f6f1e4', '#d8452a'], 14, 1); jump(...st.s); }
        });
        if (alive && dist(p, st.g) < 2.8) done();
      },
      end(s, st) { for (const m of st.fans || []) { X.H.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } },
      prog: (s) => s.hint || '붉은 눈빛에 닿지 않게 지나가기', to: (s, st) => st.g,
    },
    // catch someone quick: they dart from place to place
    chase: {
      start(s, st) { st.list = val(s.pts).map(([x, z]) => sp(x, z)); st.k = S.n % st.list.length; const [x, z] = st.list[st.k]; st.o = { x, z }; st.p = prop(s.who, x, z, { scale: s.scale || 1.1 }); st.wait = 1; st.run = false; st.hop = 0; },
      step(s, st, t, dt, p, alive) {
        const o = st.o, d = dist(p, o); face(st.p.h, o.x, o.z); ringAt(o.x, o.z, 1.2, st.run ? '#c8632f' : '#6f9a45', 0.55);
        if (st.run) { const [tx, tz] = st.list[st.k], dx = tx - o.x, dz = tz - o.z, q = Math.hypot(dx, dz) || 1, v = (s.speed || 6.6) * dt; st.hop += dt * 12; if (q < 0.5) { st.run = false; st.tired = s.tired || 1.5; } else { moveTo(st.p, o.x += dx / q * v, o.z += dz / q * v); st.p.h.pivot.scale.x = dx >= 0 ? 1 : -1; } }
        else { if (st.tired > 0) st.tired -= dt; else if (alive && d < 6) { st.k = (st.k + 1) % st.list.length; st.run = true; X.sfxAt(s.snd || 'swallow_chirp', o, { vol: 0.7 }); } }
        st.p.h.group.position.y = st.p.y0 + (s.fly ? 1.6 + Math.sin(t * 5) * 0.3 : Math.abs(Math.sin(st.hop)) * 0.25);
        if (alive && d < 2.1 && st.wait <= 0) { add(); st.wait = 1.6; X.burst(o.x, 2, o.z, [s.col || '#c8432f', '#f3e7cb'], 14, 1); X.AU.sfx('catch', { vol: 0.9 }); if (S.n >= s.need) return done(); X.note(`<small>${s.name}</small>${s.lines?.[S.n - 1] || '요리조리 또 빠져나갔다!'}`, 2.4); st.k = (st.k + 1) % st.list.length; st.run = true; } st.wait -= dt;
      },
      prog: (s) => `${s.name} 따라잡기 ${S.n}/${s.need}`, to: (s, st) => st.o,
    },
    // fruit and such from her bag
    give: { prog: (s) => Object.entries(s.need).map(([k, n]) => `${X.NAME[k]} ${Math.min(X.G.bag[k], n)}/${n}`).join(' · '), to: (s) => { const G = X.G, k = Object.keys(s.need).find((q) => G.bag[q] < s.need[q]); return k ? X.fruitTo(k) : whoAt(s.npc); } },
    boss: {
      start(s, st) { S.boss = BOSS[s.boss]; S.boss.start(s, false); }, step(s, st, t, dt, p, alive) { S.boss.step(t, dt, p, alive); }, strike(s, st, p) { return S.boss.strike?.(p) || 0; },
      prog: (s) => S.boss?.prog() || '', live: true, to: () => S.boss?.at() || null, reset(s) { S.boss.start(s, true); }, end() { S.boss?.end(); S.boss = null; },
    },
    // the last page: the end sheet once, then the orchard is hers to roam
    end: { step(s, st, t, dt, p, alive) { if (!S.over && alive && (st.w = (st.w || 0) + dt) > 1.4) { S.over = true; X.win(); } }, prog: () => '마음껏 돌아다녀요', to: () => null },
    // wait on the old errands, or on the coloured papers of the ten tales
    legacy: { step(s) { if (X.questAt(s.next)) done(true); }, prog: () => X.QUEST[X.G.quest].prog(), to: () => X.QUEST[X.G.quest].to?.() },
    papers: { step(s, st, t, dt, p, alive) { if (alive && papers().length >= s.need && !pending()) done(); }, prog: (s) => `색종이 ${Math.min(papers().length, s.need)}/${s.need} · ${nextTale()?.name || ''}`, live: true, to: () => nextTale()?.to?.() },
  };
  const pt = (q) => (q ? (Array.isArray(q) ? { x: q[0], z: q[1] } : q) : null);
  const timerEl = document.createElement('div'); timerEl.className = 'stimer'; let timeT = 0;
  const timer = (s) => { timerEl.textContent = `⏳ ${Math.max(0, Math.ceil(s))}`; timerEl.classList.add('on'); timerEl.classList.toggle('hurry', s < 6); timeT = 0.4; };
  const jump = (x, z) => { const q = sp(x, z); window.__papercraft.place(q[0], q[1]); X.stream(true); };
  const flash = () => { X.curtain?.classList.add('on'); X.AU.sfx('paper_tear', { vol: 0.8 }); setTimeout(() => X.curtain?.classList.remove('on'), 420); };
  function restart() { const s = cur(); KIND[s.k].end?.(s, S.st); clear(); S.n = 0; S.st = {}; KIND[s.k].start?.(s, S.st); X.ui(); }
  function fail(s, msg) { S.tries++; X.note(`<small>다시 한번</small>${msg}`, 3); X.AU.sfx('stone_buzz', { vol: 0.5 }); restart(); }
  function clear() { for (const q of [...props]) if (!q.keep) kill(q); recall(); }

  // ---- the ten coloured papers: one for each tale of the far lands -----------------------------------------------------------
  const papers = () => X.TALES.filter((t) => t.done());
  const pending = () => at('C8') && papers().some((t) => !S.seen.includes(t.id));
  const nextTale = () => { const open = X.TALES.filter((t) => !t.done()); const live = open.filter((t) => t.live()); return (live.length ? nearestTale(live) : nearestTale(open.filter((t) => t.can()))) || open[0]; };
  const nearestTale = (l) => { const p = X.hero(); let b = null, d = 1e9; for (const t of l) { const q = t.to?.(); const r = q ? Math.hypot(q.x - p.x, q.z - p.z) : 500; if (r < d) { d = r; b = t; } } return b; };

  // ---- words --------------------------------------------------------------------------------------------------------------------
  const G2 = { id: 'galpi', who: '갈피', x: 0, z: 0, r: 0, rig: true, can: () => false };     // the swallow, as someone who speaks
  function lines(s) { return val(s.say) || []; }
  function say(s, who = G2) {
    let ls = lines(s); const o = { lines: ls, then: () => done() };
    if (s.quiz) return quiz(s, 0, who, ls);
    if (s.pick) { o.choices = s.pick; o.sel = 0; o.then = null; o.pick = (i) => { s.picked?.(i); done(); }; }
    X.talkWith(who, o);
  }
  // questions one after another; a wrong answer asks it again
  function quiz(s, k, who, head = []) {
    const [q, as, right, no] = s.quiz[k];
    X.talkWith(who, { lines: [...head, q], choices: as, sel: 0, then: null, pick: (i) => {
      if (i !== right) { X.AU.sfx('stone_buzz', { vol: 0.5 }); quiz(s, k, who, [no || '음… 그건 아닌 것 같아. 다시 생각해 봐.']); return; }
      X.AU.jingle('chime', false); if (k + 1 < s.quiz.length) quiz(s, k + 1, who); else X.talkWith(who, { lines: s.end || ['정답이야!'], then: () => done() });
    } });
  }
  const whoAt = (id) => { const o = npcs.find((q) => q.id === id); return o ? { x: o.x, z: o.z } : null; };
  const wants = (o) => { const s = cur(); return !!o && S.ready && (s.k === 'talk' || s.k === 'give') && s.npc === o.id; };
  // what someone says while the long story has its own business with them (null: their old lines)
  function talkOf(who) {
    if (!S.ready) return null; const s = cur();
    if (wants(who)) {
      if (s.k === 'give') { const G = X.G, ok = Object.entries(s.need).every(([k, n]) => G.bag[k] >= n); return ok ? { lines: lines(s), then: () => { for (const [k, n] of Object.entries(s.need)) G.bag[k] -= n; done(); } } : { lines: [`${s.ask || '아직 모자라는구나.'} <small>${KIND.give.prog(s)}</small>`] }; }
      if (s.quiz || s.pick) { say(s, who); return 'said'; }
      return { lines: lines(s), then: () => done() };
    }
    if (who.idle) return { lines: val(who.idle) };
    if (s.k !== 'legacy' && (who.id === 'granny' || who.id === 'fisher')) return { lines: CH.chat(who.id) };
    return null;
  }

  // ---- the line of the story --------------------------------------------------------------------------------------------------
  function done(quiet = false) {
    const s = cur(), st = S.st; KIND[s.k].end?.(s, st); clear(); s.then?.();
    if (!quiet && s.k !== 'talk' && s.k !== 'give') { X.AU.jingle('quest'); }
    if (S.i + 1 < SEQ.length) enter(S.i + 1); X.save.now();
  }
  function enter(i, n = 0, announce = true) {
    if (S.boss) { S.boss.end(); S.boss = null; }
    S.tries = 0;
    const was = SEQ[S.i], s = SEQ[i]; S.i = i; S.n = n; S.st = {}; S.ready = true;
    S.tough = 1 + Math.max(0, (s.act || 1) - 1) * 0.35;
    { const far = 'HIJKL'.includes(s.ch); if (s.place || far !== inWhite()) { if (announce) flash(); jump(...(s.place || (far ? WHITE.at : [6, 0]))); } }
    syncCast(); syncPatches(); KIND[s.k].start?.(s, S.st); X.ui('qtitle');
    if (!announce) return;
    const nc = s.ch && s.ch !== was?.ch;
    if (nc) chapterCard(s);
    if (s.k !== 'legacy') setTimeout(() => { if (cur() === s && s.k !== 'end' && !X.G.talk && (s.k !== 'talk' || s.npc || s.at)) X.note(`<small>${s.k === 'boss' ? '대장전' : '할 일'}</small>${val(s.t)}`, 3); }, nc ? 3600 : 500);
  }
  const cardEl = document.createElement('div'); cardEl.className = 'chcard'; let cardT = 0;
  function chapterCard(s) { const c = CH.names[s.ch]; if (!c) return; cardEl.innerHTML = `<small>${CH.acts[s.act]}</small><b>${c}</b>`; cardEl.classList.add('on'); cardT = 3.4; X.AU.sfx('page', { vol: 0.8 }); }
  document.body.append(cardEl, timerEl);

  // the cast: people who stand on the page only for part of the story
  const onStage = new Map();
  function syncCast() {
    const want = new Set();
    for (const c of CAST) if (S.i >= IDX[c.from] && S.i <= IDX[c.to]) want.add(c);
    for (const [c, o] of onStage) if (!want.has(c)) { const i = npcs.indexOf(o); if (i >= 0) npcs.splice(i, 1); o.p.keep = false; kill(o.p); onStage.delete(c); }
    for (const c of want) if (!onStage.has(c)) {
      const [x, z] = c.fix ? c.at : sp(...c.at), p = prop(c.piece, x, z, { scale: c.scale || 1.1 }); p.keep = true;
      const o = { id: c.id, p, h: p.h, x, z, r: c.r || 4.6, rig: true, face: -1, flipS: -1, bob: Math.random() * 6, y0: p.h.group.position.y + (c.y || 0), get who() { return val(c.who); }, idle: c.idle, turns: !['bed', 'table', 'garland', 'lampOn', 'mirror', 'octoCalm'].includes(c.piece), can: () => !!c.idle, pitch: c.pitch }; o.sagaBody = p.h.group; onStage.set(c, o); npcs.push(o);
    }
  }
  // the blank patches: white torn paper laid over the page, more of them as the story goes, gone when it is drawn again
  const patchMeshes = new Map(); let patchTex = null, patchSnow = null;
  function softTex() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = P2.rng(9); for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = r() * 70, R1 = 26 + r() * 30; g.fillStyle = '#fbfcff'; g.beginPath(); g.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, R1, R1 * 0.8, a, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  function patchMaterial(snow) {
    if (snow) return patchSnow ??= new THREE.MeshLambertMaterial({ map: softTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    if (patchTex) return patchTex;
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), r = P2.rng(77), pts = [];
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, q = 200 * (1 + 0.13 * Math.sin(a * 3) + 0.08 * Math.sin(a * 7 + 1)) + (r() - 0.5) * 16; pts.push([256 + Math.cos(a) * q, 256 + Math.sin(a) * q]); }
    const path = (k) => { g.beginPath(); pts.forEach(([x, y], i) => { const X0 = 256 + (x - 256) * k, Y0 = 256 + (y - 256) * k; if (i) g.lineTo(X0, Y0); else g.moveTo(X0, Y0); }); g.closePath(); };
    path(1.06); g.fillStyle = 'rgba(250,246,234,0.55)'; g.fill(); path(1); g.fillStyle = '#f7f3e8'; g.fill(); g.save(); g.clip(); g.strokeStyle = 'rgba(140,165,185,0.35)'; g.lineWidth = 2; for (let k = 40; k < 512; k += 44) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 512); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); } g.restore();
    path(0.94); g.setLineDash([16, 12]); g.strokeStyle = 'rgba(100,95,92,0.6)'; g.lineWidth = 3.5; g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return patchTex = new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  function syncPatches() {
    PATCHES.forEach((q, i) => {
      const [x, z, r, a, b, snow] = q, on = S.i >= IDX[a] && S.i < (IDX[b] ?? 1e9); let m = patchMeshes.get(i);
      if (on && !m) { m = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), patchMaterial(snow)); m.rotation.set(-Math.PI / 2, 0, i * 1.3); m.position.set(x, 0.045 + (i % 7) * 0.0012, z); m.scale.set(r, r * 0.86, 1); m.renderOrder = 2; m.receiveShadow = true; H.scene.add(m); patchMeshes.set(i, m); }
      if (m) m.visible = on;
    });
  }

  // ---- Galpi at her shoulder ------------------------------------------------------------------------------------------------------
  let gal = null; const GV = { x: 0, y: 3.6, z: 0, flip: 1, t: 0, look: 0 };
  function galpiStep(t, dt, p) {
    const on = at('C7') && !cur().alone;
    if (!on) { if (gal) gal.h.group.visible = false; return; }
    if (!gal) { gal = prop('galpi', p.x - 2, p.z, { scale: 0.62 }); gal.keep = true; G2.sagaBody = gal.h.group; GV.x = p.x - 2; GV.z = p.z; }
    gal.h.group.visible = true;
    const to = target(), talking = X.G.talk; let ax = -1.7, az = 0.5, ay = 3.9; if (talking) { const w = X.partner(), own = !w || w === G2; ax = own ? -2.5 : (p.x >= w.x ? 2.4 : -2.4); az = own ? 0.4 : -0.6; ay = own ? 2.3 : 3.0; } GV.look += dt; const lead = GV.look % 9 > 6 && to && !talking;
    if (lead) { const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz) || 1; if (d > 8) { ax = dx / d * 4.6; az = dz / d * 4.6; } }
    if (Math.hypot(p.x - GV.x, p.z - GV.z) > 26) { GV.x = p.x; GV.z = p.z; }
    const k = 1 - Math.exp(-dt * 3.2), ox = GV.x; GV.x += (p.x + ax - GV.x) * k; GV.z += (p.z + az - GV.z) * k; GV.y += (ay + Math.sin(t * 2.2) * 0.25 - GV.y) * k;
    const vx = (GV.x - ox) / Math.max(dt, 1e-3), want = Math.abs(vx) > 0.6 ? Math.sign(vx) : Math.sign(p.x - GV.x) || 1; GV.flip += (want - GV.flip) * (1 - Math.exp(-dt * 9));
    const g = gal.h.group; g.position.set(GV.x, GV.y, GV.z); gal.h.pivot.scale.set(Math.abs(GV.flip) < 0.3 ? 0.3 * Math.sign(want) : GV.flip, 1 + Math.sin(t * 13) * 0.14, 1); face(gal.h, GV.x, GV.z); G2.x = GV.x; G2.z = GV.z;
  }

  // the cast stand as cards that face the page, nod while they speak; the granny lies in her bed while she sleeps
  function castStep(t, dt, p) {
    for (const o of onStage.values()) {
      const g = o.h.group, talking = X.G.talk && dist(p, o) < 9 && X.G.talk.lines?.length && wantsOr(o), want = p.x >= o.x ? 1 : -1; if (Math.hypot(o.x - p.x, o.z - p.z) > 60) continue;
      face(o.h, o.x, o.z); g.rotation.z = Math.sin(t * (talking ? 8 : 1.6) + o.bob) * (talking ? 0.035 : 0.015); g.position.y = o.y0 + (talking ? Math.abs(Math.sin(t * 8)) * 0.1 : 0);
      if (o.turns) { o.flipS += (want - o.flipS) * (1 - Math.exp(-dt * 10)); o.h.pivot.scale.x = Math.abs(o.flipS) < 0.3 ? 0.3 * want : o.flipS; }
    }
    const gr = X.granny?.(); if (gr) gr.h.group.visible = !(at('B12') && !at('M12'));
  }
  const wantsOr = (o) => wants(o) || !!o.idle;

  // ---- the light of the chapter ---------------------------------------------------------------------------------------------------
  let bg0 = null; const BG = new THREE.Color('#f3efe4');
  function moodStep(dt, cave) {
    if (cave > 0) { S.mood.was = -1; return; }
    const m = S.mood, s = cur(), w = inWhite() ? 'white' : val(s.mood) || 'pale', want = w === 'pale' ? CH.pale(S.i) : 1;
    if (m.name !== w && m.k > 0.001 && !m.cut) m.k = Math.max(0, m.k - dt * 1.1);
    else { m.name = w; m.cut = false; m.k += Math.sign(want - m.k) * Math.min(Math.abs(want - m.k), dt * 0.7); }
    const key = m.name + m.k.toFixed(3); if (key === m.was) return; m.was = key;
    H.mixMood('day', m.name, m.k);
    if (H.scene.background?.isColor) { bg0 ??= H.scene.background.clone(); H.scene.background.copy(bg0).lerp(BG, m.name === 'white' ? m.k : 0); }
  }
  const inWhite = (p = X.hero()) => inWhiteBox(p.x, p.z);
  const cutMood = () => { S.mood.k = 1; S.mood.name = inWhite() ? 'white' : S.mood.name === 'white' ? 'pale' : S.mood.name; S.mood.was = -1; if (!inWhite() && S.mood.name === 'pale') S.mood.k = CH.pale(S.i); };

  // beyond the blank page there is only more blank page: a white sheet laid over the pages next door while she is there
  let sheet = null;
  function laySheet() {
    const sh = new THREE.Shape([[40, -230], [330, -230], [330, 120], [40, 120]].map(([x, z]) => new THREE.Vector2(x, -z))), hole = new THREE.Path([[143.5, -49.2], [143.5, 32.4], [251, 32.4], [251, -49.2]].map(([x, z]) => new THREE.Vector2(x, -z)));
    sh.holes.push(hole); sheet = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshLambertMaterial({ color: '#efeade' })); sheet.rotation.x = -Math.PI / 2; sheet.position.y = 0.03; sheet.visible = false; H.scene.add(sheet);
  }
  // the last chapter's snow: flakes round her, drifting down
  let flakes = null; const FL = [], _m = new THREE.Matrix4(), _e = new THREE.Euler(), _qq = new THREE.Quaternion(), _v = new THREE.Vector3(), _s1 = new THREE.Vector3();
  function snowStep(t, dt, p) {
    const on = cur().ch === 'N'; if (!on) { if (flakes) flakes.visible = false; return; }
    if (!flakes) { const N = 110; flakes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.12, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), N); flakes.frustumCulled = false; for (let i = 0; i < N; i++) FL.push({ x: Math.random() * 44 - 22, y: Math.random() * 16, z: Math.random() * 36 - 22, v: 0.9 + Math.random(), a: Math.random() * 6, s: 0.6 + Math.random() * 0.9 }); H.scene.add(flakes); }
    flakes.visible = true;
    FL.forEach((f, i) => { f.y -= f.v * dt; if (f.y < 0.05) { f.y = 15 + Math.random(); } const x = p.x + ((f.x + Math.sin(t * 0.7 + f.a) * 0.8 - p.x) % 44 + 66) % 44 - 22, z = p.z + ((f.z - p.z) % 36 + 58) % 36 - 22; _m.compose(_v.set(x, f.y, z), _qq.setFromEuler(_e.set(t * f.v + f.a, f.a, t * 0.8)), _s1.setScalar(f.s)); flakes.setMatrixAt(i, _m); });
    flakes.instanceMatrix.needsUpdate = true;
  }

  // while one of the story's scenes is being played, the wild beasts nearby fold themselves into the page (and come back after)
  let shyT = 0, staged = false;
  function onStageNow(p) {
    const s = cur(), st = S.st, by = (q, r) => !!q && dist(p, q) < r;
    if ((s.ch === 'N' || s.k === 'end') && dist(p, { x: 2, z: -9 }) < 30) return true;   // no wolves at the feast
    switch (s.k) {
      case 'defend': return by(st.o, 16);
      case 'hunt': return by(pt(val(s.at)), (s.r || 6) + 13);
      case 'boss': return true;
      case 'paint': return !!st.list?.some((o) => !o.ok && by(o, 9));
      case 'race': return !!st.run;
      case 'stealth': return !!st.eyes?.some((e) => by(e, 14));
      case 'escort': return by(st.o, 10);
      case 'carry': return !!st.has;
      case 'chase': return by(st.o, 14);
      case 'smash': case 'gather': return !!st.list?.some((o) => !o.down && !o.got && by(o, 9));
      case 'talk': case 'give': return !!s.npc && by(KIND.talk.to(s), 9);
      default: return false;
    }
  }
  function shyStep(dt, p, alive) {
    if ((shyT -= dt) > 0) return; shyT = 0.25; const on = staged = alive && onStageNow(p);
    for (const b of beasts) {
      if (b.lurk && on && !b.dead && !b.dormant && dist(p, b.h.group.position) < 17) { X.hideAgain(b); continue; }
      if (b.saga || b.lurk || b.dead || ['chief', 'bear', 'spiderking'].includes(b.kind)) { if (b.away && b.dead) b.away = false; continue; }
      const q = b.h.group.position;
      if (on && !b.dormant && dist(p, q) < 17) { b.away = b.dormant = true; b.alert = false; b.wind = -1; b.flee = 0; H.fold(b.h, false, 0); }
      else if (b.away && !(on && dist(p, q) < 22) && dist(p, { x: b.home[0], z: b.home[1] }) > 7) { b.away = b.dormant = false; b.cool = 1; q.x = b.home[0]; q.z = b.home[1]; H.fold(b.h, true, 0); }
    }
  }

  // ---- each frame -------------------------------------------------------------------------------------------------------------------
  let uiT = 0;
  function step(t, dt, p, alive, cave) {
    for (const r of rings) { if (!r.used && r.m.visible) r.m.visible = false; r.used = false; }
    if (cardT > 0 && (cardT -= dt) <= 0) cardEl.classList.remove('on');
    if (timeT > 0 && (timeT -= dt) <= 0) timerEl.classList.remove('on');
    if (!S.ready || X.G.mode === 'title') return;
    for (const b of beasts) if (b.saga) b.h.group.visible = !!b.out;      // the pool lies hidden until an errand calls it
    snowStep(t, dt, p); shyStep(dt, p, alive);
    const w = inWhite(p); if (sheet) sheet.visible = w; if (w !== S.w) { S.w = w; document.body.toggleAttribute('data-white', w); if (S.w !== undefined) cutMood(); }
    // whatever carried her off, the story's chapter says which side of the book she is on
    if (alive && !(cave > 0)) { const far = 'HIJKL'.includes(cur().ch); if (far !== w && (S.lost = (S.lost || 0) + dt) > 0.5) { S.lost = 0; jump(...(far ? WHITE.at : [6, 0])); return; } if (far === w) S.lost = 0; }
    moodStep(dt, cave); galpiStep(t, dt, p); castStep(t, dt, p); BOSS.fx?.(t, dt, p, alive);
    // a new coloured paper: Galpi reads its back
    if (alive && pending() && !X.G.talk && X.G.atk < 0 && (S.wait += dt) > 3.2 && noFight()) { S.wait = 0; const tl = papers().find((q) => !S.seen.includes(q.id)); X.talkWith(G2, { lines: CH.paper(tl, S.seen.length + 1), then: () => { S.seen.push(tl.id); X.ui('qprog'); X.AU.jingle('win'); X.burst(p.x, 3, p.z, [tl.col, '#f3e7cb'], 30, 1.3); X.note(`<small>색종이 ${S.seen.length}/10</small>${tl.colName} 색종이 · 뒷면의 글자 ‘${tl.char}’`, 4.4); X.save.now(); } }); return; }
    const s = cur(), i = S.i; KIND[s.k].step?.(s, S.st, t, dt, p, alive);
    if (S.i === i && KIND[s.k].live && (uiT -= dt) <= 0) { uiT = 0.3; X.ui(); }
  }
  const noFight = () => !X.legendBattle() && !S.boss?.on?.() && !loose().length;
  const target = () => { const s = cur(); return S.ready ? KIND[s.k].to?.(s, S.st) : null; };
  const revived = () => { const s = cur(); recallHome(); KIND[s.k].reset?.(s, S.st); };
  const recallHome = () => { for (const b of loose()) { b.hp = Math.ceil(X.beastMax(b) * S.tough); } };

  // ---- what the rest of the game asks ----------------------------------------------------------------------------------------------
  function bind(x) {
    X = x; BOSS = bosses({ X, S, H, THREE, K, P2, prop, kill, moveTo, ringAt, inSwing, spawn, loose, sp, dist, face, done, jump, circle, walk, props });
    const d = story({ X, S, WHITE, sp, circle, jump, done, at });
    ({ CAST, PATCHES, CH } = d); X.biniLine = (c) => CH.bini[c - 1]; SEQ = d.steps; SEQ.forEach((s, i) => { IDX[s.id] = i; });
    S.i = 0; S.st = {}; S.ready = true; laySheet();
  }
  const ledger = () => { const s = cur(); return s.k === 'legacy' ? { tag: `${CH.acts[s.act].slice(0, 3)}`, title: X.QUEST[X.G.quest].title, prog: X.QUEST[X.G.quest].prog() } : { tag: CH.acts[s.act].slice(0, 3), title: val(s.t), prog: KIND[s.k]?.prog?.(s, S.st) || '' }; };
  function load(d) {
    recall(); clear(); S.boss?.end?.(); S.boss = null; const q = d.saga || null; S.seen = Array.isArray(q?.seen) ? X.TALES.map((t) => t.id).filter((id) => q.seen.includes(id)) : []; S.name = ['봄이', '별이', '하루', '빈이'].includes(q?.name) ? q.name : null; S.over = !!q?.over;
    let i = q && IDX[q.id] != null ? IDX[q.id] : -1;
    if (i < 0) { i = SEQ.findIndex((s) => s.k === 'legacy' && !X.questAt(s.next)); if (i < 0) i = IDX.B1; }   // a save from before the long story
    const s = SEQ[i], keep = ['gather', 'smash', 'paint', 'trail', 'escort', 'hunt', 'chase'].includes(s.k) && !s.secs && !s.order && s.one == null;
    enter(i, keep ? Math.max(0, Math.min(40, q?.n | 0)) : 0, false); S.mood.was = -1; cutMood();
  }
  const snapshot = () => ({ id: cur().id, n: S.n, seen: [...S.seen], name: S.name || '', over: !!S.over });
  const battle = () => S.ready && !!S.boss?.on?.();
  const strike = (p) => { const s = cur(); return S.ready ? KIND[s.k].strike?.(s, S.st, p) || 0 : 0; };
  // in the middle of a fight or a job for the staff, Space swings it: no chatting with those who stand by
  const hot = () => { if (!S.ready) return false; const s = cur(), p = X.hero(), st = S.st; return battle() || (s.k === 'defend' && st.go) || (s.k === 'smash' && st.list?.some((o) => !o.down && inSwing(p, o, 3.6))) || (s.k === 'hunt' && loose().some((b) => dist(p, b.h.group.position) < 9)); };
  const leads = () => S.ready && !['legacy', 'papers', 'end'].includes(cur().k);
  // where she wakes: by the errand's own place when it has one
  const wakes = () => { const s = cur(), p = X.hero(); if (!S.ready) return null; const at0 = inWhite(p) ? s.wake || WHITE.at : s.wake && dist(p, s.wake) < 60 ? s.wake : null; return at0 && [...sp(...at0), at('C7') ? '갈피' : '할머니']; };
  const progress = () => ({ i: S.i, of: SEQ.length, id: cur().id, ch: cur().ch, act: cur().act });
  // where she is in the book, for the rest menu: the act, the chapter, how many chapters are behind her
  const chapterOf = () => { const s = cur(), l = [...new Set(SEQ.map((q) => q.ch))].filter((c) => c !== 'O'), k = l.indexOf(s.ch); return `${CH.acts[s.act]}<br>${k < 0 ? CH.names[s.ch] : `${k + 1}장 ‘${CH.names[s.ch]}’`} · 이야기 ${Math.round(S.i / (SEQ.length - 1) * 100)}%`; };
  return { hot, staged: () => staged, leads, buildWorld, bind, step, strike, load, snapshot, talkOf, wants, target, ledger, revived, battle, inWhite, wakes, progress, chapterOf, papers, papersNow: () => papers(), S, enter, get SEQ() { return SEQ; }, get IDX() { return IDX; }, get CH() { return CH; }, KIND, cur, done, at, props, jump, get BOSS() { return BOSS; }, titleOf: (id) => { const s = SEQ[IDX[id]]; return s && s.k !== 'legacy' ? val(s.t) : null; }, whoVoice: (w) => CH.voice?.[w] };
}
