// 경기장(맵) 만들기와 높낮이 충돌 판정
// 모든 지형은 "덩어리(solid)"로 표현한다: 바닥 높이 base부터 윗면 top까지 차 있는 상자.
// 경사로(ramp)는 윗면 높이가 한쪽 방향으로 점점 높아지는 덩어리다.
window.BF = window.BF || {};

BF.STEP = 0.45; // 이 높이까지는 그냥 걸어 올라간다
BF.MAP_GROW = 2; // 한 구역을 맵 데이터의 두 배로 만들고, 구역 2 × 2를 이어 붙인다 (전체는 네 배)

// 인원수에 따른 맵 크기 배율 (2명 기준 1)
BF.mapScale = function (players) {
  if (players <= 2) return 1;
  if (players <= 4) return 1.2;
  if (players <= 6) return 1.4;
  return 1.6;
};

BF.makeTexture = function (draw, size) {
  size = size || 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  return t;
};

// 덩어리 윗면 높이 (경사로면 위치에 따라 다름)
BF.topAt = function (s, x, z) {
  if (!s.ramp) return s.top;
  const r = s.ramp;
  const v = r.axis === 'x' ? x : z;
  let t = (v - r.from) / (r.to - r.from);
  t = Math.max(0, Math.min(1, t));
  return r.h0 + (r.h1 - r.h0) * t;
};

