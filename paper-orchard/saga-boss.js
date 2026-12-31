// Paper Orchard's long story: the six who stand in the way. None of them is wicked, and each asks for its own trick:
// the paper-worm queen (soft only behind, or when she is out of breath), the ink octopus (its arms, once they have
// slammed; then its head), the rusty scissors (run into the stumps), the eraser golem (no blow hurts it: it wears itself
// down on the rough stones), the mirror double (led under the paint), and Bini (who is not to be beaten but coloured in).
export function bosses({ X, S, H, THREE, K, prop, kill, moveTo, ringAt, inSwing, spawn, loose, sp, dist, face, done, walk }) {
  const hurt = (n = 1) => X.hurtHero({ B: { dmg: n } }), blow = () => 1 + (X.G.power - 1) * 0.5 + (X.spinning() ? 0.5 : 0) + (X.G.counter > X.G.t ? 0.5 : 0), maxHp = (n) => Math.ceil(n * X.DF().beastHp);
  const go = (x, z) => ({ x, z }), bar = (hp, max, n = 8) => '■'.repeat(Math.max(0, Math.ceil(hp / max * n))) + '□'.repeat(n - Math.max(0, Math.ceil(hp / max * n)));
  // a rig: several poses of one card on one body
  function rig(names, ppu = 34) {
    const root = new THREE.Group(), body = new THREE.Group(), cards = {}; root.add(body);
    names.forEach((n, i) => { const m = X.mk(K[n](), 1300 + n.length * 7 + i, ppu); m.visible = false; body.add(m); cards[n] = m; });
    H.scene.add(root); root.visible = false;
    return { root, body, cards, show(n) { for (const k in cards) cards[k].visible = k === n; } };
  }
  const line = (() => { const g = new THREE.PlaneGeometry(1, 1); return (col, a) => { const m = X.decal(g, col, a); m.rotation.order = 'YXZ'; return m; }; })();
  const lay = (m, x, z, a, L, W) => { m.visible = true; m.position.set(x + Math.cos(a) * L / 2, 0.055, z + Math.sin(a) * L / 2); m.rotation.set(-Math.PI / 2, -a, 0); m.scale.set(L, W, 1); };
  const toCam = (r, x, z) => { const c = H.camera.position; r.root.rotation.y = Math.atan2(c.x - x, c.z - z); };
  const intro = (at, y, dist0, camY, body, hold = 2.2) => X.closeShot('boss', X.bossShot(at, y, dist0, camY, body), hold);

  // things that fall from above: a shadow first, then the hit
  const falls = [], fallMesh = {};
  function drop(x, z, piece, { T = 1.1, r = 1.7, col = '#5a5048', scale = 1.2, dmg = 1, snd = 'ink_splat' } = {}) {
    fallMesh[piece] ??= []; let m = fallMesh[piece].find((q) => !q.visible); if (!m) { m = X.mk(K[piece](), 1500 + piece.length, 40); H.scene.add(m); fallMesh[piece].push(m); } m.visible = true; m.scale.setScalar(scale);
    falls.push({ x, z, t: 0, T, r, m, col, dmg, snd });
  }
  function fx(t, dt, p, alive) {
    for (let i = falls.length - 1; i >= 0; i--) {
      const f = falls[i]; f.t += dt; const u = Math.min(1, f.t / f.T); ringAt(f.x, f.z, f.r * (0.4 + 0.6 * u), f.col, 0.2 + 0.3 * u, true); ringAt(f.x, f.z, f.r, f.col, 0.5);
      f.m.position.set(f.x, 0.1 + (1 - u * u) * 11, f.z); f.m.rotation.z = Math.sin(f.t * 5) * 0.3; f.m.rotation.y = 0;
      if (u >= 1) { f.m.visible = false; falls.splice(i, 1); X.burst(f.x, 0.8, f.z, [f.col, '#f6f1e4'], 9, 0.9); X.sfxAt(f.snd, f, { vol: 0.45, rate: 1.2 }); if (alive && dist(p, f) < f.r) hurt(f.dmg); }
    }
  }
  const clearFalls = () => { for (const f of falls) f.m.visible = false; falls.length = 0; };
  const flash = (B, dt) => { B.hurt = Math.max(0, B.hurt - dt); B.R.body.rotation.z = Math.sin(B.hurt * 40) * 0.1 * B.hurt; };
  const hitFx = (B, q, y, cols, snd, rate = 1) => { B.hurt = 0.35; X.burst(q.x, y, q.z, cols, 14, 1.1); X.AU.sfx('hit', { vol: 0.9 }); X.sfxAt(snd, q, { vol: 0.7, rate }); X.sound(0.3, false); X.ui('qprog'); };

  // ---- the paper-worm queen -----------------------------------------------------------------------------------------------
  const queen = (() => {
    const B = { mode: 'off', hurt: 0 }; let warn = null;
    const set = (m) => { B.mode = m; B.t = 0; };
    return {
      B, start(s, again) {
        B.R ??= rig(['wormQueen']); warn ??= line('#b8433a', 0.32); B.at = sp(...s.at); B.x = B.at[0]; B.z = B.at[1]; B.max = maxHp(17); B.hp = B.max; B.half = false; B.n = 0; B.cool = 1.6; B.a = 0; warn.visible = false;
        B.R.show('wormQueen'); B.R.root.visible = true; set('rise'); X.AU.jingle('wake'); setTimeout(() => X.sfxAt('queen_screech', B, { vol: 1 }), 400);
        X.note('<small>바스락… 와그작!</small>왕좀벌레가 하얀 얼룩을 뚫고 나왔다!', 4); if (!again) intro(go(B.x, B.z), 2.6, 15, 4, B.R.root);
      },
      step(t, dt, p, alive) {
        B.t += dt; const R = B.R, d = dist(p, B), toA = Math.atan2(p.z - B.z, p.x - B.x); let y = 0, sc = 2.05, wob = 0;
        const turn = (sp0) => { let q = toA - B.a; q = Math.atan2(Math.sin(q), Math.cos(q)); B.a += Math.sign(q) * Math.min(Math.abs(q), sp0 * dt); };
        const walkBy = (v) => { const nx = B.x + Math.cos(B.a) * v * dt, nz = B.z + Math.sin(B.a) * v * dt; if (Math.hypot(nx - B.at[0], nz - B.at[1]) < 13 && walk.surface(nx, nz)) { B.x = nx; B.z = nz; return true; } return false; };
        if (B.mode === 'rise') { const u = Math.min(1, B.t / 1.2); y = -4 * (1 - u); if (u >= 1) set('crawl'); }
        else if (B.mode === 'crawl') { turn(1.25 * X.DF().speed); if (alive) walkBy(2.7); wob = 1; B.cool -= dt; if (alive && d < 2.1 && B.cool < 1) hurt(1); if (alive && B.cool <= 0) { B.n++; if (B.n % 3 === 0) { set('dig'); X.sfxAt('worm_gnaw', B, { vol: 1 }); } else { set('aim'); X.sfxAt('worm_squeak', B, { vol: 0.9, rate: 0.55 }); } } }
        else if (B.mode === 'aim') { if (B.t < 0.5) turn(5); lay(warn, B.x, B.z, B.a, 12, 2.6); warn.material.opacity = 0.2 + 0.2 * Math.sin(B.t * 20) ** 2; sc *= 1 - 0.08 * Math.min(1, B.t * 2); if (B.t > 1.1) { warn.visible = false; set('dash'); X.sfxAt('lunge', B, { vol: 0.9, rate: 0.7 }); } }
        else if (B.mode === 'dash') { const ok = walkBy(15); if (alive && d < 2.4) hurt(1); if (B.t > 0.75 || !ok) { set('tired'); X.sfxAt('eraser_groan', B, { vol: 0.5, rate: 1.5 }); } }
        else if (B.mode === 'tired') { sc *= 1 + Math.sin(B.t * 9) * 0.02; ringAt(B.x, B.z, 3.2, '#6f9a45', 0.4); if (B.t > 2.3) { B.cool = 1.7 * X.DF().cool; set('crawl'); } }
        else if (B.mode === 'dig') { y = -4.6 * Math.min(1, B.t / 0.7); if (B.t > 0.7) { const v = 6.2 * dt; if (d > 0.4 && B.t < 2.4) { B.x += (p.x - B.x) / d * Math.min(v, d); B.z += (p.z - B.z) / d * Math.min(v, d); } ringAt(B.x, B.z, 2.7, '#4a3a4a', 0.35 + 0.2 * Math.sin(t * 18), true); if (B.t > 2.95) { set('burst'); X.shake(0.5, 0.3); X.sfxAt('rock_crash', B, { vol: 0.7 }); X.burst(B.x, 1, B.z, ['#f6f1e4', '#c9a7b4', '#7a5468'], 30, 1.5); if (alive && d < 3) hurt(2); } } }
        else if (B.mode === 'burst') { y = -4 * (1 - Math.min(1, B.t / 0.25)) + Math.sin(Math.min(1, B.t / 0.6) * Math.PI) * 1.4; if (B.t > 0.6) set('tired'); }
        else if (B.mode === 'fall') { sc *= Math.max(0.35, 1 - B.t * 0.5); y = Math.abs(Math.sin(B.t * 8)) * 0.4; if (B.t > 1.7) { done(); return; } }
        const f = Math.cos(B.a) >= 0 ? 1 : -1; B.f = (B.f ?? f) + (f - (B.f ?? f)) * (1 - Math.exp(-dt * 10));
        R.root.position.set(B.x, y, B.z); toCam(R, B.x, B.z); R.body.scale.set((Math.abs(B.f) < 0.25 ? 0.25 * f : B.f) * sc, sc * (1 + (wob ? Math.sin(t * 8) * 0.04 : 0)), 1.4); flash(B, dt);
      },
      strike(p) {
        if (!['crawl', 'tired', 'aim'].includes(B.mode) || !inSwing(p, B, 5.2)) return 0;
        const front = Math.cos(Math.atan2(p.z - B.z, p.x - B.x) - B.a) > 0.15;
        if (front && B.mode !== 'tired') { X.AU.sfx('stone_buzz', { vol: 0.5 }); X.burst(B.x, 2, B.z, ['#a89f8c'], 5, 0.6); if (!(B.told > X.G.t)) { B.told = X.G.t + 6; X.note('<small>팅! 머리는 단단하다</small>꼬리 쪽이나 지쳤을 때를 노리자', 2.6); } return 1; }
        B.hp -= blow() * (B.mode === 'tired' ? 1.25 : 1); hitFx(B, B, 2, ['#c9a7b4', '#7a5468', '#e0b23e'], 'worm_squeak', 0.6);
        if (B.hp <= 0) { set('fall'); warn.visible = false; X.AU.sfx('defeat', { vol: 1, rate: 0.8 }); X.sfxAt('queen_screech', B, { vol: 0.7, rate: 0.8 }); for (const b of loose()) { b.dead = true; H.fold(b.h, false, 0); } return 1; }
        if (!B.half && B.hp < B.max / 2) { B.half = true; for (let i = 0; i < 3; i++) spawn('worm', B.x + Math.cos(i * 2.1) * 5, B.z + Math.sin(i * 2.1) * 4, 0.7); X.note('<small>끼이익!</small>왕좀벌레가 졸개를 불렀다!', 2.6); } return 1;
      },
      prog: () => `왕좀벌레 ${bar(B.hp, B.max)}`, at: () => go(B.x, B.z), on: () => B.mode !== 'off', end() { B.mode = 'off'; B.R.root.visible = false; warn.visible = false; clearFalls(); },
    };
  })();

  // ---- the ink octopus of the mirror lake ------------------------------------------------------------------------------------
  const octo = (() => {
    const B = { mode: 'off', hurt: 0 }, arms = []; const LEN = 8.6;
    const set = (m) => { B.mode = m; B.t = 0; };
    function newArms(p) { const n = B.hp < B.max * 0.5 ? 4 : 3; arms.forEach((a, i) => { a.on = i < n; a.t = -i * 0.38; a.hp = 1; a.hitH = false; a.x = B.cx + (i === 0 ? THREE.MathUtils.clamp(p.x - B.cx, -9, 9) : ((i * 5.3 + B.n * 3.1) % 18) - 9); if (i && Math.abs(a.x - arms[0].x) < 2.4) a.x += 4.4; }); B.n++; }
    return {
      B, start(s, again) {
        B.R ??= rig(['octoHead', 'octoCalm'], 26); while (arms.length < 4) { const g = new THREE.Group(); for (const q of [0, 1]) { const m = X.mk(K.octoArm(), 1360 + arms.length, 30); m.scale.setScalar(1.65); m.rotation.y = q * Math.PI; m.position.z = q * -0.14; g.add(m); }   // printed on both sides: one shows as it stands, the other once it lies
         g.visible = false; H.scene.add(g); arms.push({ g, w: line('#2c3350', 0.35) }); }
        B.cx = s.at[0]; B.sh = s.shore; B.x = B.cx; B.z = B.sh - 4.6; B.max = maxHp(20); B.hp = B.max; B.n = 0; B.R.show('octoHead'); B.R.root.visible = true; for (const a of arms) a.on = false; B.arms = arms; set('rise');
        X.AU.jingle('wake'); X.sfxAt('ink_gurgle', B, { vol: 1 }); X.note('<small>부글부글…</small>먹물 문어가 솟아올랐다!', 4); if (!again) intro(go(B.x, B.z), 4.4, 21, 5, B.R.root, 2.6);
      },
      step(t, dt, p, alive) {
        B.t += dt; let y = 0, z = B.sh - 4.6, tilt = 0; const sc = 1.35;
        if (B.mode === 'rise') { y = -7 * (1 - Math.min(1, B.t / 1.5)); if (B.t > 1.6) { set('arms'); newArms(p); } }
        else if (B.mode === 'arms') {
          let busy = false, down = 0;
          for (const a of arms) {
            if (!a.on) continue; if (alive || a.t > 0) a.t += dt; const u = a.t; busy = true;
            const rise = Math.min(1, Math.max(0, u / 0.5)); a.g.visible = u > 0; let rx = -0.12 * rise, ay = -9 * (1 - rise);
            a.w.visible = false;
            if (u > 0.4 && u < 1.55) { lay(a.w, a.x, B.sh - 0.4, Math.PI / 2, LEN + 1, 2.3); a.w.material.opacity = 0.2 + 0.25 * (u - 0.4); }
            if (u >= 1.35 && u < 1.55) rx = -0.12 + (Math.PI / 2 + 0.06) * ((u - 1.35) / 0.2) ** 2;
            else if (u >= 1.55) { rx = Math.PI / 2 - 0.04; if (!a.hitH) { a.hitH = true; X.shake(0.3, 0.2); X.sfxAt('ink_splat', a.x > 0 ? go(a.x, B.sh + 3) : go(a.x, B.sh), { vol: 0.9 }); X.burst(a.x, 0.6, B.sh + 5, ['#2c3350', '#54608a'], 16, 1.2); if (alive && Math.abs(p.x - a.x) < 1.45 && p.z < B.sh + LEN + 0.8) hurt(1); } if (u < 4.2) { down++; ringAt(a.x, B.sh + 5, 1.7, '#6f9a45', 0.35); } else { const k = Math.min(1, (u - 4.2) / 0.6); rx = (Math.PI / 2) * (1 - k); ay = -9 * k; if (k >= 1) { a.on = false; a.g.visible = false; } } }
            a.g.position.set(a.x, ay + 0.15, B.sh - 0.6); a.g.rotation.set(rx, 0, a.hurt > 0 ? Math.sin(a.hurt * 40) * 0.08 : 0); a.hurt = Math.max(0, (a.hurt || 0) - dt); a.down = down && u >= 1.55 && u < 4.2;
          }
          if (!busy) { if (B.knock >= 2) { B.knock = 0; set('lean'); X.sfxAt('ink_gurgle', B, { vol: 0.8, rate: 1.3 }); X.note('<small>팔이 아파 고개를 숙였다</small>지금이다! 물가에서 머리를 치자', 2.6); } else { set('spit'); B.k = 0; } }
        } else if (B.mode === 'spit') { if (alive && B.t > 0.5 + B.k * 0.45 && B.k < (B.hp < B.max * 0.5 ? 6 : 4)) { B.k++; drop(p.x + (Math.random() - 0.5) * 6, Math.max(B.sh + 1.5, p.z + (Math.random() - 0.5) * 5), 'inkblob', { col: '#2c3350', scale: 0.8 }); X.sfxAt('mud_spit', B, { vol: 0.6 }); } tilt = Math.sin(B.t * 9) * 0.05; if (B.t > 3.6) { B.knock = 0; set('arms'); newArms(p); } }
        else if (B.mode === 'lean') { const u = Math.min(1, B.t / 0.5); z += 3.4 * u; y = -1.6 * u; tilt = Math.sin(t * 3) * 0.05; ringAt(B.x, B.sh + 1.4, 3, '#6f9a45', 0.5); if (B.t > 5.2) { set('arms'); newArms(p); } }
        else if (B.mode === 'calm') { B.R.show('octoCalm'); y = Math.sin(t * 2) * 0.12; if (B.t > 2) { done(); return; } }
        B.z = z; B.R.root.position.set(B.x, y - 0.4, z); toCam(B.R, B.x, z); B.R.body.scale.set(sc, sc * (1 + Math.sin(t * 2.2) * 0.03), 1); flash(B, dt); B.R.body.rotation.z += tilt;
      },
      strike(p) {
        let n = 0;
        if (B.mode === 'arms') for (const a of arms) if (a.on && a.down && a.hp > 0 && Math.abs(p.x - a.x) < 3.3 && p.z < B.sh + LEN + 2.4) { n++; a.hp = 0; a.t = 4.2; a.hurt = 0.4; B.knock = (B.knock || 0) + 1; B.hp = Math.max(1, B.hp - blow() * 0.5); hitFx(B, go(a.x, B.sh + 5), 1, ['#2c3350', '#54608a', '#c9a0b0'], 'ink_splat'); }
        if (B.mode === 'lean' && dist(p, go(B.x, B.sh + 0.6)) < 6) { n++; B.hp -= blow(); hitFx(B, go(B.x, B.sh), 3, ['#2c3350', '#54608a', '#f4e6b8'], 'ink_gurgle', 1.5); if (B.hp <= 0) { B.hp = 0; set('calm'); clearFalls(); X.AU.jingle('win'); } }
        return n;
      },
      prog: () => `먹물 문어 ${bar(B.hp, B.max)}`, at: () => go(B.x, B.sh + 3), on: () => !['off', 'calm'].includes(B.mode), end() { B.mode = 'off'; B.R.root.visible = false; for (const a of arms) { a.g.visible = false; a.w.visible = false; } clearFalls(); },
    };
  })();

  // ---- the rusty scissors: they run dead straight along a dashed line; a stump in the way holds them fast ------------------------
  const snips = (() => {
    const B = { mode: 'off', hurt: 0 }; let warn = null, stumps = [];
    const set = (m) => { B.mode = m; B.t = 0; };
    return {
      B, start(s, again) {
        B.R ??= rig(['snipsOpen', 'snipsShut', 'snipsCalm'], 28); warn ??= line('#6a4a30', 0.4); B.at = sp(...s.at); B.x = B.at[0]; B.z = B.at[1] - 5; B.max = maxHp(20); B.hp = B.max; B.cool = 1.8; B.row = 0; B.R.show('snipsShut'); B.R.root.visible = true; set('rise');
        for (const q of stumps) kill(q); stumps = [[-6.4, -2.4], [6.4, -2.4], [-4.6, 5], [4.6, 5]].map(([a, b]) => { const [x, z] = sp(B.at[0] + a, B.at[1] + b); return prop('stake', x, z, { scale: 1.25 }); });
        X.AU.jingle('wake'); X.sfxAt('scissors_scrape', B, { vol: 1 }); X.note('<small>철컥… 싹둑!</small>녹슨 가위가 나타났다!', 4); if (!again) intro(go(B.x, B.z), 4, 18, 4.6, B.R.root);
      },
      step(t, dt, p, alive) {
        B.t += dt; const d = dist(p, B); let y = 0, sc = 0.98, tilt = 0; const pose = (n) => B.R.show(n);
        if (B.mode === 'rise') { y = 14 * (1 - Math.min(1, B.t / 0.8)) ** 2; pose('snipsOpen'); if (B.t > 0.8 && !B.thud) { B.thud = true; X.shake(0.5, 0.3); } if (B.t > 1.4) { B.thud = false; set('stalk'); } }
        else if (B.mode === 'stalk') {
          const hop = (t * 2.4) % 1; y = Math.sin(hop * Math.PI) * 0.8; pose(hop < 0.5 ? 'snipsShut' : 'snipsOpen'); B.cool -= dt; if (alive && d > 4) { const v = 3.4 * X.DF().speed * dt; B.x += (p.x - B.x) / d * v; B.z += (p.z - B.z) / d * v; }
          if (alive && d < 4.2 && B.cool < 1.2 && !B.snapped) { B.snapped = true; set('snap'); X.sfxAt('scissors_scrape', B, { vol: 0.7, rate: 1.5 }); } else if (alive && B.cool <= 0) { B.snapped = false; set('aim'); B.a = Math.atan2(p.z - B.z, p.x - B.x); X.sfxAt('scissors_scrape', B, { vol: 0.9 }); }
        } else if (B.mode === 'snap') { pose('snipsOpen'); ringAt(B.x, B.z, 4.3, '#b8433a', 0.5); tilt = 0.16 * Math.sign(p.x - B.x); if (B.t > 0.7) { pose('snipsShut'); X.sfxAt('scissors_snip', B, { vol: 1 }); if (alive && d < 4.3) hurt(1); B.cool = Math.max(B.cool, 1.1); set('stalk'); } }
        else if (B.mode === 'aim') { pose('snipsOpen'); if (B.t < 0.5 && alive) B.a = Math.atan2(p.z - B.z, p.x - B.x); lay(warn, B.x, B.z, B.a, 19, 0.9); warn.material.opacity = 0.25 + 0.2 * Math.sin(B.t * 22) ** 2; if (B.t > (B.row ? 0.65 : 0.95)) { warn.visible = false; set('dash'); X.sfxAt('scissors_snip', B, { vol: 1, rate: 0.8 }); } }
        else if (B.mode === 'dash') {
          pose((t * 9) % 1 < 0.5 ? 'snipsShut' : 'snipsOpen'); const v = 19 * dt; B.x += Math.cos(B.a) * v; B.z += Math.sin(B.a) * v; tilt = -0.3 * Math.sign(Math.cos(B.a)); if (alive && d < 2.2) hurt(2);
          const st = stumps.find((q) => dist(B, q) < 1.7); if (st) { set('stuck'); B.st = st; B.x = st.x - Math.cos(B.a) * 0.5; B.z = st.z - Math.sin(B.a) * 0.5; X.shake(0.5, 0.3); X.sfxAt('rock_crash', B, { vol: 0.8 }); X.note('<small>콱!</small>가위가 그루터기에 박혔다! 지금이다', 2.4); }
          else if (B.t > 0.95 || Math.hypot(B.x - B.at[0], B.z - B.at[1]) > 14) { if (!B.row && B.hp < B.max * 0.5) { B.row = 1; set('aim'); } else { B.row = 0; B.cool = 1.7 * X.DF().cool; set('stalk'); } }
        } else if (B.mode === 'stuck') { pose('snipsOpen'); tilt = 0.42 * Math.sign(Math.cos(B.a)) + Math.sin(B.t * 22) * 0.04; ringAt(B.x, B.z, 3.2, '#6f9a45', 0.5); if (B.t > 4) { B.row = 0; B.cool = 1.6 * X.DF().cool; set('stalk'); X.sfxAt('scissors_scrape', B, { vol: 0.7, rate: 1.3 }); } }
        else if (B.mode === 'calm') { pose('snipsCalm'); if (B.t > 2) { done(); return; } }
        const f = p.x >= B.x ? 1 : -1; B.R.root.position.set(B.x, y, B.z); toCam(B.R, B.x, B.z); B.R.body.scale.set(f * sc, sc, 1); flash(B, dt); B.R.body.rotation.z += tilt * -1;
      },
      strike(p) {
        if (['off', 'rise', 'calm', 'dash'].includes(B.mode) || !inSwing(p, B, 4.6)) return 0;
        if (B.mode !== 'stuck') { X.AU.sfx('stone_buzz', { vol: 0.5, rate: 1.4 }); X.burst(B.x, 3, B.z, ['#a9a49c', '#ffe08a'], 6, 0.6); if (!(B.told > X.G.t)) { B.told = X.G.t + 7; X.note('<small>챙! 쇠라서 끄떡없다</small>그루터기 앞에 서 있다가 돌진을 피하자', 2.8); } return 1; }
        B.hp -= blow(); hitFx(B, B, 3, ['#a9a49c', '#a8623a', '#ffe08a'], 'scissors_snip', 0.7); if (B.hp <= 0) { set('calm'); warn.visible = false; X.AU.jingle('win'); } return 1;
      },
      prog: () => `녹슨 가위 ${bar(B.hp, B.max)}`, at: () => go(B.x, B.z), on: () => !['off', 'calm'].includes(B.mode), end() { B.mode = 'off'; B.R.root.visible = false; warn.visible = false; stumps = []; },
    };
  })();

  // ---- the eraser golem: every rub over a rough stone wears it smaller ----------------------------------------------------------
  const golem = (() => {
    const B = { mode: 'off', hurt: 0 }; let warn = null, stones = [];
    const set = (m) => { B.mode = m; B.t = 0; };
    return {
      B, start(s, again) {
        B.R ??= rig(['eraserGolem', 'eraserPup'], 40); warn ??= line('#c97f7a', 0.4); B.at = sp(...s.at); B.x = B.at[0]; B.z = B.at[1] - 4; B.max = 7; B.hp = 7; B.cool = 1.6; B.n = 0; B.s = 3.1; B.R.show('eraserGolem'); B.R.root.visible = true; set('rise');
        for (const q of stones) kill(q.p); stones = [[-6.2, 0.5], [6, -1.2], [0.4, 6]].map(([a, b]) => { const [x, z] = sp(B.at[0] + a, B.at[1] + b); return { x, z, rest: 0, p: prop('sand', x, z, { scale: 1.05 }) }; });
        X.AU.jingle('wake'); X.sfxAt('eraser_groan', B, { vol: 1, rate: 0.7 }); X.note('<small>뽀드득… 쿵!</small>지우개 거인이 길을 막았다!', 4); if (!again) intro(go(B.x, B.z), 4, 18, 4.6, B.R.root);
      },
      step(t, dt, p, alive) {
        B.t += dt; const d = dist(p, B); let y = 0, sq = 1, tilt = 0; const to = 1.15 + 1.95 * (B.hp / B.max); B.s += (to - B.s) * (1 - Math.exp(-dt * 4));
        for (const q of stones) { if (q.rest > 0) q.rest -= dt; else ringAt(q.x, q.z, 1.9, '#a8845a', 0.45); q.p.h.group.scale.setScalar(q.rest > 0 ? 0.62 : 1); }
        if (B.mode === 'rise') { y = -8 * (1 - Math.min(1, B.t / 1.2)); if (B.t > 1.4) set('walk'); }
        else if (B.mode === 'walk') { y = Math.abs(Math.sin(t * 5)) * 0.35; tilt = Math.sin(t * 5) * 0.05; B.cool -= dt; if (alive && d > 3) { const v = 2.8 * X.DF().speed * dt; B.x += (p.x - B.x) / d * v; B.z += (p.z - B.z) / d * v; } if (alive && B.cool <= 0) { if (++B.n % 3 === 0 && d < 7) { set('jump'); B.to = go(p.x, p.z); B.fr = go(B.x, B.z); } else { set('aim'); X.sfxAt('eraser_rub', B, { vol: 0.6, rate: 0.8 }); } } }
        else if (B.mode === 'aim') { if (B.t < 0.65 && alive) B.a = Math.atan2(p.z - B.z, p.x - B.x); lay(warn, B.x, B.z, B.a ?? 0, 14, 1.6 * B.s); warn.material.opacity = 0.22 + 0.2 * Math.sin(B.t * 18) ** 2; tilt = Math.sin(B.t * 30) * 0.05; if (B.t > 1.05) { warn.visible = false; set('rub'); X.sfxAt('eraser_rub', B, { vol: 1 }); B.rubbed = false; } }
        else if (B.mode === 'rub') {
          const v = 14 * dt; B.x += Math.cos(B.a) * v; B.z += Math.sin(B.a) * v; tilt = -0.22 * Math.sign(Math.cos(B.a)) + Math.sin(B.t * 40) * 0.05; if (alive && d < 0.9 + B.s * 0.7) hurt(1);
          const st = stones.find((q) => q.rest <= 0 && dist(B, q) < 1.2 + B.s * 0.75);
          if (st && !B.rubbed) { B.rubbed = true; st.rest = 7; B.hp--; X.ui('qprog'); B.hurt = 0.5; X.shake(0.5, 0.25); X.sfxAt('eraser_groan', B, { vol: 0.9, rate: 1 + (7 - B.hp) * 0.08 }); X.burst(B.x, 2, B.z, ['#e8a7a0', '#c9a0a0', '#5f86a8'], 34, 1.6); X.note(`<small>벅벅벅!</small>거친 돌에 갈려 지우개가 작아졌다`, 2.2); if (B.hp <= 0) { set('calm'); X.AU.jingle('win'); } else { set('dizzy'); if (B.hp === 4 || B.hp === 2) for (let i = 0; i < 2; i++) spawn('eraserling', B.x + Math.cos(i * 3) * 4, B.z + Math.sin(i * 3) * 4, 0.6); } }
          else if (B.t > 0.95 || Math.hypot(B.x - B.at[0], B.z - B.at[1]) > 13) { B.cool = 1.5 * X.DF().cool; set('walk'); }
        } else if (B.mode === 'jump') { const u = Math.min(1, B.t / 1.1); if (u < 0.35 && alive) B.to = go(p.x, p.z); ringAt(B.to.x, B.to.z, 3.4, '#b8433a', 0.55); B.x = B.fr.x + (B.to.x - B.fr.x) * u; B.z = B.fr.z + (B.to.z - B.fr.z) * u; y = Math.sin(u * Math.PI) * 7; if (u >= 1) { X.shake(0.6, 0.35); X.sfxAt('giant_stomp', B, { vol: 0.8, rate: 1.3 }); if (alive && dist(p, B) < 3.4) hurt(1); X.burst(B.x, 0.5, B.z, ['#e8a7a0', '#f6f1e4'], 20, 1.2); B.cool = 1.4 * X.DF().cool; set('walk'); } }
        else if (B.mode === 'dizzy') { tilt = Math.sin(B.t * 7) * 0.12; if (B.t > 1.5) { B.cool = 1.2 * X.DF().cool; set('walk'); } }
        else if (B.mode === 'calm') { B.R.show('eraserPup'); y = Math.abs(Math.sin(B.t * 8)) * 0.6; B.s = 1; if (B.t > 2) { done(); return; } }
        if (B.t < 0.12 && y === 0) sq = 0.9; const f = p.x >= B.x ? 1 : -1; B.R.root.position.set(B.x, y, B.z); toCam(B.R, B.x, B.z); B.R.body.scale.set(f * B.s * (2 - sq), B.s * sq, 1); flash(B, dt); B.R.body.rotation.z += tilt;
      },
      strike(p) { if (['off', 'rise', 'calm'].includes(B.mode) || !inSwing(p, B, 3 + B.s)) return 0; X.AU.sfx('mushroom_boing', { vol: 0.7, rate: 0.8 }); X.burst(B.x, 2, B.z, ['#e8a7a0'], 5, 0.6); if (!(B.told > X.G.t)) { B.told = X.G.t + 7; X.note('<small>말랑! 때려도 튕겨 나온다</small>거친 돌 너머에 서서 돌 위를 문지르게 하자', 3); } return 1; },
      prog: () => `지우개 거인의 크기 ${bar(B.hp, B.max, 7)}`, at: () => go(B.x, B.z), on: () => !['off', 'calm'].includes(B.mode), end() { B.mode = 'off'; B.R.root.visible = false; warn.visible = false; stones = []; },
    };
  })();

  // ---- the mirror double: goes wherever she is not; led under a paint bucket, the cord on her side does the rest -----------------
  const twin = (() => {
    const B = { mode: 'off' }, planes = []; let node = null, holder = null, sets = [];
    const WHITE = { hood: '#f4efe2', tunic: '#fbf7ec', trousers: '#e6dfd0', skin: '#f6f1e4', hair: '#e9e3d4', satchel: '#efe9da' }, ORDER = ['hood', 'tunic', 'trousers', 'hair', 'satchel', 'skin'], COL = ['#c8432f', '#4f7fb6', '#e8c23a'], PIECE = ['bucketR', 'bucketB', 'bucketY'];
    const mirror = (x, z) => (B.hp > 3 ? go(2 * B.at[0] - x, z) : go(2 * B.at[0] - x, 2 * B.at[1] - z));
    function dress() { const L = { ...X.look, ...WHITE }; ORDER.slice(0, 6 - B.hp).forEach((k) => { L[k] = X.look[k]; }); if (node) { holder.remove(node); node.traverse((o) => o.geometry?.dispose()); } node = X.makeDoll(L); holder.add(node); }
    const spot = (k) => [[-5.4, -3.2], [-3.2, 4.6], [-7, 1.2]][k];
    function cords() { for (const q of sets) { const m = mirror(q.x, q.z); if (q.cord) kill(q.cord); const [x, z] = sp(m.x, m.z); q.cx = x; q.cz = z; q.cord = prop('bell', x, z, { scale: 1.0 }); } }
    return {
      B, start(s, again) {
        if (!holder) { holder = new THREE.Group(); holder.scale.setScalar(1.25); H.scene.add(holder); } B.at = [...s.at]; B.hp = 6; B.max = 6; B.x = B.at[0] - 4; B.z = B.at[1] - 3; B.shot = 2.4; B.ang = 0; holder.visible = true; dress(); B.mode = 'rise'; B.t = 0;
        for (const q of sets) { kill(q.b); kill(q.cord); } sets = [0, 1, 2].map((k) => { const [a, b] = spot(k), x = B.at[0] + a, z = B.at[1] + b; return { k, x, z, rest: 0, b: prop(PIECE[k], x, z, { scale: 1.1 }), cord: null }; }); B.sets = sets; cords();
        X.AU.jingle('wake'); X.AU.sfx('mirror_chime', { vol: 1 }); X.note('<small>거울이 일렁인다…</small>거꾸로 채집꾼이 걸어 나왔다!', 4); if (!again) intro(go(B.x, B.z), 2.4, 14, 4, holder);
      },
      step(t, dt, p, alive) {
        B.t += dt; if (B.mode === 'rise') { if (B.t > 1.4) B.mode = 'play'; }
        else if (B.mode === 'play' && alive) {
          const m = mirror(p.x, p.z), dx = m.x - B.x, dz = m.z - B.z, d = Math.hypot(dx, dz), v = Math.min(d, 5.0 * X.DF().speed * dt); if (d > 0.05) { B.x += dx / d * v; B.z += dz / d * v; if (d > 0.3) B.ang = Math.atan2(dx, dz); } node.userData.stride?.(t * 9 * Math.min(1, d), d > 0.3 ? 1 : 0);
          if ((B.shot -= dt) <= 0) { B.shot = (B.hp > 3 ? 1.9 : 1.35) * X.DF().cool; const a = Math.atan2(p.z - B.z, p.x - B.x); for (const o of B.hp > 3 ? [0] : [-0.24, 0.24]) planes.push({ x: B.x, z: B.z, a: a + o, t: 0, p: prop('page', B.x, B.z, { scale: 0.9 }) }); X.sfxAt('wing_whoosh', B, { vol: 0.6, rate: 1.6 }); }
        } else if (B.mode === 'calm' && B.t > 2) { done(); return; }
        for (const q of sets) { q.rest = Math.max(0, q.rest - dt); const up = q.rest <= 0; q.b.h.group.position.y = q.b.y0 + (up ? 5.4 + Math.sin(t * 2 + q.k) * 0.12 : 0.2); q.b.h.group.rotation.z = up ? 0 : 2.6; ringAt(q.x, q.z, 2.2, COL[q.k], up ? 0.6 : 0.2); ringAt(q.x, q.z, 2.0, COL[q.k], up ? 0.16 : 0.45, true); if (up) ringAt(q.cx, q.cz, 1.5 + Math.sin(t * 4) * 0.1, dist(B, q) < 2.1 ? '#6f9a45' : COL[q.k], 0.7); face(q.b.h, q.x, q.z); }
        for (let i = planes.length - 1; i >= 0; i--) { const q = planes[i]; q.t += dt; moveTo(q.p, q.x += Math.cos(q.a) * 9 * dt, q.z += Math.sin(q.a) * 9 * dt); q.p.h.group.position.y = 1.4; q.p.h.group.rotation.z = q.t * 6; if (alive && dist(p, q) < 1.2) { hurt(1); q.t = 9; } if (q.t > 2.2) { kill(q.p); planes.splice(i, 1); } }
        holder.position.set(B.x, 0.05, B.z); holder.rotation.y = B.mode === 'calm' ? 0 : B.ang;
      },
      strike(p) {
        if (B.mode !== 'play') return 0;
        for (const q of sets) if (q.rest <= 0 && inSwing(p, go(q.cx, q.cz), 3.4)) {
          q.rest = 6.5; X.AU.sfx('brass_bell', { vol: 0.8 }); X.AU.sfx('ink_splat', { vol: 0.8, rate: 1.2 }); X.burst(q.x, 2.4, q.z, [COL[q.k], '#f3e7cb'], 34, 1.6);
          if (dist(B, q) < 2.3) { B.hp--; dress(); X.ui('qprog'); X.AU.sfx('hit', { vol: 0.8 }); X.note(`<small>철썩!</small>거울 채집꾼에게 색이 묻었다 (${6 - B.hp}/6)`, 2.2); if (B.hp === 3) { cords(); X.note('<small>거울이 뒤집혔다!</small>이제 위아래까지 거꾸로 움직인다', 3); } if (B.hp <= 0) { B.mode = 'calm'; B.t = 0; for (const o of planes) kill(o.p); planes.length = 0; X.AU.jingle('win'); } }
          else X.note('<small>빗나갔다</small>거울 채집꾼이 양동이 밑에 올 때까지 기다렸다 치자', 2.6); return 1;
        }
        if (dist(p, B) < 3) { X.AU.sfx('mirror_chime', { vol: 0.5, rate: 1.5 }); return 1; } return 0;
      },
      prog: () => `거울 채집꾼에게 묻힌 색 ${6 - B.hp}/6`, at: () => { const q = sets.find((o) => o.rest <= 0); return q ? go(q.cx, q.cz) : go(B.x, B.z); }, on: () => B.mode === 'play' || B.mode === 'rise', end() { B.mode = 'off'; holder.visible = false; for (const o of planes) kill(o.p); planes.length = 0; sets = []; },
    };
  })();

  // ---- Bini, and the storm of white paper round a child nobody finished --------------------------------------------------------------
  const bini = (() => {
    const B = { mode: 'off', hurt: 0 }; let spokes = [], storm = [], it = null;
    const NAMES = ['빨강', '주황', '노랑', '초록', '파랑', '남색', '보라', '분홍', '갈색', '은빛'], set = (m) => { B.mode = m; B.t = 0; };
    function next() { kill(it?.p); it = null; if (B.c >= 10) return; const a = -1.57 + B.c * 0.628 * 3, t = X.TALES[B.c], [x, z] = sp(B.at[0] + Math.cos(a) * 9.4, B.at[1] + Math.sin(a) * 8.4); B.it = it = { x, z, home: [x, z], col: t.col, has: false, p: prop('crayon_' + t.id, x, z, { scale: 0.5 }) }; }
    return {
      B, start(s, again) {
        B.R ??= rig(['bini0sad', 'bini3', 'bini6', 'bini10'], 60); while (spokes.length < 5) spokes.push(line('#8fa0b0', 0.3));
        if (!storm.length) for (let i = 0; i < 22; i++) { const m = X.mk(K[i % 3 ? 'scrap' : 'page'](), 1400 + i % 3, 40); m.scale.setScalar(0.8 + (i % 4) * 0.12); H.scene.add(m); storm.push({ m, a: i * 1.7, r: 3.4 + (i % 6) * 1.0, y: 0.6 + (i % 7) * 0.9, v: 1.3 + (i % 5) * 0.22 }); }
        B.at = [...s.at]; B.x = B.at[0]; B.z = B.at[1]; B.c = again ? Math.max(0, (B.c || 0) - 2) : 0; B.cool = 2.5; B.n = 0; B.s = 2.3; B.R.root.visible = true; set('rise'); next(); X.AU.jingle('wake'); X.AU.sfx('wind_white', { vol: 1 }); X.sfxAt('child_sniffle', B, { vol: 0.9 });
        X.note('<small>“나는… 그리다 만 아이야…”</small>친구들의 색을 빈이에게 가져다주자!', 4.6); if (!again) intro(go(B.x, B.z), 3.4, 17, 4.4, B.R.root, 2.6);
      },
      step(t, dt, p, alive) {
        B.t += dt; const calm = B.mode === 'calm', k = B.c / 10;
        if (B.mode === 'rise' && B.t > 1.6) set('play');
        if (it && B.mode !== 'rise') {
          if (!it.has) { ringAt(it.x, it.z, 1.6 + Math.sin(t * 4) * 0.12, it.col, 0.75); it.p.h.group.position.y = it.p.y0 + 0.3 + Math.sin(t * 3) * 0.15; if (alive && dist(p, it) < 2.2) { it.has = true; B.hits = X.G.taken; X.AU.sfx('pick', { vol: 0.9 }); X.ui('qprog'); X.burst(it.x, 2, it.z, [it.col, '#f3e7cb'], 12, 1); } }
          else { moveTo(it.p, p.x, p.z + 0.1); it.p.h.group.position.y = it.p.y0 + 4 + Math.sin(t * 6) * 0.06; ringAt(B.x, B.z, 2.8, it.col, 0.7);
            if (X.G.taken > B.hits) { it.has = false; it.x = it.home[0]; it.z = it.home[1]; moveTo(it.p, it.x, it.z); X.ui('qprog'); X.note('<small>앗!</small>색이 친구에게로 되돌아갔다', 2.2); }
            else if (alive && dist(p, B) < 3.1) { B.c++; X.AU.sfx('crystal_chime', { vol: 0.9, rate: 0.9 + B.c * 0.05 }); X.AU.sfx('pencil_scribble', { vol: 0.6 }); X.burst(B.x, 3, B.z, [it.col, it.col, '#f3e7cb'], 36, 1.6); X.note(`<small>${NAMES[B.c - 1]} · ${B.c}/10</small>${B.lines?.[B.c - 1] || X.biniLine(B.c)}`, 3.2); next(); X.ui('qprog'); if (B.c === 3 || B.c === 6 || B.c === 8) for (let i = 0; i < 2; i++) spawn(B.c === 6 ? 'worm' : 'moth', B.x + Math.cos(i * 3 + 1) * 8, B.z + Math.sin(i * 3 + 1) * 6, 0.7); if (B.c >= 10) { set('calm'); clearFalls(); for (const m of spokes) m.visible = false; for (const b of loose()) { b.dead = true; H.fold(b.h, false, 0); } X.AU.jingle('win'); X.AU.sfx('child_giggle', { vol: 1 }); } } }
        }
        if (B.mode === 'play') {
          if (alive && (B.cool -= dt) <= 0) { B.n++; B.cool = (3.4 - k * 1.2) * X.DF().cool; if (B.n % 2) { set('gust'); B.a = Math.atan2(p.z - B.z, p.x - B.x); X.sfxAt('wind_white', B, { vol: 0.7, rate: 1.3 }); } else for (let i = 0; i < 3 + Math.floor(k * 3); i++) drop(p.x + (Math.random() - 0.5) * 8 * (i ? 1 : 0.2), p.z + (Math.random() - 0.5) * 7 * (i ? 1 : 0.2), 'page', { T: 1.15 + i * 0.12, col: '#9aa4ae', snd: 'page', scale: 1.6 }); }
        } else if (B.mode === 'gust') { const n = 3 + Math.floor(k * 2.4), on = B.t > 1.0; spokes.forEach((m, i) => { if (i >= n) { m.visible = false; return; } const a = B.a + i / n * 6.283; lay(m, B.x, B.z, a, 13, 2.2); m.material.opacity = on ? 0.75 : 0.16 + 0.14 * Math.sin(B.t * 18) ** 2; if (on && B.t < 1.3 && alive) { const dx = p.x - B.x, dz = p.z - B.z, u = dx * Math.cos(a) + dz * Math.sin(a), w = Math.abs(-dx * Math.sin(a) + dz * Math.cos(a)); if (u > 1.2 && u < 13 && w < 1.2) hurt(1); } }); if (B.t > 1.45) { for (const m of spokes) m.visible = false; set('play'); } }
        else if (calm && B.t > 3) { done(); return; }
        for (const q of storm) { q.m.visible = !calm || B.t < 1.6; q.a += q.v * dt * (calm ? 0.4 : 1.2 - k * 0.5); const r = q.r + (calm ? B.t * 6 : 0); q.m.position.set(B.x + Math.cos(q.a) * r, q.y + Math.sin(t * 2 + q.a) * 0.4, B.z + Math.sin(q.a) * r * 0.8); q.m.rotation.set(0, q.a, q.a * 1.4); }
        const s = 2.3 - 1.05 * k; B.s += (s - B.s) * (1 - Math.exp(-dt * 3)); B.R.show(B.c >= 10 ? 'bini10' : B.c >= 6 ? 'bini6' : B.c >= 3 ? 'bini3' : 'bini0sad');
        B.R.root.position.set(B.x, calm ? Math.abs(Math.sin(B.t * 6)) * 0.7 : 0.5 + Math.sin(t * 1.6) * 0.2, B.z); toCam(B.R, B.x, B.z); B.R.body.scale.set(B.s, B.s, 1);
      },
      strike(p) { if (B.mode === 'off' || B.mode === 'calm' || !inSwing(p, B, 4.4)) return 0; if (!(B.told > X.G.t)) { B.told = X.G.t + 7; X.note('<small>빈이는 적이 아니야</small>때리지 말고 색을 가져다주자', 2.6); X.sfxAt('child_sniffle', B, { vol: 0.8 }); } return 1; },
      prog: () => (B.c >= 10 ? '열 가지 색이 모두 돌아왔다' : `빈이의 색 ${B.c}/10 · ${NAMES[B.c]}${it?.has ? '을 빈이에게!' : ' 크레용 집기'}`), at: () => (it && !it.has ? go(it.x, it.z) : go(B.x, B.z)), on: () => !['off', 'calm'].includes(B.mode),
      end() { B.mode = 'off'; B.R.root.visible = false; for (const m of spokes) m.visible = false; for (const q of storm) q.m.visible = false; it = null; clearFalls(); },
    };
  })();
  return { queen, octo, snips, golem, twin, bini, fx };
}
