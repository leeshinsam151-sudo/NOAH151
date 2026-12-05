// 종이섬 표류기: the text-choice survival game on the journal sheet. The diorama (scene.js) answers each choice: the
// castaway walks the trails, the light turns with the hours, and what he builds folds up out of the page.
const $ = (id) => document.getElementById(id);
const PHASES = ['아침', '낮', '저녁', '밤'];
const MOOD = ['morning', 'day', 'dusk', 'night'];
const STAT = { hp: '체력', food: '포만', water: '수분', hope: '희망' };
const ITEM = { wood: '나무', coconut: '코코넛', fish: '생선', biscuit: '건빵', bottle: '빈 병', water: '담은 물', rope: '밧줄', canvas: '돛천', knife: '칼', spear: '작살' };
const SHIP_DAYS = { 4: 1, 7: 2, 10: 0, 13: 1, 16: 2 };   // the day a sail shows and the phase it shows in

let I, S, busy = false;
const R = Math.random;
const clamp = (v) => Math.max(0, Math.min(10, v));

// Korean particles that follow the last syllable: 을/를, 으로/로
const jong = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 ? c % 28 : 0; };
const eul = (w) => w + (jong(w) ? '을' : '를');
const euro = (w) => w + (jong(w) && jong(w) !== 8 ? '으로' : '로');
function newState() {
  return { day: 1, phase: 0, hp: 9, food: 6, water: 5, hope: 6,
    inv: { wood: 0, coconut: 0, fish: 0, biscuit: 0, bottle: 0, water: 0, rope: 0, canvas: 0, knife: 0, spear: 0 },
    known: { spring: false, lookout: false }, built: { shelter: false, fire: false, pyre: false, raft: false },
    searches: 0, explores: 0, shipSeen: 0, toldShips: false, over: false };
}

