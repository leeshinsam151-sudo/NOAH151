// 캐릭터: 수영모 꼬마 (오리지널 디자인)
window.BF = window.BF || {};

BF.TEAMS = {
  orange: { body: '#FF8A3D', dark: '#D9631C', accent: '#FFD34D', light: '#FFE6C9', skin: '#FFD7B5', ui: '#FFB877', label: '주황' },
  blue: { body: '#3A7BFF', dark: '#2456C7', accent: '#7FE0FF', light: '#E3EDFF', skin: '#F0C29C', ui: '#9DBDF5', label: '파랑' }
};

BF.FIGHTER = {
  radius: 0.5,
  height: 1.9,
  speed: 5,
  rollSpeed: 12.7, // 평균 속도. 0.55초 동안 약 7m
  rollTime: 0.55,
  rollCooldown: 0.7, // 구르기 시작부터 0.7초 = 끝나고 0.15초 뒤 다시 가능
  trapTime: 3,
  respawnShield: 1.5,
  freeShield: 1,
  gravity: 26,
  jumpSpeed: 8.5
};

// 3D 모델 (고퀄리티 2차 디자인). 앞쪽이 +z.
// 툰 셰이딩 + 윤곽선, 머리 위 지느러미 장식, 구명조끼, 오리발, 물통과 호스로 이어진 물총
BF.makeFighterModel = function (c) {
  const T = THREE, P = BF.part;
  const root = new T.Group();
  const pivot = new T.Group(); pivot.position.y = 0.9; root.add(pivot);
  const g = new T.Group(); g.position.y = -0.9; pivot.add(g);
  const navy = '#1F3348';

  // 다리와 오리발
  [-0.16, 0.16].forEach(x => {
    P(new T.CylinderGeometry(0.1, 0.11, 0.26, 12), c.dark, g, x, 0.25, 0);
    const fin = P(new T.SphereGeometry(0.17, 16, 10), c.accent, g, x, 0.07, 0.08);
    fin.scale.set(0.9, 0.42, 1.45);
  });
  // 몸통: 팀 색 구명조끼
  const body = P(new T.SphereGeometry(0.42, 28, 20), c.body, g, 0, 0.66, 0); body.scale.set(1, 1.02, 0.86);
  P(new T.SphereGeometry(0.27, 20, 14), c.light, g, 0, 0.6, 0.2, { outline: false }).scale.set(1, 1.05, 0.55);
  // 조끼 끈과 버클
  [-0.15, 0.15].forEach(x => P(new T.BoxGeometry(0.07, 0.5, 0.05), '#FFFFFF', g, x, 0.72, 0.34, { outline: false }).rotation.x = -0.25);
  P(new T.BoxGeometry(0.34, 0.07, 0.05), '#FFFFFF', g, 0, 0.6, 0.37, { outline: false });
  P(new T.BoxGeometry(0.1, 0.1, 0.06), navy, g, 0, 0.6, 0.39, { outline: false });
  // 허리띠
  P(new T.TorusGeometry(0.37, 0.04, 8, 32), navy, g, 0, 0.42, 0, { outline: false }).rotation.x = Math.PI / 2;

  // 왼팔 (흔드는 팔)
  const armL = new T.Group(); armL.position.set(-0.4, 0.82, 0); g.add(armL);
  P(new T.CylinderGeometry(0.085, 0.08, 0.34, 10), c.body, armL, 0, -0.14, 0).rotation.z = -0.35;
  P(new T.SphereGeometry(0.11, 14, 10), c.skin, armL, -0.08, -0.32, 0.02);
  armL.rotation.x = 0.2;

  // 머리
  const head = new T.Group(); head.position.y = 1.36; g.add(head);
  const skull = P(new T.SphereGeometry(0.5, 32, 24), c.skin, head, 0, 0, 0, { thick: 0.03 }); skull.scale.set(1, 0.96, 0.95);
  [-0.49, 0.49].forEach(x => P(new T.SphereGeometry(0.09, 12, 8), c.skin, head, x, -0.04, 0, { outline: false }));
  // 수영모 + 가운데 줄무늬 + 지느러미 장식
  P(new T.SphereGeometry(0.525, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.43), c.body, head, 0, 0.02, 0, { thick: 0.03 }).scale.set(1, 0.97, 0.97);
  P(new T.TorusGeometry(0.47, 0.035, 8, 40, Math.PI), '#FFFFFF', head, 0, 0.07, 0, { outline: false }).rotation.y = Math.PI / 2;
  const finShape = new T.Shape();
  finShape.moveTo(-0.22, 0); finShape.quadraticCurveTo(-0.05, 0.42, 0.24, 0.36); finShape.quadraticCurveTo(0.08, 0.16, 0.2, 0); finShape.lineTo(-0.22, 0);
  const finGeo = new T.ExtrudeGeometry(finShape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
  finGeo.translate(0, 0, -0.03);
  const crest = P(finGeo, c.accent, head, 0, 0.46, -0.05, { thick: 0.025 });
  crest.rotation.y = -Math.PI / 2;
  // 물안경 (이마 위) + 끈
  P(new T.TorusGeometry(0.5, 0.025, 6, 40), navy, head, 0, 0.2, 0, { outline: false }).rotation.x = Math.PI / 2 - 0.25;
  [-0.16, 0.16].forEach(x => {
    const rim = P(new T.TorusGeometry(0.12, 0.04, 10, 24), navy, head, x, 0.24, 0.41, { outline: false }); rim.rotation.x = -0.5;
    const lens = P(new T.CircleGeometry(0.105, 24), null, head, x, 0.24, 0.415, { outline: false, material: new T.MeshPhongMaterial({ color: '#9FE3FF', shininess: 140, specular: '#ffffff' }) }); lens.rotation.x = -0.5;
    const glint = P(new T.CircleGeometry(0.03, 10), '#FFFFFF', head, x - 0.04, 0.28, 0.42, { outline: false, material: new T.MeshBasicMaterial({ color: '#FFFFFF' }) }); glint.rotation.x = -0.5;
  });
  P(new T.BoxGeometry(0.08, 0.04, 0.04), navy, head, 0, 0.24, 0.43, { outline: false });
  // 얼굴: 큰 눈, 눈썹, 볼, 입
  [-0.17, 0.17].forEach(x => {
    P(new T.SphereGeometry(0.085, 16, 12), navy, head, x, -0.02, 0.43, { outline: false, material: new T.MeshBasicMaterial({ color: navy }) }).scale.set(0.8, 1.15, 0.45);
    P(new T.SphereGeometry(0.028, 8, 6), '#FFFFFF', head, x + 0.025, 0.03, 0.47, { outline: false, material: new T.MeshBasicMaterial({ color: '#FFFFFF' }) });
    P(new T.SphereGeometry(0.014, 6, 4), '#FFFFFF', head, x - 0.02, -0.05, 0.475, { outline: false, material: new T.MeshBasicMaterial({ color: '#FFFFFF' }) });
    P(new T.BoxGeometry(0.1, 0.022, 0.02), navy, head, x, 0.11, 0.45, { outline: false }).rotation.z = x > 0 ? -0.15 : 0.15;
    P(new T.SphereGeometry(0.065, 10, 8), '#FF8E8E', head, x * 1.55, -0.13, 0.4, { outline: false, material: new T.MeshBasicMaterial({ color: '#FF9E9E', transparent: true, opacity: 0.75 }) }).scale.set(1.2, 0.65, 0.35);
  });
  const mouth = P(new T.TorusGeometry(0.06, 0.018, 6, 14, Math.PI), navy, head, 0, -0.14, 0.47, { outline: false }); mouth.rotation.z = Math.PI;

  // 등 뒤 물통 (반투명, 안에 물)
  const tank = new T.Group(); tank.position.set(0, 0.78, -0.42); g.add(tank);
  P(new T.CylinderGeometry(0.2, 0.2, 0.5, 18), null, tank, 0, 0, 0, { material: new T.MeshPhongMaterial({ color: '#BFEFFF', transparent: true, opacity: 0.55, shininess: 120 }) });
  P(new T.CylinderGeometry(0.17, 0.17, 0.32, 18), '#3FB6F0', tank, 0, -0.07, 0, { outline: false });
  [-0.25, 0.25].forEach(y => P(new T.CylinderGeometry(0.21, 0.21, 0.06, 18), navy, tank, 0, y, 0, { outline: false }));
  P(new T.CylinderGeometry(0.06, 0.06, 0.08, 10), c.accent, tank, 0, 0.3, 0, { outline: false });

  // 오른팔 + 물총
  const gun = new T.Group(); gun.position.set(0.42, 0.68, 0.22); g.add(gun);
  P(new T.CylinderGeometry(0.085, 0.08, 0.3, 10), c.body, gun, -0.02, 0.12, -0.12, { outline: false }).rotation.x = 0.9;
  P(new T.SphereGeometry(0.11, 14, 10), c.skin, gun, 0, -0.02, 0.0);
  P(new T.BoxGeometry(0.22, 0.24, 0.5), '#E9F1F7', gun, 0, 0.06, 0.18, { thick: 0.025 });
  P(new T.BoxGeometry(0.23, 0.08, 0.3), c.body, gun, 0, 0.17, 0.12, { outline: false });
  P(new T.CylinderGeometry(0.075, 0.09, 0.34, 14), c.accent, gun, 0, 0.08, 0.56, { thick: 0.02 }).rotation.x = Math.PI / 2;
  P(new T.TorusGeometry(0.08, 0.025, 8, 16), '#FF6B57', gun, 0, 0.08, 0.73, { outline: false });
  const tip = new T.Object3D(); tip.position.set(0, 0.08, 0.8); gun.add(tip);
  // 물통과 물총을 잇는 호스
  const hose = new T.CatmullRomCurve3([new T.Vector3(0.12, 0.6, -0.48), new T.Vector3(0.38, 0.45, -0.3), new T.Vector3(0.5, 0.55, 0.05), new T.Vector3(0.42, 0.66, 0.2)]);
  P(new T.TubeGeometry(hose, 20, 0.035, 8, false), '#3FB6F0', g, 0, 0, 0, { outline: false });

  // 갇혔을 때 물방울
  const bubble = new T.Group();
  bubble.position.y = 1.0;
  bubble.visible = false;
  root.add(bubble);
  bubble.add(new T.Mesh(new T.SphereGeometry(1.25, 32, 20), new T.MeshPhongMaterial({ color: '#A8E4FA', transparent: true, opacity: 0.36, shininess: 160, specular: '#ffffff', depthWrite: false })));
  const rim = new T.Mesh(new T.SphereGeometry(1.25, 32, 20), new T.MeshBasicMaterial({ color: '#6CCBF0', side: T.BackSide, transparent: true, opacity: 0.5 }));
  rim.scale.setScalar(1.03);
  bubble.add(rim);
  const shine = new T.Mesh(new T.SphereGeometry(0.22, 12, 8), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }));
  shine.position.set(-0.55, 0.65, 0.7);
  shine.scale.set(1, 0.6, 0.3);
  bubble.add(shine);
  const ringBg = new T.Mesh(new T.RingGeometry(1.45, 1.6, 48), new T.MeshBasicMaterial({ color: '#D8EEF7', transparent: true, opacity: 0.8 }));
  ringBg.rotation.x = -Math.PI / 2;
  ringBg.position.y = 0.03;
  ringBg.visible = false;
  root.add(ringBg);

  root.userData = { pivot, body: g, head, gun, tip, armL, bubble, ringBg, ring: null, ringFrac: -1 };
  return root;
};


