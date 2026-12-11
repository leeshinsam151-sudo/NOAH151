// 경기장(맵) 만들기와 높낮이 충돌 판정
// 모든 지형은 "덩어리(solid)"로 표현한다: 바닥 높이 base부터 윗면 top까지 차 있는 상자.
// 경사로(ramp)는 윗면 높이가 한쪽 방향으로 점점 높아지는 덩어리다.
window.BF = window.BF || {};

BF.STEP = 0.45; // 이 높이까지는 그냥 걸어 올라간다
BF.MAP_GROW = 2; // 맵 데이터보다 가로세로 두 배로 넓게 만든다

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
    this.w = def.size.w * k;
    this.d = def.size.d * k;
    this.hw = this.w / 2;
    this.hd = this.d / 2;
    this.solids = [];
    this.meshes = [];
    this.ramps = [];
    this.animated = [];
    this.scene = scene;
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

  // ----- 만들기 -----
  build() {
    const T = THREE, def = this.def, scene = this.scene;
    scene.background = new T.Color(def.sky);
    scene.fog = new T.Fog(def.sky, 70, 160);

    const floorTex = BF.makeTexture((g, s) => {
      g.fillStyle = def.floor[0]; g.fillRect(0, 0, s, s);
      g.fillStyle = def.floor[1]; g.fillRect(0, 0, s / 2, s / 2); g.fillRect(s / 2, s / 2, s / 2, s / 2);
      g.strokeStyle = def.floor[2]; g.lineWidth = 2; g.strokeRect(0, 0, s, s);
    });
    floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping;
    floorTex.repeat.set(this.w / 2, this.d / 2);
    const floor = new T.Mesh(new T.PlaneGeometry(this.w, this.d), this.mat('#ffffff', { map: floorTex }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    this.meshes.push(floor);
    const ground = new T.Mesh(new T.PlaneGeometry(260, 260), this.mat(def.ground));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.03;
    ground.receiveShadow = true;
    scene.add(ground);

    // 둘레 벽
    const hw = this.hw, hd = this.hd;
    [[0, -hd - 0.5, this.w + 2, 1], [0, hd + 0.5, this.w + 2, 1], [-hw - 0.5, 0, 1, this.d], [hw + 0.5, 0, 1, this.d]].forEach(([x, z, w, d]) => {
      this.box(x, z, w, d, 0, 1.4, def.wall, { walkable: false, raw: true });
      this.addMesh(new T.Mesh(new T.BoxGeometry(w + 0.2, 0.2, d + 0.2), this.mat(def.wallCap)), x, 1.5, z);
    });

    def.props.forEach(p => this.prop(p));

    this.spawns = def.spawns.map(s => {
      const x = s.x * this.sx, z = s.z * this.sz;
      return { x, z, yaw: Math.atan2(-x, -z) };
    });
  }

  mat(c, o) { return new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {})); }

  addMesh(mesh, x, y, z, solidForAim) {
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    if (solidForAim !== false) this.meshes.push(mesh);
    return mesh;
  }

  // 상자 덩어리. raw면 좌표를 배율로 늘리지 않는다.
  box(x, z, w, d, base, top, color, o) {
    o = o || {};
    if (!o.raw) { x *= this.sx; w *= this.sx; z *= this.sz; d *= this.sz; }
    const m = o.material || this.mat(color);
    const mesh = this.addMesh(new THREE.Mesh(new THREE.BoxGeometry(w, top - base, d), m), x, (base + top) / 2, z);
    this.solids.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, base, top, walkable: o.walkable !== false, blocksBalloon: o.blocksBalloon !== false });
    return mesh;
  }

  prop(p) {
    const T = THREE;
    const sx = this.sx, sz = this.sz;
    const x = p.x * sx, z = p.z * sz;
    switch (p.type) {
      case 'block':
        this.box(p.x, p.z, p.w, p.d, p.base || 0, p.top, p.color, { walkable: p.walkable !== false });
        if (p.trim) this.addMesh(new T.Mesh(new T.BoxGeometry(p.w * sx + 0.15, 0.15, p.d * sz + 0.15), this.mat(p.trim)), x, p.top - 0.07, z, false);
        if (p.windows) this.windows(p);
        break;
      case 'crate': {
        const s = p.s;
        this.box(p.x, p.z, s / sx, s / sz, p.base || 0, (p.base || 0) + s, null, { material: this.crateMat(), walkable: true });
        break;
      }
      case 'ramp': this.ramp(p); break;
      case 'pool': this.pool(p); break;
      case 'tree': {
        this.addMesh(new T.Mesh(new T.CylinderGeometry(0.15, 0.2, 1.2, 8), this.mat('#9A6430')), x, 0.6, z);
        this.addMesh(new T.Mesh(new T.IcosahedronGeometry(0.9, 0), this.mat(p.color || '#5DAE63', { flatShading: true })), x, 1.7, z);
        this.solids.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3, base: 0, top: 2.6, walkable: false, blocksBalloon: true });
        break;
      }
      case 'pine': {
        this.addMesh(new T.Mesh(new T.CylinderGeometry(0.15, 0.2, 0.8, 8), this.mat('#7A5230')), x, 0.4, z);
        [[1.1, 1.2, 1.1], [0.85, 1.0, 1.8], [0.55, 0.8, 2.4]].forEach(([r, h, y]) => this.addMesh(new T.Mesh(new T.ConeGeometry(r, h, 8), this.mat('#3E8E6A', { flatShading: true })), x, y, z));
        this.addMesh(new T.Mesh(new T.ConeGeometry(0.35, 0.3, 8), this.mat('#FFFFFF')), x, 2.75, z, false);
        this.solids.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4, base: 0, top: 3, walkable: false, blocksBalloon: true });
        break;
      }
      case 'snowman': {
        this.addMesh(new T.Mesh(new T.SphereGeometry(0.6, 16, 12), this.mat('#FFFFFF')), x, 0.55, z);
        this.addMesh(new T.Mesh(new T.SphereGeometry(0.42, 16, 12), this.mat('#FFFFFF')), x, 1.35, z);
        this.addMesh(new T.Mesh(new T.ConeGeometry(0.08, 0.35, 8), this.mat('#F2994A')), x, 1.38, z + 0.45, false).rotation.x = Math.PI / 2;
        this.addMesh(new T.Mesh(new T.CylinderGeometry(0.46, 0.46, 0.12, 16), this.mat('#D94F4F')), x, 1.08, z, false);
        this.solids.push({ minX: x - 0.6, maxX: x + 0.6, minZ: z - 0.6, maxZ: z + 0.6, base: 0, top: 1.8, walkable: false, blocksBalloon: true });
        break;
      }
      case 'igloo': {
        this.addMesh(new T.Mesh(new T.SphereGeometry(1.6, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), this.mat('#EEF6FB')), x, 0, z);
        this.addMesh(new T.Mesh(new T.CylinderGeometry(0.6, 0.6, 1.2, 12, 1, false, 0, Math.PI), this.mat('#DDEAF3')), x, 0.3, z + 1.5, false).rotation.z = Math.PI / 2;
        this.solids.push({ minX: x - 1.3, maxX: x + 1.3, minZ: z - 1.3, maxZ: z + 1.3, base: 0, top: 1.5, walkable: false, blocksBalloon: true });
        break;
      }
      case 'umbrella': {
        this.addMesh(new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 2.3, 6), this.mat('#FFFFFF')), x, 1.15, z, false);
        this.addMesh(new T.Mesh(new T.ConeGeometry(1.3, 0.5, 10), this.mat(p.color, { flatShading: true })), x, 2.3, z, false);
        break;
      }
      case 'car': {
        const along = p.axis === 'z';
        const w = along ? 1.7 : 3.6, d = along ? 3.6 : 1.7;
        this.box(p.x, p.z, w / sx, d / sz, 0, 0.9, p.color, { walkable: true, raw: false });
        this.addMesh(new T.Mesh(new T.BoxGeometry(along ? 1.5 : 2, 0.55, along ? 2 : 1.5), this.mat('#BFE9FA')), x, 1.15, z);
        this.solids.push({ minX: x - (along ? 0.75 : 1), maxX: x + (along ? 0.75 : 1), minZ: z - (along ? 1 : 0.75), maxZ: z + (along ? 1 : 0.75), base: 0.9, top: 1.45, walkable: true, blocksBalloon: true });
        break;
      }
      case 'stripe': {
        const m = new T.Mesh(new T.PlaneGeometry(p.w * sx, p.d * sz), new T.MeshLambertMaterial({ color: p.color }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.01, z);
        m.receiveShadow = true;
        this.scene.add(m);
        break;
      }
    }
  }

  crateMat() {
    if (!this._crate) {
      const tex = BF.makeTexture((g, s) => {
        g.fillStyle = '#C98B4B'; g.fillRect(0, 0, s, s);
        g.strokeStyle = '#9A6430'; g.lineWidth = 10; g.strokeRect(5, 5, s - 10, s - 10);
        g.lineWidth = 8; g.beginPath();
        g.moveTo(10, 10); g.lineTo(s - 10, s - 10); g.moveTo(s - 10, 10); g.lineTo(10, s - 10);
        g.stroke();
      });
      this._crate = this.mat('#ffffff', { map: tex });
    }
    return this._crate;
  }

  windows(p) {
    const T = THREE, sx = this.sx, sz = this.sz;
    const x = p.x * sx, z = p.z * sz, w = p.w * sx, d = p.d * sz;
    const m = new T.MeshPhongMaterial({ color: '#BFE9FA', shininess: 100 });
    const floors = Math.max(1, Math.round(p.top / 1.6));
    for (let f = 0; f < floors; f++) {
      const y = 0.9 + f * 1.6;
      if (y > p.top - 0.4) break;
      for (let i = -1; i <= 1; i += 2) {
        for (let k = 0; k < Math.floor(w / 2.2); k++) {
          const wx = x - w / 2 + 1.1 + k * 2.2;
          const win = new T.Mesh(new T.PlaneGeometry(1, 0.8), m);
          win.position.set(wx, y, z + i * (d / 2 + 0.01));
          if (i < 0) win.rotation.y = Math.PI;
          this.scene.add(win);
        }
      }
    }
  }

  // 경사로/계단. dir은 높아지는 쪽 (+x, -x, +z, -z)
  ramp(p) {
    const T = THREE, sx = this.sx, sz = this.sz;
    const x = p.x * sx, z = p.z * sz, w = p.w * sx, d = p.d * sz;
    const h0 = p.h0 || 0, h1 = p.h1;
    const axis = p.dir[1];
    const sign = p.dir[0] === '+' ? 1 : -1;
    const len = axis === 'x' ? w : d;
    const c = axis === 'x' ? x : z;
    const from = c - sign * len / 2, to = c + sign * len / 2;
    const solid = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, base: 0, top: Math.max(h0, h1), walkable: true, blocksBalloon: true, ramp: { axis, from, to, h0, h1 } };
    this.solids.push(solid);
    // 컴퓨터 상대가 오르내릴 때 쓰는 아래/위 지점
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
        const m = this.addMesh(new T.Mesh(geo, this.mat(i % 2 ? color : (p.color2 || color))), axis === 'x' ? mid : x, hTop / 2, axis === 'x' ? z : mid);
        m.userData.ramp = true;
      }
    } else {
      // 쐐기 모양: 상자 윗면 꼭짓점을 낮은 쪽으로 내린다
      const geo = new T.BoxGeometry(w, h1, d);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) <= 0) continue;
        const v = axis === 'x' ? pos.getX(i) : pos.getZ(i);
        const high = v * sign > 0;
        pos.setY(i, -h1 / 2 + (high ? h1 : h0));
      }
      geo.computeVertexNormals();
      this.addMesh(new T.Mesh(geo, this.mat(color, { flatShading: true })), x, h1 / 2, z);
    }
  }

  pool(p) {
    const T = THREE;
    const x = p.x * this.sx, z = p.z * this.sz, pw = p.w * this.sx, pd = p.d * this.sz;
    const g = new T.Group();
    g.position.set(x, 0, z);
    this.scene.add(g);
    const rimM = this.mat('#FFFFFF');
    const iw = pw - 1, id = pd - 1;
    [[0, -pd / 2 + 0.3, pw, 0.6], [0, pd / 2 - 0.3, pw, 0.6], [-pw / 2 + 0.3, 0, 0.6, id], [pw / 2 - 0.3, 0, 0.6, id]].forEach(([rx, rz, w, d]) => {
      const m = new T.Mesh(new T.BoxGeometry(w, 0.35, d), rimM);
      m.position.set(rx, 0.17, rz);
      m.receiveShadow = true;
      g.add(m);
    });
    const bottom = new T.Mesh(new T.BoxGeometry(iw, 0.1, id), this.mat('#2B8FC4'));
    bottom.position.y = -0.2;
    g.add(bottom);
    const waterTex = BF.makeTexture((gg, s) => {
      gg.fillStyle = p.water || '#4FB8E8'; gg.fillRect(0, 0, s, s);
      gg.strokeStyle = 'rgba(255,255,255,.55)'; gg.lineWidth = 4;
      for (let y = 16; y < s; y += 32) {
        gg.beginPath();
        for (let xx = 0; xx <= s; xx += 8) gg.lineTo(xx, y + Math.sin(xx / s * Math.PI * 4) * 5);
        gg.stroke();
      }
    });
    waterTex.wrapS = waterTex.wrapT = T.RepeatWrapping;
    waterTex.repeat.set(iw / 2.5, id / 2.5);
    const water = new T.Mesh(new T.PlaneGeometry(iw, id), new T.MeshPhongMaterial({ color: '#ffffff', map: waterTex, transparent: true, opacity: 0.9, shininess: 90 }));
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.1;
    g.add(water);
    this.animated.push(t => { waterTex.offset.x = t * 0.05; waterTex.offset.y = t * 0.03; });
    // 사람은 못 지나가고, 물풍선은 위로 지나간다
    this.solids.push({ minX: x - pw / 2, maxX: x + pw / 2, minZ: z - pd / 2, maxZ: z + pd / 2, base: 0, top: 0.35, walkable: false, blocksBalloon: false });
  }
};