// ---- cut-paper icons (paper-ui.md section 4): the piece, a pale lit edge upper-left, a thin warm dark line --------
function cutPiece(g, path, fill, { core = '#fbf5e6', dark = '#4a2c18', lit = 0.12, line = 0.07 } = {}) {
  g.save(); g.lineJoin = 'round'; g.fillStyle = fill; g.fill(path); g.clip(path);
  const band = new Path2D(); band.rect(-2, -2, 4, 4); band.addPath(path, new DOMMatrix().translate(lit, lit));
  g.fillStyle = core; g.globalAlpha = 0.85; g.fill(band, 'evenodd'); g.globalAlpha = 1;
  g.strokeStyle = dark; g.lineWidth = 2 * line; g.stroke(path); g.restore();
}
const P = (fn) => { const p = new Path2D(); fn(p); return p; };
const ell = (p, x, y, rx, ry, r = 0) => { p.moveTo(x + Math.cos(r) * rx, y + Math.sin(r) * rx); p.ellipse(x, y, rx, ry, r, 0, Math.PI * 2); };
const ICONS = {
  hp: (g) => cutPiece(g, P((p) => { p.moveTo(0, 0.82); p.bezierCurveTo(-1.05, 0.05, -0.75, -0.95, 0, -0.35); p.bezierCurveTo(0.75, -0.95, 1.05, 0.05, 0, 0.82); }), '#c8452d'),
  food: (g) => { cutPiece(g, P((p) => ell(p, 0, 0.1, 0.78, 0.72)), '#7a4a26'); g.fillStyle = '#3a2210'; for (const [x, y] of [[-0.2, -0.15], [0.12, -0.25], [0, 0.08]]) { g.beginPath(); g.arc(x, y, 0.09, 0, 7); g.fill(); } cutPiece(g, P((p) => { p.moveTo(0.1, -0.55); p.quadraticCurveTo(0.6, -1.0, 0.85, -0.6); p.quadraticCurveTo(0.5, -0.5, 0.2, -0.45); }), '#7d9a44', { lit: 0.06, line: 0.05 }); },
  water: (g) => cutPiece(g, P((p) => { p.moveTo(0, -0.92); p.bezierCurveTo(0.35, -0.35, 0.78, 0.05, 0.7, 0.38); p.bezierCurveTo(0.6, 0.95, -0.6, 0.95, -0.7, 0.38); p.bezierCurveTo(-0.78, 0.05, -0.35, -0.35, 0, -0.92); }), '#3f9a9c'),
  hope: (g) => cutPiece(g, P((p) => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i / 10 * Math.PI * 2, r = i % 2 ? 0.4 : 0.92; i ? p.lineTo(Math.cos(a) * r, Math.sin(a) * r + 0.06) : p.moveTo(Math.cos(a) * r, Math.sin(a) * r + 0.06); } p.closePath(); }), '#e3a83a'),
  wood: (g) => { cutPiece(g, P((p) => { p.moveTo(-0.9, -0.05); p.lineTo(0.6, -0.55); p.lineTo(0.85, 0.05); p.lineTo(-0.65, 0.55); p.closePath(); }), '#9a6a3e'); cutPiece(g, P((p) => ell(p, 0.72, -0.25, 0.22, 0.32, -0.3)), '#d9b37a', { lit: 0.05, line: 0.04 }); },
  coconut: (g) => { cutPiece(g, P((p) => ell(p, 0, 0.05, 0.8, 0.74)), '#6b4424'); g.fillStyle = '#2e1a0c'; for (const [x, y] of [[-0.22, -0.2], [0.18, -0.24], [-0.02, 0.06]]) { g.beginPath(); g.arc(x, y, 0.1, 0, 7); g.fill(); } },
  fish: (g) => { cutPiece(g, P((p) => { p.moveTo(-0.55, 0); p.quadraticCurveTo(0, -0.62, 0.62, -0.05); p.lineTo(0.95, -0.4); p.lineTo(0.92, 0.4); p.lineTo(0.62, 0.05); p.quadraticCurveTo(0, 0.62, -0.55, 0); p.closePath(); p.moveTo(-0.55, 0); p.lineTo(-0.92, -0.06); p.lineTo(-0.55, 0.05); }), '#7fa0b0'); g.fillStyle = '#2a1608'; g.beginPath(); g.arc(-0.3, -0.06, 0.07, 0, 7); g.fill(); },
  biscuit: (g) => { cutPiece(g, P((p) => p.roundRect(-0.78, -0.62, 1.56, 1.24, 0.18)), '#d9a45a'); g.fillStyle = '#8a5a2a'; for (const [x, y] of [[-0.35, -0.25], [0.35, -0.25], [0, 0.05], [-0.35, 0.32], [0.35, 0.32]]) { g.beginPath(); g.arc(x, y, 0.08, 0, 7); g.fill(); } },
  bottle: (g) => cutPiece(g, P((p) => { p.moveTo(-0.18, -0.95); p.lineTo(0.18, -0.95); p.lineTo(0.18, -0.45); p.quadraticCurveTo(0.55, -0.3, 0.55, 0.1); p.lineTo(0.55, 0.85); p.lineTo(-0.55, 0.85); p.lineTo(-0.55, 0.1); p.quadraticCurveTo(-0.55, -0.3, -0.18, -0.45); p.closePath(); }), '#b9c7b0'),
  water2: (g) => { ICONS.bottle(g); g.save(); g.beginPath(); g.rect(-0.5, 0.05, 1, 0.76); g.fillStyle = 'rgba(63,154,156,0.85)'; g.fill(); g.restore(); },
  rope: (g) => { g.lineCap = 'round'; for (const [r, c, w] of [[0.62, '#4a2c18', 0.36], [0.62, '#c9a165', 0.24], [0.3, '#4a2c18', 0.36], [0.3, '#d8b77a', 0.24]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0.3, 6.0); g.stroke(); } },
  canvas: (g) => { cutPiece(g, P((p) => { p.moveTo(-0.8, -0.8); p.lineTo(0.75, -0.6); p.lineTo(0.85, 0.75); p.lineTo(0.3, 0.55); p.lineTo(-0.1, 0.85); p.lineTo(-0.75, 0.7); p.closePath(); }), '#eee0c2'); g.fillStyle = 'rgba(178,69,47,0.8)'; g.fillRect(-0.7, -0.1, 1.5, 0.18); },
  knife: (g) => { cutPiece(g, P((p) => { p.moveTo(-0.85, 0.65); p.lineTo(0.55, -0.75); p.quadraticCurveTo(0.85, -0.85, 0.7, -0.5); p.lineTo(-0.6, 0.85); p.closePath(); }), '#c9cfc8'); cutPiece(g, P((p) => { p.moveTo(-0.95, 0.55); p.lineTo(-0.55, 0.95); p.lineTo(-0.3, 0.7); p.lineTo(-0.7, 0.3); p.closePath(); }), '#7a4a2e', { lit: 0.05, line: 0.05 }); },
  spear: (g) => { cutPiece(g, P((p) => { p.moveTo(-0.92, 0.82); p.lineTo(0.55, -0.62); p.lineTo(0.66, -0.5); p.lineTo(-0.8, 0.94); p.closePath(); }), '#a7794e', { lit: 0.04, line: 0.04 }); cutPiece(g, P((p) => { p.moveTo(0.45, -0.5); p.lineTo(0.95, -0.95); p.lineTo(0.62, -0.35); p.closePath(); }), '#c9cfc8', { lit: 0.04, line: 0.05 }); },
};
function icon(name, px, { alpha = 1, clipX = 1 } = {}) {
  const c = document.createElement('canvas'), d = Math.min(3, devicePixelRatio || 1) * px;
  c.width = c.height = d; const g = c.getContext('2d');
  g.setTransform(d / 2.3, 0, 0, d / 2.3, d / 2, d / 2); g.globalAlpha = alpha;
  if (clipX < 1) { g.save(); g.beginPath(); g.rect(-1.2, -1.2, 2.4 * clipX, 2.4); g.clip(); }
  ICONS[name](g);
  if (clipX < 1) g.restore();
  return c;
}

