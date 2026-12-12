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
    this.stuckT = 0;
    this.lastPos = fighter.pos.clone();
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
  steer(dir, allowDrop) {
    const f = this.f, a = this.game.arena;
    if (dir.lengthSq() === 0) return dir;
    const angles = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4];
    for (const ang of angles) {
      const c = Math.cos(ang), s = Math.sin(ang);
      const d = new THREE.Vector3(dir.x * c - dir.z * s, 0, dir.x * s + dir.z * c);
      const px = f.pos.x + d.x * 1.0, pz = f.pos.z + d.z * 1.0;
      if (a.blocked(px, pz, BF.FIGHTER.radius, f.pos.y)) continue;
      // 상대가 아래에 있지 않으면 높은 곳에서 함부로 내려가지 않는다
      if (!allowDrop && a.groundAt(px, pz, f.pos.y) < f.pos.y - 0.6) continue;
      return d;
    }
    return new THREE.Vector3();
  }

  // 높이가 다른 상대에게 가는 길: 그 높이로 이어지는 계단/경사로를 찾아 오른다
  climbGoal(target) {
    const f = this.f, a = this.game.arena;
    // 오르는 중이면 꼭대기까지 계속 간다
    if (this.climbing) {
      const r = this.climbing;
      if (f.pos.y >= r.high.y - 0.1 || target.pos.y < f.pos.y - 0.5) this.climbing = null;
      else return r.top;
    }
    if (target.pos.y - f.pos.y < 0.8) return null;
    let best = null, bestD = Infinity;
    for (const r of a.ramps) {
      if (Math.abs(r.low.y - f.pos.y) > 0.6) continue; // 지금 높이에서 시작하는 경사로만
      if (r.high.y < f.pos.y + 0.8) continue;
      const d = Math.hypot(r.bottom.x - f.pos.x, r.bottom.z - f.pos.z) + Math.hypot(r.top.x - target.pos.x, r.top.z - target.pos.z) + Math.abs(r.high.y - target.pos.y) * 4;
      if (d < bestD) { bestD = d; best = r; }
    }
    if (!best) return null;
    if (Math.hypot(best.bottom.x - f.pos.x, best.bottom.z - f.pos.z) < 0.8) { this.climbing = best; return best.top; }
    return best.bottom;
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
    const eye = f.pos.clone(); eye.y += 1.1;
    const tEye = target.pos.clone(); tEye.y += 1.0;
    const canSee = !g.arena.lineBlocked(eye, tEye);

    let move;
    const climb = this.climbGoal(target);
    if (climb && (this.climbing || target.state === 'trapped' || !canSee || dist > 7)) {
      move = new THREE.Vector3(climb.x - f.pos.x, 0, climb.z - f.pos.z).normalize();
    } else if (target.state === 'trapped') {
      move = to.clone(); // 갇힌 상대에게 달려가 터뜨리기
    } else {
      this.strafeT -= dt;
      if (this.strafeT <= 0) { this.strafe *= -1; this.strafeT = 0.8 + Math.random() * 1.4; }
      const side = new THREE.Vector3(-to.z, 0, to.x).multiplyScalar(this.strafe);
      const radial = !canSee ? 1 : dist > 11 ? 0.8 : dist < 6 ? -0.7 : 0;
      move = side.multiplyScalar(0.8).addScaledVector(to, radial);
      if (move.lengthSq() > 0) move.normalize();
    }
    // 오래 끼어 있으면 방향을 바꾼다
    this.stuckT = f.pos.distanceTo(this.lastPos) < 0.02 && move.lengthSq() > 0 ? this.stuckT + dt : 0;
    this.lastPos.copy(f.pos);
    if (this.stuckT > 0.6) { this.strafe *= -1; move.set(-move.z * this.strafe, 0, move.x * this.strafe); this.stuckT = 0; }
    const allowDrop = target.pos.y < f.pos.y - 0.5;
    let w = this.steer(move, allowDrop);
    if (w.lengthSq() === 0) w = this.steer(move, true);
    f.wish.copy(w);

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
      aim.y = target.pos.y + 1.0;
      g.fire(f, aim);
      this.fireT = 0.8 + Math.random() * 0.7;
    }
  }
};
