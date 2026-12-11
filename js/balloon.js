// 물풍선과 물보라
window.BF = window.BF || {};

BF.BALLOON = {
  speed: 18,
  range: 22,
  radius: 0.28,
  cooldown: 0.45
};

BF.Balloons = class {
  constructor(scene) {
    const T = THREE;
    this.scene = scene;
    this.list = [];
    this.mat = new T.MeshPhongMaterial({ color: '#4FB8E8', transparent: true, opacity: 0.88, shininess: 120 });
    this.geo = new T.SphereGeometry(BF.BALLOON.radius, 18, 12);
    this.knotGeo = new T.ConeGeometry(0.07, 0.12, 8);
    this.knotMat = new T.MeshLambertMaterial({ color: '#2B8FC4' });
    this.trailGeo = new T.SphereGeometry(0.08, 8, 6);
    // 물보라 방울 (미리 만들어 두고 재사용)
    this.drops = [];
    const dropGeo = new T.SphereGeometry(0.09, 8, 6);
    for (let i = 0; i < 160; i++) {
      const m = new T.Mesh(dropGeo, this.mat);
      m.visible = false;
      scene.add(m);
      this.drops.push({ m, v: new T.Vector3() });
    }
    this.onHit = null; // (balloon, fighter) => void
  }

  fire(owner, from, dir) {
    const T = THREE;
    const g = new T.Group();
    g.add(new T.Mesh(this.geo, this.mat));
    g.children[0].scale.set(1, 1.12, 1);
    const knot = new T.Mesh(this.knotGeo, this.knotMat);
    knot.position.y = -0.33;
    knot.rotation.x = Math.PI;
    g.add(knot);
    g.position.copy(from);
    g.traverse(o => { o.castShadow = true; });
    this.scene.add(g);
    const trail = [];
    for (let i = 0; i < 4; i++) {
      const m = new T.Mesh(this.trailGeo, this.mat);
      m.position.copy(from);
      m.scale.setScalar(1 - i * 0.18);
      this.scene.add(m);
      trail.push(m);
    }
    const b = { owner, mesh: g, trail, pos: from.clone(), vel: dir.clone().normalize().multiplyScalar(BF.BALLOON.speed), traveled: 0, history: [], dodgeChecked: new Set() };
    this.list.push(b);
    return b;
  }

  splash(p, power, count) {
    let n = count || 18;
    for (const d of this.drops) {
      if (d.m.visible) continue;
      d.m.visible = true;
      d.m.position.copy(p);
      const a = Math.random() * Math.PI * 2;
      const s = power * (0.4 + Math.random());
      d.v.set(Math.cos(a) * s, 2 + Math.random() * 3, Math.sin(a) * s);
      if (--n <= 0) break;
    }
  }

  remove(b) {
    this.scene.remove(b.mesh);
    b.trail.forEach(m => this.scene.remove(m));
    this.list.splice(this.list.indexOf(b), 1);
  }

  update(dt, arena, fighters, isEnemy) {
    const R = BF.BALLOON.radius;
    for (const b of this.list.slice()) {
      // 작은 걸음으로 나눠 움직여서 빠른 풍선도 얇은 벽을 뚫지 않게 한다
      const steps = 3;
      let done = false;
      for (let s = 0; s < steps && !done; s++) {
        const step = dt / steps;
        b.pos.addScaledVector(b.vel, step);
        b.traveled += BF.BALLOON.speed * step;

        for (const f of fighters) {
          if (f === b.owner || !isEnemy(b.owner, f)) continue;
          const dx = f.pos.x - b.pos.x, dz = f.pos.z - b.pos.z;
          const r = BF.FIGHTER.radius + R;
          if (dx * dx + dz * dz < r * r && b.pos.y < BF.FIGHTER.height + R && b.pos.y > -R) {
            if (f.hittable) {
              this.splash(b.pos, 2.5, 14);
              if (this.onHit) this.onHit(b, f);
              done = true;
              break;
            }
          }
        }
        if (done) break;

        for (const o of arena.obstacles) {
          if (!o.blocksBalloon || b.pos.y - R > o.h) continue;
          if (b.pos.x > o.minX - R && b.pos.x < o.maxX + R && b.pos.z > o.minZ - R && b.pos.z < o.maxZ + R) { done = true; break; }
        }
        if (b.pos.y < R * 0.5 || b.traveled > BF.BALLOON.range) done = true;
        if (done) this.splash(b.pos, 2, 16);
      }
      if (done) { this.remove(b); continue; }

      b.mesh.position.copy(b.pos);
      b.mesh.rotation.z += dt * 8;
      b.history.unshift(b.pos.clone());
      if (b.history.length > 12) b.history.pop();
      b.trail.forEach((m, i) => { const h = b.history[Math.min(b.history.length - 1, (i + 1) * 2)]; if (h) m.position.copy(h); });
    }

    for (const d of this.drops) {
      if (!d.m.visible) continue;
      d.v.y -= 12 * dt;
      d.m.position.addScaledVector(d.v, dt);
      if (d.m.position.y < 0) d.m.visible = false;
    }
  }
};