// ---- rendering the sheet ----------------------------------------------------------------------------------------------
function renderStats() {
  const box = $('stats'); box.innerHTML = '';
  for (const k of ['hp', 'food', 'water', 'hope']) {
    const v = S[k], row = document.createElement('div'); row.className = 'stat' + (v <= 2 ? ' low' : '');
    row.title = `${STAT[k]} ${v} / 10`;
    row.appendChild(icon(k, 22));
    const name = document.createElement('span'); name.className = 'name'; name.textContent = STAT[k]; row.appendChild(name);
    const pips = document.createElement('span'); pips.className = 'pips';
    for (let i = 0; i < 5; i++) {   // each pip is two points; a half pip is cut in half; empty ones are a blind print
      const full = v >= (i + 1) * 2, half = !full && v === i * 2 + 1;
      pips.appendChild(full ? icon(k, 15) : half ? halfPip(k) : icon(k, 15, { alpha: 0.22 }));
    }
    row.appendChild(pips);
    const n = document.createElement('i'); n.className = 'num'; n.textContent = v; row.appendChild(n);
    box.appendChild(row);
  }
}
function halfPip(k) { const c = icon(k, 15, { alpha: 0.22 }), h = icon(k, 15, { clipX: 0.5 }); c.getContext('2d').setTransform(1, 0, 0, 1, 0, 0); c.getContext('2d').drawImage(h, 0, 0); return c; }
function renderBag() {
  const box = $('items'); box.innerHTML = '';
  let any = false;
  for (const [k, n] of Object.entries(S.inv)) {
    if (!n) continue; any = true;
    const el = document.createElement('span'); el.className = 'item'; el.title = ITEM[k];
    el.appendChild(icon(k === 'water' ? 'water2' : k, 24));
    el.insertAdjacentHTML('beforeend', `${ITEM[k]}${n > 1 || ['wood', 'coconut', 'fish', 'biscuit', 'water', 'bottle', 'rope'].includes(k) ? ` <i>×${n}</i>` : ''}`);
    box.appendChild(el);
  }
  if (!any) box.innerHTML = '<span class="empty">비어 있다.</span>';
}
function renderHead() {
  $('when').textContent = S.over ? `제 ${S.day}일` : `제 ${S.day}일 · ${PHASES[S.phase]}`;
  $('where').textContent = I.SPOT[I.here]?.name || '';
}
let keyChoices = [];
function show({ title = '', text = [], fx = null, groups = null, choices = [], free = true, cls = '' }) {
  renderHead(); renderStats(); renderBag();
  const page = $('page'); page.className = 'page ' + cls; void page.offsetWidth; page.classList.add('turn');
  let html = title ? `<h2>${title}</h2>` : '';
  for (const t of [].concat(text)) html += t.startsWith('<') ? t : `<p>${t}</p>`;
  if (fx && fx.length) html += `<div class="fx">${fx.join(' · ')}</div>`;
  page.innerHTML = html;
  keyChoices = [];
  const addList = (parent, list) => {
    const wrap = document.createElement('div'); wrap.className = 'choices';
    for (const ch of list) {
      const b = document.createElement('button'); b.className = 'btn' + (ch.primary ? ' primary' : '') + (ch.small ? ' small' : '');
      const n = ch.disabled ? '' : String(keyChoices.length + 1);
      b.innerHTML = `<span class="key">${n}</span><span>${ch.label}</span>${ch.sub ? `<span class="sub">${ch.sub}</span>` : ''}`;
      b.disabled = !!ch.disabled;
      if (!ch.disabled) { keyChoices.push(ch.fn); b.onclick = () => pickChoice(ch.fn); }
      wrap.appendChild(b);
    }
    parent.appendChild(wrap);
  };
  if (groups) for (const gr of groups) {
    if (!gr.list.length) continue;
    const g = document.createElement('div'); g.className = 'group';
    g.innerHTML = `<div class="gname">${gr.name}</div>`; addList(g, gr.list); page.appendChild(g);
  }
  if (choices.length) { const g = document.createElement('div'); g.className = 'group'; addList(g, choices); page.appendChild(g); }
  if (free && !S.over) {
    const fr = freeActions();
    if (fr.length) {
      const g = document.createElement('div'); g.className = 'group';
      g.innerHTML = '<div class="gname">가방에서 꺼내기 · 시간이 흐르지 않음</div>';
      const wrap = document.createElement('div'); wrap.className = 'free';
      for (const f of fr) { const b = document.createElement('button'); b.className = 'btn small'; b.innerHTML = `<span>${f.label}</span>`; b.onclick = () => { f.fn(); I.flap({ size: 0.12 }); }; wrap.appendChild(b); }
      g.appendChild(wrap); page.appendChild(g);
    }
  }
  $('sheet').querySelector('.sheet-inner').scrollTop = 0;
}
function pickChoice(fn) { if (busy) return; busy = true; setTimeout(() => (busy = false), 250); I.flap(); fn(); }
addEventListener('keydown', (e) => {
  const n = Number(e.key); if (!n || e.metaKey || e.ctrlKey || e.altKey) return;
  if (keyChoices[n - 1]) { e.preventDefault(); pickChoice(keyChoices[n - 1]); }
});

// ---- effects ---------------------------------------------------------------------------------------------------------
// apply changes and describe them in one printed line
function apply(ch) {
  const out = [];
  for (const [k, d] of Object.entries(ch)) {
    if (!d) continue;
    if (k in STAT) { const before = S[k]; S[k] = clamp(S[k] + d); const real = S[k] - before; if (real) out.push(`${STAT[k]} <b>${real > 0 ? '+' : '−'}${Math.abs(real)}</b>`); }
    else if (k in S.inv) { const before = S.inv[k]; S.inv[k] = Math.max(0, S.inv[k] + d); const real = S.inv[k] - before; if (real) out.push(`${ITEM[k]} <b>${real > 0 ? '+' : '−'}${Math.abs(real)}</b>`); }
  }
  return out;
}
const has = (k, n = 1) => S.inv[k] >= n;
const need = (req) => Object.entries(req).filter(([k, n]) => S.inv[k] < n).map(([k, n]) => `${ITEM[k]} ${n}`);
const needSub = (req) => { const m = need(req); return m.length ? `필요: ${m.join(', ')}` : Object.entries(req).map(([k, n]) => `${ITEM[k]} ${n}`).join(' · '); };