BF.Arena = class {
  constructor(scene, mapId, players) {
    const def = BF.MAPS[mapId];
    const k = BF.mapScale(players) * BF.MAP_GROW;
    this.def = def;
    this.id = mapId;
    this.sx = k;
    this.sz = k;
    // 원래 배치(한 구역)를 2 × 2로 이어 붙여 가로세로 두 배로 만든다
    this.qw = def.size.w * k;
    this.qd = def.size.d * k;
    this.w = this.qw * 2;
    this.d = this.qd * 2;
    this.hw = this.w / 2;
    this.hd = this.d / 2;
    this.ox = 0; this.oz = 0; this.mx = 1; this.mz = 1;
    this.solids = [];
    this.meshes = [];
    this.ramps = [];
    this.animated = [];
    this.scene = scene;
    this._mats = {};
    this.build();
  }

  // ----- 판정 -----
  // 덩어리 s가 높이 y에 있는 캐릭터를 (cx, cz 지점에서) 막는지
  blocksAt(s, cx, cz, y) {
    if (s.base >= y + BF.FIGHTER.height) return false; // 머리 위에 있음
    if (!s.walkable) return s.top > y + 0.05;
    return BF.topAt(s, cx, cz) > y + BF.STEP;
  }

  // 원(캐릭터)이 막는 지형과 얼마나 겹치는지. 0이면 안 겹침.
  penetration(x, z, r, y) {
    let pen = Math.max(0, Math.abs(x) - (this.hw - r), Math.abs(z) - (this.hd - r));
    for (const s of this.solids) {
      const cx = Math.max(s.minX, Math.min(x, s.maxX));
      const cz = Math.max(s.minZ, Math.min(z, s.maxZ));
      const dx = x - cx, dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (!this.blocksAt(s, cx, cz, y)) continue;
      const depth = d2 > 0 ? r - Math.sqrt(d2) : r + Math.min(x - s.minX, s.maxX - x, z - s.minZ, s.maxZ - z);
      if (depth > pen) pen = depth;
    }
    return pen;
  }

  blocked(x, z, r, y) { return this.penetration(x, z, r, y) > 1e-4; }

  // 지형에 파묻힌 캐릭터를 밖으로 밀어낸다 (건물 사이 끼임 방지)
  resolve(pos, r) {
    for (let it = 0; it < 4; it++) {
      let moved = false;
      for (const s of this.solids) {
        const cx = Math.max(s.minX, Math.min(pos.x, s.maxX));
        const cz = Math.max(s.minZ, Math.min(pos.z, s.maxZ));
        const dx = pos.x - cx, dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r - 1e-6 || !this.blocksAt(s, cx, cz, pos.y)) continue;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2), push = r - d + 1e-3;
          pos.x += dx / d * push;
          pos.z += dz / d * push;
        } else {
          const opts = [[s.minX - r - 1e-3 - pos.x, 0], [s.maxX + r + 1e-3 - pos.x, 0], [0, s.minZ - r - 1e-3 - pos.z], [0, s.maxZ + r + 1e-3 - pos.z]];
          opts.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
          pos.x += opts[0][0];
          pos.z += opts[0][1];
        }
        moved = true;
      }
      pos.x = Math.max(-this.hw + r, Math.min(this.hw - r, pos.x));
      pos.z = Math.max(-this.hd + r, Math.min(this.hd - r, pos.z));
      if (!moved) break;
    }
  }

  // 발밑 높이: 높이 y에 있는 캐릭터가 설 수 있는 가장 높은 면.
  // 발 반쪽(rs)만 걸쳐도 서 있을 수 있다.
  groundAt(x, z, y, rs) {
    rs = rs || 0;
    let g = 0;
    for (const s of this.solids) {
      if (x < s.minX - rs || x > s.maxX + rs || z < s.minZ - rs || z > s.maxZ + rs) continue;
      if (!s.walkable) continue;
      const t = BF.topAt(s, Math.max(s.minX, Math.min(x, s.maxX)), Math.max(s.minZ, Math.min(z, s.maxZ)));
      if (t <= y + BF.STEP && t > g) g = t;
    }
    return g;
  }

  // 점(물풍선)이 지형 안에 있는지
  pointSolid(x, z, y, pad) {
    pad = pad || 0;
    if (y < 0) return true;
    for (const s of this.solids) {
      if (!s.blocksBalloon) continue;
      if (x < s.minX - pad || x > s.maxX + pad || z < s.minZ - pad || z > s.maxZ + pad) continue;
      if (y > s.base - pad && y < BF.topAt(s, x, z) + pad) return true;
    }
    return false;
  }

  // 두 점 사이 시야가 막혔는지
  lineBlocked(a, b) {
    const n = Math.ceil(a.distanceTo(b) / 0.3);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (this.pointSolid(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, a.y + (b.y - a.y) * t)) return true;
    }
    return false;
  }

  // ----- 좌표 변환 (구역 위치, 좌우/앞뒤 뒤집기, 배율) -----
  X(x) { return this.ox + this.mx * x * this.sx; }
  Z(z) { return this.oz + this.mz * z * this.sz; }
  W(w) { return w * this.sx; }
  D(d) { return d * this.sz; }

  // 색마다 툰 재질 하나씩 재사용
  tm(color, extra) {
    if (extra) return BF.toon(color, extra);
    return this._mats[color] || (this._mats[color] = BF.toon(color));
  }

  // 화면에 보이는 조각 하나 (윤곽선 포함)
  piece(geo, color, x, y, z, o) {
    o = o || {};
    const m = new THREE.Mesh(geo, o.material || this.tm(color));
    m.position.set(x, y, z);
    m.castShadow = o.shadow !== false;
    m.receiveShadow = true;
    if (o.outline !== false) BF.outline(m, o.thick === undefined ? 0.035 : o.thick);
    (o.parent || this.scene).add(m);
    if (o.aim !== false && !o.parent) this.meshes.push(m);
    return m;
  }

  // ----- 만들기 -----
  build() {
    const T = THREE, def = this.def, scene = this.scene;
    // 하늘 그라데이션
    const sky = BF.makeTexture((g, n) => {
      const gr = g.createLinearGradient(0, 0, 0, n);
      gr.addColorStop(0, def.sky[0]); gr.addColorStop(0.75, def.sky[1]); gr.addColorStop(1, def.sky[1]);
      g.fillStyle = gr; g.fillRect(0, 0, n, n);
    }, 256);
    scene.background = sky;
    scene.fog = new T.Fog(def.sky[1], 90, 230);

    // 바닥
    const floorTex = BF.FLOORS[def.floorStyle](def);
    floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping;
    floorTex.repeat.set(this.w / 4, this.d / 4);
    const floor = new T.Mesh(new T.PlaneGeometry(this.w, this.d), BF.toon('#ffffff', { map: floorTex }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    this.meshes.push(floor);
    const ground = new T.Mesh(new T.PlaneGeometry(600, 600), def.sea ? new T.MeshPhongMaterial({ color: def.ground, shininess: 80 }) : this.tm(def.ground));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.04;
    ground.receiveShadow = true;
    scene.add(ground);
    if (def.sea) this.sea();

    this.walls();

    // 원래 배치를 네 구역에 (가운데를 향하게 뒤집어서) 배치
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([qx, qz]) => {
      this.ox = qx * this.qw / 2;
      this.oz = qz * this.qd / 2;
      this.mx = qx < 0 ? 1 : -1;
      this.mz = qz < 0 ? 1 : -1;
      def.props.forEach(p => this.prop(p));
    });
    this.ox = this.oz = 0; this.mx = this.mz = 1;
    (def.extras || []).forEach(p => this.extra(p));
    this.flushInstances();

    const sx = this.qw * 0.3;
    this.spawns = [this.findFree(-sx, 0), this.findFree(sx, 0)].map(p => ({ x: p.x, z: p.z, yaw: Math.atan2(-p.x, -p.z) }));
  }

  // 지형에 막히지 않는 가까운 빈 바닥 찾기
  findFree(x, z) {
    for (let r = 0; r < 30; r += 0.75) {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
        const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (!this.blocked(px, pz, 0.8, 0) && this.groundAt(px, pz, 0) === 0) return { x: px, z: pz };
        if (r === 0) break;
      }
    }
    return { x, z };
  }

  walls() {
    const T = THREE, def = this.def, hw = this.hw, hd = this.hd;
    const style = def.wallStyle;
    let mat = this.tm(def.wall);
    if (style === 'stripe') {
      const t = BF.makeTexture((g, n) => { g.fillStyle = '#F2C230'; g.fillRect(0, 0, n, n); g.fillStyle = '#2B2B2B'; for (let i = -n; i < n * 2; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 16 - n, n); g.lineTo(i - n, n); g.fill(); } }, 128);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      mat = BF.toon('#ffffff', { map: t });
    }
    const h = style === 'hedge' ? 1.6 : 1.4;
    [[0, -hd - 0.5, this.w + 2, 1, 'x'], [0, hd + 0.5, this.w + 2, 1, 'x'], [-hw - 0.5, 0, 1, this.d, 'z'], [hw + 0.5, 0, 1, this.d, 'z']].forEach(([x, z, w, d, axis]) => {
      let m = mat;
      if (style === 'stripe') { m = mat.clone(); m.map = mat.map.clone(); m.map.needsUpdate = true; m.map.repeat.set((axis === 'x' ? w : d) / 2, 1); }
      this.piece(new T.BoxGeometry(w, h, d), null, x, h / 2, z, { material: m, thick: 0.05 });
      this.solids.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, base: 0, top: h, walkable: false, blocksBalloon: true });
      if (style !== 'hedge') this.piece(new T.BoxGeometry(w + 0.2, 0.2, d + 0.2), def.wallCap, x, h + 0.1, z, { thick: 0.03 });
      else this.piece(new T.BoxGeometry(w + 0.3, 0.35, d + 0.3), '#4E9A52', x, h, z, { thick: 0.03 });
    });
    // 해변 울타리 기둥
    if (style === 'fence') {
      for (let x = -hw; x <= hw; x += 3) [-hd - 0.5, hd + 0.5].forEach(z => this.piece(new T.CylinderGeometry(0.18, 0.18, 2, 8), '#A8743E', x, 1, z, { aim: false }));
      for (let z = -hd; z <= hd; z += 3) [-hw - 0.5, hw + 0.5].forEach(x => this.piece(new T.CylinderGeometry(0.18, 0.18, 2, 8), '#A8743E', x, 1, z, { aim: false }));
    }
  }

  // 바다: 반짝이는 물결과 해안 물거품
  sea() {
    const T = THREE;
    const t = BF.makeTexture((g, n) => {
      g.fillStyle = '#3FA9E0'; g.fillRect(0, 0, n, n);
      g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 3;
      for (let k = 0; k < 18; k++) { const x = Math.random() * n, y = Math.random() * n; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 8, y - 5, x + 16, y + 5, x + 24, y); g.stroke(); }
    }, 256);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(60, 60);
    const m = new T.Mesh(new T.PlaneGeometry(600, 600), new T.MeshPhongMaterial({ map: t, shininess: 100, specular: '#ffffff' }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = -0.02;
    this.scene.add(m);
    this.animated.push(time => { t.offset.x = time * 0.02; t.offset.y = time * 0.012; });
  }

  // 상자 덩어리 (좌표는 이미 변환된 값)
  solidBox(x, z, w, d, base, top, color, o) {
    o = o || {};
    const mesh = this.piece(new THREE.BoxGeometry(w, top - base, d), color, x, (base + top) / 2, z, { material: o.material, thick: o.thick === undefined ? 0.04 : o.thick });
    this.solids.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, base, top, walkable: o.walkable !== false, blocksBalloon: o.blocksBalloon !== false });
    return mesh;
  }

  texMat(kind, w, h, color) {
    const T = THREE;
    const base = BF.TEXTURES[kind];
    if (!base) return null;
    const t = base().clone();
    t.needsUpdate = true;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(Math.max(1, w / 2.5), Math.max(1, h / 2.5));
    return BF.toon(kind === 'container' ? color : '#ffffff', { map: t });
  }

  prop(p) {
    const T = THREE;
    const x = this.X(p.x), z = this.Z(p.z);
    switch (p.type) {
      case 'block': {
        const w = this.W(p.w), d = this.D(p.d), base = p.base || 0;
        const mat = p.tex ? this.texMat(p.tex, Math.max(w, d), p.top - base, p.color) : null;
        this.solidBox(x, z, w, d, base, p.top, p.color, { walkable: p.walkable !== false, material: mat });
        if (p.trim) this.piece(new T.BoxGeometry(w + 0.25, 0.22, d + 0.25), p.trim, x, p.top - 0.08, z, { thick: 0.03 });
        if (p.windows) this.windows(x, z, w, d, p.top);
        if (this.def.snowCaps && p.walkable !== false && !p.base) this.piece(new T.BoxGeometry(w + 0.1, 0.18, d + 0.1), '#FFFFFF', x, p.top + 0.06, z, { thick: 0.025, aim: false });
        break;
      }
      case 'crate': {
        const s = p.s, base = p.base || 0;
        this.solidBox(x, z, s, s, base, base + s, null, { material: this.crateMat() });
        break;
      }
      case 'ramp': this.ramp(p); break;
      case 'pool': this.pool(p); break;
      case 'tree': {
        this.piece(new T.CylinderGeometry(0.15, 0.22, 1.3, 8), '#8E6033', x, 0.65, z);
        this.piece(new T.IcosahedronGeometry(0.95, 1), p.color || '#5DB26A', x, 1.8, z, { material: BF.toon(p.color || '#5DB26A', { flatShading: true }) });
        this.piece(new T.IcosahedronGeometry(0.6, 1), '#74C67F', x + 0.4, 2.3, z + 0.2, { material: BF.toon('#74C67F', { flatShading: true }) });
        this.solids.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3, base: 0, top: 2.8, walkable: false, blocksBalloon: true });
        break;
      }
      case 'palm': {
        for (let i = 0; i < 7; i++) this.piece(new T.CylinderGeometry(0.15 - i * 0.01, 0.18 - i * 0.01, 0.6, 8), i % 2 ? '#A3784C' : '#8E6740', x + Math.sin(i * 0.3) * 0.25, 0.3 + i * 0.58, z, { thick: 0.025 });
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          const lf = this.piece(new T.ConeGeometry(0.3, 2.3, 4), '#4FA35A', x + 0.45 + Math.cos(a) * 0.9, 4.1, z + Math.sin(a) * 0.9, { material: BF.toon('#4FA35A', { flatShading: true }), aim: false });
          lf.rotation.order = 'YXZ'; lf.rotation.set(0, -a, 1.9);
        }
        this.solids.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3, base: 0, top: 4, walkable: false, blocksBalloon: true });
        break;
      }
      case 'pine': {
        this.piece(new T.CylinderGeometry(0.15, 0.2, 0.8, 8), '#7A5230', x, 0.4, z);
        [[1.15, 1.2, 1.1], [0.9, 1.0, 1.85], [0.6, 0.85, 2.5]].forEach(([r, h, y]) => {
          this.piece(new T.ConeGeometry(r, h, 9), '#3E8E6A', x, y, z, { material: BF.toon('#3E8E6A', { flatShading: true }) });
          this.piece(new T.ConeGeometry(r * 0.75, h * 0.35, 9), '#FFFFFF', x, y + h * 0.3, z, { outline: false, aim: false });
        });
        this.solids.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4, base: 0, top: 3, walkable: false, blocksBalloon: true });
        break;
      }
      case 'snowman': {
        this.piece(new T.SphereGeometry(0.62, 18, 14), '#FFFFFF', x, 0.56, z);
        this.piece(new T.SphereGeometry(0.44, 18, 14), '#FFFFFF', x, 1.36, z);
        this.piece(new T.CylinderGeometry(0.3, 0.3, 0.42, 14), '#2B3440', x, 1.92, z, { thick: 0.025 });
        this.piece(new T.CylinderGeometry(0.45, 0.45, 0.05, 16), '#2B3440', x, 1.72, z, { thick: 0.02 });
        this.piece(new T.CylinderGeometry(0.47, 0.47, 0.13, 16), '#E2554C', x, 1.08, z, { thick: 0.02 });
        const nose = this.piece(new T.ConeGeometry(0.08, 0.38, 8), '#FF8A3D', x, 1.4, z + this.mz * 0.48, { outline: false, aim: false });
        nose.rotation.x = this.mz * Math.PI / 2;
        [0.5, 0.75].forEach(y => this.piece(new T.SphereGeometry(0.05, 6, 4), '#2B3440', x, y, z + this.mz * 0.58, { outline: false, aim: false }));
        this.solids.push({ minX: x - 0.6, maxX: x + 0.6, minZ: z - 0.6, maxZ: z + 0.6, base: 0, top: 1.9, walkable: false, blocksBalloon: true });
        break;
      }
      case 'igloo': {
        const t = BF.TEXTURES.ice().clone(); t.needsUpdate = true; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(4, 2);
        this.piece(new T.SphereGeometry(1.7, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), null, x, 0, z, { material: BF.toon('#ffffff', { map: t }), thick: 0.04 });
        const door = this.piece(new T.CylinderGeometry(0.65, 0.65, 1.0, 14, 1, false, 0, Math.PI), '#DDEAF3', x, 0.3, z + this.mz * 1.5, { aim: false });
        door.rotation.set(0, 0, Math.PI / 2);
        this.solids.push({ minX: x - 1.3, maxX: x + 1.3, minZ: z - 1.3, maxZ: z + 1.3, base: 0, top: 1.6, walkable: false, blocksBalloon: true });
        break;
      }
      case 'umbrella': {
        this.piece(new T.CylinderGeometry(0.05, 0.05, 2.4, 6), '#FFFFFF', x, 1.2, z, { outline: false, aim: false });
        this.piece(new T.ConeGeometry(1.4, 0.55, 12, 1, true), p.color, x, 2.4, z, { material: BF.toon(p.color, { side: THREE.DoubleSide }), aim: false });
        for (let i = 0; i < 6; i++) this.piece(new T.ConeGeometry(1.42, 0.56, 12, 1, true, i * Math.PI / 3, Math.PI / 6), '#FFFFFF', x, 2.41, z, { material: BF.toon('#FFFFFF', { side: THREE.DoubleSide }), outline: false, aim: false });
        break;
      }
      case 'lounger': {
        const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = this.mx < 0 ? Math.PI : 0; this.scene.add(g);
        this.piece(new T.BoxGeometry(0.9, 0.12, 2), '#FFFFFF', 0, 0.4, 0, { parent: g });
        this.piece(new T.BoxGeometry(0.9, 0.12, 0.8), '#FFFFFF', 0, 0.7, -0.9, { parent: g }).rotation.x = 0.7;
        this.piece(new T.BoxGeometry(0.8, 0.06, 1.8), p.color || '#7FD0F2', 0, 0.49, 0.05, { parent: g, outline: false });
        break;
      }
      case 'car': {
        const along = p.axis === 'z';
        const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = along ? Math.PI / 2 : 0; this.scene.add(g);
        this.piece(new T.BoxGeometry(3.6, 0.7, 1.7), p.color, 0, 0.55, 0, { parent: g, thick: 0.04 });
        this.piece(new T.BoxGeometry(2.0, 0.6, 1.5), p.color, -0.2, 1.15, 0, { parent: g, thick: 0.04 });
        this.piece(new T.BoxGeometry(2.02, 0.42, 1.38), null, -0.2, 1.17, 0, { parent: g, outline: false, material: new T.MeshPhongMaterial({ color: '#A9DDF3', shininess: 120 }) });
        [[-1.15, 0.85], [1.15, 0.85], [-1.15, -0.85], [1.15, -0.85]].forEach(([wx, wz]) => {
          this.piece(new T.CylinderGeometry(0.34, 0.34, 0.25, 16), '#262E36', wx, 0.34, wz, { parent: g }).rotation.x = Math.PI / 2;
          this.piece(new T.CylinderGeometry(0.16, 0.16, 0.27, 12), '#C9D1D8', wx, 0.34, wz, { parent: g, outline: false }).rotation.x = Math.PI / 2;
        });
        [-0.55, 0.55].forEach(wz => this.piece(new T.BoxGeometry(0.06, 0.18, 0.3), '#FFF4C2', 1.81, 0.62, wz, { parent: g, outline: false }));
        this.meshes.push(g);
        const w = along ? 1.7 : 3.6, d = along ? 3.6 : 1.7;
        this.solids.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, base: 0, top: 0.9, walkable: true, blocksBalloon: true });
        const cw = along ? 1.5 : 2, cd = along ? 2 : 1.5;
        this.solids.push({ minX: x - cw / 2, maxX: x + cw / 2, minZ: z - cd / 2, maxZ: z + cd / 2, base: 0.9, top: 1.45, walkable: true, blocksBalloon: true });
        break;
      }
      case 'lamp': {
        this.piece(new T.CylinderGeometry(0.08, 0.11, 3.4, 10), '#2F3D4B', x, 1.7, z, { aim: false });
        this.piece(new T.BoxGeometry(0.9, 0.08, 0.08), '#2F3D4B', x + this.mx * 0.4, 3.35, z, { outline: false, aim: false });
        this.piece(new T.SphereGeometry(0.22, 14, 10), null, x + this.mx * 0.8, 3.2, z, { material: new T.MeshBasicMaterial({ color: '#FFF2B8' }), aim: false });
        this.solids.push({ minX: x - 0.12, maxX: x + 0.12, minZ: z - 0.12, maxZ: z + 0.12, base: 0, top: 3.4, walkable: false, blocksBalloon: true });
        break;
      }
      case 'tank': { // 옥상 물탱크
        const b = p.base || 0;
        [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].forEach(([dx, dz]) => this.piece(new T.CylinderGeometry(0.06, 0.06, 0.8, 6), '#6B7A88', x + dx, b + 0.4, z + dz, { outline: false, aim: false }));
        this.piece(new T.CylinderGeometry(0.85, 0.85, 1.2, 20), '#5FA8D3', x, b + 1.4, z);
        this.piece(new T.ConeGeometry(0.9, 0.35, 20), '#4C8DB5', x, b + 2.17, z);
        this.solids.push({ minX: x - 0.8, maxX: x + 0.8, minZ: z - 0.8, maxZ: z + 0.8, base: b, top: b + 2.3, walkable: false, blocksBalloon: true });
        break;
      }
      case 'ac': { // 실외기
        const b = p.base || 0;
        this.piece(new T.BoxGeometry(1.0, 0.7, 0.6), '#E8EDF1', x, b + 0.35, z);
        this.piece(new T.CylinderGeometry(0.25, 0.25, 0.05, 16), '#6B7A88', x, b + 0.35, z + this.mz * 0.31, { outline: false, aim: false }).rotation.x = Math.PI / 2;
        this.solids.push({ minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.3, maxZ: z + 0.3, base: b, top: b + 0.7, walkable: true, blocksBalloon: true });
        break;
      }
      case 'flag': {
        const b = p.base || 0;
        this.piece(new T.CylinderGeometry(0.04, 0.04, 2.2, 6), '#FFFFFF', x, b + 1.1, z, { aim: false });
        const fl = this.piece(new T.PlaneGeometry(0.9, 0.55), p.color || '#E05A47', x + 0.45, b + 1.9, z, { material: BF.toon(p.color || '#E05A47', { side: THREE.DoubleSide }), outline: false, aim: false });
        this.animated.push(t => { fl.rotation.y = Math.sin(t * 3 + x) * 0.3; });
        break;
      }
      case 'shell': {
        const sh = this.piece(new T.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), p.color || '#FFB3A7', x, 0, z, { aim: false, thick: 0.02 });
        sh.scale.set(1, 0.5, 1.2);
        break;
      }
      case 'barrier': { // 줄무늬 바리케이드
        const along = p.axis === 'z';
        const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = along ? Math.PI / 2 : 0; this.scene.add(g);
        [-0.8, 0.8].forEach(dx => this.piece(new T.BoxGeometry(0.12, 1.0, 0.12), '#5A5A5A', dx, 0.5, 0, { parent: g, thick: 0.02 }));
        [0.45, 0.8].forEach(y => {
          const t = BF.TEXTURES.stripes().clone(); t.needsUpdate = true;
          this.piece(new T.BoxGeometry(2, 0.2, 0.08), null, 0, y, 0, { parent: g, material: BF.toon('#ffffff', { map: t }), thick: 0.02 });
        });
        this.meshes.push(g);
        const w = along ? 0.3 : 2, d = along ? 2 : 0.3;
        this.solids.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, base: 0, top: 1.0, walkable: false, blocksBalloon: true });
        break;
      }
      case 'stripe': {
        const m = new T.Mesh(new T.PlaneGeometry(this.W(p.w), this.D(p.d)), this.tm(p.color));
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.015, z);
        m.receiveShadow = true;
        this.scene.add(m);
        break;
      }
    }
  }

  // 맵 전체 기준 소품 (구역 반복 없이 한 번만): 크레인 같은 큰 배경
  extra(p) {
    const T = THREE;
    if (p.type === 'crane') {
      const x = p.x * this.hw, z = p.z * this.hd;
      for (let i = 0; i < 9; i++) this.piece(new T.BoxGeometry(1.2, 2, 1.2), i % 2 ? '#F2C230' : '#E0A820', x, 1 + i * 2, z, { thick: 0.04, aim: false });
      this.piece(new T.BoxGeometry(22, 0.9, 0.9), '#F2C230', x - 6, 18.5, z, { thick: 0.04, aim: false });
      this.piece(new T.BoxGeometry(2.2, 1.6, 1.6), '#4A5560', x + 3, 17.8, z, { thick: 0.04, aim: false });
      this.piece(new T.CylinderGeometry(0.04, 0.04, 9, 4), '#333333', x - 14, 14, z, { outline: false, aim: false });
      this.piece(new T.BoxGeometry(1.6, 0.6, 1.6), '#3A7BD5', x - 14, 9.3, z, { thick: 0.03, aim: false });
      this.solids.push({ minX: x - 0.6, maxX: x + 0.6, minZ: z - 0.6, maxZ: z + 0.6, base: 0, top: 18, walkable: false, blocksBalloon: true });
    }
  }

  crateMat() {
    if (!this._crate) this._crate = BF.toon('#ffffff', { map: BF.TEXTURES.crate() });
    return this._crate;
  }

  // 창문은 수가 많아서 인스턴스로 한꺼번에 그린다 (build 끝에서 flushInstances)
  windows(x, z, w, d, top) {
    const inst = this._inst || (this._inst = { frame: [], glass: [], sill: [] });
    const floors = Math.max(1, Math.round(top / 1.6));
    const faces = [[0, 1, w], [0, -1, w], [1, 0, d], [-1, 0, d]];
    for (const [fx, fz, len] of faces) {
      const n = Math.floor(len / 2.6);
      for (let f = 0; f < floors; f++) {
        const y = 0.95 + f * 1.6;
        if (y > top - 0.5) break;
        for (let k = 0; k < n; k++) {
          const off = -len / 2 + 1.3 + k * 2.6 + (len - n * 2.6) / 2;
          const px = fx ? x + fx * (w / 2 + 0.05) : x + off;
          const pz = fz ? z + fz * (d / 2 + 0.05) : z + off;
          const rot = fx ? (fx > 0 ? Math.PI / 2 : -Math.PI / 2) : (fz > 0 ? 0 : Math.PI);
          inst.frame.push([px, y, pz, rot]);
          inst.glass.push([px + fx * 0.05, y, pz + fz * 0.05, rot]);
          inst.sill.push([px + fx * 0.07, y - 0.52, pz + fz * 0.07, rot]);
        }
      }
    }
  }

  flushInstances() {
    const T = THREE, inst = this._inst;
    if (!inst) return;
    const dummy = new T.Object3D();
    const make = (list, geo, mat) => {
      if (!list.length) return;
      const im = new T.InstancedMesh(geo, mat, list.length);
      list.forEach(([x, y, z, r], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, r, 0); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
      im.instanceMatrix.needsUpdate = true;
      this.scene.add(im);
    };
    make(inst.frame, new T.BoxGeometry(1.15, 0.95, 0.08), this.tm('#FFFFFF'));
    make(inst.glass, new T.PlaneGeometry(0.95, 0.75), new T.MeshPhongMaterial({ color: '#9FD8F2', shininess: 120, specular: '#ffffff' }));
    make(inst.sill, new T.BoxGeometry(1.35, 0.1, 0.22), this.tm('#E8EDF1'));
    // 창틀 테두리 (짙은 선) 대신 살짝 큰 어두운 판을 뒤에 깐다
    make(inst.frame, new T.BoxGeometry(1.23, 1.03, 0.06), new T.MeshBasicMaterial({ color: BF.OUTLINE_COLOR }));
    this._inst = null;
  }

  // 경사로/계단. dir은 높아지는 쪽 (+x, -x, +z, -z). 구역이 뒤집히면 방향도 뒤집는다.
  ramp(p) {
    const T = THREE;
    const x = this.X(p.x), z = this.Z(p.z), w = this.W(p.w), d = this.D(p.d);
    const h0 = p.h0 || 0, h1 = p.h1;
    const axis = p.dir[1];
    const flip = axis === 'x' ? this.mx : this.mz;
    const sign = (p.dir[0] === '+' ? 1 : -1) * flip;
    const len = axis === 'x' ? w : d;
    const c = axis === 'x' ? x : z;
    const from = c - sign * len / 2, to = c + sign * len / 2;
    const solid = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, base: 0, top: Math.max(h0, h1), walkable: true, blocksBalloon: true, ramp: { axis, from, to, h0, h1 } };
    this.solids.push(solid);
    const pt = (v, h) => axis === 'x' ? { x: v, z, y: h } : { x, z: v, y: h };
    this.ramps.push({ solid, bottom: pt(from - sign * 0.9, h0), top: pt(to + sign * 0.9, h1), low: pt(from, h0), high: pt(to, h1) });

    const color = p.color || '#C9B48A';
    if (p.style === 'stairs') {
      const n = Math.max(3, Math.round((h1 - h0) / 0.3));
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n;
        const hTop = h0 + (h1 - h0) * t1;
        const a = from + (to - from) * t0, b = from + (to - from) * t1;
        const mid = (a + b) / 2, l = Math.abs(b - a);
        const geo = axis === 'x' ? new T.BoxGeometry(l, hTop, d) : new T.BoxGeometry(w, hTop, l);
        this.piece(geo, i % 2 ? color : (p.color2 || color), axis === 'x' ? mid : x, hTop / 2, axis === 'x' ? z : mid, { thick: 0.02 });
      }
      // 계단 옆 난간
      const railY = (h0 + h1) / 2 + 0.9;
      const ang = Math.atan2(h1 - h0, len);
      [-1, 1].forEach(sd => {
        const rail = this.piece(new T.BoxGeometry(axis === 'x' ? Math.hypot(len, h1 - h0) : 0.08, 0.08, axis === 'x' ? 0.08 : Math.hypot(len, h1 - h0)), '#5A6670', axis === 'x' ? x : x + sd * (w / 2 - 0.05), railY, axis === 'x' ? z + sd * (d / 2 - 0.05) : z, { thick: 0.015, aim: false });
        if (axis === 'x') rail.rotation.z = sign * ang; else rail.rotation.x = -sign * ang;
      });
    } else {
      const geo = new T.BoxGeometry(w, h1, d);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) <= 0) continue;
        const v = axis === 'x' ? pos.getX(i) : pos.getZ(i);
        pos.setY(i, -h1 / 2 + (v * sign > 0 ? h1 : h0));
      }
      geo.computeVertexNormals();
      const mat = p.tex ? this.texMat(p.tex, Math.max(w, d), h1) : BF.toon(color, { flatShading: true });
      this.piece(geo, color, x, h1 / 2, z, { material: mat, thick: 0.03 });
    }
  }

  pool(p) {
    const T = THREE;
    const x = this.X(p.x), z = this.Z(p.z), pw = this.W(p.w), pd = this.D(p.d);
    const tileT = BF.TEXTURES.poolTile().clone(); tileT.needsUpdate = true; tileT.wrapS = tileT.wrapT = T.RepeatWrapping; tileT.repeat.set(pw / 1.5, 1);
    const rimM = BF.toon('#ffffff', { map: tileT });
    const iw = pw - 1, id = pd - 1;
    [[0, -pd / 2 + 0.3, pw, 0.6], [0, pd / 2 - 0.3, pw, 0.6], [-pw / 2 + 0.3, 0, 0.6, id], [pw / 2 - 0.3, 0, 0.6, id]].forEach(([rx, rz, w, d]) => this.piece(new T.BoxGeometry(w, 0.35, d), null, x + rx, 0.17, z + rz, { material: rimM, thick: 0.03, aim: false }));
    this.piece(new T.BoxGeometry(iw, 0.1, id), '#2F95CC', x, -0.25, z, { outline: false, aim: false });
    const wt = BF.makeTexture((g, n) => {
      g.fillStyle = '#48B5EA'; g.fillRect(0, 0, n, n);
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3;
      for (let k = 0; k < 14; k++) { const px = Math.random() * n, py = Math.random() * n; g.beginPath(); g.moveTo(px, py); g.bezierCurveTo(px + 10, py - 6, px + 20, py + 6, px + 30, py); g.stroke(); }
    }, 256);
    wt.wrapS = wt.wrapT = T.RepeatWrapping;
    wt.repeat.set(iw / 4, id / 4);
    const water = new T.Mesh(new T.PlaneGeometry(iw, id), new T.MeshPhongMaterial({ map: wt, transparent: true, opacity: 0.92, shininess: 120, specular: '#ffffff' }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(x, 0.08, z);
    this.scene.add(water);
    this.animated.push(t => { wt.offset.x = t * 0.04; wt.offset.y = t * 0.025; });
    // 레인 줄과 사다리
    const floatM1 = this.tm('#FF6B57'), floatM2 = this.tm('#FFFFFF');
    [-id / 6, id / 6].forEach(lz => {
      const n = Math.floor(iw / 0.55);
      for (let i = 0; i < n; i++) {
        const m = new T.Mesh(this._floatGeo || (this._floatGeo = new T.SphereGeometry(0.1, 8, 6)), i % 2 ? floatM1 : floatM2);
        m.position.set(x - iw / 2 + 0.3 + i * 0.55, 0.13, z + lz);
        this.scene.add(m);
      }
    });
    [-0.25, 0.25].forEach(dx => {
      const r = this.piece(new T.TorusGeometry(0.35, 0.045, 8, 16, Math.PI), '#C9D1D8', x + pw / 2 - 1.2 + dx, 0.3, z - pd / 2 + 0.35, { aim: false, thick: 0.015 });
      r.rotation.y = Math.PI / 2;
    });
    // 사람은 못 지나가고, 물풍선은 위로 지나간다
    this.solids.push({ minX: x - pw / 2, maxX: x + pw / 2, minZ: z - pd / 2, maxZ: z + pd / 2, base: 0, top: 0.35, walkable: false, blocksBalloon: false });
  }
};

// ----- 바닥과 재질 텍스처 -----
BF._texCache = {};
BF.tex = function (name, draw, size) {
  return function () {
    if (!BF._texCache[name]) BF._texCache[name] = BF.makeTexture(draw, size || 128);
    return BF._texCache[name];
  };
};
const noise = (g, n, color, count, size) => { g.fillStyle = color; for (let i = 0; i < count; i++) g.fillRect(Math.random() * n, Math.random() * n, size, size); };

BF.FLOORS = {
  tile: def => BF.makeTexture((g, n) => {
    g.fillStyle = def.floor[0]; g.fillRect(0, 0, n, n);
    g.fillStyle = def.floor[1]; g.fillRect(0, 0, n / 2, n / 2); g.fillRect(n / 2, n / 2, n / 2, n / 2);
    g.strokeStyle = def.floor[2]; g.lineWidth = 3;
    for (let i = 0; i <= n; i += n / 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, n); g.moveTo(0, i); g.lineTo(n, i); g.stroke(); }
  }, 256),
  asphalt: def => BF.makeTexture((g, n) => {
    g.fillStyle = def.floor[0]; g.fillRect(0, 0, n, n);
    noise(g, n, 'rgba(0,0,0,.07)', 900, 2); noise(g, n, 'rgba(255,255,255,.06)', 500, 2);
    g.strokeStyle = def.floor[2]; g.lineWidth = 2; g.strokeRect(0, 0, n, n);
  }, 256),
  sand: def => BF.makeTexture((g, n) => {
    g.fillStyle = def.floor[0]; g.fillRect(0, 0, n, n);
    noise(g, n, def.floor[1], 1400, 2); noise(g, n, def.floor[2], 500, 2);
    g.strokeStyle = 'rgba(200,160,90,.25)'; g.lineWidth = 2;
    for (let y = 20; y < n; y += 48) { g.beginPath(); for (let x = 0; x <= n; x += 16) g.lineTo(x, y + Math.sin(x / n * Math.PI * 4) * 6); g.stroke(); }
  }, 256),
  snow: def => BF.makeTexture((g, n) => {
    g.fillStyle = def.floor[0]; g.fillRect(0, 0, n, n);
    noise(g, n, def.floor[1], 600, 3); noise(g, n, '#FFFFFF', 300, 2); noise(g, n, def.floor[2], 200, 2);
  }, 256),
  dirt: def => BF.makeTexture((g, n) => {
    g.fillStyle = def.floor[0]; g.fillRect(0, 0, n, n);
    noise(g, n, def.floor[1], 900, 3); noise(g, n, def.floor[2], 500, 2); noise(g, n, 'rgba(90,70,50,.35)', 120, 4);
  }, 256)
};

