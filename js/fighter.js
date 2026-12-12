// 캐릭터: 수영모 꼬마 (오리지널 디자인)
window.BF = window.BF || {};

BF.TEAMS = {
  orange: { body: '#F2994A', light: '#FFF4E8', skin: '#FFD9B8', ui: '#FFB877', label: '주황' },
  blue: { body: '#2F6FDB', light: '#EAF1FF', skin: '#F2C29B', ui: '#9DBDF5', label: '파랑' }
};

BF.FIGHTER = {
  radius: 0.5,
  height: 1.9,
  speed: 5,
  rollSpeed: 12.7, // 평균 속도. 0.55초 동안 약 7m
  rollTime: 0.55,
  rollCooldown: 1.5,
  trapTime: 3,
  respawnShield: 1.5,
  freeShield: 1,
  gravity: 26,
  jumpSpeed: 8.5
};

// 3D 모델. 앞쪽이 +z.
BF.makeFighterModel = function (colors) {
  const T = THREE;
  const mat = c => new T.MeshLambertMaterial({ color: c });
  const add = (mesh, x, y, z, parent) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const root = new T.Group();
  // 구르기 회전축 (몸 가운데)
  const pivot = new T.Group();
  pivot.position.y = 0.9;
  root.add(pivot);
  const g = new T.Group();
  g.position.y = -0.9;
  pivot.add(g);

  const teamM = mat(colors.body), skinM = mat(colors.skin), navy = mat('#12324A'), white = mat('#FFFFFF');
  add(new T.Mesh(new T.SphereGeometry(0.5, 24, 16), teamM), 0, 0.62, 0, g).scale.set(1, 1.05, 0.9);
  add(new T.Mesh(new T.SphereGeometry(0.3, 16, 12), mat(colors.light)), 0, 0.58, 0.24, g).scale.set(1, 1, 0.6);
  [-0.22, 0.22].forEach(x => add(new T.Mesh(new T.SphereGeometry(0.17, 12, 8), navy), x, 0.14, 0.05, g).scale.set(1, 0.6, 1.3));
  const head = new T.Group();
  head.position.y = 1.38;
  g.add(head);
  add(new T.Mesh(new T.SphereGeometry(0.52, 28, 20), skinM), 0, 0, 0, head);
  add(new T.Mesh(new T.SphereGeometry(0.545, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), teamM), 0, 0.02, 0, head);
  add(new T.Mesh(new T.TorusGeometry(0.4, 0.035, 8, 30, Math.PI), white), 0, 0.06, -0.02, head).rotation.set(0, Math.PI / 2, 0);
  [-0.17, 0.17].forEach(x => {
    add(new T.Mesh(new T.TorusGeometry(0.11, 0.035, 8, 20), navy), x, 0.3, 0.4, head).rotation.x = -0.6;
    add(new T.Mesh(new T.CircleGeometry(0.1, 20), new T.MeshPhongMaterial({ color: '#BFE9FA', shininess: 120 })), x, 0.3, 0.41, head).rotation.x = -0.6;
    add(new T.Mesh(new T.SphereGeometry(0.07, 12, 8), navy), x * 0.95, -0.02, 0.48, head).scale.set(0.8, 1.1, 0.5);
    add(new T.Mesh(new T.SphereGeometry(0.06, 10, 8), mat('#FF9E9E')), x * 1.6, -0.14, 0.42, head).scale.set(1.2, 0.7, 0.4);
  });
  add(new T.Mesh(new T.TorusGeometry(0.07, 0.02, 6, 12, Math.PI), navy), 0, -0.16, 0.49, head).rotation.z = Math.PI;
  add(new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.6, 16), new T.MeshPhongMaterial({ color: '#4FB8E8', transparent: true, opacity: 0.85, shininess: 80 })), 0, 0.8, -0.45, g);
  add(new T.Mesh(new T.SphereGeometry(0.15, 12, 8), skinM), -0.5, 0.65, 0.1, g);
  const gun = new T.Group();
  gun.position.set(0.45, 0.7, 0.25);
  g.add(gun);
  add(new T.Mesh(new T.SphereGeometry(0.15, 12, 8), skinM), 0, 0, -0.1, gun);
  add(new T.Mesh(new T.BoxGeometry(0.24, 0.26, 0.55), mat('#5A7891')), 0, 0.02, 0.15, gun);
  add(new T.Mesh(new T.CylinderGeometry(0.08, 0.1, 0.35, 12), mat('#FFD34D')), 0, 0.05, 0.55, gun).rotation.x = Math.PI / 2;
  const tip = new T.Object3D();
  tip.position.set(0, 0.05, 0.8);
  gun.add(tip);

  // 갇혔을 때 물방울
  const bubble = new T.Group();
  bubble.position.y = 1.0;
  bubble.visible = false;
  root.add(bubble);
  bubble.add(new T.Mesh(new T.SphereGeometry(1.25, 32, 20), new T.MeshPhongMaterial({ color: '#9ADCF7', transparent: true, opacity: 0.38, shininess: 150, specular: '#ffffff', depthWrite: false })));
  const shine = new T.Mesh(new T.SphereGeometry(0.22, 12, 8), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 }));
  shine.position.set(-0.55, 0.65, 0.7);
  shine.scale.set(1, 0.6, 0.3);
  bubble.add(shine);
  const ringBg = new T.Mesh(new T.RingGeometry(1.45, 1.6, 48), new T.MeshBasicMaterial({ color: '#D8EEF7', transparent: true, opacity: 0.8 }));
  ringBg.rotation.x = -Math.PI / 2;
  ringBg.position.y = 0.03;
  ringBg.visible = false;
  root.add(ringBg);

  root.userData = { pivot, body: g, head, gun, tip, bubble, ringBg, ring: null, ringFrac: -1 };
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
    u.head.position.y = 1.38 + (moving ? Math.abs(Math.sin(time * 12)) * 0.05 : 0);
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