// free actions: eat and drink from the bag (no time passes)
function freeActions() {
  const f = [], refresh = (fx, line) => { last = { ...last, fx: [...(fx || [])], text: [...[].concat(last.text || []), `<p><i>${line}</i></p>`].slice(-6) }; if (!checkDeath()) show(last); };
  if (has('coconut')) f.push({ label: '코코넛 깨 먹기', fn: () => refresh(apply({ coconut: -1, food: 2, water: 2 }), '돌로 코코넛을 깨서 달큰한 물과 속살을 먹었다.') });
  if (has('biscuit')) f.push({ label: '건빵 먹기', fn: () => refresh(apply({ biscuit: -1, food: 3, water: -1 }), '눅눅하지만 건빵은 건빵이다. 목이 조금 마르다.') });
  if (has('fish')) {
    if (S.built.fire) f.push({ label: '생선 구워 먹기', fn: () => refresh(apply({ fish: -1, food: 4, hope: 1 }), '모닥불에 구운 생선. 섬에 온 뒤로 가장 사람다운 식사였다.') });
    else f.push({ label: '날생선 먹기', fn: () => { const sick = R() < 0.4; refresh(apply({ fish: -1, food: 2, hp: sick ? -2 : 0 }), sick ? '비린 살점을 억지로 삼켰다. 속이 뒤집힌다.' : '비리지만 배는 찼다.'); } });
  }
  // a bottle: the stat and the item share the name 'water', so it is handled apart from apply()
  if (has('water')) f.push({ label: '담은 물 마시기', fn: () => { S.inv.water--; S.inv.bottle++; const before = S.water; S.water = clamp(S.water + 4); refresh([`수분 <b>+${S.water - before}</b>`, `담은 물 <b>−1</b>`], '병에 담아 둔 샘물을 아껴 마셨다.'); } });
  return f;
}
let last = {};
function page(p) { last = p; show(p); if (checkDeath()) return true; return false; }

// ---- the day: actions by place ----------------------------------------------------------------------------------------
function actions() {
  const A = [];
  const at = (place, label, sub, fn, ok = true) => A.push({ place, label, sub, fn, disabled: !ok });
  // the wreck
  at('wreck', '부서진 배의 잔해를 뒤진다', S.searches >= 4 ? '거의 다 뒤졌다' : '', () => act('wreck', searchWreck));
  at('wreck', '바위틈에서 조개와 게를 줍는다', '', () => act('wreck', () => { const pinch = R() < 0.3; return { title: '물때', text: pinch ? '게 한 마리가 손가락을 물고 늘어졌다. 그래도 조개 몇 개는 건졌다.' : '썰물이 남긴 웅덩이에서 조개를 한 줌 주워 그 자리에서 먹었다.', fx: apply({ food: 2, hp: pinch ? -1 : 0 }) }; }));
  if (has('spear')) at('wreck', '작살로 물고기를 잡는다', '', () => act('wreck', () => { const ok = R() < 0.62; return { title: '얕은 바다', text: ok ? '물이 무릎까지 오는 곳에서 숨을 죽이고 기다렸다. 작살 끝에 은빛 물고기가 퍼덕인다.' : '물고기 그림자는 매번 작살보다 반 박자 빨랐다.', fx: apply({ fish: ok ? (R() < 0.4 ? 2 : 1) : 0, hope: ok ? 1 : -1 }) }; }));
  if (!S.built.raft) at('wreck', '뗏목을 엮는다', needSub({ wood: 8, rope: 2, canvas: 1 }), () => act('wreck', () => { S.built.raft = true; I.build('raft'); return { title: '뗏목', text: ['통나무 여덟 개를 밧줄로 묶고 돛천을 돛대에 매달았다. 모래 위에 작은 뗏목이 섰다.', '이제 바다로 나갈 수 있다. 다만 바다는 섬보다 훨씬 넓다.'], fx: apply({ wood: -8, rope: -2, canvas: -1, hope: 2 }) }; }), !need({ wood: 8, rope: 2, canvas: 1 }).length);
  else at('wreck', '뗏목을 띄워 바다로 나간다', '되돌아올 수 없다', () => act('wreck', raftEnding));
  at('wreck', '바닷물을 떠 마신다', '', () => act('wreck', () => ({ title: '소금물', text: '목이 타서 바닷물을 들이켰다. 짠맛이 혀를 할퀴고, 갈증은 오히려 더 심해졌다. 다시는 하지 말자.', fx: apply({ water: 1, hp: -2, hope: -1 }) })));
  // the grove
  at('grove', '야자나무에 올라 코코넛을 딴다', '', () => act('grove', () => { const fall = R() < 0.28; return { title: '야자나무', text: fall ? '중간쯤에서 손이 미끄러져 모래 위로 떨어졌다. 다행히 코코넛 하나는 같이 떨어졌다.' : '껍질에 발바닥을 대고 한 칸씩 올라갔다. 묵직한 코코넛이 툭툭 떨어진다.', fx: apply({ coconut: fall ? 1 : 2 + (R() < 0.3 ? 1 : 0), hp: fall ? -1 : 0 }) }; }));
  at('grove', '마른 나무를 모은다', S.inv.knife ? '칼이 있으면 더 많이' : '', () => act('grove', () => ({ title: '땔감', text: S.inv.knife ? '칼로 마른 가지를 쳐내 한 아름 묶었다.' : '맨손으로 부러뜨릴 수 있는 가지만 주워 모았다.', fx: apply({ wood: S.inv.knife ? 3 + (R() < 0.4 ? 1 : 0) : 2, water: -1 }) })));
  at('grove', '숲 깊숙이 들어가 본다', !S.known.spring || !S.known.lookout ? '무언가 있을지도' : '', () => act('grove', explore));
  // the spring
  if (S.known.spring) {
    at('spring', '샘물을 실컷 마신다', '', () => act('spring', () => ({ title: '샘', text: '차갑고 달다. 두 손으로 떠서 몇 번이고 마셨다.', fx: apply({ water: 10, hope: 1 }) })));
    at('spring', '빈 병에 물을 담는다', has('bottle') ? `병 ${S.inv.bottle}개` : '필요: 빈 병', () => act('spring', () => { const n = S.inv.bottle; return { title: '물 긷기', text: `빈 병 ${n}개에 샘물을 가득 채웠다. 마시는 김에 배도 채웠다.`, fx: [...apply({ bottle: -n }), (S.inv.water += n, `담은 물 <b>+${n}</b>`), ...apply({ water: 3 })] }; }), has('bottle'));
    at('spring', '샘가에서 몸을 씻고 쉰다', '', () => act('spring', () => ({ title: '맑은 물', text: '소금기와 모래를 씻어내니 비로소 사람 같다. 물소리를 들으며 잠깐 눈을 붙였다.', fx: apply({ hope: 2, hp: 1 }) })));
  }
  // the camp
  if (!S.built.shelter) at('camp', '쉼터를 짓는다', needSub({ wood: 4, rope: 1 }), () => act('camp', () => { S.built.shelter = true; I.build('shelter'); return { title: '쉼터', text: ['나무 기둥을 세우고 밧줄로 묶은 뒤, 야자 잎을 겹겹이 얹었다. 비 한 줄기쯤은 막아 줄 지붕이다.', '이제 밤이 조금 덜 무섭다.'], fx: apply({ wood: -4, rope: -1, hope: 2 }) }; }), !need({ wood: 4, rope: 1 }).length);
  if (!S.built.fire) at('camp', '불을 피운다', needSub({ wood: 2 }) + (S.inv.knife ? '' : ' · 마찰로'), () => act('camp', lightFire), has('wood', 2));
  else at('camp', '모닥불에 나무를 더 넣는다', needSub({ wood: 1 }), () => act('camp', () => ({ title: '불씨', text: '불길이 다시 높아졌다. 탁탁 튀는 소리가 이상하게 위로가 된다.', fx: apply({ wood: -1, hope: 1 }) })), has('wood'));
  if (!S.inv.spear) at('camp', '작살을 깎는다', needSub({ knife: 1, wood: 1 }), () => act('camp', () => ({ title: '작살', text: '곧은 가지 끝을 칼로 갈라 뾰족하게 다듬었다. 바다에서 쓸 만하겠다.', fx: apply({ wood: -1, spear: 1 }) })), has('knife') && has('wood'));
  at('camp', '쉬면서 기운을 차린다', S.built.shelter ? '쉼터에서' : '', () => act('camp', () => ({ title: '휴식', text: S.built.shelter ? '쉼터 그늘에 누워 한참을 잤다. 몸이 한결 가볍다.' : '뜨거운 모래 위에서 쉬는 건 쉬는 것 같지 않았다.', fx: apply({ hp: S.built.shelter ? 3 : 1, hope: S.built.shelter ? 1 : 0, water: -1 }) })));
  // the lookout
  if (S.known.lookout) {
    if (!S.built.pyre) at('lookout', '봉화대를 쌓는다', needSub({ wood: 5, rope: 1 }), () => act('lookout', () => { S.built.pyre = true; I.build('pyre'); return { title: '봉화대', text: ['절벽 끝에 장작을 원뿔처럼 세우고 밧줄로 묶었다. 꼭대기에는 돛천 조각을 깃발처럼 달았다.', '배가 보이면, 여기에 불을 붙이면 된다.'], fx: apply({ wood: -5, rope: -1, hope: 2 }) }; }), !need({ wood: 5, rope: 1 }).length);
    at('lookout', '수평선을 살핀다', '', () => act('lookout', watchSea));
    at('lookout', '바위틈의 새알을 찾는다', '', () => act('lookout', () => { const peck = R() < 0.45; return { title: '갈매기 둥지', text: peck ? '알을 줍자마자 갈매기가 머리 위로 내리꽂혔다. 이마가 쓰라리다.' : '바위틈 둥지에서 얼룩덜룩한 알을 몇 개 찾아 그 자리에서 먹었다.', fx: apply({ food: peck ? 1 : 3, hp: peck ? -1 : 0 }) }; }));
  }
  return A;
}
function hubGroups() {
  const A = actions(), order = ['camp', 'wreck', 'grove', 'spring', 'lookout'];
  return order.map((p) => ({ name: (p === I.here ? '● ' : '') + I.SPOT[p].name, list: A.filter((a) => a.place === p) }));
}
function hub(intro) {
  I.setMood(MOOD[S.phase]);
  const t = intro || [`${PHASES[S.phase]}이 되었다. 무엇을 할까?`];
  page({ text: t, groups: hubGroups() });
}

