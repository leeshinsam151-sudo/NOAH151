// 게임 진행: 입력, 카메라, 규칙, 화면 표시
window.BF = window.BF || {};

BF.WIN_SCORE = 5;

BF.Game = class {
  constructor(container) {
    const T = THREE;
    this.container = container;
    this.renderer = new T.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.outputEncoding = T.sRGBEncoding;
    container.appendChild(this.renderer.domElement);

    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(60, 1, 0.1, 300);
    this.scene.add(new T.HemisphereLight('#ffffff', '#B8A57A', 0.55));
    const sun = new T.DirectionalLight('#FFF6E5', 0.7);
    sun.position.set(-10, 20, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 18, bottom: -18, near: 1, far: 70 });
    this.scene.add(sun);

    this.arena = BF.buildArena(this.scene, 'pool', 2);
    this.balloons = new BF.Balloons(this.scene);
    this.balloons.onHit = (b, f) => this.onHit(b, f);

    const s = this.arena.spawns;
    this.player = new BF.Fighter(this.scene, { name: '나', team: 'orange', spawn: s[0] });
    const botF = new BF.Fighter(this.scene, { name: '컴퓨터', team: 'blue', spawn: s[1], isBot: true });
    this.fighters = [this.player, botF];
    this.bots = [new BF.Bot(botF, this)];

    this.raycaster = new T.Raycaster();
    this.keys = new Set();
    this.mouseDown = false;
    this.running = false;
    this.over = false;
    this.pointerFallback = false; // 마우스 잠금이 안 되는 환경이면 오른쪽 버튼 끌기로 시점 회전
    this.time = 0;

    this.ui = {
      score: document.getElementById('score'),
      status: document.getElementById('status'),
      roll: document.getElementById('roll-fill'),
      reload: document.getElementById('reload-fill'),
      overlay: document.getElementById('overlay'),
      overlayTitle: document.getElementById('overlay-title'),
      overlayText: document.getElementById('overlay-text'),
      startBtn: document.getElementById('start-btn'),
      hit: document.getElementById('hitmark')
    };

    this.bindInput();
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    this.updateHud();
    this.last = performance.now();
    requestAnimationFrame(t => this.frame(t));
  }

  isEnemy(a, b) { return a.team !== b.team; }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ----- 입력 -----
  bindInput() {
    const canvas = this.renderer.domElement;
    this.ui.startBtn.addEventListener('click', () => this.start());
    canvas.addEventListener('mousedown', e => {
      if (!this.running) return;
      if (e.button === 0) { this.mouseDown = true; this.tryFire(); }
      if (e.button === 2) this.dragging = true;
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 0) this.mouseDown = false;
      if (e.button === 2) this.dragging = false;
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('mousemove', e => {
      if (!this.running) return;
      const locked = document.pointerLockElement === canvas;
      if (!locked && !(this.pointerFallback && this.dragging)) return;
      // 마우스 잠금 직후 한 번씩 튀는 큰 값은 무시
      if (Math.abs(e.movementX) > 250 || Math.abs(e.movementY) > 250) return;
      const sens = 0.0025;
      this.player.yaw -= e.movementX * sens;
      this.player.pitch = Math.max(-0.45, Math.min(0.7, this.player.pitch + e.movementY * sens));
    });
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement !== canvas && this.running && !this.pointerFallback && !this.over) this.pause();
    });
    document.addEventListener('pointerlockerror', () => { this.pointerFallback = true; });

    const gameKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space'];
    window.addEventListener('keydown', e => {
      if (gameKeys.includes(e.code) && this.running) e.preventDefault();
      if (e.code === 'KeyR' && this.over) { this.restart(); return; }
      if (e.code === 'Escape' && this.running && this.pointerFallback) { this.pause(); return; }
      if (e.repeat) return;
      this.keys.add(e.code);
      if (!this.running) return;
      // 구르기: Shift를 누른 채 좌우 방향키(또는 A/D)
      const shift = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
      const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
      if (shift && (left !== right)) this.player.startRoll(this.player.right.multiplyScalar(right ? 1 : -1));
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouseDown = false; });
  }

  start() {
    if (this.over) this.restart();
    const canvas = this.renderer.domElement;
    this.running = true;
    this.ui.overlay.hidden = true;
    if (!this.pointerFallback && canvas.requestPointerLock) {
      try {
        const p = canvas.requestPointerLock();
        if (p && p.catch) p.catch(() => { this.pointerFallback = true; });
      } catch (err) { this.pointerFallback = true; }
    } else this.pointerFallback = true;
    this.last = performance.now();
  }

  pause() {
    this.running = false;
    this.keys.clear();
    this.mouseDown = false;
    this.showOverlay('잠시 멈춤', '계속하려면 버튼을 누르세요.', '계속하기');
  }

  showOverlay(title, text, btn) {
    this.ui.overlayTitle.textContent = title;
    this.ui.overlayText.textContent = text;
    this.ui.startBtn.textContent = btn;
    this.ui.overlay.hidden = false;
  }

  restart() {
    this.over = false;
    this.balloons.list.slice().forEach(b => this.balloons.remove(b));
    this.fighters.forEach(f => { f.score = 0; f.respawn(BF.FIGHTER.respawnShield); });
    this.updateHud();
    if (!this.running) this.start();
  }

  // ----- 쏘기 -----
  // 화면 가운데 조준점이 가리키는 곳을 향해 쏜다
  aimPoint() {
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.camera);
    this.raycaster.near = this.camera.position.distanceTo(this.player.pos.clone().setY(1.9)) + 0.5;
    const targets = this.arena.meshes.concat(this.fighters.filter(f => f !== this.player).map(f => f.model));
    const hit = this.raycaster.intersectObjects(targets, true)[0];
    return hit ? hit.point : this.raycaster.ray.at(40, new THREE.Vector3());
  }

  tryFire() {
    if (!this.running || !this.player.canAct()) return;
    this.fire(this.player, this.aimPoint());
  }

  fire(f, target) {
    if (f.fireCd > 0 || !f.canAct()) return;
    f.fireCd = f.isBot ? Math.max(BF.BALLOON.cooldown, 0.45) : BF.BALLOON.cooldown;
    const from = f.tipPosition();
    const dir = target.clone().sub(from);
    if (dir.lengthSq() < 0.01) dir.copy(f.forward);
    this.balloons.fire(f, from, dir);
  }

  onHit(b, f) {
    f.trap();
    if (b.owner === this.player) this.flashHit();
  }

  flashHit() {
    const el = this.ui.hit;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  // 갇힌 상대에게 닿으면 터뜨려 1점
  checkPops() {
    for (const t of this.fighters) {
      if (t.state !== 'trapped') continue;
      for (const f of this.fighters) {
        if (f === t || f.state === 'trapped' || !this.isEnemy(f, t)) continue;
        if (f.pos.distanceTo(t.pos) < 1.5) {
          f.score++;
          this.balloons.splash(t.pos.clone().setY(1.1), 4, 40);
          this.popText(t.pos);
          t.respawn();
          this.updateHud();
          if (f.score >= BF.WIN_SCORE) this.end(f);
          break;
        }
      }
    }
  }

  popText(pos) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.font = '96px Jua, sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 10;
    g.strokeStyle = '#ffffff';
    g.strokeText('+1', 128, 100);
    g.fillStyle = '#C8641A';
    g.fillText('+1', 128, 100);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
    sp.scale.set(1.6, 0.8, 1);
    sp.position.set(pos.x, 2.6, pos.z);
    this.scene.add(sp);
    const born = this.time;
    this.effects = this.effects || [];
    this.effects.push(t => {
      const a = t - born;
      sp.position.y = 2.6 + a * 1.2;
      sp.material.opacity = 1 - a;
      if (a >= 1) { this.scene.remove(sp); return false; }
      return true;
    });
  }

  end(winner) {
    this.over = true;
    this.running = false;
    if (document.exitPointerLock) document.exitPointerLock();
    const me = winner === this.player;
    this.showOverlay(me ? '이겼어요!' : '졌어요', `${this.player.score} : ${this.fighters[1].score}  ·  R 키나 버튼으로 다시 할 수 있어요.`, '다시 하기');
  }

  // ----- 매 프레임 -----
  playerInput() {
    const p = this.player, k = this.keys;
    p.wish.set(0, 0, 0);
    if (!this.running) return;
    const fwd = p.forward, right = p.right;
    if (k.has('KeyW') || k.has('ArrowUp')) p.wish.add(fwd);
    if (k.has('KeyS') || k.has('ArrowDown')) p.wish.sub(fwd);
    if (k.has('KeyD') || k.has('ArrowRight')) p.wish.add(right);
    if (k.has('KeyA') || k.has('ArrowLeft')) p.wish.sub(right);
    if (this.mouseDown) this.tryFire();
  }

  updateCamera(dt) {
    const p = this.player;
    const dir = new THREE.Vector3(Math.sin(p.yaw) * Math.cos(p.pitch), -Math.sin(p.pitch), Math.cos(p.yaw) * Math.cos(p.pitch));
    const pivot = p.pos.clone().setY(1.9).addScaledVector(p.right, 0.9);
    // 카메라와 캐릭터 사이에 상자나 벽이 있으면 카메라를 앞으로 당긴다
    let dist = 4.5;
    for (let d = 0.5; d <= 4.5; d += 0.25) {
      const q = pivot.clone().addScaledVector(dir, -d);
      if (this.arena.obstacles.some(o => q.y < o.h + 0.3 && q.x > o.minX - 0.3 && q.x < o.maxX + 0.3 && q.z > o.minZ - 0.3 && q.z < o.maxZ + 0.3)) { dist = Math.max(0.8, d - 0.3); break; }
    }
    const camPos = pivot.clone().addScaledVector(dir, -dist);
    camPos.y = Math.max(0.6, camPos.y);
    this.camera.position.copy(camPos);
    this.camera.lookAt(pivot.clone().addScaledVector(dir, 6));
  }

  updateHud() {
    const p = this.player, b = this.fighters[1];
    this.ui.score.innerHTML = '';
    const mk = (cls, txt) => { const s = document.createElement('span'); s.className = cls; s.textContent = txt; return s; };
    this.ui.score.append(mk('o', `나 ${p.score}`), mk('goal', `${BF.WIN_SCORE}점 먼저`), mk('b', `${b.score} 컴퓨터`));
  }

  frame(now) {
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    if (this.running) {
      this.time += dt;
      this.playerInput();
      this.bots.forEach(b => b.update(dt));
      this.fighters.forEach(f => f.update(dt, this.arena, this.time));
      this.balloons.update(dt, this.arena, this.fighters, (a, b) => this.isEnemy(a, b));
      this.checkPops();
    } else {
      this.fighters.forEach(f => f.updateModel(0, this.time));
    }
    this.arena.animated.forEach(fn => fn(now / 1000));
    if (this.effects) this.effects = this.effects.filter(fn => fn(this.time));
    this.updateCamera(dt);

    const p = this.player;
    this.ui.roll.style.width = `${(1 - p.rollCd / BF.FIGHTER.rollCooldown) * 100}%`;
    this.ui.reload.style.width = `${(1 - p.fireCd / BF.BALLOON.cooldown) * 100}%`;
    this.ui.status.textContent = p.state === 'trapped' ? `물방울에 갇혔어요! ${p.trapT.toFixed(1)}초` : '';
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(t => this.frame(t));
  }
};