BF.TEXTURES = {
  crate: BF.tex('crate', (g, n) => {
    g.fillStyle = '#D29A5A'; g.fillRect(0, 0, n, n);
    g.fillStyle = '#C48A4C'; for (let y = 0; y < n; y += 21) g.fillRect(0, y, n, 2);
    g.strokeStyle = '#8E5E2E'; g.lineWidth = 12; g.strokeRect(6, 6, n - 12, n - 12);
    g.lineWidth = 9; g.beginPath(); g.moveTo(12, 12); g.lineTo(n - 12, n - 12); g.stroke();
  }),
  brick: BF.tex('brick', (g, n) => {
    g.fillStyle = '#C97F49'; g.fillRect(0, 0, n, n);
    g.fillStyle = '#E39A62'; for (let y = 0; y < n; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < n; x += 32) g.fillRect(x + 1, y + 1, 30, 14);
  }),
  brickBlue: BF.tex('brickBlue', (g, n) => {
    g.fillStyle = '#6E93BA'; g.fillRect(0, 0, n, n);
    g.fillStyle = '#8FB3D9'; for (let y = 0; y < n; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < n; x += 32) g.fillRect(x + 1, y + 1, 30, 14);
  }),
  plaster: BF.tex('plaster', (g, n) => { g.fillStyle = '#F2D27A'; g.fillRect(0, 0, n, n); noise(g, n, 'rgba(0,0,0,.05)', 400, 3); }),
  plasterGreen: BF.tex('plasterGreen', (g, n) => { g.fillStyle = '#9ED6B0'; g.fillRect(0, 0, n, n); noise(g, n, 'rgba(0,0,0,.05)', 400, 3); }),
  wood: BF.tex('wood', (g, n) => { g.fillStyle = '#C9965E'; g.fillRect(0, 0, n, n); g.fillStyle = '#B07E48'; for (let y = 0; y < n; y += 16) g.fillRect(0, y, n, 3); }),
  container: BF.tex('container', (g, n) => { g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, n, n); g.fillStyle = 'rgba(0,0,0,.14)'; for (let x = 0; x < n; x += 12) g.fillRect(x, 0, 5, n); }),
  ice: BF.tex('ice', (g, n) => { g.fillStyle = '#EEF6FB'; g.fillRect(0, 0, n, n); g.strokeStyle = '#C6DBEA'; g.lineWidth = 3; for (let y = 0; y < n; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(n, y); g.stroke(); for (let x = (y / 32) % 2 ? 0 : 32; x < n; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } } }),
  stripes: BF.tex('stripes', (g, n) => { g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, n, n); g.fillStyle = '#E2554C'; for (let i = -n; i < n * 2; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 16 - n, n); g.lineTo(i - n, n); g.fill(); } }),
  poolTile: BF.tex('poolTile', (g, n) => { g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, n, n); g.fillStyle = '#7FD0F2'; g.fillRect(0, n * 0.7, n, n * 0.3); g.strokeStyle = '#D5E6EE'; g.lineWidth = 3; for (let x = 0; x <= n; x += n / 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, n); g.stroke(); } })
};