// doing something somewhere: walk there, read the result, then time passes
function act(place, fn) {
  const secs = I.travel(place);
  I.look(place);
  const r = fn();
  if (S.over) { if (r) show({ cls: 'ending', ...r, free: false }); return; }   // an ending that returns its page (the raft) is shown here
  const going = secs > 0.5 ? [`<p class="fx" style="border:0;padding:0">— ${euro(I.SPOT[place].name)} 걸어간다.</p>`] : [];
  page({ title: r.title, text: [...going, ...[].concat(r.text)], fx: r.fx, choices: r.choices || [{ label: '계속', primary: true, fn: advance }] });
}
function searchWreck() {
  S.searches++;
  const n = S.searches;
  if (n === 1) return { title: '잔해', text: ['선실이었던 자리의 판자를 젖히자 기름 먹인 상자가 나왔다. 칼 한 자루, 둘둘 말린 밧줄, 접힌 돛천.', '내 것이 아니었던 물건들이 이제 내 전 재산이다.'], fx: apply({ knife: 1, rope: 1, canvas: 1, hope: 1 }) };
  if (n === 2) return { title: '잔해', text: '뒤집힌 나무통 아래에서 마개 달린 빈 병 두 개와 젖지 않은 건빵 봉지를 찾았다.', fx: apply({ bottle: 2, biscuit: 2 }) };
  if (n === 3) return { title: '잔해', text: '돛대 밑동에 감겨 있던 밧줄을 풀어내고, 쓸 만한 판자도 몇 장 뜯어냈다.', fx: apply({ rope: 1, wood: 2 }) };
  const hurt = R() < 0.25;
  return { title: '잔해', text: hurt ? '삭은 판자가 부러지며 녹슨 못에 팔을 긁혔다. 건진 건 나뭇조각 하나.' : '파도에 실려 온 판자 몇 장을 더 건졌다. 배는 점점 뼈대만 남는다.', fx: apply({ wood: hurt ? 1 : 2, hp: hurt ? -1 : 0, rope: !hurt && R() < 0.3 ? 1 : 0 }) };
}
function explore() {
  S.explores++;
  if (!S.known.spring) { S.known.spring = true; return { title: '물소리', text: ['덩굴을 헤치고 들어가자 졸졸 물 흐르는 소리가 났다. 바위 사이에서 맑은 샘이 솟고 있었다.', '살았다. 적어도 목말라 죽지는 않겠다.'], fx: [...apply({ water: 4, hope: 2 }), '<b>새 장소: 숲속의 샘</b>'] }; }
  if (!S.known.lookout) { S.known.lookout = true; return { title: '오르막', text: ['동쪽으로 난 오르막을 따라가니 검은 바위 절벽이 나왔다. 섬 전체와 바다가 한눈에 내려다보인다.', '배가 지나간다면, 여기서 가장 먼저 보일 것이다.'], fx: [...apply({ hope: 2, water: -1 }), '<b>새 장소: 동쪽 절벽</b>'] }; }
  const roll = R();
  if (roll < 0.4) { const bad = R() < 0.45; return { title: '붉은 열매', text: bad ? '처음 보는 붉은 열매를 먹었다. 얼마 지나지 않아 배가 비틀리듯 아팠다.' : '새들이 쪼아 먹던 붉은 열매를 따 먹었다. 시큼하고 달다.', fx: apply({ food: 2, hp: bad ? -2 : 0 }) }; }
  if (roll < 0.7) return { title: '숲의 흔적', text: '나무 둥치에 새겨진 오래된 칼자국을 발견했다. 누군가 이 섬에 있었다. 그리고 떠났다.', fx: apply({ hope: 1, wood: 1 }) };
  return { title: '길을 잃다', text: '같은 나무를 세 번째 지나치고서야 해가 기울어 방향을 잡았다. 헛걸음이었다.', fx: apply({ water: -1, hope: -1 }) };
}
function lightFire() {
  const chance = S.inv.knife ? 0.8 : 0.35;
  if (R() < chance) {
    S.built.fire = true; I.build('fire');
    return { title: '불', text: [S.inv.knife ? '칼등으로 돌을 긁어 튄 불똥이 마른 섬유에 옮겨붙었다.' : '손바닥이 벗겨지도록 막대를 비볐다. 마침내 연기가 피어올랐다.', '작은 불꽃이 일어섰다. 혼자가 아닌 것 같은 기분이 든다.'], fx: apply({ wood: -2, hope: 3 }) };
  }
  return { title: '연기만', text: S.inv.knife ? '불똥은 튀었지만 바람이 매번 꺼뜨렸다.' : '막대를 비비다 손바닥만 벗겨졌다. 연기 한 줄기도 오르지 않는다.', fx: apply({ wood: -1, hope: -1, hp: S.inv.knife ? 0 : -1 }) };
}
function watchSea() {
  const next = Object.keys(SHIP_DAYS).map(Number).find((d) => d > S.day || (d === S.day && SHIP_DAYS[d] >= S.phase));
  if (!S.toldShips && S.day >= 2) { S.toldShips = true; return { title: '수평선', text: ['한참을 바라보니 저 멀리 가느다란 연기 한 줄이 지나간다. 이 섬 근처로 배가 다니는 항로가 있는 모양이다.', `며칠에 한 번은 지나갈 것이다. 그때 내가 여기 있다는 걸 알릴 수만 있다면.`], fx: apply({ hope: 2 }) }; }
  const near = next && next - S.day <= 1;
  return { title: '수평선', text: near ? '바람 냄새가 바뀌었다. 곧 무언가 지나갈 것 같은 예감이 든다.' : '파도와 구름뿐이다. 그래도 지켜보는 일을 멈출 수 없다.', fx: apply({ hope: 1 }) };
}

