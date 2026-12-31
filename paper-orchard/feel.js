// Paper Orchard's fight feel: what the hands and the eyes get back from a blow. A torn crescent follows the staff, a red
// paper "!" pops over a beast about to lunge, a strip of card shows what a hurt beast has left, and a beaten beast now and
// then drops a paper heart. Small pools, no lights of their own; nothing here changes a rule except the heart.
export function createFeel({ H, hero, onHeart }) {
  const THREE = H.THREE, UP = new THREE.Vector3(0, 1, 0);
  const flat = (c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
  const face = (o) => { const c = H.camera.position, p = o.position; o.rotation.set(0, Math.atan2(c.x - p.x, c.z - p.z), 0); };

  // ---- the crescent: a strip whose lit part runs along the sweep and narrows behind it
  const N = 40;
  function crescent(a0, a1, r, w, col) {
    const pos = new Float32Array((N + 1) * 6), idx = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = a0 + (a1 - a0) * u, jag = Math.sin(u * 37) * 0.05 + Math.sin(u * 83) * 0.03, ww = w * Math.sin(Math.min(1, u * 1.15) * Math.PI) ** 0.7;
      const ro = r + jag, ri = r - ww - jag * 0.6; pos.set([Math.sin(a) * ro, 0, Math.cos(a) * ro, Math.sin(a) * ri, 0, Math.cos(a) * ri], i * 6);
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); m.visible = false; m.frustumCulled = false; H.scene.add(m); return m;
  }
  const arcs = [crescent(1.25, -1.25, 3.1, 0.62, '#f6ecd2'), crescent(-1.25, 1.25, 3.1, 0.62, '#f6ecd2'), crescent(0.6, 0.6 - 6.4, 3.7, 0.85, '#f0a860')];
  let arc = null, arcU = 0, arcT = 0.2;
  const swoosh = (k, a) => { const p = hero(); if (arc) arc.visible = false; arc = arcs[k]; arcU = 0; arcT = k === 2 ? 0.34 : 0.2; arc.position.set(p.x, p.y + (k === 1 ? 1.0 : 1.35), p.z); arc.rotation.y = a; arc.visible = true; };

  // ---- the "!": a slip of red card with a dot under it
  const barG = new THREE.BoxGeometry(0.26, 0.72, 0.07), dotG = new THREE.BoxGeometry(0.26, 0.24, 0.07), red = flat('#c23a22'), marks = [];
  function mark(at, y = 3, secs = 0.45) {   // at(): the beast's place, asked each frame
    let m = marks.find((q) => q.t <= 0);
    if (!m) { if (marks.length > 9) return; const g = new THREE.Group(), a = new THREE.Mesh(barG, red), b = new THREE.Mesh(dotG, red); a.position.y = 0.72; b.position.y = 0.12; g.add(a, b); H.scene.add(g); m = { g, t: 0 }; marks.push(m); }
    m.at = at; m.y = y; m.T = m.t = secs; m.g.visible = true;
  }

  // ---- what a hurt beast has left
  const backG = new THREE.PlaneGeometry(1.66, 0.32), fillG = new THREE.PlaneGeometry(1.5, 0.16).translate(0.75, 0, 0), pips = [];
  function left(key, at, y, k) {
    let m = pips.find((q) => q.key === key) || pips.find((q) => q.t <= 0);
    if (!m) { if (pips.length > 7) m = pips[0]; else { const g = new THREE.Group(), a = new THREE.Mesh(backG, new THREE.MeshBasicMaterial({ color: '#3c2412' })), b = new THREE.Mesh(fillG, new THREE.MeshBasicMaterial({ color: '#d8553a' })); b.position.set(-0.75, 0, 0.02); g.add(a, b); H.scene.add(g); m = { g, b, t: 0, k: 1 }; pips.push(m); } }
    if (m.key !== key || m.t <= 0) m.k = 1; m.key = key; m.at = at; m.y = y; m.want = Math.max(0, Math.min(1, k)); m.t = k > 0 ? 2.6 : 0.35; m.g.visible = true;
  }

  // ---- the paper heart
  const hs = new THREE.Shape(); hs.moveTo(0, -0.42); hs.bezierCurveTo(-0.75, 0.05, -0.5, 0.62, -0.16, 0.5); hs.quadraticCurveTo(-0.03, 0.44, 0, 0.28); hs.quadraticCurveTo(0.03, 0.44, 0.16, 0.5); hs.bezierCurveTo(0.5, 0.62, 0.75, 0.05, 0, -0.42);
  const heartG = new THREE.ExtrudeGeometry(hs, { depth: 0.1, bevelEnabled: false, curveSegments: 10 }), heartM = flat('#c8452f'), hearts = [];
  function heart(x, z, y = 0) {
    let m = hearts.find((q) => q.t <= 0); if (!m) { if (hearts.length > 5) return; const o = new THREE.Mesh(heartG, heartM); o.castShadow = true; H.scene.add(o); m = { o, t: 0 }; hearts.push(m); }
    const a = Math.random() * 6.283; m.t = 16; m.age = 0; m.x = x + Math.cos(a) * 1.1; m.z = z + Math.sin(a) * 1.1; m.x0 = x; m.z0 = z; m.y = y; m.o.visible = true;
  }

  // ---- where to go: a pin over the goal, an arrow at her feet
  const pinS = new THREE.Shape(); for (const [i, [x, y]] of [[0, -0.62], [0.52, 0.08], [0.2, 0.08], [0.2, 0.62], [-0.2, 0.62], [-0.2, 0.08], [-0.52, 0.08]].entries()) pinS[i ? 'lineTo' : 'moveTo'](x, y);
  const pinG = new THREE.ExtrudeGeometry(pinS, { depth: 0.09, bevelEnabled: false }), pinM = flat('#c8452f'), pin = new THREE.Mesh(pinG, pinM), foot = new THREE.Mesh(pinG, pinM); pin.visible = foot.visible = false; H.scene.add(pin, foot);
  let pinK = 0, footK = 0;
  function goal(t, dt, to, d, quiet) {
    const k = 1 - Math.exp(-dt * 7); pinK += ((to && quiet && d > 4.5 && d < 34 ? 1 : 0) - pinK) * k; footK += ((to && quiet && d > 13 ? 1 : 0) - footK) * k;
    pin.visible = pinK > 0.03 && !!to; foot.visible = footK > 0.03 && !!to; if (!to) return;
    if (pin.visible) { pin.position.set(to.x, 5.4 + Math.sin(t * 3.2) * 0.22, to.z); face(pin); pin.scale.setScalar(1.25 * pinK); }
    if (foot.visible) { const p = hero(), a = Math.atan2(to.x - p.x, to.z - p.z), r = 2.5 + Math.sin(t * 3.2) * 0.14; foot.position.set(p.x + Math.sin(a) * r, p.y + 0.22, p.z + Math.cos(a) * r); foot.rotation.set(-Math.PI / 2, 0, a); foot.scale.setScalar(0.72 * footK); }
  }

  function step(t, dt, alive) {
    if (arc) { arcU += dt / arcT; const f = Math.min(1, arcU * 1.5), b = Math.max(0, arcU * 1.5 - 0.5); if (b >= 1) { arc.visible = false; arc = null; } else { const s = Math.floor(b * N), e = Math.max(s + 1, Math.ceil(f * N)); arc.geometry.setDrawRange(s * 6, (e - s) * 6); } }
    for (const m of marks) if (m.t > 0) { m.t -= dt; const q = m.at(); if (!q || m.t <= 0) { m.t = 0; m.g.visible = false; continue; } const u = 1 - m.t / m.T, s = u < 0.25 ? 0.4 + 3.2 * u : 1.2 - Math.min(0.2, (u - 0.25) * 0.8); m.g.position.set(q.x, q.y + m.y, q.z); face(m.g); m.g.scale.setScalar(s); m.g.rotateZ(Math.sin(t * 34) * 0.1); }
    for (const m of pips) if (m.t > 0) { m.t -= dt; const q = m.at(); if (!q || m.t <= 0) { m.t = 0; m.g.visible = false; continue; } m.k += (m.want - m.k) * (1 - Math.exp(-dt * 12)); m.g.position.set(q.x, q.y + m.y, q.z); m.g.quaternion.copy(H.camera.quaternion); m.b.scale.x = Math.max(0.001, m.k); m.g.scale.setScalar(Math.min(1, m.t * 4)); }
    const p = hero();
    for (const m of hearts) if (m.t > 0) {
      m.t -= dt; m.age += dt; const u = Math.min(1, m.age / 0.5); m.o.position.set(m.x0 + (m.x - m.x0) * u, m.y + 0.75 + Math.sin(u * Math.PI) * 1.8 + (u >= 1 ? Math.sin(t * 3) * 0.1 : 0), m.z0 + (m.z - m.z0) * u); m.o.quaternion.setFromAxisAngle(UP, t * 2.2); m.o.scale.setScalar(m.t < 3 && Math.sin(m.t * 14) < -0.2 ? 0.75 : 1);
      if (u >= 1 && alive && Math.hypot(p.x - m.o.position.x, p.z - m.o.position.z) < 1.7) { m.t = 0; onHeart(m.o.position); }
      if (m.t <= 0) m.o.visible = false;
    }
  }
  const clear = () => { for (const m of hearts) { m.t = 0; m.o.visible = false; } for (const m of [...marks, ...pips]) { m.t = 0; m.g.visible = false; } };
  return { goal, swoosh, mark, left, heart, step, clear, hearts };
}