BF.Fighter = class {
  constructor(scene, opts) {
    this.scene = scene;
    this.name = opts.name;
    this.team = opts.team;
    this.colors = BF.TEAMS[opts.team];
    this.isBot = !!opts.isBot;
    this.spawn = opts.spawn;
    this.model = BF.makeFighterModel(this.colors);
    scene.add(this.model);
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.wish = new THREE.Vector3(); // 이동하려는 방향 (길이 0~1)
    this.score = 0;
    this.respawn(0);
  }

  respawn(shield) {
    this.pos.set(this.spawn.x, 0, this.spawn.z);
    this.vy = 0;
    this.yaw = this.spawn.yaw;
    this.pitch = 0.2;
    this.state = 'normal'; // normal | rolling | trapped
    this.trapT = 0;
    this.rollT = 0;
    this.rollCd = 0;
    this.fireCd = 0;
    this.shield = shield === undefined ? BF.FIGHTER.respawnShield : shield;
    this.vel.set(0, 0, 0);
    this.wish.set(0, 0, 0);
  }

  get forward() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  get right() { return new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw)); }

  // 지금 물풍선에 맞을 수 있는지
  get hittable() { return this.state === 'normal' && this.shield <= 0; }

  canAct() { return this.state === 'normal'; }

  startRoll(dir) {
    if (this.state !== 'normal' || this.rollCd > 0) return false;
    this.state = 'rolling';
    this.rollT = BF.FIGHTER.rollTime;
    this.rollCd = BF.FIGHTER.rollCooldown;
    this.rollDir = dir.clone().setY(0).normalize();
    this.rollSign = this.rollDir.dot(this.right) >= 0 ? 1 : -1;
    return true;
  }

  jump() {
    if (this.state !== 'normal' || !this.grounded) return false;
    this.vy = BF.FIGHTER.jumpSpeed;
    this.grounded = false;
    return true;
  }

  trap() {
    this.state = 'trapped';
    this.trapT = BF.FIGHTER.trapTime;
    this.wish.set(0, 0, 0);
  }

  tipPosition() {
    this.model.updateMatrixWorld(true);
    return this.model.userData.tip.getWorldPosition(new THREE.Vector3());
  }

  update(dt, arena, time) {
    const F = BF.FIGHTER;
    this.fireCd = Math.max(0, this.fireCd - dt);
    this.rollCd = Math.max(0, this.rollCd - dt);
    this.shield = Math.max(0, this.shield - dt);

    if (this.state === 'trapped') {
      this.trapT -= dt;
      this.vel.set(0, 0, 0);
      if (this.trapT <= 0) {
        this.state = 'normal';
        this.shield = F.freeShield;
      }
    } else if (this.state === 'rolling') {
      this.rollT -= dt;
      // 처음엔 빠르게 튀어 나가고 끝에서 느려진다
      const p = 1 - Math.max(0, this.rollT) / F.rollTime;
      this.vel.copy(this.rollDir).multiplyScalar(F.rollSpeed * (1.6 - 1.2 * p));
      if (this.rollT <= 0) this.state = 'normal';
    } else {
      const w = this.wish.clone().setY(0);
      if (w.lengthSq() > 1) w.normalize();
      this.vel.copy(w).multiplyScalar(F.speed);
    }

    // 축마다 따로 움직여서 벽을 따라 미끄러지게 한다
    // 이미 겹쳐 있으면 덜 겹치는 쪽으로는 움직일 수 있다 (끼임 방지)
    const r = F.radius, y = this.pos.y;
    const ok = (x, z) => {
      const cur = arena.penetration(this.pos.x, this.pos.z, r, y);
      const pen = arena.penetration(x, z, r, y);
      return pen <= 1e-4 || pen < cur - 1e-5;
    };
    const nx = this.pos.x + this.vel.x * dt;
    if (ok(nx, this.pos.z)) this.pos.x = nx;
    const nz = this.pos.z + this.vel.z * dt;
    if (ok(this.pos.x, nz)) this.pos.z = nz;

    // 높낮이: 계단은 올라서고, 점프하거나 높은 곳에서 벗어나면 떨어진다
    const g = arena.groundAt(this.pos.x, this.pos.z, this.pos.y, r * 0.5);
    if (this.pos.y > g + 0.01 || this.vy > 0) {
      this.vy -= F.gravity * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= g) { this.pos.y = g; this.vy = 0; }
    } else {
      this.pos.y = g;
      this.vy = 0;
    }
    this.grounded = this.pos.y <= g + 0.01 && this.vy === 0;
    arena.resolve(this.pos, r);

    this.updateModel(dt, time);
  }

  updateModel(dt, time) {
    const u = this.model.userData;
    const trapped = this.state === 'trapped';
    const bob = trapped ? 0.1 + Math.sin(time * 2) * 0.12 : 0;
    this.model.position.set(this.pos.x, this.pos.y + bob, this.pos.z);
    this.model.rotation.y = this.yaw;

    // 구르기: 구르는 방향으로 몸을 웅크려 한 바퀴 데굴
    if (this.state === 'rolling') {
      const p = Math.min(1, 1 - this.rollT / BF.FIGHTER.rollTime);
      const e = 1 - Math.pow(1 - p, 2); // 끝에서 천천히
      // 회전축은 구르는 방향과 수직 (위 × 방향), 캐릭터 기준 좌표로 바꾼다
      const axis = new THREE.Vector3(this.rollDir.z, 0, -this.rollDir.x).applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.yaw).normalize();
      u.pivot.quaternion.setFromAxisAngle(axis, e * Math.PI * 2);
      const tuck = Math.sin(p * Math.PI);
      u.pivot.scale.setScalar(1 - tuck * 0.35);
      u.pivot.position.y = 0.9 - tuck * 0.35;
    } else {
      u.pivot.quaternion.identity();
      u.pivot.scale.setScalar(1);
      u.pivot.position.y = 0.9;
    }
    // 걷기 흔들림
    const moving = this.state === 'normal' && this.vel.lengthSq() > 0.1;
    u.head.position.y = 1.36 + (moving ? Math.abs(Math.sin(time * 12)) * 0.05 : 0);
    u.armL.rotation.x = moving ? Math.sin(time * 12) * 0.7 : 0.2;
    u.body.rotation.x = 0;

    // 보호막 깜박임
    u.pivot.visible = this.shield > 0 && !trapped ? Math.floor(time * 12) % 2 === 0 : true;

    // 물방울과 남은 시간 고리
    u.bubble.visible = trapped;
    u.ringBg.visible = trapped;
    if (trapped) {
      const wob = 1 + Math.sin(time * 6) * 0.03;
      const k = Math.min(1, (BF.FIGHTER.trapTime - this.trapT) / 0.2);
      u.bubble.scale.set(k * wob, k / wob, k * wob);
      u.ringBg.position.y = 0.03 - bob;
    }
    const frac = trapped ? Math.max(0, this.trapT / BF.FIGHTER.trapTime) : 0;
    if (Math.abs(frac - u.ringFrac) > 0.01) {
      if (u.ring) { this.model.remove(u.ring); u.ring.geometry.dispose(); u.ring = null; }
      if (frac > 0) {
        u.ring = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.6, 48, 1, Math.PI / 2, -Math.PI * 2 * frac), new THREE.MeshBasicMaterial({ color: '#F2994A', side: THREE.DoubleSide }));
        u.ring.rotation.x = -Math.PI / 2;
        this.model.add(u.ring);
      }
      u.ringFrac = frac;
    }
    if (u.ring) u.ring.position.y = 0.04 - bob;
  }
};