// ---- time passes ---------------------------------------------------------------------------------------------------------
function decay() {
  const fx = [];
  fx.push(...apply({ water: -1, food: S.phase === 0 ? 0 : -1 }));
  if (S.water === 0) fx.push(...apply({ hp: -2 }));
  if (S.food === 0) fx.push(...apply({ hp: -1 }));
  if (S.hope === 0) fx.push(...apply({ hp: -1 }));
  return fx;
}
function advance() {
  if (S.over) return;
  const fx = decay();
  if (checkDeath()) return;
  S.phase++;
  if (S.phase === 3) return night(fx);
  if (shipNow()) return shipEvent(fx);
  I.setMood(MOOD[S.phase]);
  hub([`${PHASES[S.phase]}이 되었다. 해가 ${S.phase === 1 ? '높이 떴다' : '기울기 시작한다'}.`, fx.length ? `<div class="fx">${fx.join(' · ')}</div>` : '']);
}
const shipNow = () => SHIP_DAYS[S.day] === S.phase;
function night(fx0) {
  I.setMood('night');
  I.travel('camp'); I.look('camp', { dist: 40 });
  const text = [], fx = [...fx0];
  if (S.built.fire) {
    if (has('wood')) { fx.push(...apply({ wood: -1, hope: 1 })); text.push('모닥불에 마지막 장작을 얹고 불가에 앉았다.'); }
    else { S.built.fire = false; I.build('fire', false); text.push('장작이 다 떨어져 모닥불이 사그라들었다. 내일 다시 피워야 한다.'); fx.push(...apply({ hope: -1 })); }
  }
  const r = R();
  if (r < 0.24) {
    text.push('<b>폭풍.</b> 자정 무렵 비바람이 섬을 할퀴었다.');
    if (S.built.shelter) text.push('쉼터 지붕이 몇 번이나 들썩였지만 버텨 주었다.');
    else fx.push(...apply({ hp: -2, hope: -1 })), text.push('몸을 피할 곳이 없어 바위 그늘에 웅크린 채 밤을 새웠다.');
    if (S.built.fire && R() < 0.5) { S.built.fire = false; I.build('fire', false); text.push('모닥불은 빗물에 꺼져 버렸다.'); }
  } else if (r < 0.44) {
    text.push('<b>추운 밤.</b> 바닷바람이 뼛속까지 스민다.');
    if (S.built.fire) text.push('불 곁이라 견딜 만했다.'); else fx.push(...apply({ hp: -1, hope: -1 })), text.push('이를 딱딱 부딪치며 몸을 웅크렸다.');
  } else if (r < 0.62) {
    text.push('<b>별이 쏟아지는 밤.</b> 이렇게 많은 별은 처음 본다. 어딘가에서 누군가도 이 별을 보고 있겠지.'); fx.push(...apply({ hope: 1 }));
  } else if (r < 0.78 && (has('coconut') || has('biscuit') || has('fish'))) {
    const k = has('fish') ? 'fish' : has('biscuit') ? 'biscuit' : 'coconut';
    text.push(`<b>도둑.</b> 새벽에 바스락거리는 소리에 깨 보니, 게들이 ${eul(ITEM[k])} 끌고 가고 있었다.`); fx.push(...apply({ [k]: -1 }));
  } else {
    const good = R() < 0.6;
    text.push(good ? '<b>꿈.</b> 집 부엌에서 누군가 내 이름을 불렀다. 깨고 나서도 목소리가 귀에 남았다.' : '<b>악몽.</b> 끝없이 가라앉는 꿈을 꿨다. 숨을 헐떡이며 깼다.'); fx.push(...apply({ hope: good ? 1 : -1 }));
  }
  if (S.built.shelter) fx.push(...apply({ hp: 1 })); else fx.push(...apply({ hope: -1 }));
  if (checkDeath()) return;
  page({ title: `제 ${S.day}일, 밤`, text, fx, free: true, choices: [{ label: '잠든다', primary: true, fn: dawn }] });
}
function dawn() {
  const fx = decay();
  if (checkDeath()) return;
  S.day++; S.phase = 0;
  if (shipNow()) return shipEvent(fx);
  I.setMood('morning');
  hub([`제 ${S.day}일의 해가 떴다. ${S.day === 2 ? '어제 일이 꿈이 아니었다는 걸 확인하는 데 한참 걸렸다.' : S.built.shelter ? '쉼터 틈으로 햇살이 새어든다.' : '모래가 데워지기 시작한다.'}`, fx.length ? `<div class="fx">${fx.join(' · ')}</div>` : '']);
}

