// 컴퓨터 상대
window.BF = window.BF || {};

BF.Bot = class {
  constructor(fighter, game) {
    this.f = fighter;
    this.game = game;
    this.strafe = Math.random() < 0.5 ? 1 : -1;
    this.strafeT = 1;
    this.fireT = 1.2;
    this.dodgeChance = 0.35;
    this.aimError = 0.9;
  }

  nearestEnemy() {
    let best = null, bestD = Infinity;
    for (const o of this.game.fighters) {
      if (o === this.f || !this.game.isEnemy(this.f, o)) continue;
      const d = o.pos.distanceTo(this.f.pos);
      if (d < bestD) { bestD = d; best = o; }
    }
    return best;
  }

  // 장애물을 피해 갈 수 있는 방향 고르기
  steer(dir) {
    const f = this.f, obs = this.game.arena.obstacles;
    const angles = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4];
    for (const a of angles) {
      const c = Math.cos(a), s = Math.sin(a);
      const d = new THREE.Vector3(dir.x * c - dir.z * s, 0, dir.x * s + dir.z * c);
      if (!BF.circleHits(obs, f.pos.x + d.x * 1.2, f.pos.z + d.z * 1.2, BF.FIGHTER.radius)) return d;
    }
    return new THREE.Vector3();
  }

  update(dt) {
    const f = this.f, g = this.game;
    f.wish.set(0, 0, 0);
    if (!f.canAct()) return;
    const target = this.nearestEnemy();
    if (!target) return;

    const to = target.pos.clone().sub(f.pos).setY(0);
    const dist = to.length();
    to.normalize();
    f.yaw = Math.atan2(to.x, to.z);
    const canSee = !BF.lineBlocked(g.arena.obstacles, f.pos.x, f.pos.z, target.pos.x, target.pos.z, 1.1);

    let move;
    if (target.state === 'trapped') {
      move = to.clone(); // 갇힌 상대에게 달려가 터뜨리기
    } else {
      this.strafeT -= dt;
      if (this.strafeT <= 0) { this.strafe *= -1; this.strafeT = 0.8 + Math.random() * 1.4; }
      const side = new THREE.Vector3(-to.z, 0, to.x).multiplyScalar(this.strafe);
      const radial = !canSee ? 1 : dist > 11 ? 0.8 : dist < 6 ? -0.7 : 0;
      move = side.multiplyScalar(0.8).addScaledVector(to, radial);
      if (move.lengthSq() > 0) move.normalize();
    }
    f.wish.copy(this.steer(move));

    // 날아오는 물풍선 피하기
    for (const b of g.balloons.list) {
      if (b.owner === f || b.dodgeChecked.has(f)) continue;
      const rel = f.pos.clone().sub(b.pos).setY(0);
      if (rel.length() < 5 && rel.dot(b.vel) > 0) {
        b.dodgeChecked.add(f);
        if (Math.random() < this.dodgeChance) {
          const side = new THREE.Vector3(-b.vel.z, 0, b.vel.x).normalize().multiplyScalar(Math.random() < 0.5 ? 1 : -1);
          if (f.startRoll(side)) return;
        }
      }
    }

    // 쏘기
    this.fireT -= dt;
    if (canSee && this.fireT <= 0 && target.state !== 'trapped' && dist < BF.BALLOON.range * 0.9) {
      const lead = dist / BF.BALLOON.speed;
      const aim = target.pos.clone().addScaledVector(target.vel, lead * 0.7);
      aim.x += (Math.random() - 0.5) * this.aimError * 2;
      aim.z += (Math.random() - 0.5) * this.aimError * 2;
      aim.y = 1.0;
      g.fire(f, aim);
      this.fireT = 0.8 + Math.random() * 0.7;
    }
  }
};