// ---- a sail on the horizon ------------------------------------------------------------------------------------------------
function shipEvent(fx) {
  S.shipSeen++;
  I.setMood(MOOD[S.phase]);
  I.build('ship'); I.look('sea');
  const final = S.shipSeen >= 3;
  const ch = [];
  if (S.built.pyre) ch.push({ label: '절벽으로 달려가 봉화에 불을 붙인다', sub: S.built.fire ? '모닥불의 불씨로' : S.inv.knife ? '칼과 돌로' : '불씨가 없다', fn: () => signal('pyre') });
  if (has('canvas')) ch.push({ label: '해변에서 돛천을 깃발처럼 흔든다', fn: () => signal('flag') });
  ch.push({ label: '해변으로 달려가 목이 터져라 소리친다', fn: () => signal('shout') });
  page({ title: '돛이다!', text: [`${PHASES[S.phase]}, 동쪽 수평선에 하얀 돛이 떠올랐다. ${final ? '이번엔 섬 쪽으로 꽤 가까이 다가온다.' : '배는 섬을 비껴가는 항로 위에 있다.'}`, '지금이다. 무엇이든 해야 한다.'], fx, choices: ch, free: false });
}
function signal(how) {
  const final = S.shipSeen >= 3;
  let ok = false, text;
  if (how === 'pyre') {
    I.travel('lookout'); I.look('lookout', { dist: 44 });
    const spark = S.built.fire || (S.inv.knife && R() < 0.75);
    if (spark) { I.build('pyreFire'); ok = true; text = ['숨이 턱까지 차오르도록 절벽을 올라 봉화대에 불을 던졌다. 마른 장작이 단숨에 불기둥이 되어 하늘로 검은 연기를 밀어 올린다.']; }
    else text = ['봉화대에 닿았지만 불똥이 마른 풀에 옮겨붙지 않는다. 손이 떨려 돌이 자꾸 미끄러진다.'];
  } else if (how === 'flag') {
    I.travel('wreck'); I.look('wreck');
    ok = R() < (final ? 0.7 : 0.3);
    text = ['돛천을 막대에 묶어 머리 위로 크게 휘둘렀다. 붉은 줄무늬가 바람에 펄럭인다.'];
  } else {
    I.travel('wreck'); I.look('wreck');
    ok = R() < (final ? 0.25 : 0.04);
    text = ['물가로 달려가 소리를 질렀다. 파도 소리가 목소리를 삼킨다.'];
  }
  if (ok) return rescue(how, text);
  setTimeout(() => I.build('ship', false), 2600);
  page({ title: '멀어지는 돛', text: [...text, '배는 그대로 수평선 너머로 미끄러져 갔다. 한참을 그 자리에 서 있었다.', final ? '하지만 바다에는 다른 배도 다닌다. 다음엔 꼭.' : '다음 배가 올 때까지, 준비를 해야 한다.'], fx: apply({ hope: -2 }), choices: [{ label: '계속', primary: true, fn: () => { if (S.phase === 3) night([]); else hub(); } }] });
}
function rescue(how, text) {
  S.over = true;
  const title = how === 'pyre' ? '봉화의 연기' : how === 'flag' ? '흰 돛과 붉은 줄' : '목소리';
  setTimeout(() => I.look('sea'), 3800);
  show({ cls: 'ending', title: '', text: [`<h1>${title}</h1>`, ...text, '배가 천천히 뱃머리를 돌렸다. 작은 보트 하나가 내려지고, 노 젓는 사람들이 손을 흔든다.', `${S.day}일 만에 처음으로 다른 사람의 목소리를 들었다. 나는 모래 위에 주저앉아 웃었는지 울었는지 모르겠다.`, `<div class="fx">구조됨 · ${S.day}일째 · 체력 ${S.hp} · 희망 ${S.hope}</div>`], choices: [{ label: '다시 표류하기', primary: true, fn: restart }], free: false });
}
function raftEnding() {
  S.over = true;
  I.build('raft', false);
  setTimeout(() => I.look('raft'), 600);
  setTimeout(() => { I.H.hero.group.visible = false; }, 1600);   // he went with it
  const supplies = S.inv.water * 2 + S.water + S.food + (has('coconut') ? S.inv.coconut * 2 : 0) + (has('biscuit') ? 3 : 0);
  const ok = R() < Math.min(0.85, 0.2 + supplies * 0.03);
  return { title: '', text: ok
    ? ['<h1>스스로 연 바닷길</h1>', '뗏목은 사흘 밤낮을 떠돌았다. 물이 바닥나던 날 아침, 고깃배의 그물 부표가 눈앞에 떠 있었다.', '어부들은 나를 반쯤 죽은 사람처럼 끌어올렸다. 나는 살아 있었다.', `<div class="fx">탈출 성공 · ${S.day}일째</div>`]
    : ['<h1>넓은 바다</h1>', '섬이 손톱만 해지고, 이내 보이지 않게 되었다. 바다는 생각보다 훨씬 넓었다.', '뗏목은 조류를 따라 어딘가로 흘러갔다. 그 뒤의 일은 아무도 모른다.', `<div class="fx">실종 · ${S.day}일째 · 물과 식량을 더 챙겼어야 했다</div>`],
  choices: [{ label: '다시 표류하기', primary: true, fn: restart }] };
}
function checkDeath() {
  if (S.hp > 0 || S.over) return false;
  S.over = true;
  I.setMood('night');
  const cause = S.water === 0 ? '갈증' : S.food === 0 ? '굶주림' : S.hope === 0 ? '절망' : '상처';
  const subj = cause + (cause === '상처' ? '가' : '이');
  show({ cls: 'ending', text: ['<h1>종이섬의 일부가 되다</h1>', `${S.day}일째 ${PHASES[S.phase]}, 더는 일어날 수 없었다. ${subj} 마지막 힘까지 가져갔다.`, '야자 잎이 바람에 사각거렸다. 파도는 아무 일 없다는 듯 모래를 쓸었다.', `<div class="fx">사망 · ${S.day}일째 · 원인: ${cause}</div>`], choices: [{ label: '다시 표류하기', primary: true, fn: restart }], free: false });
  return true;
}

// ---- start ----------------------------------------------------------------------------------------------------------------
function restart() { location.reload(); }
function intro() {
  page({ title: '', text: ['<div class="title"><div class="label">종이 디오라마 생존기</div><h1>종이섬 표류기</h1><div class="sub">열흘을 버티거나, 그 전에 섬을 떠나거나</div></div>',
    '폭풍이 지나간 뒤, 작은 화물선은 암초에 걸려 두 동강이 났다. 정신을 차렸을 때 나는 이름 모를 섬의 모래 위에 누워 있었다.',
    '<p class="fx" style="border:0;padding:0">선택지를 누르거나 숫자 키를 눌러 고른다. 체력, 포만, 수분, 희망 중 체력이 바닥나면 끝이다. 며칠에 한 번, 배가 지나간다.</p>'],
  choices: [{ label: '눈을 뜬다', primary: true, fn: wake }], free: false });
}
function wake() {
  I.reveal();
  setTimeout(() => I.look('wreck'), 900);
  $('hint').classList.add('gone');
  page({ title: '제 1일, 해변', text: ['입안 가득 모래 맛이 난다. 몸을 일으키자 부서진 배의 옆구리가 모래에 처박혀 있는 게 보인다.', '바다 쪽으로는 아무것도 없다. 섬 안쪽으로는 야자나무가 빽빽하다.', '해가 머리 위로 오르기 전에, 무엇부터 해야 할까.'], groups: hubGroups() });
}
function boot() {
  I = window.ISLAND; S = newState();
  const resize = () => {
    const wide = innerWidth > innerHeight, sw = $('sheet').getBoundingClientRect();
    if (wide) I.setInset(sw.width, 0); else I.setInset(0, sw.height);
  };
  addEventListener('resize', resize);
  $('hint').textContent = '';
  requestAnimationFrame(() => { $('sheet').classList.add('open'); resize(); });
  intro();
}
if (window.ISLAND) boot(); else addEventListener('island-ready', boot, { once: true });
// a read-only handle for automated checks (state and the current page's choices)
window.__game = { get S() { return S; }, choose: (n) => keyChoices[n - 1] && pickChoice(keyChoices[n - 1]) };
